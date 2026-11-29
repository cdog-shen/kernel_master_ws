use std::time::Duration;

use actix_web::rt::time::timeout;
use ldap3::{Ldap, LdapConnAsync, LdapConnSettings, Scope, SearchEntry};
use log::warn;
use share_lib::{data_structure::MailManErr, log_warn};

use crate::config::server::LdapConfig;

const LDAP_RC_NO_SUCH_OBJECT: u32 = 32;
const LDAP_RC_INVALID_CREDENTIALS: u32 = 49;

fn invalid_credentials() -> MailManErr<'static, String> {
    MailManErr::new(
        401,
        "Service: Login - LDAP",
        Some("invalid username or password".to_string()),
        1,
    )
}

fn unavailable() -> MailManErr<'static, String> {
    MailManErr::new(
        503,
        "Service: Login - LDAP",
        Some("LDAP authentication service unavailable".to_string()),
        1,
    )
}

fn operation_error(step: &str, error: impl std::fmt::Display) -> MailManErr<'static, String> {
    log_warn!("LDAP {step} failed: {error}");
    unavailable()
}

pub async fn authenticate(
    username: &str,
    password: &str,
    config: &LdapConfig,
) -> Result<(), MailManErr<'static, String>> {
    if !config.enabled {
        return Err(unavailable());
    }
    if username.is_empty() || password.is_empty() {
        return Err(invalid_credentials());
    }

    let settings = LdapConnSettings::new()
        .set_conn_timeout(Duration::from_secs(config.connect_timeout_secs))
        .set_starttls(config.starttls);

    timeout(
        Duration::from_secs(config.operation_timeout_secs),
        authenticate_with_connection(username, password, config, settings),
    )
    .await
    .map_err(|_| {
        log_warn!("LDAP authentication timed out");
        unavailable()
    })?
}

async fn authenticate_with_connection(
    username: &str,
    password: &str,
    config: &LdapConfig,
    settings: LdapConnSettings,
) -> Result<(), MailManErr<'static, String>> {
    let (connection, mut ldap) = LdapConnAsync::with_settings(settings, &config.url)
        .await
        .map_err(|e| operation_error("connection", e))?;
    let _connection_task = actix_rt::spawn(async move {
        if let Err(e) = connection.drive().await {
            log_warn!("LDAP connection driver failed: {e}");
        }
    });

    let result = authenticate_with_handle(username, password, config, &mut ldap).await;
    if let Err(e) = ldap.unbind().await {
        log_warn!("LDAP unbind failed: {e}");
    }
    result
}

async fn authenticate_with_handle(
    username: &str,
    password: &str,
    config: &LdapConfig,
    ldap: &mut Ldap,
) -> Result<(), MailManErr<'static, String>> {
    if !config.search_bind_dn.is_empty() {
        let result = ldap
            .simple_bind(&config.search_bind_dn, &config.search_bind_password)
            .await
            .map_err(|e| operation_error("search bind", e))?;
        if result.rc != 0 {
            log_warn!("LDAP search bind returned result code {}", result.rc);
            return Err(unavailable());
        }
    }

    let filter = config
        .user_filter
        .replace("{username}", &ldap3::ldap_escape(username));
    let (entries, _) = ldap
        .search(
            &config.search_base_dn,
            Scope::Subtree,
            &filter,
            Vec::<&str>::new(),
        )
        .await
        .map_err(|e| operation_error("user search", e))?
        .success()
        .map_err(|e| operation_error("user search result", e))?;
    if entries.len() != 1 {
        return Err(invalid_credentials());
    }

    let entry = match entries.into_iter().next() {
        Some(entry) => entry,
        None => return Err(invalid_credentials()),
    };
    let user_dn = SearchEntry::construct(entry).dn;
    let result = ldap
        .simple_bind(&user_dn, password)
        .await
        .map_err(|e| operation_error("user bind", e))?;

    match result.rc {
        0 => Ok(()),
        LDAP_RC_NO_SUCH_OBJECT | LDAP_RC_INVALID_CREDENTIALS => Err(invalid_credentials()),
        code => {
            log_warn!("LDAP user bind returned result code {code}");
            Err(unavailable())
        }
    }
}
