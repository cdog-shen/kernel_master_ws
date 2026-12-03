# 项目骨架规范

## 目的

本规范定义 C.L.A.S.P. 的 `crates/` 目录中各微服务 crate 的标准目录骨架与固定组件，保证新成员（人或 AI）在任意 crate 中都能快速定位代码。`watchman` 是骨架最完整的参考实现，新 crate 必须以它为模板复制骨架。本文同时记录各 crate 的合法变体与当前现状同规约的差距。

## 标准 crate 五层骨架

每个 HTTP 服务 crate 的 `src/` 必须按以下层次组织（以 `crates/watchman/src/` 为准）：

```
src/
├── main.rs              # 启动链
├── config/              # 配置层：mod.rs / app.rs / server.rs
├── api/                 # HTTP handler 层
├── service/             # 业务逻辑层
├── model/               # 数据访问层（Diesel 含 schema.rs；SQLx 无 schema.rs）
└── middleware/          # auth_middleware.rs（仅 watchman；子系统统一用 share-lib 鉴权中间件，无本地文件）
```

各层调用方向必须是单向的：`api` → `service` → `model`。禁止 handler 直接访问 Diesel 或 SQLx，禁止 model 反向依赖 api/service。

### main.rs 启动链

`main()` 的启动顺序是固定的，必须依次执行：加载配置 → `init_logger` → 建数据库连接池（Diesel r2d2 或 SQLx PgPool）→ 启动 `HttpServer`。参考 `crates/watchman/src/main.rs`：

```rust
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
let manager =
    ConnectionManager::<PgConnection>::new(&server::GLOBAL_CONFIG.read().unwrap().db_str);
let pool = diesel::r2d2::Pool::builder()
    .build(manager)
    .expect("Failed to create pool.");
```

路由挂载统一走 `.configure(config::app::config_services)`（见 `crates/watchman/src/main.rs:95`），禁止在 `main.rs` 里直接散落注册路由。

### config/ 三个文件

- `config/mod.rs`：只做 `pub mod app; pub mod server;`。
- `config/app.rs`：集中注册全部路由，入口函数签名固定为 `pub fn config_services(cfg: &mut web::ServiceConfig)`。所有资源挂在 `web::scope("/api")` 下，需要鉴权的资源链式 `.wrap(JwtAuth).wrap(PermissionCheck)`。参考 `crates/watchman/src/config/app.rs:8`。
- `config/server.rs`：定义 `AllConfigs` 结构体、`reload()` 方法、`CONFIG_FILE_HANDLE` 与 `GLOBAL_CONFIG` 两个 once_cell 静态单例：

```rust
// crates/watchman/src/config/server.rs
pub static CONFIG_FILE_HANDLE: Lazy<Mutex<File>> = Lazy::new(|| {
    let path = std::env::current_dir()
        .expect("Unable to get workspace path")
        .join("watchman.toml");
    let file = File::open(&path).expect("Unable to open config file");
    Mutex::new(file)
});

pub static GLOBAL_CONFIG: Lazy<RwLock<AllConfigs>> = Lazy::new(|| RwLock::new(AllConfigs::new()));
```

配置解析必须走 `share_lib::cfg_reader::read_config`，禁止各 crate 自实现 TOML 解析。

### api/ handler 层

每个资源一个文件（如 `account_manage.rs`、`group_manage.rs`），`api/mod.rs` 统一 `pub mod` 导出。handler 只做参数解析与响应组装，业务逻辑必须下沉到 `service/`。

### service/ 业务逻辑层

与 api 一一对应（`account_manage.rs` → `account_service.rs`）。函数返回 `Result<MailManOk<...>, MailManErr<...>>`，由 handler 侧转成 HTTP 响应。参考 `crates/watchman/src/service/account_service.rs` 的 `login()`。

**透传型编排层也是合法形态。** 编排层不必总包含多步编排：当某个 service 只做一次 model 调用、随后把 model 错误码翻译成 `MailManErr` 并包装统一返回时（如 `cmdb-diesel-orm` 按子系统组织的 18 个同构透传 service），它同样履行了编排层的核心职责——model 错误码 → MailMan 体系的翻译与统一返回包装，并为未来真正的编排逻辑预留挂点。此类透传 service 应保留，不得因"看起来空心"而被删除或内联回 handler。

### model/ 数据访问层

Diesel crate 中每张表对应一个文件，内部固定三个结构体 + 查询/更新 `impl` 块，参考 `crates/watchman/src/model/user.rs`：

