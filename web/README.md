# C.L.A.S.P. Web

基于 ReAnt 设计的 Web SPA：React 19、TypeScript strict、Vite 7、Ant Design 6、Tailwind CSS 4、TanStack Router / Query。

前端位于本目录，独立使用 npm，不属于 Cargo workspace；不再依赖 Next.js / MUI，不交付 Tauri 桌面壳。

## 当前边界

- 迁移旧前端已接线的登录、个人信息、IAM 五列表、云账号与定时任务读取。
- 表格使用显式 `ProColumn<T>[]`，复用搜索、分页、勾选、排序、列筛选、列设置及只读详情。没有把旧代码中未接线的 CRUD 扩写成新功能。
- CMDB 配置保留“暂无配置项”。
- **LightHouse 是业务 Demo**：保证表格、交互与调用格式，兼容旧 `code=200, data.info` 结果；统计仅在存在且有效时展示，不保证真实云采集、MQ、worker 或同步脚本业务已正常。
- 本轮不在本机部署，不自动启动预览/模拟服务、不网络联调、不发布或执行数据库迁移。此前临时验收服务已停止。

## 离线检查与构建

已有依赖时，在本目录执行：

```sh
npm run codegen
npm run lint
npm run format:check
npm run test
npm run build
```

`build` 执行 `tsc -b && vite build`，产物为 `dist/`。契约生成仅使用 `api/` 中的四份本地文件。

后续初始化依赖可按网络条件执行 `npm ci`；需要本地开发或预览时再明确启动 `npm run dev` / `npm run preview`。当前阶段不自动运行这些服务。

## 开发演示模式

已安装依赖后，要单独查看前端样式和交互，可在仓库根目录执行：

```sh
npm --prefix web run dev:demo
```

打开 Vite 输出的本地地址，用用户名 `demo`、密码 `demo` 登录。不需要启动 Watchman、CMDB、Cloud API 或 Job-Center。个人信息、IAM、云账号、定时任务和 LightHouse 使用内存样例，表格分页、筛选、详情与主题仍使用正常页面；LightHouse 的“模拟同步”只模拟任务状态，不访问云端或更新 CMDB。

页头“演示模式”标记表示当前不会请求业务后端，也不开放环境配置。演示会话与真实会话分开，离开 Demo 不需要清理真实配置或登录状态。普通 `npm run dev`、`npm run build` 和 `npm run preview` 不启用 Demo；生产构建不包含样例数据。

## 界面语言

默认简体中文。在登录页或「设置 → 语言」可切换 **English**，无需刷新或重新登录，浏览器会记住偏好。正常模式与离线 Demo 都支持切换，Ant Design 控件与应用文案同步更新；业务字段、时间戳和后端诊断原文保持不变。

维护界面文案时，在 `src/i18n/messages.ts` 为消息键提供 `[简体中文, English]`。组件通过 `useI18n()` 取得 `t`，动态值用命名参数插入；本地错误与任务状态保留消息键，到显示时再翻译。Demo 专用文案随生产构建剔除。

## 配置与主题

统一入口：`src/app.config.ts`。

- 品牌、版本、logo、存储前缀。
- 主题主色 `#1677ff`、基础圆角 16、框架字体栈、亮色/暗色/跟随系统。
- 动态曲线背景及参数。
- 后端环境与各服务 API 根、开发代理目标。
- Web 部署前缀和 Demo 任务跟踪参数。

主题通过 AntD token 派生，Tailwind 用于布局/局部调整。CSS 层顺序保持 `theme → base → antd → components → utilities`，页面只滚动内容区。

## 后端与会话

默认同源 API 根沿用既有兼容路径：

| 目标        | API 根                   | 开发代理端口 |
| ----------- | ------------------------ | ------------ |
| Watchman    | `/km/watchman/api`       | 8000         |
| CMDB Diesel | `/km/cmdb/api`           | 9001         |
| Cloud API   | `/km/cloudapi/api`       | 9002         |
| Job-Center  | `/km/jc_commander_1/api` | 9003         |

