use actix_web::HttpResponse;

use share_lib::err_mapping::MailManErrResponser;

use crate::service::system_service;

pub async fn reload_config() -> Result<HttpResponse, MailManErrResponser> {
    match system_service::reload_config() {
        Ok(data) => Ok(HttpResponse::Ok().json(data)),
        Err(err) => Err(MailManErrResponser::mapping_from_mme(err)),
    }
}

#[cfg(not(feature = "individual"))]
pub async fn refresh_master() -> Result<HttpResponse, MailManErrResponser> {
    match system_service::refresh_master() {
        Ok(data) => Ok(HttpResponse::Ok().json(data)),
        Err(err) => Err(MailManErrResponser::mapping_from_mme(err)),
    }
}

#[cfg(not(feature = "individual"))]
pub async fn register_help() -> Result<HttpResponse, MailManErrResponser> {
    match system_service::register_help() {
        Ok(data) => Ok(HttpResponse::Ok().json(data)),
        Err(err) => Err(MailManErrResponser::mapping_from_mme(err)),
    }
}
