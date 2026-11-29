use actix_web::web;
use diesel::{
    PgConnection,
    r2d2::{ConnectionManager, Pool},
};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};

use share_lib::data_structure::{MailManErr, MailManOk};

use crate::{
    config::server::GLOBAL_CONFIG,
    infra::ldap,
    model::{access::*, group::*, service::*, user::*, user_token::*},
};

/// token Response json data
#[derive(Serialize, Deserialize)]
pub struct TokenBodyResponse {
    pub uid: u32,
    pub token: String,
    pub token_type: String,
}

fn request_error(key: &'static str, message: impl Into<String>) -> MailManErr<'static, String> {
    MailManErr::new(400, key, Some(message.into()), 1)
}

fn login_error() -> MailManErr<'static, String> {
    MailManErr::new(
        401,
        "Service: Login - Auth",
        Some("invalid username or password".to_string()),
        1,
    )
}

fn server_error(key: &'static str, error: impl std::fmt::Display) -> MailManErr<'static, String> {
    MailManErr::new(500, key, Some(error.to_string()), 1)
}

/// login api logic
///
/// 1. check user name and password
/// 2. generate token and json
/// 3. update user's last login time
/// 4. save token to DB
pub async fn login<'a>(
    user: UserInputStream,
    pool: &web::Data<Pool<ConnectionManager<PgConnection>>>,
) -> Result<MailManOk<'a, TokenBodyResponse>, MailManErr<'a, String>> {
    let user_name = match user.username.as_deref() {
        Some(name) if !name.is_empty() => name,
        _ => {
            return Err(request_error(
                "Service: Login - Auth",
                "Missing or empty `username` field.",
            ));
        }
    };
    let password = match user.passwd.as_deref() {
        Some(password) if !password.is_empty() => password,
        _ => {
            return Err(request_error(
                "Service: Login - Auth",
                "Missing or empty `passwd` field.",
            ));
        }
    };

    let login_user = {
        let mut conn = pool
            .get()
            .map_err(|e| server_error("Service: Login - DB pool", e))?;
        match UserModel::get_login_user_by_username(user_name, &mut conn) {
            Ok(user) => user,
            Err((1, _)) => return Err(login_error()),
            Err((_, message)) => {
                return Err(server_error("Service: Login - Auth", message));
            }
        }
    };

    match login_user.auth_source.as_str() {
        AUTH_SOURCE_DB => {
            if login_user.passwd != password {
                return Err(login_error());
            }
        }
        AUTH_SOURCE_LDAP => {
            let config = GLOBAL_CONFIG.read().unwrap().ldap.clone();
            ldap::authenticate(user_name, password, &config).await?;
        }
        source => {
            return Err(server_error(
                "Service: Login - Auth",
                format!("unsupported auth_source: {source}"),
            ));
        }
    }

    let token_obj = UserToken::new(&login_user.username);
    let jwt = token_obj
        .encode_token()
        .map_err(|e| server_error("Service: Login - JWT generate", e.1))?;
    let uid = u32::try_from(login_user.id)
        .map_err(|e| server_error("Service: Login - JWT generate", e))?;

    {
        let mut conn = pool
            .get()
            .map_err(|e| server_error("Service: Login - DB pool", e))?;
        UserModel::update_last_login(user_name, &mut conn)
            .map_err(|e| server_error("Service: Login - login time", e.1))?;
    }

    let token_update = {
        let mut conn = pool
            .get()
            .map_err(|e| server_error("Service: Login - DB pool", e))?;
        TokenModel::update_token(&token_obj, &mut conn)
    };
    match token_update {
        Ok(_) => {}
        Err((1, _)) => {
            let mut conn = pool
                .get()
                .map_err(|e| server_error("Service: Login - DB pool", e))?;
            TokenModel::new_token(&token_obj, &mut conn)
                .map_err(|e| server_error("Service: Login - Token save", e.1))?;
        }
        Err((_, message)) => {
            return Err(server_error("Service: Login - Token save", message));
        }
    }

    Ok(MailManOk::new(
        200,
        "Service: Login",
        Some(TokenBodyResponse {
            uid,
            token: jwt,
            token_type: "bearer".to_string(),
        }),
    ))
}

