use serde_json::Value;

use share_lib::data_structure::{MailManErr, MailManOk};
#[cfg(not(feature = "individual"))]
use share_lib::infrastructure::master_registry;

use crate::config::server;

pub fn reload_config() -> Result<MailManOk<'static, Value>, MailManErr<'static, String>> {
    match server::GLOBAL_CONFIG.write().unwrap().reload() {
        Ok(_) => Ok(MailManOk::new(200, "config load DONE", None)),
        Err(err) => Err(err),
    }
}

#[cfg(not(feature = "individual"))]
pub fn refresh_master() -> Result<MailManOk<'static, Value>, MailManErr<'static, String>> {
    let (base_url, register_name, subsys_uuid) = {
        let config = server::GLOBAL_CONFIG.read().unwrap();
        (
            format!("http://{}:{}/api", config.master_addr, config.master_port),
            config.register_name.clone(),
            config.subsys_uuid.clone(),
        )
    };

    match master_registry::refresh_master_registration(&base_url, &register_name, &subsys_uuid) {
        Ok(res_data) => Ok(MailManOk::new(
            200,
            "Master refreshed",
            Some(Value::String(res_data)),
        )),
        Err(err) => Err(err),
    }
}

#[cfg(not(feature = "individual"))]
pub fn register_help() -> Result<MailManOk<'static, Value>, MailManErr<'static, String>> {
    let (register_name, listen_addr, listen_port, subsys_uuid) = {
        let config = server::GLOBAL_CONFIG.read().unwrap();
        (
            config.register_name.clone(),
            config.listen_addr.clone(),
            config.listen_port,
            config.subsys_uuid.clone(),
        )
    };

    let register_body = serde_json::json!({
        "subsys_name": register_name,
        "url": format!("http://{listen_addr}:{listen_port}"),
        "token": subsys_uuid,
        "is_enable": true,
        "relate_service_id": 0,
    });

    Ok(MailManOk::new(
        200,
        "Register help generated",
        Some(register_body),
    ))
}
