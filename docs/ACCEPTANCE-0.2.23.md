# v0.2.23 候选验收

日期：2026-12-28。目标是在保持滑杆功能的同时恢复官方模型菜单。

## 实现

DSH 的模型位为 single slot，官方占用者独占声明 label、options、pane 和新版 teamIcon 子插槽。重复声明会被宿主拒绝。改用公开的 `conversation.input.right` list slot，保留原生模型控件及其全部子插槽；插件不自行实现团队 RPC、设置或确认框。

## 验证

- Linux 实际 DSH 0.3.0-rc.5、0.4.0-rc.1：各自独立 Web profile，官方插件管理器成功安装候选包。
- Chromium：两个版本的原生模型按钮和独立滑杆同时可见。原生模型菜单中 Agent teamwork 入口显示；进入原生团队面板，开关 Off→On→Off，关闭再打开菜单确认 Off。
- 两套宿主均通过 High→Ultra（原生 max 与 Host 状态）、Fast、Reset 回到 High，Host 状态清空；700×700 视口内完整显示 272×104 滑杆弹层，无页面异常。
- Node 43 项测试，新增外部原生模型档位变化解除旧 Ultra 的回归验证；客户端可确定性构建。
- Windows Desktop 仍需实机验收；未执行真实推理、未使用真实凭据，不测量 token 或性能。未实际触发已使用模型的团队禁用确认；该流程由未改动的官方组件负责。

本版不改变 v0.2.22 的兼容范围、Host 状态格式或提示词行为。
