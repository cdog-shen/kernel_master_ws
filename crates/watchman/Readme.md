# Watchman

Watchman is the IAM (Identity & Access Management) and orchestration service for C.L.A.S.P. (Composable Logic Automation with Scriptable Plugins).

It should be the **first** C.L.A.S.P. component to start.

## Authentication Model

- `user_table.auth_source` is either `db` or `ldap`; existing users default to `db`.
- Login remains `POST /api/auth/login` with only `username` and `passwd`. The local user record selects the authentication source, with no DB/LDAP fallback.
- LDAP users must be created, enabled, and assigned to local groups in advance. LDAP only verifies passwords; local `uid`, JWT, groups, and RBAC remain authoritative. LDAP profiles and groups are not synchronized automatically.
- LDAP authentication searches for exactly one user DN through a service account (or anonymous bind), then binds that DN with the user's password. Use `user_filter = "(uid={username})"` for OpenLDAP or `"(sAMAccountName={username})"` for Active Directory.
- An LDAP user's local `passwd` is an empty string; LDAP passwords are never stored. Omit `passwd` or send an empty string when creating the user. Switching back to `db` requires a new non-empty password.

Example request to create and enable an LDAP-backed local user:

```json
{
  "username": "ldapuser",
  "auth_source": "ldap",
  "full_name": "LDAP User",
  "contact": {},
  "is_enable": true
}
```

Invalid credentials and unknown/disabled users return 401. Missing LDAP configuration, connection failures, and timeouts return 503; LDAP outages do not prevent DB users from logging in.

Run database migrations explicitly with Diesel CLI. The service never runs them at startup:

```sh
DATABASE_URL="postgres://postgres:password@localhost:5432/watch_man" \
  diesel migration run --migration-dir crates/watchman/migrations
```

## Code Conventions

- All ORM-related operations must be placed in the corresponding module under the ***model*** directory.

    Input is mapped via `from map`; any missing fields are treated as `None`.

    Prefer using the `Info/Model` pair for input and output.  
    The `User` struct is the **only** exception because the `passwd` field must never be exposed.

    CRUD methods should only contain basic implementations.  
    When creating new methods, add field validation and default values as necessary.  
    These methods must accept `ref` parameters to avoid reuse difficulties in the **Service** layer.

- All interface handling logic belongs in the ***service*** directory.

    This layer contains the main business logic and accepts parameters **by value** (not `ref`).  
    It is responsible for calling logic in other modules.

- API-response–related logic goes into the corresponding API module under the ***api*** directory.

    All query endpoints must use `GET`, update endpoints `POST`, and delete endpoints `DELETE`.  
    This layer performs **no** business logic—only basic data processing—so the **Service** layer receives clean data.

## APIs

All endpoints are prefixed with `/api`.

### /hey

| Resource | Supported Methods | Purpose                            | Notes              |
| :------: | :---------------: | :--------------------------------- | :----------------- |
|    /     |   `POST`/`GET`    | Returns the raw string `hi hello!` | Service health API |

### /reload

| Resource | Supported Methods | Purpose            | Notes                                   |
| :------: | :---------------: | :----------------- | :-------------------------------------- |
|    /     |      `POST`       | Reloads all config | Hot-reloads dynamic configuration files; requires authentication |

### /auth

| Resource | Supported Methods | Purpose                      | Notes                                                         |
| :------: | :---------------: | :--------------------------- | :------------------------------------------------------------ |
| /me/{id} |       `GET`       | Retrieve a single user       | Returns full user profile                                     |
|  /login  |      `POST`       | Login with username/password |                                                               |
| /logout  |      `POST`       | Logout                       |                                                               |
| /verify  |      `POST`       | Origin auth for subsystems   | Bearer user JWT; body carries subsys name/uuid + target path/method |

### /user

| Resource | Supported Methods | Purpose                 | Notes |
| :------: | :---------------: | :---------------------- | :---- |
|    /     |       `GET`       | Retrieve all users      |       |
|    /     |      `POST`       | Register a new user     |       |
|    /     |      `PATCH`      | Update user information |       |

### /group

| Resource | Supported Methods | Purpose         | Notes |
| :------: | :---------------: | :-------------- | :---- |
|    /     |       `GET`       | List all groups |       |
|    /     |      `POST`       | Create a group  |       |
|    /     |      `PATCH`      | Update a group  |       |
|    /     |     `DELETE`      | Delete a group  |       |

### /service

| Resource | Supported Methods | Purpose           | Notes                                     |
| :------: | :---------------: | :---------------- | :---------------------------------------- |
|    /     |       `GET`       | List all services |                                           |
|    /     |      `POST`       | Create a service  |                                           |
|    /     |      `PATCH`      | Update a service  |                                           |
|    /     |     `DELETE`      | Delete a service  | Also disables any associated access rules |

### /access

| Resource | Supported Methods | Purpose          | Notes |
| :------: | :---------------: | :--------------- | :---- |
|    /     |       `GET`       | List all access  |       |
|    /     |      `POST`       | Create an access |       |
|    /     |      `PATCH`      | Update an access |       |
|    /     |     `DELETE`      | Delete an access |       |

### /subsystem

| Resource | Supported Methods | Purpose             | Notes                                                             |
| :------: | :---------------: | :------------------ | :---------------------------------------------------------------- |
|    /     |       `GET`       | List all subsystems |                                                                   |
|    /     |      `POST`       | Create a subsystem  | Also creates the bound service                                    |
|    /     |      `PATCH`      | Update a subsystem  |                                                                   |
|    /     |     `DELETE`      | Delete a subsystem  | Also disables related access rules and deletes any bound services |

