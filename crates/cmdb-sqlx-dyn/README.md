# cmdb-sqlx-dyn

A dynamic CMDB subsystem using Actix Web, SQLx, and PostgreSQL. It provides controlled dynamic models, explicit runtime migrations, and generic CRUD for activated models. It neither accepts arbitrary SQL nor runs migrations automatically at startup.

## Layering

Calls flow in one direction:

```text
config/app.rs routes → api → service → model or share-lib
```

- `main.rs` loads configuration, initializes logging and the SQLx `PgPool`, and starts Actix Web.
- `api/` extracts HTTP inputs and maps service results.
- `service/` owns orchestration, transactions, and MailMan error conversion.
- `model/` owns all SQLx queries. It does not use Diesel or a generated `schema.rs`.
- `model/definition.rs` validates definitions and generates controlled DDL; `catalog.rs` manages model metadata; `migration.rs` manages runtime migrations; `record.rs` builds dynamic DML.

## Fixed migrations

Metadata lives in `cmdb_meta`; all dynamic business tables live in `cmdb_data`. For initial deployment, run the fixed migrations manually from this crate directory with `sqlx-cli` matching SQLx 0.8.6:

```sh
DATABASE_URL='postgres://postgres:password@localhost:5432/cmdb_sqlx_dyn?sslmode=disable' \
  sqlx migrate run --source migrations
```

Fixed migrations use SQLx reversible `*.up.sql` / `*.down.sql` file pairs. `sqlx migrate revert` deletes the metadata and every dynamic table under `cmdb_data`; run it manually only when that data is disposable.

Neither service startup nor configuration reload runs fixed or runtime migrations automatically. The database account should be restricted to the required `cmdb_meta` and `cmdb_data` permissions rather than a PostgreSQL superuser.

## Dynamic models

The MVP supports `text`, `integer`, `bigint`, `double_precision`, `boolean`, `jsonb`, `uuid`, and `timestamptz`. Table and field names use snake_case, and table names must end in `_table`. Every table receives an auto-incrementing BIGINT primary key named `id`; record input cannot set or modify it.

Creating a model stores its definition and a `pending` migration without creating the physical table:

```http
POST /api/model
Content-Type: application/json

{
  "table": "asset_table",
  "fields": [
    {"name": "name", "type": "text", "required": true},
    {"name": "amount", "type": "integer"},
    {"name": "tags", "type": "jsonb"}
  ]
}
```

The response contains `migration_id`, `up_sql`, and `down_sql`. Review the preview and apply it explicitly:

```http
POST /api/migration/1/apply
```

Records become accessible only after a successful apply. DDL, model activation, and migration state commit in one transaction, serialized by a PostgreSQL advisory lock. A failure rolls back the transaction and marks the migration `failed`; after inspecting and resolving the cause, retry apply with the same ID. A model with a `pending` or `failed` migration cannot create another change.

Model changes currently support only appending nullable fields. Submit the complete definition, including all original fields and the new fields:

```http
POST /api/model/asset_table/migration
Content-Type: application/json

{
  "table": "asset_table",
  "fields": [
    {"name": "name", "type": "text", "required": true},
    {"name": "amount", "type": "integer"},
    {"name": "tags", "type": "jsonb"},
    {"name": "comment", "type": "text"}
  ]
}
```

Apply the new migration ID returned by this request. Table/column deletion, renames, type changes, nullability tightening, arbitrary default SQL, and automatic rollback are outside this MVP. Down SQL is stored for audit and later manual recovery only.

## Model and migration endpoints

- `GET /api/model`: list models, active versions, and pending migrations.
- `POST /api/model`: create a `draft` model and its create-table migration.
- `GET /api/model/{table}`: return the model definition and migration history.
- `POST /api/model/{table}/migration`: create an additive change.
- `GET /api/migration?table=asset_table&status=pending`: filter migration history.
- `GET /api/migration/{id}`: inspect the definition snapshot, up/down SQL, status, and failure reason.
- `POST /api/migration/{id}/apply`: apply or retry a migration.

## Dynamic CRUD

These endpoints preserve the four Diesel-version paths and only accept activated, registered models. Unknown fields, incompatible types, and invalid identifiers return 400 instead of being silently discarded.

Queries support equality filters, pagination, and single-field sorting. `limit` defaults to 100 and is capped at 1000, `offset` defaults to 0, `order_by` defaults to `id`, and `order` accepts `asc` or `desc`:

```http
POST /api/table/query
Content-Type: application/json

{
  "table": "asset_table",
  "query": {"name": "server-a"},
  "limit": 100,
  "offset": 0,
  "order_by": "id",
  "order": "asc"
}
```

Insert a record:

```http
POST /api/table/new
Content-Type: application/json

{
  "table": "asset_table",
  "new": {"name": "server-a", "amount": 2, "tags": ["prod"]}
}
```

Update one record by ID; `id` itself is not a mutable field:

```http
POST /api/table/update
Content-Type: application/json

{
  "table": "asset_table",
  "update": {"id": 1, "amount": 3}
}
```

Delete one record by ID:

```http
POST /api/table/delete
Content-Type: application/json

{
  "table": "asset_table",
  "delete": {"id": 1}
}
```

Dynamic SQL identifiers come only from validated model metadata, while record and filter values are always SQLx bind parameters. CRUD cannot access metadata, other schemas, or unregistered tables. Complex predicates, joins, aggregation, bulk writes, and arbitrary SQL execution are outside the MVP.

## System endpoints

- `GET|POST /api/hey`: liveness probe, allowed by the template's `/api/hey` prefix bypass.
- `GET /api/hey/db`: database readiness probe, covered by the same prefix bypass; returns 200 on success and a generic 503 when PostgreSQL is unavailable.
- `POST /api/reload`: reload `cmdb_sqlx_dyn.toml`; requires authentication.
- `POST /api/manage/refresh_master`: refresh watchman registration; excluded from `individual` builds.
- `GET /api/manage/register_help`: return watchman registration input; excluded from `individual` builds and requires authentication.

## Configuration and authentication

The service listens on port **9006** and registers with watchman as `cmdb-sqlx-dyn`. Copy `cmdb_sqlx_dyn.template.toml` to `cmdb_sqlx_dyn.toml` in the process working directory and adjust it. The SQLx pool connects lazily, and the template explicitly uses `sslmode=disable`.

Default builds use watchman Bearer verification. Configure resources for `/api/model`, `/api/migration`, and `/api/table`; paths with parameters fall back to their parent prefixes. `/api/table/query` is currently POST, so existing RBAC rules require read-write permission for it. `individual` builds accept `Authorization: uuid <subsys_uuid>`.

## Checks

No test code is added in this stage. Before submitting, run:

```sh
cargo check -p cmdb-sqlx-dyn
cargo check -p cmdb-sqlx-dyn --features individual
build/fmt_all_ws.sh -- --check
build/check_all_ws.sh
build/clippy_all_ws.sh
```

Functional acceptance uses real PostgreSQL and HTTP requests covering model creation, explicit apply, CRUD, additive changes, rollback/retry, authentication, and injection resistance.
