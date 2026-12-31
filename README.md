# Bodhi AI

[Download](https://github.com/bigduu/Bodhi-AI/releases/latest) · [Interactive tour](https://bigduu.github.io/Pavilion/tour/?lang=en) · [Quickstart](#run-your-first-task) · [CLI & extensions](#cli-and-extensions) · [Roadmap](#roadmap) · [简体中文](./README.zh-CN.md)

Bodhi is an open-source desktop AI assistant. Pick a project folder and a model, then ask Bodhi to read code, edit files, or run tests. In the same chat, you can inspect the files it read, review commands and their output, and respond to approval requests.

Zenith is the source repository for Bodhi. Desktop users only need to install **Bodhi**. Prefer the terminal? Start with [Bamboo](https://github.com/bigduu/Bamboo-agent/blob/dev/README.md#try-it).

**Is the website ready to launch?** Two subagents check the design and the build in parallel. All 24 tests pass. Open the design review and you’ll see what the tests missed — the mobile page has no cover image.

![Two subagents finish their checks. Open the design review beside the main chat.](docs/readme-refresh/demos/delegation-en.gif)

*Recorded in the Lotus Next web interface with simulated Bamboo events. The sample results and animation speed are illustrative.*

## Install Bodhi

[Download the latest desktop release](https://github.com/bigduu/Bodhi-AI/releases/latest) for Apple Silicon Macs (macOS 13.5+), Windows (x64 or ARM64), or Linux (x64 or ARM64).

<details>
<summary>Installer formats, terminal installation, and Homebrew</summary>

| Platform | Installer suffix |
| --- | --- |
| macOS 13.5+ on Apple Silicon | `aarch64.dmg` |
| Windows x64 or ARM64 | `x64-setup.exe` or `arm64-setup.exe` |
| Linux x64 or ARM64 | `.AppImage`, `.deb`, or `.rpm` for your architecture |

The macOS app is not yet notarized. For manual installs, see the [local signing script](https://github.com/bigduu/Bodhi-AI/blob/main/scripts/self-sign-macos-app.sh). The Windows installer is unsigned. [Track macOS signing](https://github.com/bigduu/Bodhi-AI/issues/75)

**Terminal installation** works on the Macs listed above and on APT-based Linux x64. The [script](https://bigduu.github.io/Pavilion/install.sh) verifies the installer. On macOS it installs to `~/Applications`. On Linux it needs Python 3 or `jq` and prompts for sudo and APT confirmation.

```sh
curl -q --proto '=https' --proto-redir '=https' --tlsv1.2 -fsSL https://bigduu.github.io/Pavilion/install.sh | sh
```

**Homebrew** is available on Apple Silicon Macs. `brew trust` trusts [this tap](https://github.com/bigduu/homebrew-tap) and its future packages. The cask re-signs Bodhi locally and also installs the Jiandu and Nova command-line tools.

```sh
brew tap bigduu/tap
brew trust bigduu/tap
brew install --cask bigduu/tap/bodhi
```

</details>

## Run your first task

1. **Open Bodhi.** On first launch, it downloads the engine and interface for you. If a download stalls, open **Download settings** on the startup screen to change the source or set a proxy.
2. **Connect a model.** In **Settings → Provider**, add a provider, its key, and a model. Save, then select it for **Chat** under **Default model preferences** and confirm. Bodhi supports OpenAI, Anthropic, Gemini, and OpenAI-compatible endpoints.
3. **Pick a project.** Start a new chat, choose your local Zenith folder or another project whose README documents how to run tests, and send this prompt.

> Read the root README and give me this repository's own test command. Don't run it or change any files.

<details>
<summary>Find the test command in a sample README without running it</summary>

![Find the test command in a sample README without running it](docs/readme-refresh/demos/first-task-en.gif)

</details>

Expand the file read in the chat to check the answer. For Zenith, it should match the test command under [Contributing](#contributing). When you're ready, follow up with “Run that command. If any tests fail, explain the first failure. Leave the code unchanged.”

Sessions stay on your computer. Model providers and remote tools you configure may receive file contents and command output from your task.

## Follow a task on the Kanban board

Expand the blocked test card to see why it’s waiting for the build. As each step finishes, the board moves the cards and updates progress from 25% to 100%.

![A blocked test waits for the build, then finishes.](docs/readme-refresh/demos/kanban-en.gif)

[Interactive tour](https://bigduu.github.io/Pavilion/tour/?lang=en) · Dispatch two subagents, add the missing cover and decide whether to allow `npm test`. The interactive example runs locally in your browser.

## Benchmarks

| What was measured | Result |
| --- | --- |
| [Bamboo history reads](https://github.com/bigduu/Bamboo-agent/pull/3663) | Warm P95 fell from 14.832 to **0.143 ms** over 50 in-process requests for the first 100 of 20,000 synthetic messages. Cold read with replay took 60.402 ms. Excludes model time. |
| [Terminal-Bench 2.1 local subset](https://github.com/bigduu/Bamboo-agent/blob/dev/docs/benchmarks/terminal-bench-2.1-2026-11-15/README.md) | Bamboo passed **60/78 tasks (76.92%)** with DS Flash high and Auto permissions. Of these, 51 exited normally and 9 passed verification after timeout. |
| [Jiandu memory retrieval](https://github.com/bigduu/Jiandu#memory-benchmarks) | On 470 answerable LongMemEval-S questions, Jiandu v0.7.0 returned at least one labeled session in the top three for **92.8%** (436) and all labeled sessions for **73.4%** (345). |

## CLI and extensions

| I want to… | Where to start |
| --- | --- |
| Run the same task in a terminal or build an agent into my app | [Bamboo](https://github.com/bigduu/Bamboo-agent/blob/dev/README.md#try-it) provides a CLI, HTTP API, and Rust SDK. |
| Split a goal across sessions and track progress | [Bamboo Supervisor](https://github.com/bigduu/Bamboo-agent/blob/dev/README.md#supervisor) assigns work and collects results. |
| Share project decisions across Claude Code, Codex, and Cursor | Connect each client to the same local [Jiandu](https://github.com/bigduu/Jiandu/blob/main/README.md#install) memory store over MCP. |
| Let an agent use desktop apps | Set up [Nova](https://github.com/bigduu/Nova/blob/master/README.md#install) and grant the system permissions you need. |
| Continue a session from Feishu, Lark, or Telegram | Install [Magpie](https://github.com/bigduu/Magpie/blob/main/README.md#install) in Bamboo and configure your bot. |

### More demos

<details>
<summary>Create the Harbor project and draft its first task</summary>

![Create the Harbor project and draft its first task](docs/readme-refresh/demos/project-workspace-en.gif)

</details>

<details>
<summary>Look up the Friday release rule in Jiandu’s local console</summary>

![Look up the Friday release rule in Jiandu’s local console](docs/readme-refresh/demos/memory-console-en.gif)

</details>

<details>
<summary>Have Nova confirm three checks and generate a review summary</summary>

![Have Nova confirm three checks and generate a review summary](docs/readme-refresh/demos/browser-checklist-en.gif)

</details>

## Roadmap

See [desktop releases](https://github.com/bigduu/Bodhi-AI/releases) for what has shipped. Join the design and implementation discussions in these public issues.

- [Shared browser](https://github.com/bigduu/Zenith/issues/285) — Let the agent work in the browser page you're viewing.
- [Desktop plugin management](https://github.com/bigduu/Zenith/issues/374) — Discover, install, and manage optional tools in Bodhi.
- [Nova permissions](https://github.com/bigduu/Zenith/issues/185) — Reduce repeat permission prompts after Bodhi upgrades.

## Contributing

The [Bodhi desktop app](https://github.com/bigduu/Bodhi-AI/blob/main/docs/development.md) starts Bamboo and loads the [Lotus Next interface](https://github.com/bigduu/lotus-next/blob/main/README.md#try-it-from-source). Bamboo calls models and runs tools. Teams can use [Bodhi Server](https://github.com/bigduu/bodhi-server/blob/main/README.md) for accounts, routing, and quotas. [Pavilion](https://github.com/bigduu/Pavilion/blob/main/README.md) hosts the [website](https://bigduu.github.io/Pavilion/?lang=en) and guides.

[Dubhive](https://github.com/bigduu/Dubhive) is an optional project coordination platform in design. It will manage goals, tickets, boards and scheduling across execution hosts. Bamboo can run local tasks independently.

Zenith pins nine source repositories. These revisions can differ from the components the desktop app downloads. To check out the pinned sources together, run the following commands.

```sh
git clone --recurse-submodules https://github.com/bigduu/Zenith.git
cd Zenith
git submodule status
```

For an existing clone, run `git submodule update --init --recursive` at the repository root. Submit feature changes to the repository that owns the code.

Run Zenith's repository policy tests from the root with Git, Node.js, and Ruby installed.

```sh
node --test scripts/repository-policy.test.cjs
```

[Contributor instructions](./AGENTS.md) · [Delivery workflow](docs/delivery-workflow.md) · [Bodhi release guide](https://github.com/bigduu/Bodhi-AI/blob/main/docs/releasing.md) · [MIT license](./LICENSE)