/// logout api logic
pub async fn logout<'a>(
    user_info: UserInputStream,
    pool: &web::Data<Pool<ConnectionManager<PgConnection>>>,
) -> Result<MailManOk<'a, String>, MailManErr<'_, String>> {
    match TokenModel::delete(&user_info.username.unwrap(), &mut pool.get().unwrap()) {
        Ok(msg) => Ok(MailManOk::new(200, "Service: Logout", Some(msg))),
        Err(msg) => match msg.0 {
            1 => Err(MailManErr::new(400, "Service: Logout", Some(msg.1), 1)),
            _ => Err(MailManErr::new(500, "Service: Logout", Some(msg.1), 1)),
        },
    }
}

/// signup api logic
pub async fn new_user<'a>(
    mut user_to_creat: UserInputStream,
    pool: &web::Data<Pool<ConnectionManager<PgConnection>>>,
) -> Result<MailManOk<'a, String>, MailManErr<'_, String>> {
    match user_to_creat.username.as_deref() {
        Some(name) if !name.is_empty() => {}
        _ => {
            return Err(request_error(
                "Service: Create user",
                "Missing or empty `username` field.",
            ));
        }
    }

    let auth_source = user_to_creat
        .auth_source
        .clone()
        .unwrap_or_else(|| AUTH_SOURCE_DB.to_string());
    match auth_source.as_str() {
        AUTH_SOURCE_DB => {
            if !user_to_creat
                .passwd
                .as_deref()
                .is_some_and(|password| !password.is_empty())
            {
                return Err(request_error(
                    "Service: Create user",
                    "DB users require a non-empty `passwd` field.",
                ));
            }
        }
        AUTH_SOURCE_LDAP => {
            if user_to_creat
                .passwd
                .as_deref()
                .is_some_and(|password| !password.is_empty())
            {
                return Err(request_error(
                    "Service: Create user",
                    "LDAP users must not store a local password.",
                ));
            }
            user_to_creat.passwd = Some(String::new());
        }
        _ => {
            return Err(request_error(
                "Service: Create user",
                "`auth_source` must be `db` or `ldap`.",
            ));
        }
    }

    user_to_creat.id = None;
    user_to_creat.auth_source = Some(auth_source);
    user_to_creat.is_enable.get_or_insert(false);
    user_to_creat.full_name.get_or_insert_with(String::new);
    user_to_creat
        .contact
        .get_or_insert_with(|| serde_json::json!({}));
    user_to_creat.last_login = Some(chrono::Local::now().naive_local());
    user_to_creat.update_time = Some(chrono::Local::now().naive_local());

    let mut conn = pool
        .get()
        .map_err(|e| server_error("Service: Create user - DB pool", e))?;
    match UserModel::new_user(&user_to_creat, &mut conn) {
        Ok(msg) => Ok(MailManOk::new(200, "Service: Create user", Some(msg))),
        Err(msg) => match msg.0 {
            1 => Err(MailManErr::new(400, "Service: Create user", Some(msg.1), 1)),
            _ => Err(MailManErr::new(500, "Service: Create user", Some(msg.1), 1)),
        },
    }
}

/// user_update api logic
pub async fn user_update<'a>(
    mut user_info: UserInputStream,
    pool: &web::Data<Pool<ConnectionManager<PgConnection>>>,
) -> Result<MailManOk<'a, String>, MailManErr<'_, String>> {
    let user_id = match user_info.id {
        Some(id) => id,
        None => {
            return Err(request_error("Service: Update user", "Missing `id` field."));
        }
    };
    let current_source = {
        let mut conn = pool
            .get()
            .map_err(|e| server_error("Service: Update user - DB pool", e))?;
        match UserModel::get_user_by_id(user_id, &mut conn) {
            Ok(user) => user
                .auth_source
                .unwrap_or_else(|| AUTH_SOURCE_DB.to_string()),
            Err(msg) => match msg.0 {
                1 => {
                    return Err(MailManErr::new(400, "Service: Update user", Some(msg.1), 1));
                }
                _ => {
                    return Err(MailManErr::new(500, "Service: Update user", Some(msg.1), 1));
                }
            },
        }
    };
    let target_source = user_info
        .auth_source
        .clone()
        .unwrap_or(current_source.clone());

    match target_source.as_str() {
        AUTH_SOURCE_DB => {
            if user_info.passwd.as_deref() == Some("") {
                return Err(request_error(
                    "Service: Update user",
                    "DB users require a non-empty `passwd` field.",
                ));
            }
            if current_source != AUTH_SOURCE_DB
                && !user_info
                    .passwd
                    .as_deref()
                    .is_some_and(|password| !password.is_empty())
            {
                return Err(request_error(
                    "Service: Update user",
                    "Switching to DB authentication requires a new non-empty password.",
                ));
            }
        }
        AUTH_SOURCE_LDAP => {
            if user_info
                .passwd
                .as_deref()
                .is_some_and(|password| !password.is_empty())
            {
                return Err(request_error(
                    "Service: Update user",
                    "LDAP users must not store a local password.",
                ));
            }
            user_info.passwd = Some(String::new());
        }
        _ => {
            return Err(request_error(
                "Service: Update user",
                "`auth_source` must be `db` or `ldap`.",
            ));
        }
    }
    user_info.auth_source = Some(target_source);

    let mut conn = pool
        .get()
        .map_err(|e| server_error("Service: Update user - DB pool", e))?;
    match UserModel::update_user_by_id(&user_info, &mut conn) {
        Ok(msg) => Ok(MailManOk::new(
            200,
            "Service: Update user",
            Some(format!("Line changed: {msg}")),
        )),
        Err(msg) => match msg.0 {
            1 => Err(MailManErr::new(400, "Service: Update user", Some(msg.1), 1)),
            _ => Err(MailManErr::new(500, "Service: Update user", Some(msg.1), 1)),
        },
    }
}

