use serde_json::Value;
use sqlx::PgPool;

use share_lib::data_structure::{MailManErr, MailManOk};

use crate::model::{
    catalog,
    definition::{ModelDefinition, validate_table_name},
    error::bad_request,
    record::{self, DeleteRecordRequest, NewRecordRequest, TableQueryRequest, UpdateRecordRequest},
};

use super::map_model_error;

pub async fn query_records(
    request: TableQueryRequest,
    pool: &PgPool,
) -> Result<MailManOk<'static, Vec<Value>>, MailManErr<'static, String>> {
    let definition = active_definition(&request.table, pool).await?;
    let records = record::query_records(pool, &definition, request)
        .await
        .map_err(|error| map_model_error("Service: Query records", error))?;
    Ok(MailManOk::new(200, "Service: Query records", Some(records)))
}

pub async fn insert_record(
    request: NewRecordRequest,
    pool: &PgPool,
) -> Result<MailManOk<'static, Value>, MailManErr<'static, String>> {
    let definition = active_definition(&request.table, pool).await?;
    let record = record::insert_record(pool, &definition, request.new)
        .await
        .map_err(|error| map_model_error("Service: Insert record", error))?;
    Ok(MailManOk::new(200, "Service: Insert record", Some(record)))
}

pub async fn update_record(
    request: UpdateRecordRequest,
    pool: &PgPool,
) -> Result<MailManOk<'static, Value>, MailManErr<'static, String>> {
    let definition = active_definition(&request.table, pool).await?;
    let record = record::update_record(pool, &definition, request.update)
        .await
        .map_err(|error| map_model_error("Service: Update record", error))?;
    Ok(MailManOk::new(200, "Service: Update record", Some(record)))
}

pub async fn delete_record(
    request: DeleteRecordRequest,
    pool: &PgPool,
) -> Result<MailManOk<'static, Value>, MailManErr<'static, String>> {
    let definition = active_definition(&request.table, pool).await?;
    let record = record::delete_record(pool, &definition, request.delete.id)
        .await
        .map_err(|error| map_model_error("Service: Delete record", error))?;
    Ok(MailManOk::new(200, "Service: Delete record", Some(record)))
}

async fn active_definition(
    table_name: &str,
    pool: &PgPool,
) -> Result<ModelDefinition, MailManErr<'static, String>> {
    validate_table_name(table_name)
        .map_err(|error| map_model_error("Service: Resolve model", bad_request(error)))?;
    let model = catalog::get_model_by_name(pool, table_name)
        .await
        .map_err(|error| map_model_error("Service: Resolve model", error))?
        .ok_or_else(|| {
            map_model_error(
                "Service: Resolve model",
                bad_request(format!("Model `{table_name}` was not found")),
            )
        })?;
    if model.status != "active" {
        return Err(map_model_error(
            "Service: Resolve model",
            bad_request(format!("Model `{table_name}` is not active")),
        ));
    }
    model.active_definition.ok_or_else(|| {
        map_model_error(
            "Service: Resolve model",
            bad_request(format!("Model `{table_name}` has no active definition")),
        )
    })
}
