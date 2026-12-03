pub const UNKNOWN_ERROR_CODE: u8 = 0;
pub const BAD_REQUEST_CODE: u8 = 1;

pub fn bad_request(message: impl Into<String>) -> (u8, String) {
    (BAD_REQUEST_CODE, message.into())
}

pub fn database_error(error: sqlx::Error) -> (u8, String) {
    let is_client_error = error
        .as_database_error()
        .and_then(|database_error| database_error.code())
        .is_some_and(|code| code.starts_with("22") || code.starts_with("23"));

    if is_client_error {
        bad_request(error.to_string())
    } else {
        (UNKNOWN_ERROR_CODE, error.to_string())
    }
}
