use actix_web::{HttpResponse, web};
use sqlx::PgPool;

use share_lib::err_mapping::MailManErrResponser;

use crate::{
    model::record::{
        DeleteRecordRequest, NewRecordRequest, TableQueryRequest, UpdateRecordRequest,
    },
    service::table_service,
};

pub async fn query_table(
    request: web::Json<TableQueryRequest>,
    pool: web::Data<PgPool>,
) -> Result<HttpResponse, MailManErrResponser> {
    match table_service::query_records(request.into_inner(), pool.get_ref()).await {
        Ok(data) => Ok(HttpResponse::Ok().json(data)),
        Err(err) => Err(MailManErrResponser::mapping_from_mme(err)),
    }
}

pub async fn new_table(
    request: web::Json<NewRecordRequest>,
    pool: web::Data<PgPool>,
) -> Result<HttpResponse, MailManErrResponser> {
    match table_service::insert_record(request.into_inner(), pool.get_ref()).await {
        Ok(data) => Ok(HttpResponse::Ok().json(data)),
        Err(err) => Err(MailManErrResponser::mapping_from_mme(err)),
    }
}

pub async fn update_table(
    request: web::Json<UpdateRecordRequest>,
    pool: web::Data<PgPool>,
) -> Result<HttpResponse, MailManErrResponser> {
    match table_service::update_record(request.into_inner(), pool.get_ref()).await {
        Ok(data) => Ok(HttpResponse::Ok().json(data)),
        Err(err) => Err(MailManErrResponser::mapping_from_mme(err)),
    }
}

pub async fn delete_table(
    request: web::Json<DeleteRecordRequest>,
    pool: web::Data<PgPool>,
) -> Result<HttpResponse, MailManErrResponser> {
    match table_service::delete_record(request.into_inner(), pool.get_ref()).await {
        Ok(data) => Ok(HttpResponse::Ok().json(data)),
        Err(err) => Err(MailManErrResponser::mapping_from_mme(err)),
    }
}
