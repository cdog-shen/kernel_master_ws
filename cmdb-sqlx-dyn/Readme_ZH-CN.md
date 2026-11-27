# cmdb-sqlx-dyn

使用 Actix Web、SQLx 和 PostgreSQL 的实验性 CMDB 子系统。当前仅包含初始化骨架和最小分层健康检查链路，尚未实现动态模型、运行时 migration 和动态 CRUD。

## 分层结构

调用方向固定为：

```text
config/app.rs 路由 → api → service → model 或 share-lib
```

- `main.rs` 负责配置、日志、SQLx `PgPool` 和 Actix Web 启动链。
- `api/` 只提取 HTTP 输入并映射 service 响应。
- `service/` 负责业务编排和 MailMan 错误转换。
- `model/` 独占 SQLx 查询，不使用 Diesel，也不生成 `schema.rs`。

`GET /api/hey/db` 会经过 `health_service` 调用 `model::health::ping`，在运行时执行 `SELECT 1`，用于验证完整分层链路。

## 接口

- `GET|POST /api/hey`：公开存活探针。
- `GET /api/hey/db`：公开数据库就绪探针；成功返回 200，PostgreSQL 不可用时返回通用 503。
- `POST /api/reload`：重载 `cmdb_sqlx_dyn.toml`，需要鉴权。
- `POST /api/manage/refresh_master`：刷新 watchman 注册，`individual` 构建不包含此接口。
- `GET /api/manage/register_help`：生成 watchman 注册输入，`individual` 构建不包含此接口，需要鉴权。

## 配置

服务监听 **9006** 端口，以 `cmdb-sqlx-dyn` 为名注册到 watchman。启动前将 `cmdb_sqlx_dyn.template.toml` 复制为进程工作目录下的 `cmdb_sqlx_dyn.toml` 并修改配置。

SQLx 连接池采用延迟连接，静态存活探针不依赖 PostgreSQL。模板显式使用 `sslmode=disable`，初始化阶段不启用 TLS 后端。服务启动时不会自动执行 migration。

## 检查

```sh
cargo check -p cmdb-sqlx-dyn
cargo check -p cmdb-sqlx-dyn --features individual
```
