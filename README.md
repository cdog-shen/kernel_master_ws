<div align="center">
  <p>
    <a href="./README_ZH-CN.md">简体中文</a> |
    <a href="./README.md">English</a>
  </p>
</div>

# C.L.A.S.P.

**Composable Logic Automation with Scriptable Plugins**

C.L.A.S.P. is a Rust microservice workspace for composable automation. It combines identity and access management, configuration data, cloud assets, job execution, file operations, and multi-channel notifications. The project originated as a graduation project.

## Architecture

`watchman` is the identity, access management, and dispatch hub. User authentication supports both local database credentials and LDAP. LDAP verifies passwords only; local users, JWTs, groups, and RBAC remain authoritative.

Two invocation paths coexist during migration:

- Current path: callers access a subsystem directly with a user JWT. The subsystem verifies the request through watchman's `POST /api/auth/verify` endpoint.
- Legacy path: watchman proxies requests through `POST /api/subsystem_call/{subsystem_name}`. This path remains until callers finish migrating.

## Workspace layout

- `crates/`: all Cargo workspace members.
- `build/`: build/check scripts, Docker images, Compose deployment, Nginx configuration, and test infrastructure.
- `doc/`: architecture, conventions, API references, and historical analysis.
- `dist/`: collected release binaries; generated locally and not tracked.
- `target/`: Cargo build output; generated locally and not tracked.

## Components

| Crate | Role | Port |
| --- | --- | --- |
| [`share-lib`](./crates/share-lib/Readme.md) | Shared configuration, logging, MailMan messages, error mapping, authentication middleware, and infrastructure primitives | — |
| [`watchman`](./crates/watchman/Readme.md) | IAM, authentication, and subsystem dispatch | 8000 |
| [`cmdb-diesel-orm`](./crates/cmdb-diesel-orm/Readme.md) | Diesel ORM configuration management database | 9001 |
| [`cmdb-sqlx-dyn`](./crates/cmdb-sqlx-dyn/README.md) | Experimental SQLx dynamic CMDB | 9006 |
| [`cloud-api`](./crates/cloud-api/Readme.md) | Cloud asset access management and invocation | 9002 |
| [`jc-commander`](./crates/jc-commander/Readme.md) | Job-Center scheduling and command service | 9003 |
| [`jc-worker`](./crates/jc-worker/Readme.md) | Job-Center RabbitMQ consumer and script executor | — |
| [`file-agent`](./crates/file-agent/Readme.md) | Filesystem operations and multipart upload | 9004 |
| [`yell`](./crates/yell/Readme.md) | Multi-channel notification service | 9005 |

## Build and check

Run commands from the repository root:

```sh
cargo fmt --all -- --check
cargo check --workspace
cargo clippy --workspace --all-targets
cargo build --release --workspace
```

The wrapper scripts in `build/` provide the same workspace operations. `build/build_all_ws.sh` also copies service binaries into `dist/`.

The PostgreSQL client library is built with `pq-sys`'s `bundled_without_openssl` feature, so OpenSSL development packages are not required. This configuration does not support TLS for PostgreSQL connections.

## Containers

Build all release binaries with the Ubuntu builder image:

```sh
docker compose -f build/compose.yaml --profile build up --build
```

Before starting services, prepare PostgreSQL and RabbitMQ and adjust the configuration templates under `crates/`. Then copy the templates into `dist/` and start the runtime services:

```sh
build/start_all_by_docker_compose.sh
```

The startup script replaces same-named configuration files in `dist/`; preserve any custom files there before running it again.

## Local test infrastructure

PostgreSQL, RabbitMQ, and LLDAP are defined separately from the application deployment:

```sh
docker compose -f build/test-infra/compose.yaml up -d
docker compose -f build/test-infra/compose.yaml down
```

Database migrations are never run automatically at service startup. Run them explicitly with the appropriate migration tool; see each crate's README and `migrations/` directory.

See [build/README.md](./build/README.md) for the CI/CD and container file layout.

## Documentation

Project conventions and current design notes are indexed in [AGENTS.md](./AGENTS.md). OpenAPI and HTTP request examples are grouped by subsystem under `doc/`.

## Acknowledgements

- [Jami](https://github.com/jami1024) for the system architecture ideas.
- [SakaDream](https://github.com/SakaDream) for coding ideas from [actix-web-rest-api-with-jwt](https://github.com/SakaDream/actix-web-rest-api-with-jwt).
