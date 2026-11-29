use actix_cors::Cors;
use actix_web::dev::Service;
use actix_web::web;
use actix_web::{App, HttpServer, http};
use futures::FutureExt;
use log::info;
use sqlx::postgres::PgPoolOptions;

use share_lib::data_structure::MailManOk;
use share_lib::middleware::user_auth::{UserAuth, UserAuthConfig};
use share_lib::{log_info, logger};

use config::server;

mod api;
mod config;
mod model;
mod service;

#[actix_rt::main]
async fn main() -> std::io::Result<()> {
    match server::GLOBAL_CONFIG.write().unwrap().reload() {
        Ok(_) => {
            MailManOk::new(200, "config load DONE", None::<&str>);
        }
        Err(e) => {
            panic!("config load error! {e:?}");
        }
    }

    logger::init_logger(
        &server::GLOBAL_CONFIG.read().unwrap().log_path,
        &server::GLOBAL_CONFIG.read().unwrap().log_level,
    );

    log_info!("DB Pool init");
    let db_str = server::GLOBAL_CONFIG.read().unwrap().db_str.clone();
    let pool = PgPoolOptions::new()
        .connect_lazy(&db_str)
        .expect("Failed to create pool.");

    log_info!("Server config loading");
    let allowed_origin_list = server::GLOBAL_CONFIG
        .read()
        .unwrap()
        .allowed_origin_list
        .clone();
    let allowed_methods: Vec<http::Method> = server::GLOBAL_CONFIG
        .read()
        .unwrap()
        .allowed_methods
        .iter()
        .map(|method| {
            method
                .parse()
                .expect("invalid HTTP method in server_config:allowed_methods")
        })
        .collect();
    let allowed_headers: Vec<http::header::HeaderName> = server::GLOBAL_CONFIG
        .read()
        .unwrap()
        .allowed_headers
        .iter()
        .map(|header| {
            http::header::HeaderName::from_bytes(header.as_bytes())
                .expect("invalid header name in server_config:allowed_headers")
        })
        .collect();
    let app_url = format!(
        "{}:{}",
        &*server::GLOBAL_CONFIG.read().unwrap().listen_addr,
        &server::GLOBAL_CONFIG.read().unwrap().listen_port
    );
    let workers = server::GLOBAL_CONFIG.read().unwrap().workers as usize;

    log_info!("HTTP start");
    HttpServer::new(move || {
        App::new()
            .wrap(
                Cors::default()
                    .allowed_origin_fn({
                        let value = allowed_origin_list.clone();
                        move |origin, _req_head| {
                            value.iter().any(|allowed_origin| origin == allowed_origin)
                        }
                    })
                    .send_wildcard()
                    .allowed_methods(allowed_methods.clone())
                    .allowed_headers(allowed_headers.clone())
                    .max_age(3600),
            )
            .app_data(web::Data::new(pool.clone()))
            .wrap(actix_web::middleware::Logger::default())
            .wrap(UserAuth::new({
                let config = server::GLOBAL_CONFIG.read().unwrap();
                UserAuthConfig {
                    #[cfg(not(feature = "individual"))]
                    master_addr: config.master_addr.clone(),
                    #[cfg(not(feature = "individual"))]
                    master_port: config.master_port,
                    #[cfg(not(feature = "individual"))]
                    subsys_name: config.register_name.clone(),
                    subsys_uuid: config.subsys_uuid.clone(),
                    authenticate_bypass: config.authenticate_bypass.clone(),
                }
            }))
            .wrap_fn(|req, srv| srv.call(req).map(|res| res))
            .configure(config::app::config_services)
    })
    .workers(workers)
    .bind(&app_url)?
    .run()
    .await
}
