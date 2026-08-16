# exploreDSHProject

探索 **DeepSeek Harness（DSH）** 项目的实践仓库。

## 内容

| 目录/文件 | 说明 |
|---|---|
| `ImageWebsite/` | 「DeepSeek Harness · 深海锚索」角色单页网站（由 DSH 工具链生成：rembg 抠图 → HTML 页面） |
| `bg-tools/` | 本地 rembg GPU 抠图服务脚本（BiRefNet fp16 · RTX 3070 · 0.7s/张） |
| `DSH-TOOLBOX.md` | 本次构建的 DSH 工具链完整总结（bg-tool / github-tool / vision toolkit 修复） |

## 快速开始

抠图服务（bg-tools）：
```powershell
# 启动（无窗口后台运行）
.\bg-tools\start-server.ps1
# 停止
.\bg-tools\stop-server.ps1
```

在 DSH 对话中：
- 「抠掉这张图的背景」→ `remove_background` 工具（general / portrait / fast 三档模型）
- 「上传项目到 GitHub」→ `github_push_files` 工具（多文件单次提交）

详细说明见 [DSH-TOOLBOX.md](DSH-TOOLBOX.md)。