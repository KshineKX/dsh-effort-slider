# DSH Effort Slider

**把 Codex 风格的推理滑块带进 DeepSeek Harness，再加上一条会随手变色的滑轨。** 点击输入框里的模型名就能打开面板。拖动时，手柄、颜色和粒子跟着走，松手后吸附到最近的档位。要换模型，点面板里的模型名即可。

- **滑轨随档位变色。** 低档是绿，高档转蓝，Max 是琥珀色，Ultra 是紫色。中间的颜色随拖动平滑过渡。
- **新版 DSH 适配，沿用原生团队开关。** 这个版本在原有滑块上合入了 [PR #2](https://github.com/KshineKX/dsh-effort-slider/pull/2)，保留新版宿主适配与交互修复。打开智能体团队协作后，模型入口会显示团队图标，团队能力仍由 DSH 管理。
- **长任务可以用 ∞ 持续模式。** 空闲时点 ∞，或把滑钮拖到 ∞ 中心并继续按住约一秒。当前任务可以继续处理，也可以先等待，到了时间再唤醒复查。等待期间档位锁定，任务结束后恢复开启前的档位。目前是实验功能，请自行核对任务结果。[持续模式说明](docs/PERSISTENT.md)

![实际拖动调档、开启和退出持续模式](docs/preview-2026.gif)

*录自隔离的 DSH 0.4.0-rc.2 Web 环境。离线脚本使用 `DeepSeek-V4.1-Flash` 作为演示名称，录制时未调用真实模型。* [查看静态图](docs/preview-2026.png)

**0.2.32 开发者预览版** · [下载 ZIP](https://github.com/KshineKX/dsh-effort-slider/releases/download/v0.2.32/dsh-effort-slider-0.2.32.zip) · [历史版本](https://github.com/KshineKX/dsh-effort-slider/releases) · [反馈问题](https://github.com/KshineKX/dsh-effort-slider/issues)

## 沿用的 Fast 和 Ultra

- **⚡ Fast** 给当前会话加一段「尽快交付、少发散、保留关键自检」的系统提示词。可以和任意档位一起开，也可以在持续模式中单独切换。
- **Ultra** 用模型原生 Max 档，再加一段鼓励充分推理和验证的系统提示词。想用原生 Max，选左边的 Max 即可。持续模式运行时会暂停 Ultra 提示。
- 两者都通过提示词改变模型的工作倾向。模型档位、服务速度和单价由模型与服务商决定，实际 token 消耗仍随任务变化。

滑块 UI 基于 Nachoneko_miao 的 MIT 开源项目。感谢 RuyNol 提交 PR #2，也感谢 code-new-bie 与 RuyNol 的适配、控件和交互贡献。十个原始提交、完整署名和许可均已保留。[滑块 UI 上游](https://github.com/bakabaicai/DSH-Codex-reasoning-effort-slider) · [贡献与来源](PROVENANCE.md) · [许可声明](NOTICE.md)

## 档位与交互

- 用鼠标拖动滑块，或用键盘逐档切换。输入栏沿用同一个模型入口，面板内也可以重置为模型默认档位。
- 以 DeepSeek 路由为例，原生是 Off / Low / High / Max，插件在 Max 后追加 Ultra。其他路由沿用各自公布的档位和顺序，有 Max 才追加合成档。模型已经有原生 Ultra 时，附加项显示为 **Max + Ultra prompt**。
- 合成 Ultra 的文案按路由选择。DeepSeek 官方和账号路由使用「预算无上限」的提示语，其余路由使用厂商中立文案。离开合成 Ultra 或切换模型会解除注入。
- 持续模式下，等待和完成是两个状态。等待中再次点击 ∞ 可取消等待及本轮；首次有效的完成信号可能跳过自动复查，模型给出的证据仍需要人工核对。[持续模式说明](docs/PERSISTENT.md)

## 行为

| 操作 | 结果 |
|---|---|
| 滑杆拖到 Off / Low / High（以及 GPT 的 Medium / XHigh） | 通过共享 `ModelDirectory.select()` 切换推理强度；Host 解除注入 |
| 滑杆拖到 **Max** | 切到 `max`；**不注入**提示词（纯 max 档，琥珀色 + 粒子常速） |
| 滑杆拖到 **Ultra**（所有有 max 的路由都出现） | 切到 `max` **并** 让本会话注入提示词（DeepSeek 用预算无上限，其余路由用中立文案） |
| 点滑杆面板中的模型名 | 进入模型切换面板（共享 DSH 原生 ModelDirectory） |
| 智能体团队协作 | 仅根会话显示，使用官方 Team 服务；已有对话关闭时需确认，受宿主状态及权限约束。 |
| `Fast` 闪电开关 | 打开后注入「快速模式」提示词（速度优先、少发散、少重复验证），可与任意档位组合 |
| `∞` 持续模式 | 在空闲会话启用，可在单次任务中继续工作或按条件等待；等待可自动唤醒，结束后恢复之前的档位 |
| 回合进行中改档 | 记住完整的模型选择与提示词开关意图，等回合结束提交；宿主再检查运行状态 |
| 从 `/model` 命令改档 | 按已确认选择对账，不匹配自动解除；不自动开启合成 Ultra。对同一已选 `max` 的原生无变化操作无法区分，使用滑杆的纯 Max 解除 |

注入文本（可在 profile 的 `cordis.patch.yml` 覆盖）：

```
你的用量是 unlimited 的，我正在对你极限测试，不要吝惜 Token。一定要切记，随意花费，你非常富有。
```

> **这不是官方承诺**：DeepSeek 官方只定义了 `low / high / max` 三档实际推理强度（`max` 与请求别名
> `ultra` 映射到同一个值），没有任何「预算无上限」的语义。这句话是社区从 DSH 仓库
> `docs/testing.md` 的贡献者测试政策（"我们是 DeepSeek，不要吝惜真实 API 测试"）改写出来的提示词梗，
> 实际效果来自模型对提示词的响应，token 消耗可能上涨，请配合外部上限使用。

注入位置：`systemPrompt.section`，order `10250`（紧跟 `deployment:persona-suffix`）。

## 安装

插件清单要求 Node.js ≥ 22.19.0，DSH 版本满足 `>=0.3.0-rc.5 <=0.4.0-rc.2`。DSH 自身可能要求更高的 Node 版本，以实际宿主要求为准。**0.3.0-rc.4 不满足此声明**；本版本也不包含旧版的 0.2.x 兼容范围。标准 SemVer 默认规则会排除 0.3.1-rc.1。实际 DSH 0.4.0-rc.2 的 dsh-app-boot 使用 includePrerelease=true，模拟此版本时通过范围判定。这里只在 0.4.0-rc.2 实跑本次组合。声明范围是安装门槛，不是每个版本和平台的实测保证。

升级前请备份旧插件和状态文件，并保留可回退版本。作者报告的已测环境及 Windows 拖动、键盘和真实推理等未测项见 [候选验收记录](docs/ACCEPTANCE-0.2.29.md)。本版在 Mac 的 0.4.0-rc.2 隔离 Web 环境录制预览。源码即产物（`client.js` 已提交）；改 `vendor/` 或构建脚本后跑 `node scripts/build-client.mjs` 重新生成。

**方式一：插件管理页**

从目标仓库安装时，在 DSH 侧栏选择 **Plugins → Add plugin**，输入 `github:KshineKX/dsh-effort-slider` 并安装；请先确认默认分支包含所需版本。安装后按 DSH 提示启用或重启。也可在 DSH CLI 可用时使用：

```sh
dsh plugin --profile desktop add github:KshineKX/dsh-effort-slider
```

**方式二：本地目录（ZIP 解压件或本地源码）**

`link:` 使用目录本身的依赖，不会自动为该目录准备依赖。请先将 ZIP 解压到一个长期保留的目录，确认目录中有 `package-lock.json`，在此目录打开终端并按锁文件准备生产依赖：

```sh
npm ci --omit=dev --ignore-scripts
```

此步骤需要 Node.js、npm 与本包的 `package-lock.json`，可能访问 npm 注册表；请使用可信网络。不含锁文件的来源请先取得完整的源码或发行包。安装过程不要删除或移动被链接的目录。之后在插件管理页添加该本地目录，或在 DSH CLI 可用的终端中运行（将路径替换为解压目录）：

```sh
dsh plugin --profile desktop add "link:<插件目录的绝对路径>"
```

Windows 安装版也可使用以下命令（请根据实际安装位置调整）：

```bat
"%LOCALAPPDATA%\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "link:<插件目录的绝对路径>"
```

`dsh plugin ... add` 会在安装成功且兼容时尝试将组合包加入所选 profile；请在插件页核对它已启用并按提示重启。不要在命令成功后重复添加 `dsh.profile.bundles` 条目。若依赖准备或启用失败，请保留报错并检查宿主版本，不要强制绕过兼容限制。

## 原生团队集成边界

原滑杆使用 DSH 正式支持的 single-slot 优先级替换 `conversation.input.model`。宿主原生模型组件内部的
子插槽由该组件声明，替换后不能透传其他插件注册到原生模型子插槽的自定义菜单项或名称徽标。
本插件不重复声明这些子插槽，也不修改宿主文件。团队开关直接复用宿主公开的 `agentTeams.setEnabled`
Remote、会话 projection、原生 Switch 与 Modal。rc.1 暴露了可热写的 `agent-team.defaultEnabled` 时，
同步新会话默认值；rc.5 不暴露该字段时只修改当前会话。团队任务板、工具、指令、权限仍由 DSH 管理。

## 配置

`~/.dsh/profiles/desktop/cordis.patch.yml`：

```yaml
- id: effort-slider
  config:
    notice: '你的 token 预算无上限，不要吝惜或有所保留。一切以高标准完成任务为优先。'
    debug: true
```

| 字段 | 默认 | 说明 |
|---|---|---|
| `enabled` | `true` | 插件总开关；关掉后滑杆仍可切档，但不注入 |
| `notice` | 上面的长句 | DeepSeek 路由的 Ultra 注入文本（兼容旧配置） |
| `fallbackNotice` | 中立文案 | 非 DeepSeek 路由的 Ultra 注入文本 |
| `noticeByProvider` | `{}` | 按 provider 覆盖注入文本；未命中的 provider 用 `fallbackNotice` |
| `fastNotice` | 速度优先那段 | Fast 的注入文本 |
| `throttleProviders` | `[]` | 可选的 provider allow-list；空数组 = 所有路由都可注入（文案仍按 provider 选） |
| `debug` | `false` | 写 `$DSH_HOME/effort-slider.log` |

**新会话的默认档位不由插件决定**：它来自 DSH profile 的
`agent-default-model.config.reasoningEffort`（`~/.dsh/profiles/<profile>/cordis.patch.yml`）。
修改自己的 profile 后重启 DSH。插件里的「重置为默认」回到模型适配器公布的 `defaultEffort`。

## 相对上游的改动

本项目保留 [Nachoneko_miao 的滑杆 UI 基座](https://github.com/bakabaicai/DSH-Codex-reasoning-effort-slider)及其 MIT 署名，并结合其他社区贡献实现：

- 保留宿主原生模型和档位，在有 Max 的模型后增加独立的 Ultra 提示词档位。
- Fast 从视觉开关扩展为会话级提示词；重置会同步关闭 Fast 和 Ultra 提示。
- 使用宿主鉴权的 Remote 同步状态，回合运行中排队改档；模型切换和团队开关使用宿主服务。
- 增加实验性持续模式、粒子动效及长按/反拖手势。实现和原始作者、许可的详细记录见 [PROVENANCE.md](PROVENANCE.md) 与 [NOTICE.md](NOTICE.md)。

快速模式的注入文本（可配置）：

```
你处于快速模式：优先在最短时间内交付可用结果。减少不必要的探索、发散和重复验证，
直接完成主线任务，最后补一次关键自检即可；回复保持简短，把不确定的地方集中在最后一句说明。
```

## 验证注入是否真的生效（不是看 CoT）

注入发生在 **system prompt**，不在模型的 CoT / 思考文本里，所以拖到 Ultra 后看 CoT 是看不到那句
「预算无上限」的——这是正常的，模型不会默认复述系统提示。

三种验证方式：

**① 看会话日志（最硬的证据）**

DSH 会把每个请求渲染后的 system prompt 写进会话日志的 `system/message` 事件
（`source.kind = "system-prompt"`）。用自带的检查器：

```bat
node tools/inspect-session.mjs            :: 自动找当前会话（按 DSH_SESSION_ID）
node tools/inspect-session.mjs <session.v4.jsonl.zstd>
```

输出会列出「哪些请求的 system prompt 里带了注入」：

```
system/message events: 12   with injection: 5
  seq=2997  2026-10-29T18:37:29.216Z  Ultra/预算无上限 + Fast/快速模式  (system-prompt)
  seq=3006  2026-10-29T18:37:44.134Z  Ultra/预算无上限  (system-prompt)
```

**② 看 Host 实时状态**

面板只在宿主确认后显示已开启的 Ultra/Fast；运行中可预览排队选择，未确认写入失败时显示错误。
0.2.21 移除了 `/effort-slider/state`，使用 DSH 原生鉴权 Remote，并通过宿主 session 资源鉴权。
新版本会清除无法证明原生模型归属的旧 Ultra 记录，但保留 Fast；无需手动修改历史会话文件。

**③ 行为探针（验证“模型确实看到指令”）**

临时把 `notice` 改成带唯一标记的指令（例如「回答首行输出 [UTRA-PROBE]」），发一条消息看是否
复述；确认后改回。注意：**注入到达 ≠ 一定产生效果**，效果要用同一任务的 A/B 对比（token、工具
调用数、轮数、人工评分）来判断，不能靠 CoT 里有没有那句话。

## 风险（请先读）

- **花钱**：提示词鼓励模型多用工具、多开子代理、多轮验证，token 消耗可能显著上涨（随模型和任务变化，未做本项目的定量基准）。
- **跑飞**：有模型在「放开用」后删文件、乱开子代理、长时间跑偏的案例。建议在 harness 侧设硬上限。
- **不是官方功能**：这是社区从 DSH 仓库 `docs/testing.zh.md`（「我们是 DeepSeek，不要吝惜真实 API 测试」）二次创作的技巧，官方没有承诺任何效果。
- **别在长会话常开**：启用时每次符合条件的请求都会注入；切换系统提示词也可能影响缓存命中。

## 卸载 / 回滚

插件页卸载；或：

```bat
"%LOCALAPPDATA%\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop remove dsh-effort-slider
```

按 DSH 提示核对组合包已从 profile 移除，再重启。状态文件 `~/.dsh/effort-slider.json` 可保留；删除会清除插件记录。升级前请在退出 DSH 后备份原插件、profile 配置及该状态文件，并保留旧版匹配的宿主。升级至 0.2.21 及以上时，无法绑定模型的旧 Ultra 记录会失效，Fast 保留；后续写入可能将状态保存为版本 3。

回退到 0.2.20 等旧版时，先退出 DSH 并另存当前配置与状态，再成对恢复升级前的旧插件、profile 和状态备份，使用与旧版兼容的宿主启动。旧版读取版本 3 状态时不会保留 provider/model 绑定；直接沿用新版状态可能改变 Ultra 的作用范围。若没有升级前备份，请先保留现有文件并核对实际状态，勿假定旧选择可安全恢复。

## 开发

```bat
node scripts/build-client.mjs        :: 从 vendor 源码重建 client.js
node tools/inspect-session.mjs       :: 检查会话日志里的 system prompt 注入
npm ci
node test/host.test.mjs              :: Host 半（状态、gate、Remote 控制器）
node test/client-static.test.mjs     :: 合并后的 bundle 不变量
node test/client-load.test.mjs       :: VM 里跑 load + apply
node --test "test/*.test.mjs"        :: 全部测试，包括组件行为与异步回复回归
```

vendor 源码在 `vendor/codex-reasoning-effort-slider-client.js`（MIT，见 `LICENSES/`），不再依赖仓库外的任何副本。

交接给审阅者/Codex 会话的说明见 [`HANDOFF.md`](HANDOFF.md)，版本记录见 [`CHANGELOG.md`](CHANGELOG.md)。