### /subsystem_call

|     Resource      | Supported Methods | Purpose                             | Notes                                                                                   |
| :---------------: | :---------------: | :---------------------------------- | :-------------------------------------------------------------------------------------- |
| /{subsystem_name} |      `POST`       | Invoke a subsystem service via JSON | If the subsystem does not return JSON, the response is wrapped as `{"data":"any data"}` |

## Database Schema

- **users**

    |  id   | username | password | enabled | display_name |       contact_info        |       created_at        |       last_login        | auth_source |
    | :---: | :------: | :------: | :-----: | :----------: | :-----------------------: | :---------------------: | :---------------------: | :---------: |
    | uint  | varchar  | varchar  | tinyint |   varchar    |           JSON            |        datetime         |        datetime         |  db / ldap  |
    |   0   | testuser | 00000000 |    1    |     test     | {"email":"test@test.com"} | 2024-10-25 00:00:00.000 | 2024-11-11 09:15:26.978 |     db      |

- **tokens**

    | username |         token         |         expires_at         |
    | :------: | :-------------------: | :------------------------: |
    | varchar  |        varchar        | datetime / UNIX_TIME_STAMP |
    |   test   | ahsodhajkshdkanshdjka |  2024-10-25 00:00:00.000   |

- **groups**

    |  id   | name    | enabled | user_ids  |       updated_at        |
    | :---: | :------ | :-----: | :-------: | :---------------------: |
    |  int  | varchar | tinyint |   JSON    |        datetime         |
    |   0   | dev     |    0    | [1,2,3,4] | 2024-10-25 00:00:00.000 |

- **services**

    |  id   | name    | endpoint      | enabled |       updated_at        |
    | :---: | :------ | :------------ | :-----: | :---------------------: |
    |  int  | varchar | varchar       | tinyint |        datetime         |
    |   0   | CMDB    | /an/api/route |    0    | 2024-10-25 00:00:00.000 |

- **access_rules**

    |  id   | service_id | access_id | group_access | enabled |       updated_at        |
    | :---: | :--------: | :-------: | :----------: | :-----: | :---------------------: |
    |  int  |    int     |    int    |   tinyint    | tinyint |        datetime         |
    |   0   |     0      |     0     |    accINT    |    0    | 2024-10-25 00:00:00.000 |

- **subsystems**

    |  id   | uuid    | name    | url                           | enabled |       updated_at        | related_service |
    | :---: | :------ | :------ | :---------------------------- | :-----: | :---------------------: | :-------------: |
    |  int  | varchar | varchar | http://127.0.0.1:8000/api/hey | tinyint |        datetime         |       int       |
    |   0   | XXXXXXX | unnamed | http://127.0.0.1:8000/api/hey |    0    | 2024-10-25 00:00:00.000 |        0        |

## Deployment & Dependencies

- **Key Generation**

    Before starting the service, generate a random key for JWT signing (optional; the system will auto-generate one if absent).

    ```sh
    openssl rand -hex 32 > key/jwt_secret.key
    ```

- **System Libraries**

    - openssl
    - libpq

- **Required Services**

    - PostgreSQL
    - LDAP directory (optional; required only for users with `auth_source = "ldap"`)

### Configuration File

Create `watchman.toml` in the project root:

```toml
# Server configuration
[server_config]
# Logging
log_path = "log/watchman.log"
log_level = "DEBUG"
clear_log = true
# Server params
listen_addr = "0.0.0.0"
listen_port = 8000
workers = 2
# CORS
allowed_origin_list = [
    "http://localhost:3000",
    "http://127.0.0.1:3000"
]
# JWT secret
secret_key_path = "key/jwt_secret.key"
# Auth & permit bypass lists
authenticate_bypass = [
    "/api/hey",
    "/webhook",
    "/api/auth/login",
    "/api/auth/signup",
    "/api/subsystem_control/all_subsystem",
    "/api/subsystem_control/update_subsystem",
]
permit_bypass = [
    "/api/hey",
    "/webhook",
    "/api/auth/me",
    "/api/auth/login",
    "/api/auth/signup",
    # /api/auth/verify skips the permission check itself (JWT still required):
    # the real permission decision targets the path in the request body
    "/api/auth/verify",
    "/api/subsystem_control/all_subsystem",
    "/api/subsystem_control/update_subsystem",
]

# Database
[db_config]
db_str = "postgres://postgres:password@localhost:5432/watch_man"

# Optional; defaults to enabled = false when omitted
[ldap_config]
enabled = false
url = "ldaps://ldap.example.com:636"
starttls = false
search_base_dn = "ou=people,dc=example,dc=com"
user_filter = "(uid={username})"
search_bind_dn = "cn=readonly,dc=example,dc=com"
search_bind_password = ""
connect_timeout_secs = 3
operation_timeout_secs = 5
```

Use `ldaps://`, or `ldap://` with `starttls = true`, in production and keep certificate verification enabled. Add private CAs to the runtime trust store. An empty `search_bind_dn` selects anonymous search. Plain `ldap://` is intended only for loopback testing.

# Q & A

- **Q:** Under high load, RPC calls to subsystems occasionally hang.

  **A:** Simply increase the number of worker threads; this will **not** raise overall CPU load.