use actix_web::{HttpResponse, web};
use sqlx::PgPool;

use share_lib::err_mapping::MailManErrResponser;

use crate::service::health_service;

pub async fn hey() -> HttpResponse {
    HttpResponse::Ok().body(health_service::hey())
}

pub async fn db_health(pool: web::Data<PgPool>) -> Result<HttpResponse, MailManErrResponser> {
    match health_service::db_health(pool.get_ref()).await {
        Ok(data) => Ok(HttpResponse::Ok().json(data)),
        Err(err) => Err(MailManErrResponser::mapping_from_mme(err)),
    }
}
