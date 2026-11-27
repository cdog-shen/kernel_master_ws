use log::error;
use serde_json::Value;
use sqlx::PgPool;

use share_lib::data_structure::{MailManErr, MailManOk};
use share_lib::log_error;

use crate::model::health;

pub fn hey() -> &'static str {
    "hi hello! -from CMDB SQLx Dyn"
}

pub async fn db_health(
    pool: &PgPool,
) -> Result<MailManOk<'static, Value>, MailManErr<'static, String>> {
    match health::ping(pool).await {
        Ok(1) => Ok(MailManOk::new(
            200,
            "Service: Database health",
            Some(Value::String("Database available".to_string())),
        )),
        Ok(value) => {
            log_error!("Database health check returned unexpected value: {value}");
            Err(database_unavailable())
        }
        Err(err) => {
            log_error!("Database health check failed: {err}");
            Err(database_unavailable())
        }
    }
}

fn database_unavailable() -> MailManErr<'static, String> {
    MailManErr::new(
        503,
        "Service: Database health",
        Some("Database unavailable".to_string()),
        1,
    )
}
