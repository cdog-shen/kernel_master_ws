<div align="center">
    <p>
        <a href="./README_ZH-CN.md">简体中文</a> |
        <a href="./README.md">English</a>
    </p>
</div>

# C.L.A.S.P.

**Composable Logic Automation with Scriptable Plugins（可组合逻辑自动化与可脚本化插件）**

C.L.A.S.P. 是一个面向可组合自动化的 Rust 微服务工作区，涵盖身份与权限、配置数据、云资产、任务执行、文件操作和多渠道通知。项目最初作为毕业设计开发。

## 调用架构

`watchman` 是 IAM 与调度中枢。用户认证支持本地数据库和 LDAP；LDAP 只负责验密，本地用户、JWT、用户组和 RBAC 语义保持不变。

过渡期并存两条调用链路：

- 当前链路：调用方持用户 JWT 直连子系统，子系统通过 `POST /api/auth/verify` 向 watchman 回源鉴权。
- 旧链路：由 watchman 通过 `POST /api/subsystem_call/{subsystem_name}` 转发请求；待调用方迁移完成后下线。

## 工作区布局

- `crates/`：全部 Cargo workspace 成员。
- `build/`：构建与检查脚本、Docker 镜像、Compose 部署、Nginx 配置和测试基础设施。
- `doc/`：架构、规范、API 文档和历史分析。
- `dist/`：归拢后的 release 二进制；本地生成且不入库。
- `target/`：Cargo 构建产物；本地生成且不入库。

## 组件

| Crate | 职责 | 端口 |
| --- | --- | --- |
| [`share-lib`](./crates/share-lib/Readme.md) | 公共配置、日志、MailMan 消息、错误映射、鉴权中间件和基础设施原语 | — |
| [`watchman`](./crates/watchman/Readme.md) | IAM、鉴权和子系统调度 | 8000 |
| [`cmdb-diesel-orm`](./crates/cmdb-diesel-orm/Readme.md) | Diesel ORM 版配置管理数据库 | 9001 |
| [`cmdb-sqlx-dyn`](./crates/cmdb-sqlx-dyn/README.md) | SQLx 动态 CMDB 实验路线 | 9006 |
| [`cloud-api`](./crates/cloud-api/Readme.md) | 云资产权限管理与调用 | 9002 |
| [`jc-commander`](./crates/jc-commander/Readme.md) | Job-Center 调度与命令服务 | 9003 |
| [`jc-worker`](./crates/jc-worker/Readme.md) | Job-Center RabbitMQ 消费者与脚本执行端 | — |
| [`file-agent`](./crates/file-agent/Readme.md) | 文件系统操作与 multipart 上传 | 9004 |
| [`yell`](./crates/yell/Readme.md) | 多渠道通知服务 | 9005 |

## 构建与检查

从仓库根目录执行：

```sh
cargo fmt --all -- --check
cargo check --workspace
cargo clippy --workspace --all-targets
cargo build --release --workspace
```

`build/` 中的脚本封装了相同的工作区操作；`build/build_all_ws.sh` 还会将服务二进制归拢到 `dist/`。

PostgreSQL 客户端通过 `pq-sys` 的 `bundled_without_openssl` feature 构建，无需安装 OpenSSL 开发包；该配置不支持 PostgreSQL TLS 连接。

## 容器化

使用 Ubuntu builder 镜像构建全部 release 二进制：

```sh
docker compose -f build/compose.yaml --profile build up --build
```

启动前准备 PostgreSQL 与 RabbitMQ，并调整 `crates/` 下各组件的配置模板。随后复制模板到 `dist/` 并启动运行服务：

```sh
build/start_all_by_docker_compose.sh
```

启动脚本会覆盖 `dist/` 中的同名配置文件；再次执行前应备份其中的自定义配置。

## 本地测试基础设施

PostgreSQL、RabbitMQ 和 LLDAP 独立定义，不与业务部署混放：

```sh
docker compose -f build/test-infra/compose.yaml up -d
docker compose -f build/test-infra/compose.yaml down
```

服务启动时不会自动执行数据库迁移。请使用对应迁移工具显式执行，详见各 crate 的 README 和 `migrations/` 目录。

CI/CD 与容器文件的具体布局见 [build/README.md](./build/README.md)。

## 文档

[AGENTS.md](./AGENTS.md) 索引了项目约定和当前设计说明。各子系统的 OpenAPI 与 HTTP 请求示例集中在 `doc/` 下。

## 致谢

- 感谢 [Jami](https://github.com/jami1024) 提供系统架构思路。
- 感谢 [SakaDream](https://github.com/SakaDream) 在 [actix-web-rest-api-with-jwt](https://github.com/SakaDream/actix-web-rest-api-with-jwt) 项目中提供的编码思路。