- `XxxModel`：`Queryable, Selectable, Insertable`，字段与表列一一对应；
- `XxxInputStream`：全 `Option` 字段，附加 `AsChangeset`，承接请求输入与更新；
- `XxxOutputStream`：全 `Option` 字段，只含可对外输出的列（剔除 `passwd` 等敏感字段）。

Diesel 表定义集中在 `model/schema.rs`（diesel CLI 生成），禁止手写。SQLx crate 不生成该文件，SQL 与查询执行同样只能位于 `model/`；service 可以传递连接池并负责 MailMan 错误翻译，但不得直接写 SQL。

### 数据库迁移（决策）

迁移文件放在各 crate 的 `migrations/` 目录。Diesel crate 的固定迁移按目录同时提供 `up.sql` 与 `down.sql`，一律使用 diesel CLI 手工执行（`diesel migration run`）；SQLx crate 的固定迁移使用 SQLx reversible migration 的 `*.up.sql` / `*.down.sql` 文件对，由 SQLx CLI 手工执行。用户动态模型的 migration 必须独立设计与记录，不能与固定迁移混放；cmdb-sqlx-dyn 将其保存在元数据表中，通过独立接口显式 apply，并记录定义快照、up/down SQL、状态和失败原因。服务启动与热重载时均不自动执行迁移，避免并发与权限风险。`diesel_migrations` 依赖虽已声明但当前未使用，仍予保留——作为将来 embed 迁移的预备，且移除它不改变任何行为。

### 清洗层的职责划分

清洗层指 api handler 及其同层辅助模块。经评估确定以下两条正式惯例：

1. **`from_map` 清洗函数留在 model 文件**，不搬迁到 api 层。理由：它与三结构体
   定义天然内聚，搬迁会在全仓库造成无收益的大规模 churn。新代码若清洗逻辑复杂，
   可以在 api 层另建独立的清洗模块。
2. **GET filter 的 key 白名单校验与值类型校验属清洗层职责**：handler 在透传
   filter map 前，按表白名单剔除未知 key 与类型不符的值（剔除后语义与 model 的
   静默忽略等价，不得因此新增 400 错误）。filter key → 数据库列的映射逻辑留在
   model 的 `get_*_with_filter` 中，属 model 的原子职责，不上移。

### middleware/ 鉴权中间件

鉴权中间件按 crate 角色分两类：

- **watchman（鉴权源）**：本地 `middleware/auth_middleware.rs` 提供 `JwtAuth` 与
  `PermissionCheck` 两个 actix Transform，在 `config/app.rs` 中按需 wrap；其鉴权逻辑与
  `service/auth_service.rs`（`/api/auth/verify` 回源鉴权接口）共用同一实现，两处语义必须一致。
- **子系统 crate**：统一使用 share-lib 的 `UserAuth` 中间件
  （`crates/share-lib/src/middleware/user_auth.rs`），本地 `auth_middleware.rs` 已全部删除，
  详见下文「横切组件」一节。

## 非 DB 原子操作层

编排层（`service/`）调用的原子操作按类型归属如下，禁止在 `service/` 内直接散落实现：

- **DB 原子操作**：归各 crate 的 `model/`（见上一节），每张表一个文件，承接 diesel 查询/更新。
- **非 DB 原子操作**（HTTP 外呼、消息队列、进程派生等）：统一收敛在 `share-lib` 的 `infrastructure` 模块（`crates/share-lib/src/infrastructure/`），各 crate 按需通过 feature 引入：
  - `share_lib::infrastructure::http_client` — 基于 ureq 的同步 HTTP 原子操作（`get` / `delete` / `post_json` / `put_json`），feature `http`；
  - `share_lib::infrastructure::mq_client` — 基于 lapin 的异步 MQ 原子操作（`connect` / `declare_quorum_queue` / `publish_json`），feature `mq`；消费端的消费循环与业务强相关，继续留在各 crate；
  - `share_lib::infrastructure::process_runner` — 基于 std::process 的同步进程执行（`run` 返回 `ProcessOutput { stdout, stderr, exit_code }`），无 feature 门控，常驻可用。
- **crate 特有的原子操作**：若某原子操作只有一个 crate 使用且与其他 crate 无复用前景，统一放在本 crate 的 `infra/` 模块（如 `crates/file-agent/src/infra/file_op.rs` 的文件系统原语、`crates/jc-worker/src/infra/log_update.rs` 的日志回报 HTTP 外呼、`crates/jc-worker/src/infra/mq_consumer.rs` 的 MQ 消费循环）。

