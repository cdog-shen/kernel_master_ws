# C.L.A.S.P. 构建、CI/CD 与部署资源

`build/` 是仓库唯一的工程脚本与容器资源目录。所有命令均从仓库根目录执行。

## 目录职责

- `build/*.sh`：workspace 格式化、检查、Clippy、构建、清理和启动脚本。
- `build/compose.yaml`：业务镜像构建、服务运行与负载均衡。
- `build/docker/Dockerfile.builder`：Ubuntu 编译环境。
- `build/docker/Dockerfile.runner`：Ubuntu 运行环境。
- `build/nginx/clasp_api.docker.conf`：Compose 网络内使用的 Nginx 配置。
- `build/nginx/clasp_api.conf`：宿主机回环地址上游使用的 Nginx 配置。
- `build/test-infra/compose.yaml`：独立的 PostgreSQL、RabbitMQ、LLDAP 测试环境。
- `build/test-infra/initdb/`：测试 PostgreSQL 首次初始化脚本。
- `.github/workflows/check.yml`：GitHub 检查门禁，执行格式检查和 `cargo check --workspace`。
- `.gitea/workflows/build.yaml`：Gitea 自托管构建，执行格式检查、Clippy 和全 workspace release 构建。

GitHub 和 Gitea 只发现各自固定目录下的 workflow，因此 workflow 不移入 `build/`。

## 业务构建与运行

```sh
# 构建镜像并编译 release 二进制
docker compose -f build/compose.yaml --profile build up --build

# 校验 Compose 展开结果
docker compose -f build/compose.yaml config --quiet

# 复制各 crate 的配置模板到 dist/ 并启动服务
build/start_all_by_docker_compose.sh
```

启动脚本会覆盖 `dist/` 中的同名配置。运行前准备 PostgreSQL 与 RabbitMQ，并按环境修改 `crates/` 下的模板；已有自定义配置应先备份。

Compose 项目名为 `clasp`，构建挂载点位于容器内的 `/root/clasp`，运行二进制与配置归拢在 `dist/`。

## 测试基础设施

```sh
docker compose -f build/test-infra/compose.yaml up -d
docker compose -f build/test-infra/compose.yaml config --quiet
docker compose -f build/test-infra/compose.yaml down
```

测试环境绑定回环地址，使用独立的 `clasp-test-*` 容器、网络与卷。`down` 不添加 `-v`，因此保留测试数据；只有明确需要销毁测试数据时才使用 `down -v`。

LLDAP 用于验证 watchman 的 LDAP 登录。数据库迁移仍须手工执行，测试基础设施不会替代迁移流程。

## Nginx 兼容路径

现有 `/km/...` 外部路由继续保留，避免更名破坏已部署客户端和脚本；它们属于 API 兼容标识，不代表仓库目录。宿主机配置代理到 `127.0.0.1`，Compose 配置则代理到对应服务名，两者不可混用。
