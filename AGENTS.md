# AGENTS.md

本文件是 C.L.A.S.P. 仓库的总纲，面向 AI 编码助手与新加入的开发者。
修改代码前请先读完本文件；涉及具体主题时，再查阅 `doc/` 下的专项规范（见文末索引）。

## 项目概述

C.L.A.S.P.（Composable Logic Automation with Scriptable Plugins）是一个 Rust 微服务式项目（起源于毕业设计）。`watchman` 是 IAM 与调度中枢。
登录按用户 `auth_source` 支持 DB 与 LDAP；LDAP 只负责验密，本地用户、JWT 与 RBAC 语义不变。
调用模型双链路并存（过渡期，设计见 `doc/design_subsystem_direct_auth-CN.md`）：
用户持 JWT **直连子系统**，子系统向 watchman `POST /api/auth/verify` **回源鉴权**后本地执行；
旧的 `POST /api/subsystem_call/{subsystem_name}` 中枢转发链路在调用方迁移完成前保留，最终下线。
公共能力收敛在 `share-lib`（配置读取、日志、MailMan 消息结构、web 错误响应映射、统一鉴权中间件）。

## 仓库布局（Cargo workspace）

根目录 `Cargo.toml` 定义 workspace（`resolver = "3"`），所有成员 crate 统一位于 `crates/<crate>`。
所有依赖版本统一在 `[workspace.dependencies]` 声明，成员 crate 一律用 `xxx.workspace = true` 继承。

| crate | 职责 | 端口 | 特点 |
|---|---|---|---|
| `share-lib` | 公共库：cfg_reader / data_structure / logger / err_mapping | — | 库 crate，无二进制 |
| `watchman` | IAM、鉴权、子系统调度 | 8000 | DB/LDAP 认证；骨架最完整的参考实现 |
| `cmdb-diesel-orm` | Diesel ORM 版配置管理数据库（CMDB） | 9001 | model 按子系统分目录；有 `full-schema` feature |
| `cmdb-sqlx-dyn` | SQLx 动态 CMDB 实验路线 | 9006 | 受控动态模型、显式运行时 migration 与通用 CRUD；路由 → api → service → model，SQLx 查询仅在 model |
| `cloud-api` | 云资产权限管理与调用 | 9002 | |
| `jc-commander` | Job-Center 调度端 | 9003 | RabbitMQ(lapin) + tokio |
| `jc-worker` | Job-Center 执行端 | — | 纯 MQ 消费者，无 actix/diesel |
| `file-agent` | 文件系统操作 | 9004 | multipart 上传，无数据库 |
| `yell` | 通知服务（bark/gotify/mail/teams/teams_hook/webhook） | 9005 | `service/` 编排层 + `infra/` 渠道外呼实现，按渠道组织 |

其他目录：`build/` 统一存放工作区脚本、容器与部署资源，`doc/` 存放规范和 API 文档。
`web/` 是基于 ReAnt 的 React 19 + Vite 7 + Ant Design 6 Web 前端，独立使用 npm，不属于 Cargo workspace，不交付 Next/MUI 或 Tauri 壳。
GitHub/Gitea workflow 因平台约束分别保留在 `.github/workflows/` 与 `.gitea/workflows/`。

## 构建与检查命令

在仓库根目录执行（workspace 级，优先于逐 crate 操作）：

```sh
cargo fmt --all                # 格式化（CI/提交前用 -- --check）
cargo check --workspace        # 快速检查
cargo clippy --workspace --all-targets   # lint（目前仅记录警告，未开 -D warnings）
cargo build --release --workspace        # 全量构建，产物在 target/release/
```

`build/` 下的脚本是对上述命令的封装，产出二进制统一归拢到 `./dist/`：

```sh
build/build_all_ws.sh        # release 构建 + 拷贝二进制到 ./dist/
build/check_all_ws.sh        # cargo check --workspace --all-targets
build/clippy_all_ws.sh       # cargo clippy --workspace --all-targets
build/fmt_all_ws.sh          # cargo fmt --all（参数透传，如 -- --check）
build/clean_all_ws.sh        # cargo clean
build/start.sh               # 本地后台拉起全部服务
```

Docker 方式（需要 Docker 与 Compose 插件）：

```sh
docker compose -f build/compose.yaml --profile build up --build  # 用 builder 容器编译
build/start_all_by_docker_compose.sh                         # 复制配置模板并启动全部服务
```

启动脚本会覆盖 `dist/` 中的同名配置；启动前备好 MQ 与 DB，并按需修改 `crates/` 下的模板。
本地 PostgreSQL、RabbitMQ、LLDAP 测试基础设施使用 `build/test-infra/compose.yaml`，与业务部署分离。
CI/CD 目录详情见 `build/README.md`。

注意：`pq-sys` 使用 `bundled_without_openssl` feature（vendored libpq，不含 OpenSSL），
任何环境都无需安装 OpenSSL 开发包即可编译；代价是 PG 连接不支持 TLS（`sslmode=require`
不可用），如需加密连接请改回 `bundled` 并配置 OpenSSL/vcpkg。