所有原子操作的错误一律走 MailMan 体系（`MailManErr::new`，500 系 code，level 按语义取 0/1），由编排层继续上抛或转换。

## 横切组件（middleware / scheduler）

middleware、调度器等组件横切在 `api` → `service` → `model` 三层之外，不占用任何一层，但必须遵守相同的职责与 IO 收敛约束：

- **鉴权 middleware**：属三层之外的横切层，不得承载业务编排。子系统鉴权中间件已统一收敛进
  share-lib，唯一来源为 `crates/share-lib/src/middleware/user_auth.rs`（`UserAuth`/`UserAuthConfig`，
  feature `web` + `http`），语义如下：
  - **配置来源**：share-lib 不持有各 crate 的 `GLOBAL_CONFIG`，由调用方在 `main.rs`（或 yell 的 `config/app.rs`）
    构造 `UserAuthConfig` 时注入——`master_addr`/`master_port`（回源地址，复用
    refresh_master 同款配置，individual 模式下字段裁掉）、本机 `subsys_uuid`、
    `authenticate_bypass` 白名单（path 前缀命中即放行，连同 OPTIONS 预检）；
  - **Bearer/uuid 双分支**（按 `Authorization` header scheme，大小写不敏感）：
    `Bearer <jwt>` 为用户直连新链路——向 watchman `POST /api/auth/verify` 回源鉴权
    （回源自证携带本机 uuid），401/403 原样映射，网络失败/超时及其余非 2xx 按 503，
    通过后把 `uid`（i32）写入 request extensions 放行；`uuid <subsys_uuid>` 为 watchman
    转发旧链路——与本机配置比对即放行（过渡期保留，旧链路下线时删除该分支）；
  - **`individual` 条件编译**：feature `individual` 开启时回源（Bearer）分支编译期裁掉，
    仅保留 uuid 比对分支，子系统可脱离 watchman 独立运行；非 individual 且未开 `http`
    feature 时直接 `compile_error!` 拒绝编译；
  - watchman 是鉴权源，保留本地 `JwtAuth`/`PermissionCheck`（允许直接调 model 做
    JWT 解析与权限查询），不接入该中间件。
- **调度器**：`jc-commander` 的 `util/scheduler.rs`（时间轮调度器）定位为独立的调度器组件，不属于三层中的任何一层。因其是横切组件而非原子操作，故保留在 `util/` 而非 `infra/`。其约束与编排层一致：DB 调用必须走 `model/`，MQ 调用必须走 `share_lib::infrastructure::mq_client` 原子模块，禁止在调度器内直接内联 diesel 或 lapin 代码。
- **其余 crate 特有的横切组件**（如 file-agent 的 SegQueue 内存队列）参照同一原则：IO 一律走原子层（model 或 share-lib infrastructure），禁止在组件内内联实现。

## 固定件

以下两个端点每个 HTTP 服务 crate 都必须具备：

1. **健康检查** `api/hey_hi_hello.rs`：`GET /api/hey` 返回 `"hi hello!"`。

   ```rust
   // crates/watchman/src/api/hey_hi_hello.rs
   pub async fn hey() -> HttpResponse {
       HttpResponse::Ok().body("hi hello!".to_string())
   }
   ```

2. **热重载** `api/system_manage.rs`：`POST /api/reload` 调用 `GLOBAL_CONFIG.write().unwrap().reload()`，错误经 `MailManErrResponser::mapping_from_mme` 转响应。参考 `crates/watchman/src/api/system_manage.rs`。

## 变体

骨架允许以下已登记的变体，除此之外不得自行增删层次：

