use serde_json::{Value, json};
use sqlx::PgPool;

use share_lib::data_structure::{MailManErr, MailManOk};

use crate::model::{
    catalog,
    definition::{ModelDefinition, validate_table_name},
    error::bad_request,
    migration,
};

use super::map_model_error;

pub async fn list_models(
    pool: &PgPool,
) -> Result<MailManOk<'static, Value>, MailManErr<'static, String>> {
    let models = catalog::list_models(pool)
        .await
        .map_err(|error| map_model_error("Service: List models", error))?;
    Ok(MailManOk::new(
        200,
        "Service: List models",
        Some(json!(models)),
    ))
}

pub async fn create_model(
    definition: ModelDefinition,
    pool: &PgPool,
) -> Result<MailManOk<'static, Value>, MailManErr<'static, String>> {
    definition
        .validate()
        .map_err(|error| map_model_error("Service: Create model", bad_request(error)))?;
    let (up_sql, down_sql) = definition.create_migration_sql();

    let mut tx = pool
        .begin()
        .await
        .map_err(|error| map_model_error("Service: Create model", super::database_error(error)))?;
    migration::acquire_migration_lock(&mut tx)
        .await
        .map_err(|error| map_model_error("Service: Create model", error))?;
    let model_id = catalog::insert_model(&mut tx, &definition)
        .await
        .map_err(|error| map_model_error("Service: Create model", error))?;
    let migration_id =
        migration::insert_migration(&mut tx, model_id, 1, &definition, &up_sql, &down_sql)
            .await
            .map_err(|error| map_model_error("Service: Create model", error))?;
    tx.commit()
        .await
        .map_err(|error| map_model_error("Service: Create model", super::database_error(error)))?;

    Ok(MailManOk::new(
        200,
        "Service: Create model",
        Some(json!({
            "model_id": model_id,
            "migration_id": migration_id,
            "version": 1,
            "status": "pending",
            "definition": definition,
            "up_sql": up_sql,
            "down_sql": down_sql,
        })),
    ))
}

pub async fn get_model(
    table_name: String,
    pool: &PgPool,
) -> Result<MailManOk<'static, Value>, MailManErr<'static, String>> {
    validate_table_name(&table_name)
        .map_err(|error| map_model_error("Service: Get model", bad_request(error)))?;
    let model = catalog::get_model_by_name(pool, &table_name)
        .await
        .map_err(|error| map_model_error("Service: Get model", error))?
        .ok_or_else(|| {
            map_model_error(
                "Service: Get model",
                bad_request(format!("Model `{table_name}` was not found")),
            )
        })?;
    let migrations = migration::list_migrations(pool, None, None, Some(model.id))
        .await
        .map_err(|error| map_model_error("Service: Get model", error))?;

    Ok(MailManOk::new(
        200,
        "Service: Get model",
        Some(json!({"model": model, "migrations": migrations})),
    ))
}

pub async fn create_migration(
    table_name: String,
    next_definition: ModelDefinition,
    pool: &PgPool,
) -> Result<MailManOk<'static, Value>, MailManErr<'static, String>> {
    validate_table_name(&table_name)
        .map_err(|error| map_model_error("Service: Change model", bad_request(error)))?;
    if table_name != next_definition.table_name {
        return Err(map_model_error(
            "Service: Change model",
            bad_request("Path table name must match the definition table name"),
        ));
    }
    next_definition
        .validate()
        .map_err(|error| map_model_error("Service: Change model", bad_request(error)))?;

    let mut tx = pool
        .begin()
        .await
        .map_err(|error| map_model_error("Service: Change model", super::database_error(error)))?;
    migration::acquire_migration_lock(&mut tx)
        .await
        .map_err(|error| map_model_error("Service: Change model", error))?;
    let model = catalog::get_model_by_name_for_update(&mut tx, &table_name)
        .await
        .map_err(|error| map_model_error("Service: Change model", error))?
        .ok_or_else(|| {
            map_model_error(
                "Service: Change model",
                bad_request(format!("Model `{table_name}` was not found")),
            )
        })?;
    let active_definition = model.active_definition.clone().ok_or_else(|| {
        map_model_error(
            "Service: Change model",
            bad_request("The initial migration must be applied before changing a model"),
        )
    })?;
    if catalog::has_open_migration(&mut tx, model.id)
        .await
        .map_err(|error| map_model_error("Service: Change model", error))?
    {
        return Err(map_model_error(
            "Service: Change model",
            bad_request(
                "Apply or retry the existing pending/failed migration before creating another one",
            ),
        ));
    }
    let (up_sql, down_sql) = active_definition
        .additive_migration_sql(&next_definition)
        .map_err(|error| map_model_error("Service: Change model", bad_request(error)))?;
    let version = model.active_version + 1;
    let migration_id = migration::insert_migration(
        &mut tx,
        model.id,
        version,
        &next_definition,
        &up_sql,
        &down_sql,
    )
    .await
    .map_err(|error| map_model_error("Service: Change model", error))?;
    tx.commit()
        .await
        .map_err(|error| map_model_error("Service: Change model", super::database_error(error)))?;

    Ok(MailManOk::new(
        200,
        "Service: Change model",
        Some(json!({
            "migration_id": migration_id,
            "version": version,
            "status": "pending",
            "definition": next_definition,
            "up_sql": up_sql,
            "down_sql": down_sql,
        })),
    ))
}
