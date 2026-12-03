# cmdb-sqlx-dyn

使用 Actix Web、SQLx 和 PostgreSQL 的动态 CMDB 子系统。支持受控动态模型、显式运行时 migration，以及对已激活模型的通用 CRUD；不开放任意 SQL，也不会在启动时自动执行 migration。

## 分层结构

调用方向固定为：

```text
config/app.rs 路由 → api → service → model 或 share-lib
```

- `main.rs` 负责配置、日志、SQLx `PgPool` 和 Actix Web 启动链。
- `api/` 只提取 HTTP 输入并映射 service 响应。
- `service/` 负责业务编排、事务和 MailMan 错误转换。
- `model/` 独占 SQLx 查询，不使用 Diesel，也不生成 `schema.rs`。
- `model/definition.rs` 校验模型并生成受控 DDL；`catalog.rs` 管理模型元数据；`migration.rs` 管理运行时 migration；`record.rs` 构造动态 DML。

## 固定 migration

元数据位于 `cmdb_meta`，动态业务表统一位于 `cmdb_data`。首次部署时，从本 crate 目录使用匹配 SQLx 0.8.6 的 `sqlx-cli` 手工执行：

```sh
DATABASE_URL='postgres://postgres:password@localhost:5432/cmdb_sqlx_dyn?sslmode=disable' \
  sqlx migrate run --source migrations
```

固定 migration 使用 SQLx reversible migration 的 `*.up.sql` / `*.down.sql` 文件对。`sqlx migrate revert` 会删除元数据以及 `cmdb_data` 下的全部动态表，只能在确认数据可丢弃时手工执行。

服务启动、配置热重载均不会自动执行固定 migration 或运行时 migration。数据库账号只需拥有 `cmdb_meta`、`cmdb_data` 所需权限，不应使用 PostgreSQL superuser。

## 动态模型

MVP 支持 `text`、`integer`、`bigint`、`double_precision`、`boolean`、`jsonb`、`uuid`、`timestamptz` 类型。表名和字段名使用 snake_case，表名必须以 `_table` 结尾。每张表自动包含 BIGINT 自增主键 `id`，输入记录不能自行指定或修改它。

创建模型只会写入定义并生成 `pending` migration，不会立即建表：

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

响应包含 `migration_id`、`up_sql` 和 `down_sql`。确认预览后显式执行：

```http
POST /api/migration/1/apply
```

apply 成功后才可访问该模型的数据。DDL、模型激活版本和 migration 状态在同一事务内提交，并通过 PostgreSQL advisory lock 串行化。失败时事务回滚，migration 标记为 `failed`；查看失败原因并排除问题后，可以对同一个 ID 再次调用 apply。存在 `pending` 或 `failed` migration 时，不能为同一模型创建另一份变更。

模型变更目前只允许追加 nullable 字段，请求必须携带包含原有字段和新字段的完整定义：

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

随后对响应中的新 migration ID 调用 apply。删表、删列、字段改名、类型修改、必填化、任意默认值 SQL 和自动 rollback 均不在本期范围内；down SQL 仅用于审计和后续人工恢复。

## 模型与 migration 接口

- `GET /api/model`：列出模型、激活版本和待执行 migration。
- `POST /api/model`：创建 `draft` 模型及建表 migration。
- `GET /api/model/{table}`：查询模型定义及 migration 历史。
- `POST /api/model/{table}/migration`：创建 additive 变更。
- `GET /api/migration?table=asset_table&status=pending`：按模型或状态查询历史。
- `GET /api/migration/{id}`：查看定义快照、up/down SQL、状态和失败原因。
- `POST /api/migration/{id}/apply`：执行或重试 migration。

## 动态 CRUD

以下接口沿用 Diesel 版的四个路径，仅允许访问已激活且已注册的模型。未知字段、错误类型和非法标识符返回 400，不会静默丢弃。

查询支持等值过滤、分页和单字段排序。`limit` 默认 100、最大 1000，`offset` 默认 0，`order_by` 默认 `id`，`order` 可选 `asc`/`desc`：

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

新增记录：

```http
POST /api/table/new
Content-Type: application/json

{
  "table": "asset_table",
  "new": {"name": "server-a", "amount": 2, "tags": ["prod"]}
}
```

按 ID 更新一行，`id` 不会被作为普通字段更新：

```http
POST /api/table/update
Content-Type: application/json

{
  "table": "asset_table",
  "update": {"id": 1, "amount": 3}
}
```

按 ID 删除一行：

```http
POST /api/table/delete
Content-Type: application/json

{
  "table": "asset_table",
  "delete": {"id": 1}
}
```

动态 SQL 的标识符只能来自经过校验的模型元数据，记录值和过滤值全部使用 SQLx 参数绑定。CRUD 无法访问元数据 schema、其他 schema 或未注册表。MVP 不提供复杂条件、关联查询、聚合、批量写或任意 SQL 执行。

## 系统接口

- `GET|POST /api/hey`：存活探针，模板白名单按 `/api/hey` 前缀放行。
- `GET /api/hey/db`：数据库就绪探针，同样被上述前缀白名单覆盖；成功返回 200，PostgreSQL 不可用时返回通用 503。
- `POST /api/reload`：重载 `cmdb_sqlx_dyn.toml`，需要鉴权。
- `POST /api/manage/refresh_master`：刷新 watchman 注册，`individual` 构建不包含此接口。
- `GET /api/manage/register_help`：生成 watchman 注册输入，`individual` 构建不包含此接口，需要鉴权。

## 配置与鉴权

服务监听 **9006** 端口，以 `cmdb-sqlx-dyn` 为名注册到 watchman。启动前将 `cmdb_sqlx_dyn.template.toml` 复制为进程工作目录下的 `cmdb_sqlx_dyn.toml` 并修改配置。SQLx 连接池采用延迟连接，模板显式使用 `sslmode=disable`。

默认模式使用 watchman Bearer 回源鉴权；应在 watchman 为 `/api/model`、`/api/migration`、`/api/table` 配置资源权限。路径参数会逐级回退到父路径匹配。当前 `/api/table/query` 是 POST，因此在现有 RBAC 规则下需要读写权限。`individual` 模式使用 `Authorization: uuid <subsys_uuid>`。

## 检查

本期不新增测试代码。提交前执行：

```sh
cargo check -p cmdb-sqlx-dyn
cargo check -p cmdb-sqlx-dyn --features individual
build/fmt_all_ws.sh -- --check
build/check_all_ws.sh
build/clippy_all_ws.sh
```

功能验收使用真实 PostgreSQL 和 HTTP 请求，依次覆盖模型创建、显式 apply、CRUD、additive 变更、失败回滚/重试、鉴权和注入防护。
