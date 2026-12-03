use serde::Serialize;
use sqlx::{PgConnection, PgPool, Postgres, QueryBuilder, Row, postgres::PgRow, types::Json};

use super::{
    definition::ModelDefinition,
    error::{bad_request, database_error},
};

const MIGRATION_ADVISORY_LOCK_KEY: i64 = 1_827_321_601;
const MIGRATION_SELECT: &str = r#"
SELECT
    d.id,
    d.model_id,
    m.table_name,
    d.version,
    d.definition_snapshot,
    d.up_sql,
    d.down_sql,
    d.status,
    d.last_error,
    d.created_at::text AS created_at,
    d.updated_at::text AS updated_at,
    d.applied_at::text AS applied_at
FROM cmdb_meta.dynamic_migration_table d
JOIN cmdb_meta.dynamic_model_table m ON m.id = d.model_id
"#;

#[derive(Debug, Clone, Serialize)]
pub struct RuntimeMigration {
    pub id: i64,
    pub model_id: i64,
    pub table_name: String,
    pub version: i64,
    pub definition_snapshot: ModelDefinition,
    pub up_sql: String,
    pub down_sql: String,
    pub status: String,
    pub last_error: Option<String>,
    pub created_at: String,
    pub updated_at: String,
    pub applied_at: Option<String>,
}

pub async fn acquire_migration_lock(conn: &mut PgConnection) -> Result<(), (u8, String)> {
    sqlx::query("SELECT pg_advisory_xact_lock($1)")
        .bind(MIGRATION_ADVISORY_LOCK_KEY)
        .execute(conn)
        .await
        .map_err(database_error)?;
    Ok(())
}

pub async fn insert_migration(
    conn: &mut PgConnection,
    model_id: i64,
    version: i64,
    definition: &ModelDefinition,
    up_sql: &str,
    down_sql: &str,
) -> Result<i64, (u8, String)> {
    sqlx::query_scalar(
        "INSERT INTO cmdb_meta.dynamic_migration_table (model_id, version, definition_snapshot, up_sql, down_sql, status) VALUES ($1, $2, $3, $4, $5, 'pending') RETURNING id",
    )
    .bind(model_id)
    .bind(version)
    .bind(Json(definition))
    .bind(up_sql)
    .bind(down_sql)
    .fetch_one(conn)
    .await
    .map_err(database_error)
}

pub async fn list_migrations(
    pool: &PgPool,
    table_name: Option<&str>,
    status: Option<&str>,
    model_id: Option<i64>,
) -> Result<Vec<RuntimeMigration>, (u8, String)> {
    let mut builder = QueryBuilder::<Postgres>::new(MIGRATION_SELECT);
    let mut has_condition = false;
    if let Some(table_name) = table_name {
        builder.push(" WHERE m.table_name = ").push_bind(table_name);
        has_condition = true;
    }
    if let Some(status) = status {
        builder
            .push(if has_condition { " AND " } else { " WHERE " })
            .push("d.status = ")
            .push_bind(status);
        has_condition = true;
    }
    if let Some(model_id) = model_id {
        builder
            .push(if has_condition { " AND " } else { " WHERE " })
            .push("d.model_id = ")
            .push_bind(model_id);
    }
    builder.push(" ORDER BY d.id DESC LIMIT 1000");

    let rows = builder
        .build()
        .fetch_all(pool)
        .await
        .map_err(database_error)?;
    rows.iter().map(migration_from_row).collect()
}

pub async fn get_migration(
    pool: &PgPool,
    migration_id: i64,
) -> Result<Option<RuntimeMigration>, (u8, String)> {
    let row = sqlx::query(&format!("{MIGRATION_SELECT} WHERE d.id = $1"))
        .bind(migration_id)
        .fetch_optional(pool)
        .await
        .map_err(database_error)?;
    row.as_ref().map(migration_from_row).transpose()
}

pub async fn get_migration_for_update(
    conn: &mut PgConnection,
    migration_id: i64,
) -> Result<Option<RuntimeMigration>, (u8, String)> {
    let row = sqlx::query(&format!(
        "{MIGRATION_SELECT} WHERE d.id = $1 FOR UPDATE OF d"
    ))
    .bind(migration_id)
    .fetch_optional(conn)
    .await
    .map_err(database_error)?;
    row.as_ref().map(migration_from_row).transpose()
}

pub async fn execute_up(conn: &mut PgConnection, sql: &str) -> Result<(), (u8, String)> {
    sqlx::raw_sql(sql)
        .execute(conn)
        .await
        .map_err(database_error)?;
    Ok(())
}

pub async fn mark_applied(conn: &mut PgConnection, migration_id: i64) -> Result<(), (u8, String)> {
    sqlx::query(
        "UPDATE cmdb_meta.dynamic_migration_table SET status = 'applied', last_error = NULL, applied_at = now(), updated_at = now() WHERE id = $1 AND status IN ('pending', 'failed')",
    )
    .bind(migration_id)
    .execute(conn)
    .await
    .map_err(database_error)?;
    Ok(())
}

pub async fn mark_failed(pool: &PgPool, migration_id: i64, message: &str) -> Result<(), String> {
    sqlx::query(
        "UPDATE cmdb_meta.dynamic_migration_table SET status = 'failed', last_error = $2, updated_at = now() WHERE id = $1 AND status IN ('pending', 'failed')",
    )
    .bind(migration_id)
    .bind(message)
    .execute(pool)
    .await
    .map(|_| ())
    .map_err(|error| error.to_string())
}

pub fn validate_status(status: &str) -> Result<(), (u8, String)> {
    if matches!(status, "pending" | "applied" | "failed") {
        Ok(())
    } else {
        Err(bad_request(
            "Migration status must be pending, applied, or failed",
        ))
    }
}

fn migration_from_row(row: &PgRow) -> Result<RuntimeMigration, (u8, String)> {
    Ok(RuntimeMigration {
        id: row.try_get("id").map_err(database_error)?,
        model_id: row.try_get("model_id").map_err(database_error)?,
        table_name: row.try_get("table_name").map_err(database_error)?,
        version: row.try_get("version").map_err(database_error)?,
        definition_snapshot: row
            .try_get::<Json<ModelDefinition>, _>("definition_snapshot")
            .map_err(database_error)?
            .0,
        up_sql: row.try_get("up_sql").map_err(database_error)?,
        down_sql: row.try_get("down_sql").map_err(database_error)?,
        status: row.try_get("status").map_err(database_error)?,
        last_error: row.try_get("last_error").map_err(database_error)?,
        created_at: row.try_get("created_at").map_err(database_error)?,
        updated_at: row.try_get("updated_at").map_err(database_error)?,
        applied_at: row.try_get("applied_at").map_err(database_error)?,
    })
}
