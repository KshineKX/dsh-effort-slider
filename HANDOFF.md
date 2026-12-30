# HANDOFF · dsh-effort-slider 0.2.30

## 组合说明

本版以 PR #2 的 0.2.29 为基础，保留其提交历史，并追加独立修正、持续驱动与前端整合。原 PR 的 Windows 报告仅针对原候选。持续功能见 docs/PERSISTENT.md。打包保留 PROVENANCE.md、NOTICE.md、LICENSE、LICENSES、typert.js 和构建输入。临时 Web 启动器、身份、测试适配器、依赖及运行库不得进入插件包。

## 适配范围

本版扩展兼容范围至 DSH 0.4.0-rc.2；保留现有滑杆、共享模型目录、动画、Max 和合成 Ultra、Fast。不是更高的模型档位或加速 API，不提升额度。作者报告 Windows Desktop 0.4.0-rc.2 已验证安装、入口替换与弹层渲染（见 `docs/ACCEPTANCE-0.2.29.md`）；Windows 拖动、键盘和真实推理尚未验证。插件声明范围是 `>=0.3.0-rc.5 <=0.4.0-rc.2`，不含 0.3.0-rc.4 或 0.2.x，不能把所有中间预发行版视为兼容；各宿主另需实际验收。

## 实现与风险边界

- `client.js` 由 vendor 与 `scripts/build-client.mjs` 生成；原生档位 ID/name 按宿主目录原样展示；仅 `max` 路由追加独立合成档，原生 `ultra` 不再被覆盖。
- `lib/remote-contract.js` 为双端共享 wire schema；`typert.js` 为 Host 描述；`lib/remote-service.js` 通过宿主 Remote owner/session resource 鉴权。删除旧 HTTP route。
- `index.js` 注册 Ultra、Fast 和可选持续提示段与 Remote 控制器。控制器校验会话存在，普通写入要求空闲，持续中允许独立 Fast 写入和撤销，且 Ultra 必须匹配真实 max provider/model。Fast 独立；两者不会改模型 API 配置或授权。
- `lib/state.js` 原子写版本 3，保留既有 Fast，旧未绑定 Ultra 自动解除；最多 256 条。`lib/gate.js` 以真实捕获 route/effort 为准。
- 模型选择和提示词状态串行提交，回合运行时排队；Host 写入失败不显示已生效；会话切换使用 React key 隔离。恢复原滑杆的 `conversation.input.model` single-slot 优先级替换，保留唯一入口及模型目录。团队使用官方 agentTeams Remote 与原生 projection、Switch、Modal；此模式不能透传原生模型组件的第三方子插槽。

## 验证

```sh
npm ci
npm run build
npm run check
```

`client.js` 双次构建应可逐字节重复。组件模拟不替代真实宿主；真实 rc.5/rc.1 Web Host 使用独立 DSH_HOME、测试凭据，不发送模型推理请求。确认未登录的 Remote 返回 401、不存在会话失败、原生 max 选择和合成档联动、Fast 与 reset；作者报告 Windows Desktop 0.4.0-rc.2 已验收安装、入口替换与弹层渲染，拖动改档、键盘操作与真实推理仍待验证。

## 来源

基于 MIT 许可的 [Nachoneko_miao UI](https://github.com/bakabaicai/DSH-Codex-reasoning-effort-slider) 与 [lizilong1993 Host 参考](https://github.com/lizilong1993/dsh-unlimited-effort)，保留 vendor、NOTICE、LICENSES 与原始署名。历史版本的实现与交接记录可通过 Git 历史查看。
