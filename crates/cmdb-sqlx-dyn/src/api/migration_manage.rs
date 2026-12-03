use actix_web::{HttpResponse, web};
use serde::Deserialize;
use sqlx::PgPool;

use share_lib::err_mapping::MailManErrResponser;

use crate::service::migration_service;

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct MigrationListQuery {
    pub table: Option<String>,
    pub status: Option<String>,
}

pub async fn list_migrations(
    query: web::Query<MigrationListQuery>,
    pool: web::Data<PgPool>,
) -> Result<HttpResponse, MailManErrResponser> {
    match migration_service::list_migrations(
        query.table.clone(),
        query.status.clone(),
        pool.get_ref(),
    )
    .await
    {
        Ok(data) => Ok(HttpResponse::Ok().json(data)),
        Err(err) => Err(MailManErrResponser::mapping_from_mme(err)),
    }
}

pub async fn get_migration(
    migration_id: web::Path<i64>,
    pool: web::Data<PgPool>,
) -> Result<HttpResponse, MailManErrResponser> {
    match migration_service::get_migration(migration_id.into_inner(), pool.get_ref()).await {
        Ok(data) => Ok(HttpResponse::Ok().json(data)),
        Err(err) => Err(MailManErrResponser::mapping_from_mme(err)),
    }
}

pub async fn apply_migration(
    migration_id: web::Path<i64>,
    pool: web::Data<PgPool>,
) -> Result<HttpResponse, MailManErrResponser> {
    match migration_service::apply_migration(migration_id.into_inner(), pool.get_ref()).await {
        Ok(data) => Ok(HttpResponse::Ok().json(data)),
        Err(err) => Err(MailManErrResponser::mapping_from_mme(err)),
    }
}
