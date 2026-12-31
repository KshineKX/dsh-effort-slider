# CHANGELOG

## 0.2.32（开发者预览）

- 修正仓库、问题反馈元数据与入口；保留上游来源、PR 贡献者署名和 MIT 许可。
- 更新滑杆与持续模式预览示意、功能说明及下载入口。
- 澄清本地 link 安装的依赖准备与启用核对；旧版回退时成对恢复插件、profile 和状态备份。
- 运行时代码和兼容范围不变；0.2.29 与 0.2.31 的组合版主体已在隔离 Web profile 中验证升级和回退；本版仅修改文档、包元数据和预览图，其他宿主与正式桌面升级另需验证。

## 0.2.30（开发者预览）

- 基于 PR #2 的宿主适配整合实验性持续模式、滑杆手势和团队开关；保留原作者提交、许可与来源记录。
- 等待可到期或由引导唤醒，等待不代表完成；结束后返回先前选择的档位。Fast 可独立切换。
- 首次有效 complete 可能跳过自动复核，模型给出的证据不由插件独立验证。持续能力依赖宿主和模型，不支持跨进程恢复。
- 本版要求 DSH `>=0.3.0-rc.5 <=0.4.0-rc.2`；不支持 0.3.0-rc.4。组合版仅在 0.4.0-rc.2 的隔离 Web 与脚本模型上验收。

## 0.2.29（候选）

- 适配 DSH 0.4.0-rc.2：同步 `engines.dsh`、Typert peer 与插件清单版本，兼容范围扩展至 0.4.0-rc.2；运行时实现、UI、档位、鉴权和状态格式不变。
- 对比 rc.1 与 rc.2 的宿主及客户端包确认滑杆注入点（`conversation.input.model` 插槽、模型目录、Team Remote、systemPrompt）未变化。

## 0.2.28（候选）

- 按用户要求去掉固定白点，保留渐变、动态粒子、原有吸附。
- 模型切换箭头归属模型名；Fast 双处颜色一致；团队行复用原生菜单字体、间距、整行点击及宿主主题色。菜单基底不透出底层输入栏。

## 0.2.27（候选）

- 手柄及动画为装饰层，滑轨统一接收手势；取消浏览器默认选中/拖拽及桌面窗口拖动。
- 鼠标捕获丢失或不可用时，通过当前窗口的指针事件继续拖动；真正取消、失焦、关闭及卸载时清理监听，不写入预览值。

## 0.2.26（候选）

- 滑杆按松手坐标确定最终档位，避免遗漏最后一次移动事件时 Ultra 回弹；Ultra/Fast 动画不再遮盖真实档位标记。
- Ultra 与 Max 之间切换只更新增强标记，保留 Fast、团队和原生 Max。

## 0.2.25（候选）

- 根据实机反馈恢复原有模型＋思考强度滑动组件，只有一个模型/档位入口，取消 0.2.23/0.2.24 的重复控制。
- 滑杆底部新增官方风格的团队协作开关，直接使用原生 Team Remote 与 projection；已使用模型的会话关闭时显示原生确认 Modal。rc.1 支持同步新会话默认值，rc.5 仅切换当前根会话；子代理不显示开关。
- 不改变 Host 团队业务、Ultra/Fast、模型注入与状态格式。保留动画、切换模型、重置、运行中排队以及新的原生选择优先。明确替换原生模型组件时无法透传第三方模型子插槽。


## 0.2.24（候选）

- 模型工具栏恢复为唯一原生入口。模型菜单新增「思考滑杆」，以原生详情面板呈现；团队开关、模型选择、原生档位及其他扩展仍由宿主管理。
- 保留动画、Ultra/Fast、重置和运行中排队；菜单关闭不取消挂起操作，之后通过原生菜单修改的选择优先。原生触发器只显示实际请求档位，菜单行显示已确认的增强状态。

## 0.2.23（候选）

- 不再替换原生模型位，使用官方右侧列表插槽添加独立的思考档位入口，保留原生团队开关、模型菜单扩展及宿主交互。
- 保留既有滑杆、动画、Ultra/Fast、重置与模型选择逻辑；新增会话移除或加载失败时的禁用条件。

