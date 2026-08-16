# DSH 工具箱总结（DeepSeek Harness Toolbox）

本仓库记录在 DeepSeek Harness（DSH）上构建与调优的工具链实践。所有插件均采用「bundle patch」形式（与 @anionex/dsh-vision-toolkit 同构）：本地项目 + `link:` 依赖 + `cordis.patch.yml` 注入宿主组合，**重启不丢、全会话可用、带可视化设置页**。

---

## 1. 抠图工具 `@local/dsh-bg-tool`

### 能力
- 工具 `remove_background`：本地 rembg GPU 抠图，三档模型：
  - `general` → BiRefNet-general（通用物体/商品/照片）
  - `portrait` → BiRefNet-portrait（人像/发丝/证件照）
  - `fast` → u2netp（快速草稿）
- 设置页「背景抠图」：模型映射下拉、输出目录、服务器自启动开关，改动实时生效
- 服务器生命周期自管理：DSH 启动时自动拉起（pythonw 无窗口），DSH 停止时自动回收，不占常驻显存

### 调优历程（踩坑记录）
1. **cuDNN 9.24 fp32 回退 bug**：BiRefNet fp32 在第二次推理后全部卷积进入「Fallback mode」，15~70s/张（ORT 1.28/1.24、cuDNN 9.24/9.12/8.9 多组合验证均复现）
2. **根因**：8GB 显存装 928MB 模型过紧，ORT arena 无上限时占满显存 → cuDNN workspace 分配失败 → 卷积回退
3. **最终方案**：
   - 模型转 **fp16**（`onnxconverter-common`，490MB/个）——绕开坏路径且快 3 倍
   - ORT provider 设 `gpu_mem_limit=6GB` + `cudnn_conv_algo_search=HEURISTIC` + `arena_extend_strategy=kSameAsRequested`
   - 结果：**0.7~0.8s/张稳定**（原 fp32 首帧 1.5s 后骤降至 70s）
4. 模型下载经验：GitHub 直连被限速 40KB/s → hf-mirror（13MB/s）+ ghproxy 8 路并行分块下载 + md5 校验

### 使用
```powershell
.\bg-tools\start-server.ps1   # 启动（自动注入 CUDA PATH，无窗口）
.\bg-tools\stop-server.ps1    # 停止
curl -F "file=@in.jpg" -F "model=birefnet-portrait" http://127.0.0.1:7000/api/remove -o out.png
```

---

## 2. GitHub 接入插件 `@local/dsh-github-tool`

### 能力
- 工具 `github_api`：通用 GitHub REST 调用（GET/POST/PUT/PATCH/DELETE），带 token 认证
- 工具 `github_push_files`：多文件单次提交（git data API：blob → tree → commit → ref 全流程），支持 `localPath` 本地文件直传（二进制安全）
- 工具 `github_graphql`：通用 GitHub GraphQL 调用（query + variables），覆盖 REST 缺失的操作
- 工具 `github_create_discussion`：一键发讨论帖（自动解析仓库 ID + 讨论分类，返回帖子 URL）
- 设置页「GitHub」：API 地址 / 用户名 / 默认仓库 / 默认分支 / 代理 / 默认提交信息
- **Token 走 DSH 凭据系统**（`ctx.credentials`）加密存储，不落配置文件
- 可选 HTTP 代理（CONNECT 隧道）应对受限网络

### 安全说明
- Token 仅保存在凭据存储（`.credentials.yaml`），设置接口永不回显
- 工具能力 = Token 权限范围（建议 Fine-grained token 最小授权）

---

## 3. Vision Toolkit 修复（Chrome 149 兼容）

排查 `vision_html_screenshot` 报 `chrome exited with code 0` 的完整链路与修复：

| 问题 | 根因 | 修复 |
|---|---|---|
| `chrome exited with code 0` | Chrome 149 主进程先退出（exit 0），截图文件由后台进程延迟 ~3s 异步写入；脚本立即检查文件 → 误报失败 | `html_shot.py` 增加 20s 轮询等待文件落盘 |
| `collectionsSQLite` WinError 267 | Chrome 149 退出后短暂锁定 profile 文件，`TemporaryDirectory` 清理崩溃 | guard 增加 `ignore_cleanup_errors=True` |
| 修改后 toolkit 拒绝就绪 | vendored 快照有哈希校验（`UPSTREAM_MANIFEST.json`），改动文件需同步更新条目哈希与聚合哈希 | 重算 `contentSha256`（`path\0sha256\n` 拼接后 SHA-256） |

**经验**：改 vendored 上游文件后必须同步 `UPSTREAM_MANIFEST.json`，否则运行时校验失败导致整个 toolkit 不可用。

---

## 4. 插件开发模式（bundle patch）

```text
workspace/
├── dsh-bg-tool/          # 本地插件项目
│   ├── package.json      # dsh.bundle.patch + dsh.client 声明
│   ├── cordis.patch.yml  # 向宿主组合插入插件行
│   └── lib/
│       ├── index.js      # 宿主：设置命名空间 + Web 路由 + 工具注册 + 运行时管理
│       └── client.js     # 客户端：settings.section 设置面板（__ModuleLoader__ 协议）
└── (profile) ~/.dsh/profiles/web/
    ├── package.json      # link: 依赖 + dsh.profile.bundles
    └── node_modules/@local/xxx → workspace 符号链接
```

- 设置数据：`settingsNamespace` + schemastery schema（`applies: live` 实时生效）
- 设置 UI：客户端注册 `settings.section` 槽位，经宿主 Web 路由读写
- 密钥：一律走 `ctx.credentials`，设置页只显示「已配置/未配置」
- **写 JSON/配置文件用 Node.js 或 write 工具，避免 PowerShell `Set-Content` 产生 BOM 导致加载失败**

---

## 文件索引

| 路径 | 说明 |
|---|---|
| `ImageWebsite/` | 人鱼角色单页网站（抠图结果展示 + 角色档案） |
| `bg-tools/start-server.ps1` | 抠图服务启动脚本 |
| `bg-tools/stop-server.ps1` | 抠图服务停止脚本 |
| `bg-tools/bg_server.py` | 定制 rembg 服务器（fp16 + CUDA 参数 + LRU） |
| `bg-tools/convert_fp16.py` | BiRefNet fp16 转换脚本 |
| `bg-tools/download-birefnet.ps1` | 8 路并行模型下载脚本 |