- **watchman**：额外有 `infra/ldap.rs`，封装 LDAP 连接、用户搜索与绑定的原子操作；登录编排保留在 `service/account_service.rs`，本地用户与 RBAC 仍使用 `model/`。
- **jc-worker**：纯 MQ 消费者，无 `api/`、`middleware/`、`model/`。配置层为 `config/worker.rs`（`crates/jc-worker/src/config/worker.rs`），启动链改为 `#[tokio::main]` + 调用 `infra/mq_consumer.rs` 的消费循环（`crates/jc-worker/src/main.rs`）；业务编排在 `service/task.rs`，crate 私有原子操作收敛在 `infra/`（MQ 消费循环 `mq_consumer.rs`、日志回报 HTTP 外呼 `log_update.rs`）。
- **file-agent**：无数据库，`main.rs` 中 `mod model;` 整体注释掉，无 r2d2 池；multipart 上传逻辑在 `service/file_manage.rs`，文件系统原语收敛在 `infra/file_op.rs`。
- **yell**：业务层为单数目录 `service/`（原复数 `services/` 已消除），只承载编排逻辑；`service/channel.rs` 定义所有渠道必须实现的 `Channel` trait（`channel_type` / `preflight` / `render` / `send`）与统一发送骨架 `deliver_template`（含 `create_record` / `update_record` / `resolve_config`），`service/notification_router.rs` 的 `NotificationRouter` 统一注册与分发渠道。渠道外呼实现（原子操作）已迁入 `infra/`，按渠道分目录（`bark/`、`gotify/`、`mail/`、`teams/`、`teams_hook/`、`webhook/`），只保留"校验/外呼"职责。
- **cmdb-diesel-orm**：`model/` 与 `service/` 先按子系统（`km/`、`cloudserver/`、`yell/` 等）再分一层目录，如 `crates/cmdb-diesel-orm/src/model/km/cloud_account.rs`。
- **cmdb-sqlx-dyn**：使用 SQLx `PgPool`，无 Diesel `schema.rs`；`main.rs` 只负责启动与连接池注入，路由集中在 `config/app.rs`，API 只处理 HTTP，service 负责编排、事务与 MailMan 错误翻译，SQLx 查询只在 `model/`。动态模型定义保存在 `cmdb_meta`，业务表限定在 `cmdb_data`；运行时 migration 必须显式 apply，DDL 与模型版本在同一事务提交，动态 CRUD 只访问已激活模型且所有值使用参数绑定。
- **jc-commander**：额外有 `util/scheduler.rs`（调度器），属 crate 私有组件，不算骨架变体。

## 新 crate 接入清单

新增 crate 时必须逐项完成登记，缺一不可：

- [ ] 在 `crates/<name>` 创建 crate，并将该路径加入根 `Cargo.toml` 的 `members`；
- [ ] 新 crate 的 `Cargo.toml` 依赖全部用 `xxx.workspace = true` 继承，禁止写版本号（参考 `crates/watchman/Cargo.toml`）；
- [ ] `build/build_all_ws.sh`、`build/check_all_ws.sh`、`build/clippy_all_ws.sh` 等脚本的 `DIRS`/`BINS` 加入新 crate；
- [ ] `build/compose.yaml` 注册服务、分配端口（现有段位：8000 watchman，9001–9006 依次 cmdb-diesel-orm / cloud-api / jc-commander / file-agent / yell / cmdb-sqlx-dyn）并配 healthcheck；
- [ ] 提供 `<name>.template.toml` 配置模板；
- [ ] 提供 `README.md` 与 `Readme_ZH-CN.md` 双语说明；
- [ ] 按本文第二节复制五层骨架（无数据库/无 HTTP 的按第四节变体裁剪），并实现 `/api/hey` 与 `/api/reload` 固定件。

## 现状与例外

- `/api/reload` 目前由 watchman 与 cmdb-sqlx-dyn 注册（见 `crates/watchman/src/config/app.rs` 与 `crates/cmdb-sqlx-dyn/src/config/app.rs`）。其余 crate 的 `AllConfigs::reload()` 用于启动加载，但未暴露 HTTP 热重载端点；`file-agent` 与 `yell` 的 `api/system_manage.rs` 承载的是 `refresh_master`，不是 reload。
- `/api/hey` 在 watchman、cmdb-sqlx-dyn 与 yell 同时注册 GET 和 POST，其余 HTTP crate 只注册 POST；跨服务调用方应使用 POST 以保证兼容。
- `yell` 历史上曾长期漏登记进 build 脚本与 Compose。当前 build 脚本已包含 `yell`，`build/compose.yaml` 也已注册 `yell` 服务，`README.md` / `Readme_ZH-CN.md` 双语说明亦已补齐，该历史遗漏已闭环。
- 各子系统 crate 的本地 `middleware/auth_middleware.rs` 已删除并接入 share-lib 统一鉴权中间件（`crates/share-lib/src/middleware/user_auth.rs`）；仅 `config/server.rs` 仍按 crate 分化（依赖自身 model/配置），属有意的非公共代码，不纳入 share-lib。
- `refresh_master` 路由已统一为 `/api/manage/refresh_master`（cloud-api / jc-commander 由 `/api/refresh_master` 迁来）；各 crate 的 `authenticate_bypass` 白名单按该路由配置。该路由与同组的 `register_help`（GET，需鉴权，返回注册用预填 JSON）在 `individual` 模式下经 cfg 门控一并裁掉。