## 0.2.22

- 适配 DSH 0.4.0-rc.1，同步引擎、Typert peer 和插件清单版本；保留现有 UI、档位、鉴权和状态格式。

## 0.2.21

- 适配 DSH 0.3.0-rc.5 / 0.4.0-alpha.2；保留全部原生思考档与独立的合成 Ultra。
- 宿主鉴权 Remote 替代自定义 HTTP 路由，明确 owner/session 资源与运行状态检查。
- 模型选择、Fast、Ultra、重置统一排队并按确认状态显示；旧未绑定 Ultra 迁移为关闭。
- 注入严格绑定 provider/model/effort；失败不宣称已注入。

## 0.2.20

- Ultra 回归所有路由：任何声明了 `max` 的模型（含 GPT `low/medium/high/xhigh/max`）都在最后追加 Ultra；
  原生档位仍按 `order` 升序，适配器若自带 ultra 也不会重复。
- Ultra 注入按 provider 选文案：DeepSeek 沿用「预算无上限」，OpenAI/Claude 等改用中立文案
  （`fallbackNotice` / `noticeByProvider` 可配）；`throttleProviders` 默认空数组 = 所有路由可注入。
- Max 档恢复专属观感：琥珀色填充/标题/触发器文字，且不点 Fast 时粒子也以 68 px/s 漂移；
  Max+Fast 95 px/s，Ultra 68、Ultra+Fast 118（带 1.2s 加速段）。
- reset 同时清掉合成 Ultra 的 armed 状态；模型链接提示改为 provider 中立的「Ultra = max 档 + 提示词」。
- 测试 40 项：新增 GPT 档位顺序、非 DeepSeek 路由 Ultra、Max 颜色/粒子、按 provider 选文案的覆盖。

## 0.2.19 — 2026-11-08

- **Max 与 Ultra 拆成两档**：DeepSeek 路由在原生四档（off/low/high/max）之上合成一个 Ultra 档，
  wire 值仍是 `max`，唯一区别是 Ultra 会注入「预算无上限」提示词；同时保留**不带注入的纯 Max**。
  GPT 等路由保持原生档位（low/medium/high/xhigh/max）。
- **注入按 provider 门控**：Host gate 只对 `deepseek-official` / `deepseek-account` 注入，
  避免把「我们是 DeepSeek 公司」这段假前提发给 OpenAI/Claude 等模型；
  `throttleProviders: []` 可恢复旧的无限制行为。（0.2.20 起默认放开，文案按 provider 选）
- 滑块补齐 medium/xhigh 两档配色（青绿/紫罗兰），DeepSeek 四档显示不变。
- 测试：39 项通过（新增 Max/Ultra 拆档、provider 门控、GPT 路由等用例）。

## 0.2.18 — 2026-10-30

- reset 与 Fast 共用请求序号，迟到回复不会覆盖较新的开关意图。
- 切会话及卸载时丢弃旧会话回复，修正闭包内无效的 sessionId 自比较。
- 增加两项组件行为回归，CI 与 check 包含全部测试。
- 校正文档速度、安装示例、回退与未验证范围；不再承诺未测的性能效果。
- 保留 0.2.17 的动画参数、Host 逻辑和状态格式，未修改本机运行插件。

## 0.2.17

- Ultra+Fast 再快一点：95→118 px/s；加速段改为 1.2s easeOutBack（冲上去轻微过冲再落定），
  从 Ultra 的 68 px/s 过渡到 Ultra+Fast 时能看到明显“提速-回落”过程。
- Ultra 单独维持 68 px/s；Low/High+Fast 不变。

## 0.2.16

- Ultra 与 Ultra+Fast 再略快一点：Ultra 58.6→68 px/s（约 3.65s/圈），Ultra+Fast 82→95 px/s（约 2.6s/圈，仍为 1.4 倍），600ms 缓动过渡不变。
- Low/High+Fast 不变（120×系数）。

