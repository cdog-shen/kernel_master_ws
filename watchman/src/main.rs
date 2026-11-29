// #![allow(unused_must_use)]

// std import
use log::info;
// rt import
use actix_cors::Cors;
use actix_web::dev::Service;
use actix_web::web;
use actix_web::{App, HttpServer, http};
use futures::FutureExt;
// db utils import
use diesel::PgConnection;
use diesel::r2d2::ConnectionManager;

// share-lib import
use share_lib::data_structure::MailManOk;
use share_lib::{log_info, logger};

// local import
use config::server;

// local modules
mod api;
mod config;
mod infra;
mod middleware;
mod model;
mod service;

#[actix_rt::main]
async fn main() -> std::io::Result<()> {
    // workspace 聚合多个 TLS provider 时 rustls 无法自动选择，启动时固定使用 ring。
    rustls::crypto::ring::default_provider()
        .install_default()
        .expect("Failed to install rustls ring crypto provider");

    // reload config
    match server::GLOBAL_CONFIG.write().unwrap().reload() {
        Ok(_) => {
            MailManOk::new(200, "config load DONE", None::<&str>);
        }
        Err(e) => {
            panic!("config load error! {e:?}");
        }
    }

    // init logger
    logger::init_logger(
        &server::GLOBAL_CONFIG.read().unwrap().log_path,
        &server::GLOBAL_CONFIG.read().unwrap().log_level,
    );

    // init postgres connection pool
    log_info!("DB Pool init");
    let manager =
        ConnectionManager::<PgConnection>::new(&server::GLOBAL_CONFIG.read().unwrap().db_str);
    let pool = diesel::r2d2::Pool::builder()
        .build(manager)
        .expect("Failed to create pool.");

    // init some config
    log_info!("Server config loading");
    let allowed_origin_list = server::GLOBAL_CONFIG
        .read()
        .unwrap()
        .allowed_origin_list
        .clone();
    // CORS 方法/请求头白名单：启动期解析为强类型，非法配置直接 panic（配置错误应尽早暴露）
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
        &server::GLOBAL_CONFIG.read().unwrap().listen_addr,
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
            // wrap default logger
            .wrap(actix_web::middleware::Logger::default())
            .wrap_fn(|req, srv| srv.call(req).map(|res| res))
            .configure(config::app::config_services)
    })
    .workers(workers)
    .bind(&app_url)?
    .run()
    .await
}
