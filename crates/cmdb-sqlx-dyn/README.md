# cmdb-sqlx-dyn

Experimental CMDB subsystem using Actix Web, SQLx, and PostgreSQL. This crate currently contains only the initialization skeleton and a minimal layered health-check path; dynamic models, runtime migrations, and dynamic CRUD are not implemented.

## Layering

Calls flow in one direction:

```text
config/app.rs routes → api → service → model or share-lib
```

- `main.rs` loads configuration, initializes logging and the SQLx `PgPool`, and starts Actix Web.
- `api/` extracts HTTP inputs and maps service results to responses.
- `service/` orchestrates operations and translates errors into the MailMan model.
- `model/` owns all SQLx queries. It does not use Diesel or a generated `schema.rs`.

`GET /api/hey/db` exercises the complete path through `health_service` to `model::health::ping`, which executes `SELECT 1` at runtime.

## Endpoints

- `GET|POST /api/hey`: public liveness probe.
- `GET /api/hey/db`: public database readiness probe; returns 200 on success and a generic 503 when PostgreSQL is unavailable.
- `POST /api/reload`: reloads `cmdb_sqlx_dyn.toml`; requires authentication.
- `POST /api/manage/refresh_master`: refreshes watchman registration; excluded from `individual` builds.
- `GET /api/manage/register_help`: returns watchman registration input; excluded from `individual` builds and requires authentication.

## Configuration

The service listens on port **9006** and registers with watchman as `cmdb-sqlx-dyn`. Copy `cmdb_sqlx_dyn.template.toml` to `cmdb_sqlx_dyn.toml` in the process working directory and adjust it before startup.

The SQLx pool is created lazily, so the static liveness probe does not require PostgreSQL. The template uses `sslmode=disable`; no TLS backend is enabled in this initialization stage. Migrations are never run automatically at startup.

## Checks

```sh
cargo check -p cmdb-sqlx-dyn
cargo check -p cmdb-sqlx-dyn --features individual
```
