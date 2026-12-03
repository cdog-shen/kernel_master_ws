use actix_web::{ResponseError, error::InternalError, web};
use log::info;
use share_lib::{data_structure::MailManErr, err_mapping::MailManErrResponser, log_info};

use crate::api::*;

pub fn config_services(cfg: &mut web::ServiceConfig) {
    cfg.app_data(web::JsonConfig::default().error_handler(|err, _req| {
        let response = MailManErrResponser::mapping_from_mme(MailManErr::new(
            400,
            "Bad Request",
            Some(format!("Invalid JSON request: {err}")),
            0,
        ));
        InternalError::from_response(err, response.error_response()).into()
    }));

    log_info!("Configuring routes...");
    cfg.service(
        web::scope("/api")
            .service(
                web::resource("/hey")
                    .route(web::get().to(hey_hi_hello::hey))
                    .route(web::post().to(hey_hi_hello::hey)),
            )
            .service(web::resource("/hey/db").route(web::get().to(hey_hi_hello::db_health)))
            .service(web::resource("/reload").route(web::post().to(system_manage::reload_config)))
            .service(
                web::resource("/model")
                    .route(web::get().to(model_manage::list_models))
                    .route(web::post().to(model_manage::create_model)),
            )
            .service(web::resource("/model/{table}").route(web::get().to(model_manage::get_model)))
            .service(
                web::resource("/model/{table}/migration")
                    .route(web::post().to(model_manage::create_migration)),
            )
            .service(
                web::resource("/migration").route(web::get().to(migration_manage::list_migrations)),
            )
            .service(
                web::resource("/migration/{id}")
                    .route(web::get().to(migration_manage::get_migration)),
            )
            .service(
                web::resource("/migration/{id}/apply")
                    .route(web::post().to(migration_manage::apply_migration)),
            )
            .service(web::resource("/table/query").route(web::post().to(table_manage::query_table)))
            .service(web::resource("/table/new").route(web::post().to(table_manage::new_table)))
            .service(
                web::resource("/table/update").route(web::post().to(table_manage::update_table)),
            )
            .service(
                web::resource("/table/delete").route(web::post().to(table_manage::delete_table)),
            ),
    );

    #[cfg(not(feature = "individual"))]
    cfg.service(
        web::scope("/api/manage")
            .service(
                web::resource("/refresh_master")
                    .route(web::post().to(system_manage::refresh_master)),
            )
            .service(
                web::resource("/register_help").route(web::get().to(system_manage::register_help)),
            ),
    );
}
