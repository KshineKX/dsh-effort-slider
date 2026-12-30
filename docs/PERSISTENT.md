# 本地持续模式（实验）

这是在 DSH 当前回合内运行的插件功能。它需要宿主保持运行、活跃的顶层会话、可见的原生工具以及能使用工具的模型。本次组合使用 DSH 0.4.0-rc.2 隔离 Web 与脚本模型。旧实验环境 0.3.0-rc.4 不满足本版宿主要求。

## 用法

1. 在空闲会话里选好模型和推理强度，点滑轨右边的 ∞，或将滑钮拖至 ∞ 中心并继续按住约 1 秒。看到紫色满轨和“持续模式”后再发送任务。激活的请求可能使用更多 Token。
2. 说明目标、可用范围、检查方式、检查间隔和停止条件。例如“只读取工作区的 status.txt，若为 pending 每 30 秒复查，读到 ready 或 3 分钟到期就结束。报告最后一行，不修改文件。”
3. 点击模型芯片查看状态。等待时显示下一次检查的本地时间；等待不是任务完成，计时到期可自动唤醒复查。输入引导消息可提前唤醒。排队发送不会唤醒或停止当前任务，消息留给宿主的下一回合。需要改变当前任务时用引导，需要立即终止时用宿主停止。
4. 等待中再点 ∞ 会中止这次等待及当前回合。工作中关闭 ∞ 会撤销持续能力，DSH 可能继续当前普通推理。要立即中断正在执行的工作，请使用 DSH 的停止按钮。完成、阻塞、限额和中止后自动关闭，恢复原先选定的档位；下一条任务按需重新点亮。

仅锁定插件里的模型和档位，不向提供方发送 persistent 档位。持续期间可独立开关 Fast，Ultra 的附加提示暂停。Fast 在持续模式下只提示优先主线并简短汇报，保留必要复核和原有等待、审批及停止条件。它不会改变模型服务等级或实际计费。其他入口改变模型或档位会解除持续模式。插件不接管 DSH 的 /goal，不自动安装定时任务，不跨进程恢复。会话还没建好、已有原生 Goal 或宿主缺失能力时无法开启。工具受到预设限制时，首次请求检查失败会退出持续模式。

## 动效与响应标志

按住滑钮连续拖动，Low 绿色、High 蓝色、Max 橙色和 Ultra 蓝紫色之间按实际位置混色。两个白钮在靠近时合拢。到达 ∞ 中心后继续按住，描边走完一圈后发起开启请求。提前松手只选中最末档，移出触发区会取消计时。要退出，按住带 ∞ 的白钮向左拖回 Ultra 或其他档位，松开后确认关闭再落档。若只轻拉未分离，松手会保留持续模式。仍可单击切换，键盘焦点在 ∞ 时支持空格及回车。该手势沿用原开关的任务停止行为。Max 与 Ultra 沿用插件原有语义。支持的档位随提供方变化。

