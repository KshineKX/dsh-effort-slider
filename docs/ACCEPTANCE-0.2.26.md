# 0.2.26 候选验收

Windows Desktop 用户报告从 Ultra 无法滑到 Max。0.2.25 真实 DSH 0.4.0-rc.1 Linux Web 的普通拖动与点击可切换，但旧组件在未收到最后一次 pointermove 时从 Ultra 松手到 Max 仍保持 Ultra（回归测试复现）。因此不能断言此机制就是 Windows 的唯一原因。

- 松手时根据 pointerup 坐标选择实际档位；保持连续预览，保留 Ultra/Fast 动画，同时让真实档位标记显示在粒子上、手柄下。已启用 Ultra 时抓取滑杆不重复播放进入 Ultra 动画。
- 高亮或动画不是 Host 状态；切回 Max 后 native max 不变，Host 增强标记关闭，Fast 独立保留。
- 回归涵盖拖动、点击、末次移动事件缺失、Fast 保留、真实标记显示。Windows Desktop 实机待验证。