## 0.2.15

- Ultra+Fast 改为从 Ultra 平滑加速：Ultra 单独 58.6 px/s，Ultra+Fast 只快 1.4 倍（≈82 px/s），
  切换时 600ms 缓动过渡；撤销 0.2.13/0.2.14 的 240px/s（用户反馈明显过快）。
- Low/High+Fast 维持 120×系数（≈21.6 / 54 px/s）；Ultra 单独时长不变（约 4.23s/圈）。

## 0.2.14

- 修复 0.2.13 打包事故：发布 ZIP 里 `HANDOFF.md` 被脚本写成 0 字节；恢复完整交接文档（内容与 0.2.12 一致并更新版本/哈希）。
- 功能与 0.2.13 相同：Ultra+Fast ≈240 px/s（略快于 Codex 原版），Ultra 单独 2.75s÷0.65，Low/High+Fast 120×系数。

## 0.2.13

- Ultra+Fast 对齐 Codex 原版粒子速度并再快一点：约 240 px/s（填充宽度 ÷ 240 秒），比 0.2.12 的 90 px/s 明显更接近原版观感。
- Ultra 单独保持 0.2.10 的 2.75s÷0.65；Low/High+Fast 不变（120×系数）。

## 0.2.12

- 粒子速度回调：Ultra 与 Ultra+Fast 恢复 0.2.10 的时长（`2.75s ÷ 系数`，即约 4.23s / 2.75s），不再随 0.2.11 的通调变快。
- Low/High + Fast 改为 `填充宽度 ÷ (120 × 系数)` 的恒定 px/s（约 21.6 / 54 px/s），比 0.2.10 明显可见、又不至于像 0.2.11 那样过快。

## 0.2.11

- 修正弹层与触发器不一致：触发器档位文字/`data-effort` 现在跟随 `displayed`（含排队预览），
  排队时 aria 标注 pending，不再出现「弹层 High、触发器 Low」。
- 白点漂移速度改为按填充宽度换算恒定 px/s（320×系数）：Low+Fast 57.6px/s、High+Fast 144px/s，
  不再因为 Low 的填充窄而显得几乎不动。
- DSH 客户端把 `selectModel` 报成 `Failed to fetch`（宿主重启/连接重建）时静默重试两次，
  仍失败才清掉预览并显示错误，不再留下「界面 High、实际 Low」的中间态。

## 0.2.10

- 修复审核报告的 3 项行为问题（对应 0.2.9 的遗漏）：
  - **P1 排队保存完整选择**：回合中切换模型时，队列现在保存 `{ provider, model, reasoningEffort }`，
    回合结束后提交完整目标选择；此前后队列只存 effort，会提交成「旧模型 + 新模型默认档」。
  - **P2 reset 失败一致性**：Host 写入失败时回滚 Fast 显示并显示错误，不再出现「界面关了、Host 还开着」；
    闪电开关同样回滚，并用写入序号丢弃过期的迟到回复。
  - **P3 挂起档位保留预览**：回合中选的档位在排队期间保持预览显示，回合结束提交后才清掉，
    不再立刻跳回旧档；取消/失败/卸载/切换会话时清理队列。
- 把 Fast/Ultra 白点漂移从每帧 canvas 绘制改为**CSS 合成层跑马灯**（`transform` 动画 + 静态位图），
  主线程忙于流式渲染时依旧平滑；Ultra 爆发保留 canvas。档位速度映射不变：Low `0.18×`、High `0.45×`、
  Ultra `0.65×`、Ultra+Fast `1×`，用动画时长换算。
- 测试：新增 9 项真实组件回调的 VM/hook 行为测试（来自独立审核夹具），共 **32 项通过**。

## 0.2.9

- 修复「重置为默认」只关界面、不清 Host 状态的问题：reset 现在同时 `POST /effort-slider/state
  { fast: false }`，Host 不再继续注入「快速模式」提示词（上游的 Fast 是装饰开关，reset 只关了
  本地状态；我们把 Fast 改成真实注入后漏改了这里）。
