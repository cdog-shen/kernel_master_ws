use serde::Deserialize;
use serde_json::{Map, Value};
use sqlx::{PgPool, Postgres, QueryBuilder, types::Json};

use super::{
    definition::{FieldType, ModelDefinition, quote_identifier},
    error::{bad_request, database_error},
};

const DEFAULT_QUERY_LIMIT: i64 = 100;
const MAX_QUERY_LIMIT: i64 = 1000;

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct TableQueryRequest {
    pub table: String,
    #[serde(default)]
    pub query: Map<String, Value>,
    pub limit: Option<i64>,
    pub offset: Option<i64>,
    pub order_by: Option<String>,
    pub order: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct NewRecordRequest {
    pub table: String,
    pub new: Map<String, Value>,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct UpdateRecordRequest {
    pub table: String,
    pub update: Map<String, Value>,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct DeleteRecordRequest {
    pub table: String,
    pub delete: DeleteSelector,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct DeleteSelector {
    pub id: i64,
}

pub async fn query_records(
    pool: &PgPool,
    definition: &ModelDefinition,
    request: TableQueryRequest,
) -> Result<Vec<Value>, (u8, String)> {
    let limit = request.limit.unwrap_or(DEFAULT_QUERY_LIMIT);
    if !(1..=MAX_QUERY_LIMIT).contains(&limit) {
        return Err(bad_request(format!(
            "Query limit must be between 1 and {MAX_QUERY_LIMIT}"
        )));
    }
    let offset = request.offset.unwrap_or(0);
    if offset < 0 {
        return Err(bad_request("Query offset cannot be negative"));
    }
    let order_by = request.order_by.unwrap_or_else(|| "id".to_string());
    if order_by != "id" && definition.field(&order_by).is_none() {
        return Err(bad_request(format!("Unknown order field: {order_by}")));
    }
    let ascending = match request.order.as_deref().unwrap_or("asc") {
        "asc" => true,
        "desc" => false,
        _ => return Err(bad_request("Query order must be `asc` or `desc`")),
    };
    validate_filters(definition, &request.query)?;

    let table = format!("cmdb_data.{}", quote_identifier(&definition.table_name));
    let mut builder = QueryBuilder::<Postgres>::new("");
    if !request.query.is_empty() {
        builder.push("WITH filter AS (SELECT * FROM jsonb_to_record(");
        builder.push_bind(Json(Value::Object(request.query.clone())));
        builder.push(") AS filter (");
        push_filter_types(&mut builder, definition, &request.query);
        builder.push(")) ");
    }

    builder
        .push("SELECT row_to_json(result)::jsonb FROM (SELECT data.* FROM ")
        .push(&table)
        .push(" AS data");
    if !request.query.is_empty() {
        builder.push(" CROSS JOIN filter WHERE ");
        let mut conditions = builder.separated(" AND ");
        for field_name in request.query.keys() {
            conditions.push(format!(
                "data.{} = filter.{}",
                quote_identifier(field_name),
                quote_identifier(field_name)
            ));
        }
    }
    builder
        .push(" ORDER BY data.")
        .push(quote_identifier(&order_by))
        .push(if ascending { " ASC" } else { " DESC" })
        .push(", data.id ASC LIMIT ")
        .push_bind(limit)
        .push(" OFFSET ")
        .push_bind(offset)
        .push(") AS result");

    let rows = builder
        .build_query_scalar::<Json<Value>>()
        .fetch_all(pool)
        .await
        .map_err(database_error)?;
    Ok(rows.into_iter().map(|row| row.0).collect())
}

pub async fn insert_record(
    pool: &PgPool,
    definition: &ModelDefinition,
    data: Map<String, Value>,
) -> Result<Value, (u8, String)> {
    validate_record_values(definition, &data, true)?;

    let table = format!("cmdb_data.{}", quote_identifier(&definition.table_name));
    let mut builder = QueryBuilder::<Postgres>::new("");
    if data.is_empty() {
        builder
            .push("WITH inserted AS (INSERT INTO ")
            .push(&table)
            .push(" DEFAULT VALUES RETURNING *) ");
    } else {
        builder.push("WITH input AS (SELECT * FROM jsonb_to_record(");
        builder.push_bind(Json(Value::Object(data.clone())));
        builder.push(") AS input (");
        push_record_types(&mut builder, definition, &data);
        builder.push(")), inserted AS (INSERT INTO ");
        builder.push(&table).push(" (");
        push_record_names(&mut builder, &data, None);
        builder.push(") SELECT ");
        push_record_names(&mut builder, &data, None);
        builder.push(" FROM input RETURNING *) ");
    }
    builder.push("SELECT row_to_json(inserted)::jsonb FROM inserted");

    builder
        .build_query_scalar::<Json<Value>>()
        .fetch_one(pool)
        .await
        .map(|row| row.0)
        .map_err(database_error)
}

pub async fn update_record(
    pool: &PgPool,
    definition: &ModelDefinition,
    mut data: Map<String, Value>,
) -> Result<Value, (u8, String)> {
    let id = data
        .get("id")
        .and_then(Value::as_i64)
        .filter(|id| *id > 0)
        .ok_or_else(|| bad_request("Update requires a positive integer `id`"))?;
    data.remove("id");
    if data.is_empty() {
        return Err(bad_request("Update requires at least one mutable field"));
    }
    validate_record_values(definition, &data, false)?;

    let table = format!("cmdb_data.{}", quote_identifier(&definition.table_name));
    let mut builder =
        QueryBuilder::<Postgres>::new("WITH input AS (SELECT * FROM jsonb_to_record(");
    builder.push_bind(Json(Value::Object(data.clone())));
    builder.push(") AS input (");
    push_record_types(&mut builder, definition, &data);
    builder.push(")), updated AS (UPDATE ");
    builder.push(&table).push(" AS data SET ");
    let mut assignments = builder.separated(", ");
    for field_name in data.keys() {
        assignments.push(format!(
            "{} = input.{}",
            quote_identifier(field_name),
            quote_identifier(field_name)
        ));
    }
    builder.push(" FROM input WHERE data.id = ");
    builder.push_bind(id);
    builder.push(" RETURNING data.*) SELECT row_to_json(updated)::jsonb FROM updated");

    builder
        .build_query_scalar::<Json<Value>>()
        .fetch_optional(pool)
        .await
        .map_err(database_error)?
        .map(|row| row.0)
        .ok_or_else(|| bad_request(format!("Record id {id} was not found")))
}

pub async fn delete_record(
    pool: &PgPool,
    definition: &ModelDefinition,
    id: i64,
) -> Result<Value, (u8, String)> {
    if id <= 0 {
        return Err(bad_request("Delete requires a positive integer `id`"));
    }

    let table = format!("cmdb_data.{}", quote_identifier(&definition.table_name));
    let mut builder = QueryBuilder::<Postgres>::new("DELETE FROM ");
    builder
        .push(table)
        .push(" AS data WHERE data.id = ")
        .push_bind(id)
        .push(" RETURNING row_to_json(data)::jsonb");

    builder
        .build_query_scalar::<Json<Value>>()
        .fetch_optional(pool)
        .await
        .map_err(database_error)?
        .map(|row| row.0)
        .ok_or_else(|| bad_request(format!("Record id {id} was not found")))
}

fn validate_filters(
    definition: &ModelDefinition,
    filters: &Map<String, Value>,
) -> Result<(), (u8, String)> {
    for (field_name, value) in filters {
        if value.is_null() {
            return Err(bad_request(format!("Filter `{field_name}` cannot be null")));
        }
        if field_name == "id" {
            FieldType::Bigint
                .validate_value(field_name, value)
                .map_err(bad_request)?;
            continue;
        }
        let field = definition
            .field(field_name)
            .ok_or_else(|| bad_request(format!("Unknown filter field: {field_name}")))?;
        field
            .data_type
            .validate_value(field_name, value)
            .map_err(bad_request)?;
    }
    Ok(())
}

fn validate_record_values(
    definition: &ModelDefinition,
    data: &Map<String, Value>,
    creating: bool,
) -> Result<(), (u8, String)> {
    if creating && data.contains_key("id") {
        return Err(bad_request("The primary key `id` is read-only"));
    }
    for field_name in data.keys() {
        if definition.field(field_name).is_none() {
            return Err(bad_request(format!("Unknown field: {field_name}")));
        }
    }
    for field in &definition.fields {
        let value = data.get(&field.name);
        if creating && field.required && value.is_none_or(Value::is_null) {
            return Err(bad_request(format!(
                "Required field `{}` is missing or null",
                field.name
            )));
        }
        if field.required && value.is_some_and(Value::is_null) {
            return Err(bad_request(format!(
                "Required field `{}` cannot be null",
                field.name
            )));
        }
        if let Some(value) = value {
            field
                .data_type
                .validate_value(&field.name, value)
                .map_err(bad_request)?;
        }
    }
    Ok(())
}

fn push_filter_types(
    builder: &mut QueryBuilder<'_, Postgres>,
    definition: &ModelDefinition,
    filters: &Map<String, Value>,
) {
    let mut columns = builder.separated(", ");
    for field_name in filters.keys() {
        let sql_type = if field_name == "id" {
            FieldType::Bigint.as_sql()
        } else {
            definition
                .field(field_name)
                .map(|field| field.data_type.as_sql())
                .unwrap_or("TEXT")
        };
        columns.push(format!("{} {sql_type}", quote_identifier(field_name)));
    }
}

fn push_record_types(
    builder: &mut QueryBuilder<'_, Postgres>,
    definition: &ModelDefinition,
    data: &Map<String, Value>,
) {
    let mut columns = builder.separated(", ");
    for field_name in data.keys() {
        if let Some(field) = definition.field(field_name) {
            columns.push(format!(
                "{} {}",
                quote_identifier(field_name),
                field.data_type.as_sql()
            ));
        }
    }
}

fn push_record_names(
    builder: &mut QueryBuilder<'_, Postgres>,
    data: &Map<String, Value>,
    qualifier: Option<&str>,
) {
    let mut columns = builder.separated(", ");
    for field_name in data.keys() {
        let name = quote_identifier(field_name);
        columns.push(match qualifier {
            Some(qualifier) => format!("{qualifier}.{name}"),
            None => name,
        });
    }
}