持续模式的 34 条扁椭圆轨道来自对[官方动画](https://learn.chatgpt.com/images/codex/persistent-mode/persistent-mode.avif)的运动测量。启动时短暂加速，之后分层顺时针转动。Fast 开启时将稳定转速平滑提高至 1.65 倍。该倍率为本地视觉调校，不表示模型生成速度。白色 ∞ 按钮独立于粒子图层。其余档位只裁切固定密度的圆点画布。系统设置减弱动态效果时静止。

已确认工作或等待时，在 DSH 的 conversation.input.dock 显示居中胶囊。处理中采用约两秒一圈的紫色 ∞ 流光，等待复查采用静态灰色 ∞。数字是 DSH 运行计时，下一次检查时间可在模型面板查看。等待样式参考[独立的官方演示](https://learn.chatgpt.com/images/codex/persistent-mode/page-comments.avif)。需要匹配当前会话、原生活动行和插槽。未确认、结构不匹配或持久模式退出时保留宿主原始指示。

## 回合与权限

- 状态通过宿主原生 Typert Remote 的 effortSlider.read/write 访问，保留 owner 与会话资源鉴权。persistent 只接受单独的布尔写入，确认后切换。持续期间可单独写 Fast，禁止混写、切换 Ultra 或重置。关闭弹层不会终止任务。
- 开关只在内存里预备。agent/inbox/claimed 确认真人输入后，按本次活跃 Agent 身份通过 ctx.tools.include 提供 effort_persistent。工具调用再次检查当前驱动者，宿主审批和工具限制仍然有效。不会增加额度或提高模型自身的推理上限。
- 工具的 action 可选 continue、wait、blocked、complete。status 为 1–180 字符的简短说明，避免写入敏感信息。wait 接受 1–3600 整秒，其他动作传 0。等待时挂起工具 Promise，超时或用户引导会返回工具结果，由原生 agent-loop 进入下一步。等待本身不发模型请求，唤醒后复查和每次调用仍有消耗。检查由模型执行，计时器无法自行判断文件或外部事件是否改变。
- 单个任务未宣告终态就正常停答时，agent/turn-stopping 最多注入一次有独立来源的同轮复核，可能看到额外消息。再次停答仍无确认会标为未确认。模型需调用 complete，随后发出非空文本且正常结束才能显示完成。此状态表示模型确认并有答复，用户仍需判断验收证据是否充分。首次有效 complete 会跳过自动复核。后端不检查证据是否与工具结果一致，未检查或错误声明也可能被标记为完成。
- 由 DSH 维护正常会话事件记录。插件不保存可自动重启的任务或身份。预备时每两秒同步状态，运行和等待期间每 0.5 秒同步，页面隐藏时停止查询，重新可见后恢复。状态读取复用宿主鉴权。权限被拒、审批不可用、原生目标变更、取消、断开 Agent 或插件卸载会关闭持续行为。宿主自身的工具权限、超时和提供方限制始终生效。

## 可选配置

在已有 effort-slider 插件的 config 中覆盖。默认不自动开启任何会话。

| 字段 | 默认 | 说明 |
| --- | --- | --- |
| persistentEnabled | true | 是否提供持续能力。false 时保留普通滑块 |
| persistentMaxSeconds | 7200 | 从真人请求开始计算，含等待，最高 86400 秒 |
| persistentMaxSteps | 96 | 持续期间的模型步骤上限，最高 512 |
| persistentMaxChecks | 32 | continue 与 wait 合计上限，最高 256 |

无效数字回退默认值。超过检查次数会关闭持续能力，让 DSH 可以收尾。若等待将到达或越过截止时间，返回 wait-exceeds-deadline，计一次检查但不休眠。模型应说明未完成项，只有符合用户要求时才可缩短等待。硬性总时长或步骤用尽时会请求中止。上述限制只管理本地插件授权期间的任务，不能当作计费限额或宿主全局限制。底层重试、子代理、其他工具和进程睡眠都可能影响实际时间及用量。

## 开发

修改 scripts/persistent-picker.mjs、scripts/persistent-controls.js 或 scripts/persistent-picker.css 后运行 npm run build 和 npm run check。不要直接维护生成的 client.js。后端在 lib/persistent.js，通过 index.js 挂载。原 MIT 前端基座保留在 vendor 下。官方演示文件与 DSH 运行库不随插件发布。

参考 [官方桌面指南](https://learn.chatgpt.com/docs/long-running-work?surface=app) 和 [Responses API 的持续推理说明](https://developers.openai.com/api/docs/guides/persistent-reasoning)。本实现不调用 Astra 的持续推理服务，没有复现其专有调度、模型决策和托管时钟。

## 后端协议与证据边界

- 本机首次领取真人任务时计算绝对截止时间。工作、等待、审批均计时，引导不会续期。已启动任务的状态和工具结果附带 deadline（Unix 毫秒）、remainingSeconds（整秒向下取整）、remainingSteps 和 remainingChecks。终态保留结束时的预算快照。时间与步骤上限由本地宿主执行，无法保证外部操作随之中止。
- complete 可附 evidence（去空白后非空，原字符串最多 360 个 UTF-16 码元）。仅填写无敏感信息的简短验收结果。它是模型自述，可能出现在宿主记录中。旧调用可省略。暂存期间仍为 working，最终交付后才是 completed。引导撤销暂存，取消或失败会清除证据。消费端应按不可信纯文本展示。
- Steer 在当前轮生效，优先处理已排入 nextStep 的真人消息。Queue 留在 nextTurn，既不重置时限也不阻断一次复核。复核来源独立，不增加权限。用户拒绝审批后不得自动重试。
- [桌面指南](https://learn.chatgpt.com/docs/long-running-work?surface=app)明确说明 Resting 期间不使用模型 Token，支持的模型上 /persistent 和 /goal 都进入同一模式。[消息指南](https://learn.chatgpt.com/docs/prompting)区分 Steer 与 Queue。本插件保留 DSH 的原生 Goal，不重定向命令。托管时钟、24 小时参数以及超时响应属于 [Responses API](https://developers.openai.com/zh-Hans/api/docs/guides/persistent-reasoning) 约定，无法据此认定桌面端的内部机制。本地计时器、检查上限和一次复核均为插件设计。
