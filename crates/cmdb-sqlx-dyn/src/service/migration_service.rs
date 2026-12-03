use serde_json::{Value, json};
use sqlx::PgPool;

use share_lib::data_structure::{MailManErr, MailManOk};

use crate::model::{
    catalog,
    definition::validate_table_name,
    error::{UNKNOWN_ERROR_CODE, bad_request},
    migration::{self, RuntimeMigration},
};

use super::map_model_error;

pub async fn list_migrations(
    table_name: Option<String>,
    status: Option<String>,
    pool: &PgPool,
) -> Result<MailManOk<'static, Value>, MailManErr<'static, String>> {
    if let Some(table_name) = &table_name {
        validate_table_name(table_name)
            .map_err(|error| map_model_error("Service: List migrations", bad_request(error)))?;
    }
    if let Some(status) = &status {
        migration::validate_status(status)
            .map_err(|error| map_model_error("Service: List migrations", error))?;
    }
    let migrations =
        migration::list_migrations(pool, table_name.as_deref(), status.as_deref(), None)
            .await
            .map_err(|error| map_model_error("Service: List migrations", error))?;
    Ok(MailManOk::new(
        200,
        "Service: List migrations",
        Some(json!(migrations)),
    ))
}

pub async fn get_migration(
    migration_id: i64,
    pool: &PgPool,
) -> Result<MailManOk<'static, Value>, MailManErr<'static, String>> {
    let migration = migration::get_migration(pool, migration_id)
        .await
        .map_err(|error| map_model_error("Service: Get migration", error))?
        .ok_or_else(|| {
            map_model_error(
                "Service: Get migration",
                bad_request(format!("Migration id {migration_id} was not found")),
            )
        })?;
    Ok(MailManOk::new(
        200,
        "Service: Get migration",
        Some(json!(migration)),
    ))
}

pub async fn apply_migration(
    migration_id: i64,
    pool: &PgPool,
) -> Result<MailManOk<'static, Value>, MailManErr<'static, String>> {
    if migration_id <= 0 {
        return Err(map_model_error(
            "Service: Apply migration",
            bad_request("Migration id must be positive"),
        ));
    }

    match apply_in_transaction(migration_id, pool).await {
        Ok(migration) => Ok(MailManOk::new(
            200,
            "Service: Apply migration",
            Some(json!(migration)),
        )),
        Err(error) => {
            if let Err(mark_error) = migration::mark_failed(pool, migration_id, &error.1).await {
                return Err(map_model_error(
                    "Service: Apply migration",
                    (
                        UNKNOWN_ERROR_CODE,
                        format!(
                            "{}; additionally failed to record migration failure: {mark_error}",
                            error.1
                        ),
                    ),
                ));
            }
            Err(map_model_error("Service: Apply migration", error))
        }
    }
}

async fn apply_in_transaction(
    migration_id: i64,
    pool: &PgPool,
) -> Result<RuntimeMigration, (u8, String)> {
    let mut tx = pool.begin().await.map_err(super::database_error)?;
    migration::acquire_migration_lock(&mut tx).await?;
    let runtime_migration = migration::get_migration_for_update(&mut tx, migration_id)
        .await?
        .ok_or_else(|| bad_request(format!("Migration id {migration_id} was not found")))?;
    if !matches!(runtime_migration.status.as_str(), "pending" | "failed") {
        return Err(bad_request(format!(
            "Migration id {migration_id} has already been applied"
        )));
    }
    runtime_migration
        .definition_snapshot
        .validate()
        .map_err(bad_request)?;

    let model = catalog::get_model_by_id_for_update(&mut tx, runtime_migration.model_id)
        .await?
        .ok_or_else(|| bad_request("The migration's model no longer exists"))?;
    if runtime_migration.version != model.active_version + 1 {
        return Err(bad_request(format!(
            "Migration version {} does not follow active model version {}",
            runtime_migration.version, model.active_version
        )));
    }
    if runtime_migration.version == 1 {
        if model.status != "draft" || model.active_definition.is_some() {
            return Err(bad_request("The initial model state is no longer valid"));
        }
    } else if model.status != "active" || model.active_definition.is_none() {
        return Err(bad_request("The model is not active"));
    }

    migration::execute_up(&mut tx, &runtime_migration.up_sql).await?;
    catalog::activate_model(
        &mut tx,
        model.id,
        &runtime_migration.definition_snapshot,
        runtime_migration.version,
    )
    .await?;
    migration::mark_applied(&mut tx, migration_id).await?;
    tx.commit().await.map_err(super::database_error)?;

    migration::get_migration(pool, migration_id).await?.ok_or((
        UNKNOWN_ERROR_CODE,
        "Applied migration could not be read back".to_string(),
    ))
}