API 根与 SPA 部署前缀独立，不从当前深层页面 URL 推导。`backend.backends` 为空时可在界面配置完整服务映射；非空时使用环境选择器。切换环境会取消请求、退出会话并清空查询缓存，缺失的子系统地址不会沿用上一环境。

地址只接受同源绝对路径、HTTPS，或本机回环 HTTP。保存前探测 Watchman 的 `/hey`。不要将子系统 UUID 当成浏览器凭据，也不要向未知注册地址发送用户 JWT。

登录使用 `{username, passwd}`，资料读取 `/auth/me/{uid}`；原始 token、UID、绑定环境和独立会话代次保存在单条原子 `clasp-session` 记录中。会话变更会取消旧请求并清除缓存，跨标签页退出会离开受保护布局；查询键也隔离会话代次，避免相同用户重新登录时复用旧权限数据。不迁移旧 `JWT/uid` 或早期分散存储的会话，首次需要重新登录。

一般业务请求经过共享 core：Bearer 注入、目标服务选择、取消/过期响应丢弃、MailMan 错误解析；上下文检查覆盖完整响应体读取。登录失败 401 留在表单；受保护请求 401 清会话；403 不注销。服务端仍是权限判断来源，部分读取接口实际上使用 POST，不能自行改成 GET 或假定只读权限必然放行。

退出立即结束本地会话和缓存，不等待网络。服务端 `POST /auth/logout` 携带 `{username}`，独立捕获退出时的可信 Watchman 地址和 Bearer，最多尝试 `auth.logoutTimeoutMs`（默认 3 秒）；它不参与本地失效流程，迟到响应不清理新会话，也不保证服务端撤销成功。

## 类型与页面

- `api/*.yaml`：本期接口契约，按实际 Rust 路由/handler/model 维护，不直接照搬滞后的历史文档。
- `src/api/generated/*.d.ts`：`npm run codegen` 生成，禁止手改。
- `src/api/types.ts`：页面和 hooks 使用的稳定类型出口。
- `src/api/query.ts`：带环境、用户、服务和资源命名空间的查询封装。
- `src/components/schema/`：ReAnt 字段与视图组件；`emptyText` 可统一配置缺失值展示，密码类型统一掩码。
- `src/components/ResourceTable.tsx`：只读列表公共壳，不承载业务请求或万能 CRUD 回调。
- `src/components/resources/`：显式字段配置。
- `src/routes/_authed/`：统一守卫下的文件路由，保留旧业务 URL。

新增/删除路由后由 TanStack Vite 插件生成 `routeTree.gen.ts`，不要手改该文件。API 修改后重新生成类型并执行完整检查。

## LightHouse Demo 交互

“重新加载列表”与“同步云端”是两个独立动作：

1. 列表：CMDB `POST /table/query`，`{table:"lighthouse",query:{}}`。
2. 任务：Job-Center `POST /script/async`，`{script:"business_LightHouseCheck",params:{}}`。
3. 跟踪：`POST /log/get`，`{id:taskId}`。

投递只代表获得任务 ID。进程终态与脚本返回码分别处理；旧 Demo 成功结果无需统计字段。读取异常、提交未确认或超时不会伪装成业务成功，也不会清空原实例表格。离开页面/切换环境只停止前端跟踪，不取消后台任务。

本轮交付不包含 worker 脚本或 CMDB 后端兼容修改；前端按现有接口格式工作，后端 Demo 的重构修复另行处理。

## 验证说明

已使用构建产物进行隔离 HTTP / 浏览器交互检查；现有测试和离线字段/状态断言保留在执行证据中。没有进行真实服务部署、真实云/MQ/worker 联调或生产数据更新。现有 Nginx 配置保持不动；部署准备和线上检查需要后续明确授权。
