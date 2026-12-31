# 菩提 Bodhi AI

[下载](https://github.com/bigduu/Bodhi-AI/releases/latest) · [动手试试](https://bigduu.github.io/Pavilion/tour/?lang=zh) · [快速上手](#跑第一个任务) · [终端与扩展](#终端与扩展) · [路线图](#路线图) · [English](./README.md)

菩提是一个开源桌面 AI 助手。选一个项目文件夹，接入你常用的模型，就能让它读代码、改文件、跑测试。你可以在对话里展开工具记录，核对文件内容和命令输出，批准或拒绝操作请求。

这里是菩提的源码仓库 Zenith。桌面版只需安装菩提。喜欢用终端？试试 [Bamboo](https://github.com/bigduu/Bamboo-agent/blob/dev/README.zh-CN.md#开始使用)。

**网站可以上线了吗？** 两个子代理并行检查设计和构建。24 项测试全部通过，点开设计检查的会话，却发现手机页面少了封面图。

![两个子代理先后完成检查，在主会话旁打开设计检查记录。](docs/readme-refresh/demos/delegation-zh.gif)

*录屏来自 Lotus Next 网页界面，使用模拟的 Bamboo 事件。示例结果和动画时长仅用于演示。*

## 安装菩提

[下载最新桌面版](https://github.com/bigduu/Bodhi-AI/releases/latest) · 支持 Apple Silicon Mac（macOS 13.5 及以上）、Windows 和 Linux（均支持 x64 和 ARM64）。

<details>
<summary>选择安装包，或使用终端和 Homebrew 安装</summary>

| 系统 | 安装包后缀 |
| --- | --- |
| macOS 13.5 及以上，Apple Silicon | `aarch64.dmg` |
| Windows x64 或 ARM64 | `x64-setup.exe` 或 `arm64-setup.exe` |
| Linux x64 或 ARM64 | 选择对应架构的 `.AppImage`、`.deb` 或 `.rpm` |

macOS 版尚未公证，手动安装可参考[本机签名脚本](https://github.com/bigduu/Bodhi-AI/blob/main/scripts/self-sign-macos-app.sh)。Windows 安装包尚未签名。[macOS 签名进展](https://github.com/bigduu/Bodhi-AI/issues/75)

**终端安装**适用于上述 Mac 和使用 APT 的 Linux x64。[安装脚本](https://bigduu.github.io/Pavilion/install.sh)会校验安装包。Mac 上安装到 `~/Applications`，Linux 需要 Python 3 或 `jq`，并会提示确认 sudo 和 APT 操作。

```sh
curl -q --proto '=https' --proto-redir '=https' --tlsv1.2 -fsSL https://bigduu.github.io/Pavilion/install.sh | sh
```

**Homebrew** 适用于 Apple Silicon Mac。`brew trust` 会信任[这个 tap](https://github.com/bigduu/homebrew-tap) 及其以后发布的包。此方式会在本机重新签名，并一起安装简牍和 Nova 命令行工具。

```sh
brew tap bigduu/tap
brew trust bigduu/tap
brew install --cask bigduu/tap/bodhi
```

</details>

## 跑第一个任务

1. **打开菩提。** 首次启动会自动下载引擎和界面。下载遇到问题时，可以在启动页的「下载设置」里切换下载源或设置代理。
2. **接入模型。** 在「设置 → 提供方」中添加提供方、密钥和模型，保存后在「默认模型偏好」里选为「对话」模型并按提示保存。支持 OpenAI、Anthropic、Gemini 和兼容 OpenAI 接口的服务。
3. **选一个项目。** 新建会话，选择本地的 Zenith 文件夹，或其他在 README 中写明测试命令的项目，发送下面这句话。

> 读一下根目录的 README，找出这个仓库自己的测试命令。只给出命令，先别执行，也不要改文件。

<details>
<summary>在示例 README 里找到测试命令，跳过执行</summary>

![在示例 README 里找到测试命令，跳过执行](docs/readme-refresh/demos/first-task-zh.gif)

</details>

展开文件读取记录，核对命令。如果选的是 Zenith，答案应该和[参与开发](#参与开发)里的测试命令一致。确认后可以继续问「运行这条命令。如果测试失败，找出第一个失败的用例并解释原因，先别改代码。」

会话保存在本机。你配置的模型服务和远程工具可能收到任务中用到的文件内容和命令输出。

## 在 Kanban 看板上跟进任务

展开受阻的测试卡片，查看它为什么要等构建完成。随着各步骤完成，卡片会在看板上移动，进度从 25% 更新到 100%。

![测试等待构建完成，随后继续执行。](docs/readme-refresh/demos/kanban-zh.gif)

[动手试试](https://bigduu.github.io/Pavilion/tour/?lang=zh) · 分派两个子代理，补上缺失的封面，再决定是否允许执行 `npm test`。交互示例在浏览器本地运行。

## 实测表现

| 测了什么 | 结果 |
| --- | --- |
| [Bamboo 读取历史消息](https://github.com/bigduu/Bamboo-agent/pull/3663) | 在 2 万条模拟消息中读取首页 100 条，进程内热查询 50 次，P95 从 14.832 ms 降至 **0.143 ms**。含回放的冷读取耗时 60.402 ms。这里不计模型响应时间。 |
| [Terminal-Bench 2.1 本地子集](https://github.com/bigduu/Bamboo-agent/blob/dev/docs/benchmarks/terminal-bench-2.1-2026-11-15/README.md) | Bamboo 使用 DS Flash high 和自动权限，通过 **60/78 题（76.92%）**。其中 51 题正常退出，9 题超时后通过验证。 |
| [简牍记忆检索](https://github.com/bigduu/Jiandu#memory-benchmarks) | 在 LongMemEval-S 的 470 道可回答问题中，简牍 v0.7.0 在前三条结果里命中至少一个标注会话的比例为 **92.8%**（436 题），找齐全部标注会话的比例为 **73.4%**（345 题）。 |

## 终端与扩展

| 我想做什么 | 从哪里开始 |
| --- | --- |
| 在终端跑同一个任务，或把智能体接入自己的应用 | [班布 Bamboo](https://github.com/bigduu/Bamboo-agent/blob/dev/README.zh-CN.md#开始使用) 提供命令行、HTTP API 和 Rust SDK。 |
| 把一个目标分给多个会话，跟进进度、收集结果 | [Bamboo Supervisor](https://github.com/bigduu/Bamboo-agent/blob/dev/README.zh-CN.md#supervisor) 负责分派和汇总。 |
| 在 Claude Code、Codex 和 Cursor 之间共享项目决定 | 让这些工具通过 MCP 连接同一个[简牍 Jiandu](https://github.com/bigduu/Jiandu/blob/main/README.zh-CN.md#安装) 本地记忆库。 |
| 让助手操作桌面应用 | 配置 [Nova](https://github.com/bigduu/Nova/blob/master/README.zh-CN.md#安装)，按需授予系统权限。 |
| 离开电脑后，在飞书、Lark 或 Telegram 里继续会话 | 为 Bamboo 安装[鹊 Magpie](https://github.com/bigduu/Magpie/blob/main/README.zh-CN.md#安装) 并配置机器人。 |

### 更多演示

<details>
<summary>创建 Harbor 项目，起草第一个任务</summary>

![创建 Harbor 项目，起草第一个任务](docs/readme-refresh/demos/project-workspace-zh.gif)

</details>

<details>
<summary>在简牍本地控制台找回周五发布规则</summary>

![在简牍本地控制台找回周五发布规则](docs/readme-refresh/demos/memory-console-zh.gif)

</details>

<details>
<summary>让 Nova 勾选三项检查并生成审核摘要</summary>

![让 Nova 勾选三项检查并生成审核摘要](docs/readme-refresh/demos/browser-checklist-zh.gif)

</details>

## 路线图

在[发布记录](https://github.com/bigduu/Bodhi-AI/releases)里查看已上线的功能。以下三个方向可以在 GitHub 上跟进和讨论。

- [人与助手共用浏览器](https://github.com/bigduu/Zenith/issues/285) — 让助手操作你正在查看的页面。
- [桌面插件管理](https://github.com/bigduu/Zenith/issues/374) — 在菩提里发现、安装和管理可选工具。
- [Nova 的系统授权](https://github.com/bigduu/Zenith/issues/185) — 减少菩提升级后重复授权的次数。

## 参与开发

[菩提桌面端](https://github.com/bigduu/Bodhi-AI/blob/main/docs/development.zh-CN.md)负责启动 Bamboo 和加载 [Lotus Next 界面](https://github.com/bigduu/lotus-next/blob/main/README.zh-CN.md#从源码试用)。Bamboo 连接模型并执行工具。[Bodhi Server](https://github.com/bigduu/bodhi-server/blob/main/README.zh-CN.md) 为团队提供可选的账号、路由和配额服务。[Pavilion](https://github.com/bigduu/Pavilion/blob/main/README.zh-CN.md) 维护[官网](https://bigduu.github.io/Pavilion/?lang=zh)和使用指南。

[Dubhive（枢巢）](https://github.com/bigduu/Dubhive/blob/main/README.zh-CN.md) 是规划中的可选项目协作平台，负责目标、工单、看板与跨主机调度。Bamboo 可以独立完成本机任务。

Zenith 记录了九个子仓库的源码版本，可能与桌面版实际下载的组件版本不同。要一起检出这些源码，运行以下命令。

```sh
git clone --recurse-submodules https://github.com/bigduu/Zenith.git
cd Zenith
git submodule status
```

已有普通克隆时，在仓库根目录运行 `git submodule update --init --recursive`。功能改动请提交到对应仓库。

在 Zenith 根目录运行仓库策略测试，需要 Git、Node.js 和 Ruby。

```sh
node --test scripts/repository-policy.test.cjs
```

[贡献说明](./AGENTS.md) · [交付流程](docs/delivery-workflow.md) · [菩提发布手册](https://github.com/bigduu/Bodhi-AI/blob/main/docs/releasing.md) · [MIT 许可证](./LICENSE)
