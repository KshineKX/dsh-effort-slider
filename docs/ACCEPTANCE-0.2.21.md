# v0.2.21 候选验收记录

日期：2026-12-26。目标为 DSH 0.3.0-rc.5 与 0.4.0-alpha.2。

## 检查结果

| 检查 | 结果 |
|---|---|
| Node 24.24.0：语法与 Node test 全套 | 42 项通过 |
| 确定性客户端构建（同一 vendor，2 次构建） | SHA-256 一致 |
| DSH rc.5 与 alpha.2 原生 Web Host | 使用相同插件源码、各自独立 DSH_HOME，成功启动 |
| 两套 Host 原生 Remote | 未鉴权 401；未知会话拒绝；实际会话创建、原生 Max 选择、Ultra/Fast 启用/解除成功 |
| Linux Chromium + 实际 Web UI | rc.5 与 alpha.2：新工作区/会话、High→Ultra→Fast→Reset；未观察到页面错误 |
| alpha.2 正式插件管理器 | 使用 `dsh plugin --profile web add /tmp/dsh-effort-slider-0.2.21.tgz` 安装验证；独立 profile 内原生 Remote 正常 |
| Windows Desktop | 尚未真实验收；Windows CI 只覆盖构建与模拟测试 |
| 真实推理与 token/缓存消耗 | 未测试；没有发送付费模型推理请求 |

## 回归测试边界

适配器原生 `none`、`minimal`、`ultra` 不再被过滤；合成档只映射 `max`。当 native max 是默认而未明确记录时，显式选择再开启注入。模拟运行中从纯 Max 切换合成 Ultra，直到回合结束才写入；Host 独立拒绝运行中的开关变化。模拟写入失败时不会冒充已开启，显示错误。对不同 provider/model/effort 不注入 Ultra；旧未绑定 Ultra 记录升级时清除，保留 Fast。

实际 Host 只使用临时目录与测试凭据，验证控制面而非真实模型回复。源码与 CI 通过不等于 Windows Desktop 实机通过。更新后请先在新会话内验证档位切换、Fast/Ultra 与重置，再用于日常开发。已有原生模型子 slot 的扩展可能被此插件的 shadow UI 覆盖。
