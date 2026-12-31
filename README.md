# dsh-effort-slider

> **0.2.32 开发者预览版。** 基于 PR #2 的宿主适配，接入实验性的 [持续模式](docs/PERSISTENT.md) 和滑块交互。插件作者与来源见 [PROVENANCE.md](PROVENANCE.md)。原 PR 的验收不涵盖本次整合。
>
> 空闲会话点击 ∞ 或拖到右端按住约 1 秒。开启后锁定档位，暂停 Ultra 提示，Fast 可独立切换。等待不代表完成：到期后可自动唤醒复查，真正结束后恢复原档；等待中再次点击会中止等待及本轮。首次 complete 可跳过复核，验收证据仍需自行检查。

DSH（DeepSeek Harness）composer 里的 **Codex 质感推理强度滑杆**。UI 基于 MIT 许可的
[DSH-Codex-reasoning-effort-slider](https://github.com/bakabaicai/DSH-Codex-reasoning-effort-slider)
（作者 Nachoneko_miao，以 Codex 桌面版滑块为灵感）——本仓库在原 UI 基础上接了「**最右档
Ultra = 火力全开**」的 Host 注入：拉到最右时按 provider 向系统提示词追加一段行为指导（DeepSeek 使用「预算无上限」，其他路由使用中立文案），切到其他档位后解除。

> 这不是给模型加额度。它只改变模型的行为倾向；真实计费仍按 token 用量计算，消耗可能上涨，幅度取决于模型和任务；本项目未做统一增幅基准。详见下面的「风险」。
>
> Codex 原版有 `Fast` 装饰开关（原 README 注明无实际作用）。本插件把它**做成有实际作用**：
> 打开后按会话注入一段「快速模式」提示词（速度优先、少发散、少重复验证），不改变模型速度或单价，但可能改变实际 token 消耗；这是本仓库相对上游的语义改动之一。另外修正了上游滑轨的填充算法：最右档现在
> 会填满整条滑轨，不再在手柄后面留半格灰色。

![滑杆与持续模式动画示意](docs/preview-2026.gif)

[查看静态图](docs/preview-2026.png)

*预览动画根据隔离界面重绘并模拟粒子循环，并非实机操作录屏；模型名称 `DeepSeek-V4.1-Flash` 仅用于展示，实际可选模型和档位由你的 DSH 配置决定。*

[下载 0.2.32 开发者预览包](https://github.com/KshineKX/dsh-effort-slider/releases/download/v0.2.32/dsh-effort-slider-0.2.32.zip) · [版本与历史下载](https://github.com/KshineKX/dsh-effort-slider/releases)

当前版本为 0.2.32；PR 宿主适配基线为 0.2.29。插件清单声明的 DSH 版本范围是 `>=0.3.0-rc.5 <=0.4.0-rc.2`；这不代表范围内每个版本和平台均已实测。作者报告的 Windows Desktop 0.4.0-rc.2 安装、入口与弹层检查及其未验证项见 [候选验收记录](docs/ACCEPTANCE-0.2.29.md)。界面动画为重绘示意，实际功能与限制以本文为准。

项目仓库：[KshineKX/dsh-effort-slider](https://github.com/KshineKX/dsh-effort-slider) · 问题反馈：[GitHub Issues](https://github.com/KshineKX/dsh-effort-slider/issues)。本版宿主基线由 [PR #2](https://github.com/KshineKX/dsh-effort-slider/pull/2) 提供，来源与作者见 [PROVENANCE.md](PROVENANCE.md)。请勿在公开反馈中包含密钥、私人会话或其他敏感资料。

## 它是什么

- 输入栏仅保留原有的模型＋思考强度滑动组件。点击后直接打开滑杆面板，点击面板中的模型名切换模型。滑杆保留模型名、当前档位、`Fast` 闪电开关、重置、滑杆、
  粒子、连续渐变与持续模式按钮。面板底部集成 DSH 原生 Switch「智能体团队协作」，调用官方 Team Remote、读取宿主 projection，并在支持的宿主保存新会话默认值。开启后在原有模型入口内显示团队图标。没有重复的推理等级或第二个模型入口。
- **拖动是连续跟手的**：按住手柄时手柄与填充跟随指针，松手后吸附到最近档位并提交；键盘可逐档操作。
- 移除固定白色档位圆点，保留流动粒子、渐变和档位吸附。
- **持续模式**：空闲时点击或长按 `∞` 启用；同一任务可以继续处理、等待并在计时到达或收到引导后复查。等待不等于完成，结束后恢复原档；完整限制与使用方法见 [持续模式说明](docs/PERSISTENT.md)。
- **档位 = 模型真实档位 + 一个 UI 合成档**：
  - DeepSeek 路由：模型公布 `off / low / high / max`，面板显示 **Off / Low / High / Max / Ultra** 五档；
  - 其它路由：保留适配器返回的全部原生 ID、名称与顺序，包括 `none`、`minimal`、原生 `ultra` 和未知档位；有 `max` 才追加合成档。已有原生 `ultra` 时，合成档显示为 **Max + Ultra prompt**，不会覆盖原生 Ultra。
  - **Ultra 不是官方档位**：它与 `Max` 的 wire 值相同（都是 `max`，DeepSeek 官方没有更高的真档位），
    唯一区别是 Ultra 会让 Host 注入提示词；`Max` 则不带任何注入，并且有自己的琥珀色和粒子速度。
  - **注入文案按 provider 选**：DeepSeek 路由（`deepseek-official` / `deepseek-account`）用「预算无上限」
    原文；OpenAI / Claude 等其余路由用厂商中立文案（「预算充足；优先把任务做完整做对，不要为省步数
    跳过验证」），不会把「我们是 DeepSeek」这种假前提发给别的厂商。离开合成 Ultra 或切换模型会解除；宿主按捕获的 provider/model/effort 精确匹配，非匹配请求不注入。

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
> 实际效果是行为暗示，不是额度或能力增强；实测通常会提高 token 消耗，请配合外部上限使用。

注入位置：`systemPrompt.section`，order `10250`（紧跟 `deployment:persona-suffix`）。

## 安装

插件清单要求 Node.js ≥ 22.19.0，DSH 版本满足 `>=0.3.0-rc.5 <=0.4.0-rc.2`。DSH 自身可能要求更高的 Node 版本，以实际宿主要求为准。**0.3.0-rc.4 不满足此声明**；本版本也不包含旧版的 0.2.x 兼容范围。标准 SemVer 默认规则会排除 0.3.1-rc.1。实际 DSH 0.4.0-rc.2 的 dsh-app-boot 使用 includePrerelease=true，模拟此版本时通过范围判定。这里只在 0.4.0-rc.2 实跑本次组合。声明范围是安装门槛，不是每个版本和平台的实测保证。

升级前请备份旧插件和状态文件，并保留可回退版本。作者报告的已测环境及 Windows 拖动、键盘和真实推理等未测项见 [候选验收记录](docs/ACCEPTANCE-0.2.29.md)；Mac 实际宿主适配另需验证。源码即产物（`client.js` 已提交）；改 `vendor/` 或构建脚本后跑 `node scripts/build-client.mjs` 重新生成。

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