各子系统 crate（cmdb-diesel-orm / cmdb-sqlx-dyn / cloud-api / jc-commander / yell / file-agent）另有
`individual` feature（`xxx = ["share-lib/individual"]`），开启后编译为脱离 watchman 的
独立运行模式：鉴权中间件编译期裁剪为仅 uuid 比对分支，refresh_master 路由一并裁掉。
workspace 级无该 feature，验证时需逐 crate 指定：

```sh
cargo check -p cmdb-diesel-orm --features individual
cargo check -p cmdb-sqlx-dyn --features individual
```

## Web 前端（web/）

从仓库根目录进行离线检查与构建：

```sh
npm --prefix web run codegen
npm --prefix web run lint
npm --prefix web run format:check
npm --prefix web run test
npm --prefix web run build
```

- 沿用 ReAnt 的集中配置、主题、CSS layers、Providers、TanStack 文件路由/Query 和 `ProColumn<T>[]` 视图体系；不迁移旧 MUI 视觉与 Next 运行时。
- `web/src/app.config.ts` 管理品牌、主题和完整服务地址映射；API 根独立于 SPA 前缀，默认保留 `/km/.../api`。前端使用用户 Bearer JWT 直连子系统，不使用内部 UUID 或旧中枢转发。
- API 契约以实际 Rust 路由/handler/model 为准，MailMan 响应在统一适配层处理；生成类型不手改，页面使用稳定类型出口与资源 hooks。
- 会话用单条原子记录及独立代次，查询键隔离代次；响应体读取完成后仍须检查上下文。退出先结束本地会话，服务端退出独立捕获可信目标/凭据并限时尽力完成，不能让迟到结果清理新会话。
- 沿用并适配框架已有测试，本期不另补业务单测。列表显式定义列，不用首条记录推导；密钥统一掩码。
- Web 默认简体中文，从登录和设置可切换英文。应用文案集中到 `web/src/i18n/messages.ts`，Ant Design 与 `html.lang` 同步；只翻译展示标签，原始数据、后端诊断、路由和请求契约不变。
- LightHouse 是业务 Demo：真实模式只验表格、交互与接口格式，不要求真实云/MQ/worker/采集脚本跑通。统计字段可选，投递成功不等于任务成功。
- `npm --prefix web run dev:demo` 是显式开发演示入口，使用内存样例、独立会话和固定虚拟环境；停用真实 API、探活及环境配置。普通开发、构建和预览不启用 Demo，生产包不含样例数据。
- 当前交付阶段不启动本机预览/模拟服务，不部署、不网络联调、不发布或执行迁移；后续需要运行服务时先取得明确授权。说明见 `web/README.md`。

## 开发铁律

1. **错误必须走 MailMan 体系**：`MailManOk` / `MailManErr`（share-lib）→
   `MailManErrResponser`（share-lib `web` feature）转 HTTP 响应。细节见
   `doc/error_handling-CN.md`。
2. **公共代码优先进 share-lib**，禁止跨 crate 复制粘贴。历史教训：`err_mapping.rs`
   曾在 6 个 crate 逐字节重复，已收敛；鉴权中间件已收敛——子系统鉴权的唯一来源是
   `crates/share-lib/src/middleware/user_auth.rs`（各子系统本地 `auth_middleware.rs` 已删除；
   watchman 是鉴权源，保留本地 `JwtAuth`/`PermissionCheck`）；
   `config/server.rs` 各 crate 已分化（依赖自身 model），暂不抽取，改动时逐 crate 同步评估。
3. **新增 crate 必须完成全部登记**：在 `crates/` 下创建 crate，加入根 `Cargo.toml` members，
   依赖走 workspace 继承，登记 `build/*.sh` 的 DIRS/BINS 与 `build/compose.yaml`
   （历史教训：yell 曾长期漏登记）。
4. **配置走 `GLOBAL_CONFIG` 模式**：`config/server.rs` + once_cell 全局单例 +
   `*.template.toml` 模板；`/api/reload` 热重载目前由 watchman 与
   cmdb-sqlx-dyn 注册，其余 crate 按需接入。
5. **依赖版本只在根 `Cargo.toml` 改**，成员 crate 不得写版本号。
6. **提交前跑 `build/fmt_all_ws.sh -- --check` 和 `build/clippy_all_ws.sh`**。
7. Diesel crate 的数据库迁移用 diesel CLI 手工执行（`migrations/` 目录），每个迁移必须有
   `up.sql` 和 `down.sql`；SQLx crate 的固定迁移使用 SQLx reversible migration 的
   `*.up.sql` / `*.down.sql` 文件对并由 SQLx CLI 手工执行。cmdb-sqlx-dyn 的用户动态
   migration 独立存储在元数据表中，必须显式 apply；服务启动与热重载均不得自动执行迁移。
8. 本期规约：暂不补单测；格式化已完成一次性格式化（`cargo fmt --all`）。

## 文档索引（doc/）

每篇均有中文版（`-CN.md`）与英文版（`-EN.md`）：

- `doc/coding_rules-CN.md` — 编码规范
- `doc/project_skeleton-CN.md` — 项目骨架规范
- `doc/error_handling-CN.md` — 错误处理规范
- `doc/logging-CN.md` — 日志规范
- `doc/comments-CN.md` — 注释规范
- `doc/naming-CN.md` — 命名规范