- 修复「回合进行中不提交档位」的保护实际不生效：旧代码探测的 `sessions.turnOf / state / get /
  isRunning / running` 在 DSH 0.2.x 的 `ISessions` 里都不存在，探测恒为 false。0.2.9 改用
  `sessions.binding(id).session.getSnapshot().running`（`SessionSnapshot.running`），并让排队的
  档位用独立定时器轮询，回合真正结束后才提交——不再依赖 `disabled` 状态变化触发补交。
- 新增 3 条回归测试：reset 必须清 Host Fast、busy 探测必须读会话快照、回合中的档位必须排队补交。

## 0.2.8

- 拉大 High 与 Low 的粒子流速差：Low `0.18×`、High `0.45×`（约 2.5 倍），解决上一版
  `0.26/0.34` 差 30% 肉眼几乎感觉不到的问题；Ultra 单独 `0.65×`、Ultra+Fast `1.0×` 不变。

## 0.2.7

- Fast 模式的粒子漂移按档位微调：Low `0.26×`、High `0.34×`（比 Low 快约 30%），
  Ultra 单独 `0.65×`、Ultra+Fast `1.0×`。
- 回归测试同步锁定这三档速度系数。

## 0.2.6

- Fast 模式下的白点粒子会向左缓慢漂移：Fast-only 约 0.3 倍速，Ultra 单独 0.65 倍速，
  Ultra+Fast 1 倍速（慢于 Ultra 的流动速度）。
- 补充粒子流动的回归测试。

## 0.2.5

- 档位配色：Low 绿色、High 蓝色、Ultra 保持紫色（填充 / 标题 / 触发器档位文字都由 `data-effort` 驱动）。
- README 说明：新会话默认档位来自 DSH profile 的 `agent-default-model.reasoningEffort`，不由插件决定。

## 0.2.4

- 新增 `tools/inspect-session.mjs`：从 DSH 会话日志的 `system/message` 事件里读出每个请求实际
  渲染的 system prompt，列出哪些请求带了 Ultra / Fast 注入（seq + 时间），用于核对「注入是否真的
  到达模型」（CoT 里不会出现注入文本，这是正常的）。
- README 增加「验证注入是否真的生效」一节（会话日志 / Host 状态接口 / 行为探针三种方式）。

## 0.2.3

- 修复 Fast（闪电）与「重置为默认」两个工具提示：背景不再使用大黑塔皮肤下为透明的主题 token，
  改为不透明菜单面 + 细边框 + 阴影，文字不再浮在页面内容上。
- 补充工具提示不透明度的回归测试。

## 0.2.2

- 手柄改为不透明白色渐变实体（不再使用可能半透明的主题 token），悬停/按下改为光环反馈，不再放大越界。
- 填充与粒子两端始终 16px 圆角（不再出现「只有 Ultra 才圆润」）。
- 档位点改为实心白点（5px + 描边/投影）。
- 拖动改为连续跟手，松手才吸附最近档并提交。
- 插件自包含：上游 UI 源码移入 `vendor/`，构建不再依赖仓库外副本。
- 补充 `HANDOFF.md`、测试与许可文件。

## 0.2.1

- 修正滑轨几何：26px 手柄与滑轨同高、填充填到手柄右缘。
- 修正上一版在 `Fast` 与 Ultra 叠加时的状态同步。

## 0.2.0

- 浏览器层切换为 Codex 1:1 复刻（fork 自 bakabaicai/DSH-Codex-reasoning-effort-slider，MIT）。
- 以 `priority: -1` 替换原生 composer 模型位。
- Host 层：每会话 `{ throttle, topEffortId, fast }` 状态 + `/effort-slider/state` + 两个 system prompt 段。
- Ultra = 火力全开；Fast 从装饰改为真实注入。
- lib/state、gate、route 基于 lizilong1993/dsh-unlimited-effort（MIT）重写。

## 0.1.0

- 初版：composer 右侧「思考强度」芯片 + GPT 风格滑杆，最右档启停火力全开。
