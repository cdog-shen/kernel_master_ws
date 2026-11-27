use actix_web::web;
use log::info;
use share_lib::log_info;

use crate::api::*;

#[rustfmt::skip]
pub fn config_services(cfg: &mut web::ServiceConfig) {
    log_info!("Configuring routes...");
    cfg.service(
        web::scope("/api")
            .service(web::resource("/hey")
                .route(web::get().to(hey_hi_hello::hey))
                .route(web::post().to(hey_hi_hello::hey)))
            .service(web::resource("/hey/db").route(web::get().to(hey_hi_hello::db_health)))
            .service(web::resource("/reload").route(web::post().to(system_manage::reload_config))),
    );

    #[cfg(not(feature = "individual"))]
    cfg.service(web::scope("/api/manage")
        .service(web::resource("/refresh_master").route(web::post().to(system_manage::refresh_master)))
        .service(web::resource("/register_help").route(web::get().to(system_manage::register_help))));
}