/// get all user info
pub async fn get_all<'a>(
    filter: Map<String, Value>,
    pool: &web::Data<Pool<ConnectionManager<PgConnection>>>,
) -> Result<MailManOk<'a, Vec<UserOutputStream>>, MailManErr<'a, String>> {
    match UserModel::get_user_info_with_filter(&filter, &mut pool.get().unwrap()) {
        Ok(msg) => Ok(MailManOk::new(200, "Service: All user", Some(msg))),
        Err(msg) => match msg.0 {
            1 => Err(MailManErr::new(400, "Service: All user", Some(msg.1), 1)),
            _ => Err(MailManErr::new(500, "Service: All user", Some(msg.1), 1)),
        },
    }
}

/// get user's all info
pub async fn get_me(
    id: i32,
    pool: &web::Data<Pool<ConnectionManager<PgConnection>>>,
) -> Result<serde_json::Value, MailManErr<'_, String>> {
    let user_basic_info = match UserModel::get_user_by_id(id, &mut pool.get().unwrap()) {
        Ok(ubi) => ubi,
        Err(msg) => match msg.0 {
            1 => {
                return Err(MailManErr::new(
                    400,
                    "Service: Me user - ubi",
                    Some(msg.1),
                    1,
                ));
            }
            _ => {
                return Err(MailManErr::new(
                    500,
                    "Service: Me user - ubi",
                    Some(msg.1),
                    1,
                ));
            }
        },
    };

    let user_group_info = match GroupModel::get_groups_by_uid(id, &mut pool.get().unwrap()) {
        Ok(ugi) => ugi,
        Err(msg) => match msg.0 {
            1 => {
                return Err(MailManErr::new(
                    400,
                    "Service: Me user - ugi",
                    Some(msg.1),
                    1,
                ));
            }
            _ => {
                return Err(MailManErr::new(
                    500,
                    "Service: Me user - ugi",
                    Some(msg.1),
                    1,
                ));
            }
        },
    };

    let user_access_info = match AccessModel::get_access_by_gids(
        &user_group_info.iter().map(|group| group.id).collect(),
        &mut pool.get().unwrap(),
    ) {
        Ok(uai) => uai,
        Err(msg) => match msg.0 {
            1 => {
                return Err(MailManErr::new(
                    400,
                    "Service: Me user - uai",
                    Some(msg.1),
                    1,
                ));
            }
            _ => {
                return Err(MailManErr::new(
                    500,
                    "Service: Me user - uai",
                    Some(msg.1),
                    1,
                ));
            }
        },
    };

    let user_service_info = match ServiceModel::get_services_by_id(
        &user_access_info
            .iter()
            .map(|access| access.service_id)
            .collect(),
        &mut pool.get().unwrap(),
    ) {
        Ok(usi) => usi,
        Err(msg) => match msg.0 {
            1 => {
                return Err(MailManErr::new(
                    400,
                    "Service: Me user - usi",
                    Some(msg.1),
                    1,
                ));
            }
            _ => {
                return Err(MailManErr::new(
                    500,
                    "Service: Me user - usi",
                    Some(msg.1),
                    1,
                ));
            }
        },
    };

    Ok(serde_json::json!({
        "code": 200,
        "key": "Service: Me user",
        "data": {
            "ubi": &user_basic_info,
            "ugi": &user_group_info,
            "uai": &user_access_info,
            "usi": &user_service_info,
        }
    }))
}
