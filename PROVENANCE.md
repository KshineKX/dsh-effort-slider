# 来源与许可记录

初始核对日期：2026-10-31；本次实现哈希更新：2026-12-26。GitHub上的独立仓库不改变代码的衍生关系；本项目不是官方Codex或DeepSeek产品。

## UI 基座

上游：https://github.com/bakabaicai/DSH-Codex-reasoning-effort-slider

作者：Nachoneko_miao。采用内容：vendor中的单文件浏览器UI构建，以及基于它打补丁生成的client.js。许可：MIT；Copyright (c) 2026 Nachoneko_miao。历史导入未记录可复核的上游提交，现以实际随包副本哈希固定身份，不把上游当前HEAD冒充采用版本。

- vendor/codex-reasoning-effort-slider-client.js SHA-256：`8bb2446ab6bc63c987bcdd63ac55402767c8f5d8b78992d41da1109a5ce6efb8`
- LICENSES/Nachoneko_miao-dsh-codex-reasoning-effort-slider-MIT.txt SHA-256：`896920496e34dcb373881d64b4172539321fa94072512ce69fe95530fbd5da69`

## Host 参考

上游：https://github.com/lizilong1993/dsh-unlimited-effort

作者：lizilong1993。采用方式：Host注入、状态文件与路由骨架的参考和重写，具体范围见NOTICE；不是把此仓库整个随包分发。保留上游MIT全文及Copyright (c) 2026 lizilong1993。历史交接未记录准确上游提交；以下哈希固定现有许可副本和本项目实际Host实现，不将其称作上游原始版本。

- 上游许可副本 SHA-256：`a884ff688b1681d04dd59f1680308ee77dbc284467f82d24994cdb3f99fadf99`
- index.js SHA-256：`e62fcc7c788e0c21f5b1ea3bc261fb9f1e4d9d141c23e848164dcacc39aa6927`
- lib/gate.js SHA-256：`59d569926294bd7077fa8b1b7ce98ad4fd119f7accf9ff2f7ae2d83d88d25c75`
- lib/state.js SHA-256：`c997f906c9801e489e9bb27167f86b4685c34f6a4f63c06d4e8e0da2873288a0`
- `lib/route.js` 已于 0.2.21 移除；历史哈希见 Git 历史。

## 其他内容与边界

RorschachXR/dsh-full-throttle仅作历史参考，交接声明未复制其无明确许可证的代码；本次未重新做逐行来源鉴定，不把该项目列为已获许可依赖。

根LICENSE为MIT，版权行为dsh-effort-slider contributors；第三方版权行仍分别保留。docs/preview-2026.gif 和静态图 docs/preview-2026.png 来自 macOS 上 DSH 0.4.0-rc.2 隔离 Web 界面的实录，通过浏览器指针操作驱动插件并裁切画面。演示模型名来自本地脚本，未连接模型服务。DeepSeek Harness是外部宿主，需要用户独立安装。

本记录随主分支文档更新；既有v0.2.18标签与ZIP不被替换，其中已包含LICENSE、NOTICE及两份上游MIT许可全文。


## 0.2.20发布核对

vendor文件与远端0.2.18主分支076da69逐字节一致；本次保留该既有构建输入，并加入0.2.19–0.2.20构建patch。上游MIT全文和署名保留。发布副本从校验ZIP建立，不含HANDOFF-0.2.19.md；Host/组件/VM测试不等于真实宿主GUI验收。

## 0.2.21 适配

保留 vendor 及 MIT 许可副本；新增 Native Remote 和控制器，无新增外部业务服务。客户端构建输入增加 lib/remote-contract.js。

## PR #2 适配贡献记录

[PR #2](https://github.com/KshineKX/dsh-effort-slider/pull/2) 由 [RuyNol](https://github.com/RuyNol) 提交，审阅基线为 `3543c0886e7bef83909185b8256a1589ab3b54ba`，候选头为 `0b525c7a4449b07672782c63a6af32a1224e29d8`。原 PR 含十个提交：前九个提交的 Git 作者为 [code-new-bie](https://github.com/code-new-bie)，涉及新版宿主适配、团队控件、滑杆交互和视觉修复；最后一项 rc.2 适配提交的 Git 作者为 RuyNol。原提交、提交者与 Git 作者记录应保留；本记录不推断两个账户是否属于同一人。原有上游来源、MIT 许可和署名继续保留。

## 持续模式与前端整合

上述十个 PR 提交保持原始对象与作者。原 PR 的 index.js SHA-256 为 4e1bcf8b89058aa85b4acaf7ae763e3418bfa770894a03dc249799b79010e6ee。其后叠加独立的 PR 文档修正与三线整合，不能将这些新增工作归入 PR 作者名下。新版沿用 PR 的 Typert 服务、精确档位绑定、状态迁移、团队组件和交互修复。前端取自本地 Astra Ultra 实验线的 gesture 和 menu-polish 快照，保留原始 vendor 和两份 MIT。持续驱动来自独立后端实验，lib/persistent.js SHA-256 为 9cf24ccba5a9cb47fb2c4cecdc0274407007544365bcffd906e9134a902993a6。上述行为参考公开指南，没有使用 OpenAI 内部实现代码。
