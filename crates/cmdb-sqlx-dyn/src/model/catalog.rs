use serde::Serialize;
use sqlx::{PgConnection, PgPool, Row, postgres::PgRow, types::Json};

use super::{
    definition::ModelDefinition,
    error::{bad_request, database_error},
};

const MODEL_SELECT: &str = r#"
SELECT
    m.id,
    m.table_name,
    m.status,
    m.active_definition,
    m.active_version,
    m.created_at::text AS created_at,
    m.updated_at::text AS updated_at,
    (
        SELECT d.id
        FROM cmdb_meta.dynamic_migration_table d
        WHERE d.model_id = m.id AND d.status = 'pending'
        ORDER BY d.id DESC
        LIMIT 1
    ) AS pending_migration_id
FROM cmdb_meta.dynamic_model_table m
"#;

#[derive(Debug, Clone, Serialize)]
pub struct CatalogModel {
    pub id: i64,
    pub table_name: String,
    pub status: String,
    pub active_definition: Option<ModelDefinition>,
    pub active_version: i64,
    pub pending_migration_id: Option<i64>,
    pub created_at: String,
    pub updated_at: String,
}

pub async fn insert_model(
    conn: &mut PgConnection,
    definition: &ModelDefinition,
) -> Result<i64, (u8, String)> {
    sqlx::query_scalar(
        "INSERT INTO cmdb_meta.dynamic_model_table (table_name, status) VALUES ($1, 'draft') RETURNING id",
    )
    .bind(&definition.table_name)
    .fetch_one(conn)
    .await
    .map_err(database_error)
}

pub async fn list_models(pool: &PgPool) -> Result<Vec<CatalogModel>, (u8, String)> {
    let rows = sqlx::query(&format!("{MODEL_SELECT} ORDER BY m.table_name"))
        .fetch_all(pool)
        .await
        .map_err(database_error)?;
    rows.iter().map(model_from_row).collect()
}

pub async fn get_model_by_name(
    pool: &PgPool,
    table_name: &str,
) -> Result<Option<CatalogModel>, (u8, String)> {
    let row = sqlx::query(&format!("{MODEL_SELECT} WHERE m.table_name = $1"))
        .bind(table_name)
        .fetch_optional(pool)
        .await
        .map_err(database_error)?;
    row.as_ref().map(model_from_row).transpose()
}

pub async fn get_model_by_name_for_update(
    conn: &mut PgConnection,
    table_name: &str,
) -> Result<Option<CatalogModel>, (u8, String)> {
    let row = sqlx::query(&format!(
        "{MODEL_SELECT} WHERE m.table_name = $1 FOR UPDATE OF m"
    ))
    .bind(table_name)
    .fetch_optional(conn)
    .await
    .map_err(database_error)?;
    row.as_ref().map(model_from_row).transpose()
}

pub async fn get_model_by_id_for_update(
    conn: &mut PgConnection,
    model_id: i64,
) -> Result<Option<CatalogModel>, (u8, String)> {
    let row = sqlx::query(&format!("{MODEL_SELECT} WHERE m.id = $1 FOR UPDATE OF m"))
        .bind(model_id)
        .fetch_optional(conn)
        .await
        .map_err(database_error)?;
    row.as_ref().map(model_from_row).transpose()
}

pub async fn has_open_migration(
    conn: &mut PgConnection,
    model_id: i64,
) -> Result<bool, (u8, String)> {
    sqlx::query_scalar(
        "SELECT EXISTS (SELECT 1 FROM cmdb_meta.dynamic_migration_table WHERE model_id = $1 AND status IN ('pending', 'failed'))",
    )
    .bind(model_id)
    .fetch_one(conn)
    .await
    .map_err(database_error)
}

pub async fn activate_model(
    conn: &mut PgConnection,
    model_id: i64,
    definition: &ModelDefinition,
    version: i64,
) -> Result<(), (u8, String)> {
    let affected = sqlx::query(
        "UPDATE cmdb_meta.dynamic_model_table SET status = 'active', active_definition = $2, active_version = $3, updated_at = now() WHERE id = $1",
    )
    .bind(model_id)
    .bind(Json(definition))
    .bind(version)
    .execute(conn)
    .await
    .map_err(database_error)?
    .rows_affected();

    if affected == 1 {
        Ok(())
    } else {
        Err(bad_request("The model no longer exists"))
    }
}

fn model_from_row(row: &PgRow) -> Result<CatalogModel, (u8, String)> {
    let active_definition = row
        .try_get::<Option<Json<ModelDefinition>>, _>("active_definition")
        .map_err(database_error)?
        .map(|definition| definition.0);

    Ok(CatalogModel {
        id: row.try_get("id").map_err(database_error)?,
        table_name: row.try_get("table_name").map_err(database_error)?,
        status: row.try_get("status").map_err(database_error)?,
        active_definition,
        active_version: row.try_get("active_version").map_err(database_error)?,
        pending_migration_id: row
            .try_get("pending_migration_id")
            .map_err(database_error)?,
        created_at: row.try_get("created_at").map_err(database_error)?,
        updated_at: row.try_get("updated_at").map_err(database_error)?,
    })
}
