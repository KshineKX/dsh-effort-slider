# 0.2.29 候选验收

日期：2026-12-30。目标新增 DSH 0.4.0-rc.2。原 v0.2.28 的引擎上限为 0.4.0-rc.1，宿主会在安装阶段以 `incompatible-version` 拒绝加载；并非运行时崩溃。

- 三处清单（`package.json`、`dsh.plugin.json`、`package-lock.json` 根包）和 Typert peer 同步为新版本及兼容范围 `>=0.3.0-rc.5 <=0.4.0-rc.2`；运行时客户端/Host 实现、UI、档位、鉴权和状态格式保持不变。
- 对比 npm 上 rc.1 与 rc.2 的宿主/客户端包：`dsh-client-ui-model-selection`、`dsh-client-locale`、`dsh-client-ui-primitives`、`dsh-client-ui-slots`、`dsh-typert-protocol`、`dsh-agent-team`、`dsh-session-projection` 等与注入点相关的包内容一致（仅清单版本号变化）；`dsh-client-ui-conversation` 仅 `ConversationRoot.module.css` 增加 13 行 `--dsh-frame-leading-clearance`，`conversation.input.model` 插槽未变；`dsh-plugin-manager` 兼容判定仍优先只看 `engines.dsh`。
- `npm ci`、`npm run build`、`npm run check`、`npm test` 通过；`npm pack` 生成候选 tgz，通过桌面端插件管理从本地 tgz 安装到 desktop profile，宿主启动，profile bundles 含 `dsh-effort-slider`，插件管理页显示 0.2.29 启用、组件 `effort-slider` 运行中。
- Windows Desktop 实机（DSH 0.4.0-rc.2，desktop profile）：已打开页面经 HMR 对账后宿主侧生效；刷新页面（Ctrl+R）后，输入栏模型槽位出现本插件入口（`button.dsh-codex-reasoning-effort-slider-trigger`，`data-effort="max"`，`aria-label="DeepSeek-V4.1-Flash · x0.00 Max · 智能体团队协作"`），原原生模型按钮被替换，无重复入口。
- 点击该入口弹出滑杆面板：Max 档、模型行 `DeepSeek-V4.1-Flash · x0.00`、渐变滑轨与手柄、原生「智能体团队协作」Switch，Esc 可关闭。
- 紧凑态：本机同时装有 WorkBuddy 额度按钮与免费搜索按钮，composer 标准控件行宽约 300px，模型槽仅剩 53px；宿主在空间不足时对模型槽设置 `--dsh-composer-model-text-display:none`、`--dsh-composer-model-icon-display:block`，本插件按宿主变量切换为纯图标入口（原生模型按钮同样如此），点击图标仍打开完整滑杆面板。这是宿主响应式行为，不是插件未生效。
- 未验证：Windows Desktop 上的拖动改档、键盘操作与真实付费推理/流式布局；交互回归由原有自动化测试覆盖（运行时实现未改动）。
