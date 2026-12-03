use actix_web::{HttpResponse, web};
use sqlx::PgPool;

use share_lib::err_mapping::MailManErrResponser;

use crate::{model::definition::ModelDefinition, service::model_service};

pub async fn list_models(pool: web::Data<PgPool>) -> Result<HttpResponse, MailManErrResponser> {
    match model_service::list_models(pool.get_ref()).await {
        Ok(data) => Ok(HttpResponse::Ok().json(data)),
        Err(err) => Err(MailManErrResponser::mapping_from_mme(err)),
    }
}

pub async fn create_model(
    definition: web::Json<ModelDefinition>,
    pool: web::Data<PgPool>,
) -> Result<HttpResponse, MailManErrResponser> {
    match model_service::create_model(definition.into_inner(), pool.get_ref()).await {
        Ok(data) => Ok(HttpResponse::Ok().json(data)),
        Err(err) => Err(MailManErrResponser::mapping_from_mme(err)),
    }
}

pub async fn get_model(
    table_name: web::Path<String>,
    pool: web::Data<PgPool>,
) -> Result<HttpResponse, MailManErrResponser> {
    match model_service::get_model(table_name.into_inner(), pool.get_ref()).await {
        Ok(data) => Ok(HttpResponse::Ok().json(data)),
        Err(err) => Err(MailManErrResponser::mapping_from_mme(err)),
    }
}

pub async fn create_migration(
    table_name: web::Path<String>,
    definition: web::Json<ModelDefinition>,
    pool: web::Data<PgPool>,
) -> Result<HttpResponse, MailManErrResponser> {
    match model_service::create_migration(
        table_name.into_inner(),
        definition.into_inner(),
        pool.get_ref(),
    )
    .await
    {
        Ok(data) => Ok(HttpResponse::Ok().json(data)),
        Err(err) => Err(MailManErrResponser::mapping_from_mme(err)),
    }
}
