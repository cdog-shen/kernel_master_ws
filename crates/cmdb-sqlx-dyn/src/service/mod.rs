use share_lib::data_structure::MailManErr;

use crate::model::error::BAD_REQUEST_CODE;

pub mod health_service;
pub mod migration_service;
pub mod model_service;
pub mod system_service;
pub mod table_service;

fn map_model_error(key: &'static str, error: (u8, String)) -> MailManErr<'static, String> {
    if error.0 == BAD_REQUEST_CODE {
        MailManErr::new(400, key, Some(error.1), 0)
    } else {
        MailManErr::new(500, key, Some(error.1), 1)
    }
}

fn database_error(error: sqlx::Error) -> (u8, String) {
    crate::model::error::database_error(error)
}
