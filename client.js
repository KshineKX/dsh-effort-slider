window.__ModuleLoader__.load({
  id: 'dsh-effort-slider',
  factory(require) {
    const React = require('react');
    const ReactDOM = require('react-dom');
    const { Switch, Modal, Button, Toast, IconAgentsOutlineRegular, IconWarningOutlineRegular } = require('@deepseek-ai/dsh-client-ui-primitives/client');
    const h = React.createElement;
    const { useState, useEffect, useLayoutEffect, useRef, useSyncExternalStore } = React;
    const NS = 'dsh-codex-reasoning-effort-slider';
    // apply(ctx) 的 ctx 不会进入组件作用域，宿主服务通过这个模块级引用桥接。
    const sessionsRef = { current: undefined };
    const teamRef = { current: undefined };
// The host owns actual Team mode and its persisted projection. No private
// settings file edits, no new Host RPC, no optimistic session state.
async function setOfficialTeamMode(service, configForms, sessionId, enabled) {
  if (!service) throw new Error('Agent Teams service unavailable')
  const result = await service.setEnabled(sessionId, enabled)
  if (!result?.ok) throw new Error(result?.error?.message || 'Agent Teams selection failed')

  // rc.1 exposes defaultEnabled as a live setting and the official toggle
  // saves it for new Sessions. rc.5 does not expose that field; never mutate
  // a non-served or non-live field. The current Session is already switched.
  if (!configForms) return { defaultUnconfirmed: false }
  try {
    const mirror = configForms.describe()
    await mirror.ensure()
    const snapshot = mirror.getSnapshot()
    if (!snapshot.view) return { defaultUnconfirmed: true }
    const entry = snapshot.view.namespaces.find(item => item.ns === 'agent-team')
    if (entry?.applies !== 'live' || typeof entry.value?.defaultEnabled !== 'boolean') return { defaultUnconfirmed: false }
    const saved = await configForms.get('agent-team').set('defaultEnabled', enabled)
    return { defaultUnconfirmed: saved !== true }
  } catch {
    return { defaultUnconfirmed: true }
  }
}

function teamConfirmationRequired(enabled, selection) {
  return enabled === false && selection !== undefined && selection.lastUsed !== null
}

/** Shared wire contract, embedded in the client at build time. No custom HTTP route. */
function effortRemoteContribution(z) {
  const text = (limit) => z.string().min(1).max(limit)
  const selection = z.object({ provider: text(256), model: text(256), reasoningEffort: text(64) }).strict()
  const sessionId = text(200)
  const state = z.object({ enabled: z.boolean(), fast: z.boolean(), pluginEnabled: z.boolean(), selection: selection.nullable() }).strict()
  const patch = z.object({ enabled: z.boolean().optional(), fast: z.boolean().optional(), selection: selection.optional() }).strict()
  const make = (method, parameters) => ({
    id: `dsh-effort-slider#effortSlider/${method}`, service: 'effortSlider', namespace: 'effortSlider', method,
    invocation: { kind: 'direct' }, parameters: parameters.map(([name, schema]) => ({name, wire:name, source:'json', codec:{mode:'strict',typeSymbol:`dsh-effort-slider#${name}`,create:()=>schema}})),
    result: { mode:'strict', typeSymbol:'dsh-effort-slider#State', create:()=>state },
  })
  return { package:'dsh-effort-slider', descriptors:[make('read',[['sessionId',sessionId]]),make('write',[['sessionId',sessionId],['patch',patch]])] }
}

    const ULTRA = '@effort-slider/ultra';
    const remoteRef = { current: undefined, ready: undefined };
    const remoteState = async (method, ...args) => {
      if (!remoteRef.current && remoteRef.ready) await remoteRef.ready;
      const service = remoteRef.current;
      if (!service) throw Error('Effort slider Remote unavailable');
      const result = await service[method](...args);
      if (!result?.ok) throw Error(result?.error?.message || 'Effort slider request failed');
      return result.value;
    };
    const readHostState = sessionId => remoteState('read', sessionId);
    const writeHostState = (sessionId, patch) => remoteState('write', sessionId, patch);
    const sameRoute = (a,b) => a && b && a.provider === b.provider && a.model === b.model && a.reasoningEffort === b.reasoningEffort;
    const zh = {
      team: '智能体团队协作', teamHelp: '通过共享任务板协调多个智能体；可能增加 Token 开销', teamFailed: '团队协作切换失败', teamDefaultFailed: '当前会话已切换，新会话默认值未确认', teamConfirm: '确认关闭智能体团队协作？', teamWarning: '关闭会停止共享任务工具和团队协调指令，可能影响缓存复用、Token 开销及协作效果。', cancel: '取消', confirm: '确认关闭', choose: '选择模型', effort: '思考等级', fast: '快速模式', usage: '优先交付，减少发散', visual: '(注入快速提示词)',
      reset: '重置为默认', warning: '更快消耗使用额度', model: '切换模型', back: '返回',
      loading: '正在加载模型', empty: '没有可用模型', unsupported: '此模型未提供思考等级',
      retry: '重试', busy: '正在切换', failed: '切换失败', unavailable: '此会话不能切换模型'
    };
    const en = {
      team: 'Agent teamwork', teamHelp: 'Coordinate agents with a shared task board; token usage may increase', teamFailed: 'Team mode change failed', teamDefaultFailed: 'Session updated; new-session default not confirmed', teamConfirm: 'Disable agent teamwork?', teamWarning: 'Disabling stops shared task tools and coordination instructions; cache reuse, token usage and collaboration may be affected.', cancel: 'Cancel', confirm: 'Disable', choose: 'Select model', effort: 'Reasoning effort', fast: 'Fast mode', usage: 'Shortest path to usable', visual: '(Injects a prompt)',
      reset: 'Reset to default', warning: 'Consumes usage quota faster', model: 'Switch model', back: 'Back',
      loading: 'Loading models', empty: 'No available models', unsupported: 'No reasoning levels for this model',
      retry: 'Retry', busy: 'Switching', failed: 'Selection failed', unavailable: 'Model selection unavailable'
    };
    const labels = { off: 'Off', low: 'Low', medium: 'Medium', high: 'High', xhigh: 'XHigh', max: 'Max', ultra: 'Ultra' };
    const labelOf = (effort, id, fallback) => effort?.name || labels[id] || id || fallback || '';

    const styles = `
      .dsh-codex-reasoning-effort-slider-root{position:relative;display:inline-flex;font-family:var(--dsw-font-family);font-size:14px;letter-spacing:0}
      .dsh-codex-reasoning-effort-slider-root *,.dsh-codex-reasoning-effort-slider-popup *{box-sizing:border-box;corner-shape:round}
      .dsh-codex-reasoning-effort-slider-root button,.dsh-codex-reasoning-effort-slider-popup button{font:inherit;cursor:pointer;border:0}
      .dsh-codex-reasoning-effort-slider-trigger{display:inline-flex;align-items:center;gap:5px;max-width:250px;height:28px;padding:0 7px;background:transparent;color:var(--dsw-alias-label-caption);border-radius:8px;font-size:13px!important}
      .dsh-codex-reasoning-effort-slider-trigger:hover{background:var(--dsw-alias-interactive-bg-hover)}
      .dsh-codex-reasoning-effort-slider-trigger>.dsh-codex-reasoning-effort-slider-icon{transition:transform .18s ease}
      .dsh-codex-reasoning-effort-slider-trigger[aria-expanded=true]>.dsh-codex-reasoning-effort-slider-icon{transform:rotate(180deg)}
      .dsh-codex-reasoning-effort-slider-trigger[aria-busy=true]{opacity:.7}
      .dsh-codex-reasoning-effort-slider-caption{display:var(--dsh-composer-model-text-display,inline);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .dsh-codex-reasoning-effort-slider-trigger.ultra .dsh-codex-reasoning-effort-slider-trigger-effort{color:#9c4ce3}
      .dsh-codex-reasoning-effort-slider-trigger-bolt{width:14px;height:16px;flex:none;fill:currentColor;stroke:currentColor;stroke-width:.7;stroke-linejoin:round;color:var(--dsw-alias-label-primary)}
      .dsh-codex-reasoning-effort-slider-compact{display:var(--dsh-composer-model-icon-display,none)}
      .dsh-codex-reasoning-effort-slider-root button:disabled,.dsh-codex-reasoning-effort-slider-popup button:disabled{cursor:default;opacity:.5}
      .dsh-codex-reasoning-effort-slider-root button:focus-visible,.dsh-codex-reasoning-effort-slider-popup button:focus-visible,.dsh-codex-reasoning-effort-slider-rail:focus-visible{outline:2px solid var(--dsw-focus-ring-color);outline-offset:2px}
      .dsh-codex-reasoning-effort-slider-popup{-webkit-app-region:no-drag;font-family:var(--dsw-font-family);font-size:14px;letter-spacing:0;position:fixed;bottom:var(--dsh-codex-reasoning-effort-slider-bottom,40px);left:var(--dsh-codex-reasoning-effort-slider-left,12px);width:272px;max-width:calc(100vw - 24px);height:var(--dsh-codex-reasoning-effort-slider-height,104px);max-height:calc(100vh - var(--dsh-codex-reasoning-effort-slider-bottom,40px) - 12px);padding:0;background:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-2));border-radius:14px;box-shadow:var(--dsw-elevation-panel);backdrop-filter:var(--dsw-menu-backdrop-filter);z-index:1100;transform-origin:bottom left;transition:opacity .18s ease,transform .18s ease,height .2s cubic-bezier(.2,.8,.2,1),visibility 0s}
      .dsh-codex-reasoning-effort-slider-popup.closed{opacity:0;pointer-events:none;visibility:hidden;transform:translateY(5px) scale(.98);transition-delay:0s,0s,0s,.18s}
      .dsh-codex-reasoning-effort-slider-pane{position:absolute;left:0;right:0;bottom:0;opacity:1;transform:translateY(0);transition:opacity .14s ease,transform .2s ease,visibility 0s}
      .dsh-codex-reasoning-effort-slider-pane.hidden{opacity:0;pointer-events:none;visibility:hidden;transform:translateY(5px);transition-delay:0s,0s,.14s}
      .dsh-codex-reasoning-effort-slider-main{height:104px}
      .dsh-codex-reasoning-effort-slider-main.with-team{height:144px}
      .dsh-codex-reasoning-effort-slider-team-row{position:absolute;left:12px;right:12px;bottom:4px;height:36px;border-top:1px solid var(--dsw-alias-border-l2);display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:13px;color:var(--dsw-alias-label-primary)}
      .dsh-codex-reasoning-effort-slider-team-label{display:inline-flex;align-items:center;gap:6px;min-width:0}
      .dsh-codex-reasoning-effort-slider-team-icon{display:inline-flex;flex:none;align-items:center;color:var(--dsw-alias-label-primary);margin-left:5px;vertical-align:middle}
      .dsh-codex-reasoning-effort-slider-team-warning{font-size:14px;line-height:1.6}

      .dsh-codex-reasoning-effort-slider-icon{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;flex:none}
      .dsh-codex-reasoning-effort-slider-small{width:14px;height:14px}
      .dsh-codex-reasoning-effort-slider-tool{position:absolute;top:7px;width:28px;height:28px;display:flex;align-items:center;justify-content:center;padding:0;background:transparent;border-radius:8px;color:var(--dsw-alias-label-caption)}
      .dsh-codex-reasoning-effort-slider-tool:hover{background:var(--dsw-alias-interactive-bg-hover)}
      .dsh-codex-reasoning-effort-slider-fast{left:7px}.dsh-codex-reasoning-effort-slider-reset{right:7px}
      .dsh-codex-reasoning-effort-slider-tool>.dsh-codex-reasoning-effort-slider-icon{width:16px;height:16px}
      .dsh-codex-reasoning-effort-slider-fast.active{color:#3988f6}.dsh-codex-reasoning-effort-slider-popup.ultra .dsh-codex-reasoning-effort-slider-fast.active{color:#9b48eb}
      .dsh-codex-reasoning-effort-slider-bolt{width:15px;height:17px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linejoin:round}
      .dsh-codex-reasoning-effort-slider-fast.active .dsh-codex-reasoning-effort-slider-bolt{fill:currentColor;stroke-width:.7}
      .dsh-codex-reasoning-effort-slider-model-link{position:absolute;left:43px;right:43px;top:8px;height:42px;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:2px 4px;background:transparent;border-radius:5px;transition:opacity .2s ease}
      .dsh-codex-reasoning-effort-slider-model-link:hover{background:var(--dsw-alias-interactive-bg-hover)}
      .dsh-codex-reasoning-effort-slider-heading{display:flex;gap:3px;justify-content:center;align-items:center;max-width:100%;height:20px;color:#3989e9;font-size:14px;line-height:20px}
      .dsh-codex-reasoning-effort-slider-popup.ultra .dsh-codex-reasoning-effort-slider-heading{color:#9c4ce3}
      .dsh-codex-reasoning-effort-slider-heading .dsh-codex-reasoning-effort-slider-icon{width:10px;height:10px;color:var(--dsw-alias-label-caption)}
      .dsh-codex-reasoning-effort-slider-model{display:block;max-width:100%;height:18px;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .dsh-codex-reasoning-effort-slider-tool,.dsh-codex-reasoning-effort-slider-warning{transition:opacity .2s ease}
      .dsh-codex-reasoning-effort-slider-warning{position:absolute;left:29px;right:29px;top:20px;text-align:center;line-height:18px;font-size:13px;opacity:0;pointer-events:none}
      .dsh-codex-reasoning-effort-slider-warning span{display:inline-block;background:linear-gradient(90deg,#a965dd 0%,#a965dd 42%,#653780 50%,#a965dd 58%,#a965dd 100%);background-size:300% 100%;background-position:0% 0;background-clip:text;-webkit-background-clip:text;color:transparent;-webkit-text-fill-color:transparent}
      .dsh-codex-reasoning-effort-slider-popup.message .dsh-codex-reasoning-effort-slider-model-link,.dsh-codex-reasoning-effort-slider-popup.message .dsh-codex-reasoning-effort-slider-tool{opacity:0;pointer-events:none}
      .dsh-codex-reasoning-effort-slider-popup.message .dsh-codex-reasoning-effort-slider-warning{opacity:1}
      .dsh-codex-reasoning-effort-slider-popup.message .dsh-codex-reasoning-effort-slider-warning span{animation:dsh-codex-reasoning-effort-slider-sweep 1.1s linear .2s 1 both}
      @keyframes dsh-codex-reasoning-effort-slider-sweep{from{background-position:100% 0}to{background-position:0% 0}}
      .dsh-codex-reasoning-effort-slider-rail{position:absolute;left:12px;right:12px;top:65px;height:26px;border-radius:16px;background:var(--dsw-alias-border-l2);touch-action:none;user-select:none;-webkit-user-select:none;-webkit-user-drag:none;-webkit-app-region:no-drag;cursor:grab}
      .dsh-codex-reasoning-effort-slider-rail.dragging{cursor:grabbing}.dsh-codex-reasoning-effort-slider-rail.dragging .dsh-codex-reasoning-effort-slider-fill,.dsh-codex-reasoning-effort-slider-rail.dragging .dsh-codex-reasoning-effort-slider-knob,.dsh-codex-reasoning-effort-slider-rail.dragging .dsh-codex-reasoning-effort-slider-dot{transition:none}
      /* 填充色块只保留左端圆角，右端直角：一直伸到手柄正下方，不与手柄拼出两个圆角接缝 */
      .dsh-codex-reasoning-effort-slider-fill,.dsh-codex-reasoning-effort-slider-sparks{position:absolute;inset:0 auto 0 0;width:calc((100% - 26px)*var(--dsh-codex-reasoning-effort-slider-pos,0) + 26px);border-radius:16px;overflow:hidden;pointer-events:none;transition:width .18s cubic-bezier(.2,.8,.2,1)}
      .dsh-codex-reasoning-effort-slider-fill{background:#3988f6;overflow:hidden}.dsh-codex-reasoning-effort-slider-rail[data-effort="max"] .dsh-codex-reasoning-effort-slider-fill,.dsh-codex-reasoning-effort-slider-rail[data-effort="max"] .dsh-codex-reasoning-effort-slider-sparks{border-radius:16px}.dsh-codex-reasoning-effort-slider-rail[data-effort="low"] .dsh-codex-reasoning-effort-slider-fill{background:linear-gradient(90deg,#34d399 0%,#22c55e 100%)}.dsh-codex-reasoning-effort-slider-rail[data-effort="medium"] .dsh-codex-reasoning-effort-slider-fill{background:linear-gradient(90deg,#2dd4bf 0%,#0d9488 100%)}.dsh-codex-reasoning-effort-slider-rail[data-effort="high"] .dsh-codex-reasoning-effort-slider-fill{background:linear-gradient(90deg,#60a5fa 0%,#3988f6 100%)}.dsh-codex-reasoning-effort-slider-rail[data-effort="xhigh"] .dsh-codex-reasoning-effort-slider-fill{background:linear-gradient(90deg,#a78bfa 0%,#7c3aed 100%)}.dsh-codex-reasoning-effort-slider-popup[data-effort="low"] .dsh-codex-reasoning-effort-slider-heading{color:#22c55e}.dsh-codex-reasoning-effort-slider-popup[data-effort="medium"] .dsh-codex-reasoning-effort-slider-heading{color:#0d9488}.dsh-codex-reasoning-effort-slider-popup[data-effort="high"] .dsh-codex-reasoning-effort-slider-heading{color:#3989e9}.dsh-codex-reasoning-effort-slider-popup[data-effort="xhigh"] .dsh-codex-reasoning-effort-slider-heading{color:#7c3aed}.dsh-codex-reasoning-effort-slider-trigger[data-effort="low"] .dsh-codex-reasoning-effort-slider-trigger-effort{color:#22c55e}.dsh-codex-reasoning-effort-slider-trigger[data-effort="medium"] .dsh-codex-reasoning-effort-slider-trigger-effort{color:#0d9488}.dsh-codex-reasoning-effort-slider-trigger[data-effort="high"] .dsh-codex-reasoning-effort-slider-trigger-effort{color:#3989e9}.dsh-codex-reasoning-effort-slider-trigger[data-effort="xhigh"] .dsh-codex-reasoning-effort-slider-trigger-effort{color:#7c3aed}
      /* 手柄宽度 30，15px 刚好压到第一格；Off 档再压掉这半格，左端不留蓝色残影 */
      .dsh-codex-reasoning-effort-slider-rail[data-effort="off"] .dsh-codex-reasoning-effort-slider-fill{width:0;opacity:0}
      /* 运行中（runActive）思考档位被钉在本次回合的请求上，此时立刻提交会让已保存的历史与请求档位错配 */
      .dsh-codex-reasoning-effort-slider-rail[data-locked]{cursor:not-allowed}
      .dsh-codex-reasoning-effort-slider-popup.locked .dsh-codex-reasoning-effort-slider-knob{cursor:not-allowed}
      .dsh-codex-reasoning-effort-slider-fill:after{content:"";position:absolute;inset:-12px -24px;border-radius:28px;background:linear-gradient(95deg,#3065de 0%,#7757ee 32%,#b052f1 53%,#7d42e7 76%,#5631d0 100%);filter:blur(5px);opacity:0;mask-image:linear-gradient(90deg,transparent 0%,#000 22%,#000 78%,transparent 100%);-webkit-mask-image:linear-gradient(90deg,transparent 0%,#000 22%,#000 78%,transparent 100%);transform:translateX(42%);transform-origin:right center;transition:transform 1.8s cubic-bezier(.16,1,.3,1),opacity 1.25s ease,filter 1.8s ease}
      .dsh-codex-reasoning-effort-slider-popup.ultra .dsh-codex-reasoning-effort-slider-fill:after{opacity:.9;transform:translateX(0)}
      .dsh-codex-reasoning-effort-slider-popup.ultra .dsh-codex-reasoning-effort-slider-fill:before{content:"";position:absolute;inset:-10px -40px;background:linear-gradient(100deg,transparent 18%,#ffffff08 35%,#ffffff30 48%,#ffffff06 66%,transparent 84%);animation:dsh-codex-reasoning-effort-slider-shimmer 4.5s ease-in-out infinite alternate;z-index:1}
      @keyframes dsh-codex-reasoning-effort-slider-colorflow{from{background-position:0 0}to{background-position:100% 0}}
      @keyframes dsh-codex-reasoning-effort-slider-shimmer{from{transform:translateX(-45%)}to{transform:translateX(45%)}}
      .dsh-codex-reasoning-effort-slider-dot{position:absolute;z-index:1;top:10.5px;left:calc((100% - 26px)*var(--dsh-codex-reasoning-effort-slider-tick) + 13px);width:5px;height:5px;margin-left:-2.5px;border-radius:50%;background:#f5f6f8;box-shadow:0 0 0 1px rgba(0,0,0,.14),0 1px 2px rgba(0,0,0,.22);pointer-events:none;transition:opacity .18s ease .22s,transform .14s ease}
      .dsh-codex-reasoning-effort-slider-dot.passed{background:#ffffff;opacity:.98}.dsh-codex-reasoning-effort-slider-dot.hovered{transform:scale(1.75)}
      .dsh-codex-reasoning-effort-slider-popup.ultra .dsh-codex-reasoning-effort-slider-dot,.dsh-codex-reasoning-effort-slider-popup.fast-mode .dsh-codex-reasoning-effort-slider-dot.covered{opacity:1;transition-delay:0s}
      .dsh-codex-reasoning-effort-slider-sparks{opacity:0;transition:width .18s cubic-bezier(.2,.8,.2,1),opacity .25s ease}
      .dsh-codex-reasoning-effort-slider-popup.fast-mode .dsh-codex-reasoning-effort-slider-sparks{opacity:1;transition-delay:0s,.18s}
      .dsh-codex-reasoning-effort-slider-popup.ultra .dsh-codex-reasoning-effort-slider-sparks{opacity:1}
      .dsh-codex-reasoning-effort-slider-popup[data-effort="max"] .dsh-codex-reasoning-effort-slider-sparks{opacity:1}
      .dsh-codex-reasoning-effort-slider-rail[data-effort="max"] .dsh-codex-reasoning-effort-slider-fill{background:linear-gradient(90deg,#fbbf24 0%,#f97316 100%)}
      .dsh-codex-reasoning-effort-slider-popup[data-effort="max"] .dsh-codex-reasoning-effort-slider-heading{color:#f59e0b}
      .dsh-codex-reasoning-effort-slider-trigger[data-effort="max"] .dsh-codex-reasoning-effort-slider-trigger-effort{color:#f59e0b}
      .dsh-codex-reasoning-effort-slider-sparks-track{position:absolute;inset:0;display:flex;width:200%;height:26px;will-change:transform;animation:dsh-codex-reasoning-effort-slider-sparkdrift var(--dsh-codex-reasoning-effort-slider-spark-duration,2.75s) linear infinite}
      .dsh-codex-reasoning-effort-slider-particles{display:block;flex:0 0 50%;width:50%;height:26px}
      @keyframes dsh-codex-reasoning-effort-slider-sparkdrift{from{transform:translate3d(0,0,0)}to{transform:translate3d(-50%,0,0)}}
      .dsh-codex-reasoning-effort-slider-knob{position:absolute;z-index:2;left:calc((100% - 26px)*var(--dsh-codex-reasoning-effort-slider-pos,0));top:0;width:26px;height:26px;border-radius:50%;background:linear-gradient(180deg,#ffffff 0%,#eef0f3 100%);box-shadow:0 1px 3px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.9);border:1px solid rgba(0,0,0,.22);pointer-events:none;cursor:grab;transform:scale(1);transition:left .18s cubic-bezier(.2,.8,.2,1),transform .14s ease}
      .dsh-codex-reasoning-effort-slider-rail:hover .dsh-codex-reasoning-effort-slider-knob,.dsh-codex-reasoning-effort-slider-rail.dragging .dsh-codex-reasoning-effort-slider-knob{transform:none;box-shadow:0 1px 3px rgba(0,0,0,.35),0 0 0 3px rgba(255,255,255,.22)}
      .dsh-codex-reasoning-effort-slider-rail.dragging .dsh-codex-reasoning-effort-slider-knob{cursor:grabbing}
      .dsh-codex-reasoning-effort-slider-burst{position:absolute;left:calc(100% - 39px);top:-13px;width:52px;height:52px;pointer-events:none;z-index:4}
      .dsh-codex-reasoning-effort-slider-tooltip{position:absolute;bottom:calc(100% + 4px);padding:6px 9px;white-space:nowrap;background:var(--dsw-specific-menu,#24262d);box-shadow:0 8px 24px rgba(0,0,0,.45);border:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.14));border-radius:8px;font-size:12px;line-height:18px;text-align:center;color:var(--dsw-alias-label-primary);opacity:0;pointer-events:none;transition:opacity .12s;z-index:130}
      .dsh-codex-reasoning-effort-slider-tooltip span{color:var(--dsw-alias-label-secondary)}
      .dsh-codex-reasoning-effort-slider-fast .dsh-codex-reasoning-effort-slider-tooltip span{display:block}
      .dsh-codex-reasoning-effort-slider-fast .dsh-codex-reasoning-effort-slider-tooltip span:first-child{color:var(--dsw-alias-label-primary)}
      .dsh-codex-reasoning-effort-slider-fast .dsh-codex-reasoning-effort-slider-tooltip{left:50%;transform:translateX(-50%)}.dsh-codex-reasoning-effort-slider-reset .dsh-codex-reasoning-effort-slider-tooltip{right:-15px}
      .dsh-codex-reasoning-effort-slider-tool:hover .dsh-codex-reasoning-effort-slider-tooltip,.dsh-codex-reasoning-effort-slider-tool:focus-visible .dsh-codex-reasoning-effort-slider-tooltip{opacity:1}
      .dsh-codex-reasoning-effort-slider-models{height:100%;padding:5px;overflow:auto;overscroll-behavior:contain}
      .dsh-codex-reasoning-effort-slider-menu-title{display:flex;align-items:center;justify-content:space-between;height:24px;padding:0 8px;color:var(--dsw-alias-label-caption);font-size:12px}
      .dsh-codex-reasoning-effort-slider-menu-back{display:flex;align-items:center;justify-content:center;flex:none;width:22px;height:22px;padding:0;border-radius:5px;background:transparent;color:inherit}
      .dsh-codex-reasoning-effort-slider-menu-back:hover{background:var(--dsw-alias-interactive-bg-hover)}
      .dsh-codex-reasoning-effort-slider-group{height:22px;padding:3px 8px;color:var(--dsw-alias-label-secondary);font-size:11px}
      .dsh-codex-reasoning-effort-slider-option{width:100%;height:30px;display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;padding:0 8px;border-radius:8px;background:transparent;color:var(--dsw-alias-label-primary);font-size:13px!important}
      .dsh-codex-reasoning-effort-slider-option:hover,.dsh-codex-reasoning-effort-slider-option:focus-visible{background:var(--dsw-alias-interactive-bg-hover)}
      .dsh-codex-reasoning-effort-slider-option-name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:19px}
      .dsh-codex-reasoning-effort-slider-status{padding:8px;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:16px}
      .dsh-codex-reasoning-effort-slider-error{position:absolute;top:7px;left:37px;right:37px;display:flex;align-items:center;gap:4px;padding:3px 5px;max-height:48px;background:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-state-error-primary);border-radius:5px;z-index:5}
      .dsh-codex-reasoning-effort-slider-error-text{overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
      .dsh-codex-reasoning-effort-slider-sr{position:absolute;width:1px;height:1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
      .dsh-codex-reasoning-effort-slider-noeffort{position:absolute;top:65px;left:12px;right:12px;text-align:center;font-size:12px;color:var(--dsw-alias-label-secondary)}
    `;
    const particleSeeds = [[17,15],[20,12],[28,18],[48,21],[69,23],[95,15],[112,20],
      [134,15],[138,24],[150,9],[165,20],[177,10],[190,22],[198,26],[217,15],
      [237,18],[254,12],[275,24],[290,14],[315,20]];
    function icon(name, small = false) {
      const paths = {
        chevron: 'm9 18 6-6-6-6', down: 'm6 9 6 6 6-6',
        reset: 'M3 11a9 9 0 1 1 2.6 7M3 4v7h7',
        check: 'm20 6-11 11-5-5', back: 'm15 18-6-6 6-6',
        model: 'M12 3 3 8l9 5 9-5-9-5ZM3 12l9 5 9-5M3 16l9 5 9-5'
      };
      return h('svg', { className: `dsh-codex-reasoning-effort-slider-icon${small ? ' dsh-codex-reasoning-effort-slider-small' : ''}`, viewBox: '0 0 24 24', 'aria-hidden': true },
        h('path', { d: paths[name] || paths.model }));
    }
    function Selector({ directory, load, select, available, locked, sessionId, t, useProjection, useSession, useSessions }) {
      // Exactly the host's root-session availability and persisted Team projection.
      const mode = useProjection?.('agentTeam');
      const modelSelection = useProjection?.('modelSelection');
      const addressedChild = useSession?.(s=>s.subagent !== null);
      const listedChild = useSessions?.(s=>s.byId[sessionId]?.origin === 'subagent');
      const teamAvailable = !addressedChild && !listedChild && mode !== undefined && mode !== null;
      const teamEnabled = teamAvailable && mode.enabled === true;
      const [teamBusy, setTeamBusy] = useState(false);
      const [teamConfirm, setTeamConfirm] = useState(false);
      const [teamNotice, setTeamNotice] = useState('');
      const [teamFailure, setTeamFailure] = useState('');
      const teamPending = useRef(false);
      const teamGeneration = useRef(0);

      const state = useSyncExternalStore(fn => directory.subscribe(fn), () => directory.getSnapshot());
      const [open, setOpen] = useState(false);
      const [present, setPresent] = useState(false);
      const [pane, setPane] = useState('effort');
      const [fast, setFast] = useState(false);
      const [preview, setPreview] = useState(null);
      const [hovered, setHovered] = useState(-1);
      const [dragging, setDragging] = useState(false);
      const [dragPos, setDragPos] = useState(null);
      const [message, setMessage] = useState(false);
      const [error, setError] = useState('');
      const [busy, setBusy] = useState(false);
      // Ultra 是 UI 合成档：wire 值仍是 max，armed 决定 Host 是否注入预算提示词。
      const [hostState, setHostState] = useState(undefined);
      const rootRef = useRef(null), popupRef = useRef(null), railRef = useRef(null);
      const canvasRef = useRef(null), burstRef = useRef(null), triggerRef = useRef(null), trackRef = useRef(null);
      const previewRef = useRef(null), dragRef = useRef(false), dragPointerRef = useRef(null), mountedRef = useRef(true);
      const dragCleanupRef = useRef(null), dragHandlersRef = useRef(null);
      const busyRef = useRef(false);
      const pendingRef = useRef(null);
      const deferTimerRef = useRef(null);
      const timersRef = useRef([]);
      const latest = useRef({});
      const hostRef = useRef(undefined);
      const generation = useRef(0);
      const selection = state.pending || state.current;
      const group = state.groups.find(g => g.id === selection?.provider);
      const model = group?.models.find(m => m.id === selection?.model);
      const nativeEfforts = (model?.reasoning?.efforts || []).filter(e => typeof e.id === 'string' && e.id.length > 0);
      const efforts = [...nativeEfforts];
      const ultraCapable = hostState?.pluginEnabled === true && efforts.some(e => e.id === 'max') && !efforts.some(e => e.id === ULTRA);
      if (ultraCapable) efforts.push({id:ULTRA,name:efforts.some(e=>e.id==='ultra') ? 'Max + Ultra prompt' : 'Ultra'});
      const savedEffort = selection?.reasoningEffort || model?.reasoning?.defaultEffort;
      const savedRoute = selection ? {...selection,reasoningEffort:savedEffort} : undefined;
      const armedUltra = ultraCapable && hostState?.enabled === true && sameRoute(hostState.selection,savedRoute);
      const displayed = preview || (armedUltra ? ULTRA : savedEffort);
      const index = Math.max(0, efforts.findIndex(e => e.id === displayed));
      const fraction = efforts.length > 1 ? index / (efforts.length - 1) : 0;
      const ultra = displayed === ULTRA;
      const visualEffort = ultra ? 'ultra' : displayed;
      const modelName = model?.name || selection?.model || t('choose');
      // 回合进行中宿主会把 reasoningEffort 钉在本次 prompt 上；这时提交新档位会让已保存的
      // thinking 块与随后请求的档位不匹配，API 会拒掉整段历史（content[].thinking 必须原样回传）。
      // 注意：ModelDirectory 的快照里没有运行状态字段，必须向 sessions 服务实时查询。
      const running = Boolean(locked || state.pending);
      const disabled = Boolean(locked || !available || running);
      const teamLocked = Boolean(locked || state.pending || !available || modelSelection === undefined || teamBusy || !teamRef.current);
      useEffect(() => () => { teamGeneration.current++; }, [sessionId]);
      async function changeTeam(next, confirmed = false) {
        if (!teamAvailable || teamLocked || teamPending.current || next === teamEnabled) return;
        if (!confirmed && teamConfirmationRequired(next, modelSelection)) {
          setTeamFailure(''); close(); setTeamConfirm(true); return;
        }
        teamPending.current = true; setTeamBusy(true); setTeamFailure(''); setTeamNotice('');
        const ticket = ++teamGeneration.current;
        try {
          const outcome = await teamRef.current.set(sessionId, next);
          if (ticket !== teamGeneration.current) return;
          setTeamConfirm(false);
          if (outcome.defaultUnconfirmed) setTeamNotice(t('teamDefaultFailed'));
        } catch (cause) {
          if (ticket !== teamGeneration.current) return;
          const message = t('teamFailed') + ': ' + String(cause?.message || cause);
          if (confirmed) setTeamFailure(message);
          else setTeamNotice(message);
        } finally {
          if (ticket === teamGeneration.current) {teamPending.current = false; setTeamBusy(false);}
        }
      }

      const motion = useRef({ speed: 0, from: 0, target: 0, changedAt: 0, travel: 0, burst: 0 });
      latest.current = { open: present, fast, ultra, pane, disabled, locked, available, effort: visualEffort, position: fraction, sessionId, savedRoute, nativeSelection:state.current };

      const acceptState = payload => {
        hostRef.current = payload; setHostState(payload); setFast(payload.fast === true);
      };
      useEffect(() => {
        if (!sessionId || !available) return;
        let alive = true; const ticket=generation.current;
        readHostState(sessionId).then(payload => {if(alive && ticket===generation.current && !busyRef.current) acceptState(payload)}).catch(() => {if(alive && ticket===generation.current && !busyRef.current) setError(t('failed'))});
        return () => {alive=false};
      }, [sessionId, available, open]);
      // A change made through /model must disarm the old route. Do not act while the directory is loading/pending.
      useEffect(() => {
        if (!hostState?.enabled || !savedRoute || state.pending || sameRoute(hostState.selection,savedRoute) || busyRef.current || pendingRef.current) return;
        enqueue({patch:{enabled:false}});
      }, [savedRoute?.provider, savedRoute?.model, savedRoute?.reasoningEffort, hostState?.enabled, state.pending]);

      // 运行中被挂起的操作：等回合结束再补提交，而不是直接丢掉用户的意图。
      useEffect(() => {
        if (disabled || !pendingRef.current) return;
        scheduleDeferredCommit();
      }, [disabled]);

      useEffect(() => {
        if (available) load();
      }, [available, load]);
      useEffect(() => () => {
        stopDeferTimer();
        pendingRef.current = null;
        generation.current += 1;
      }, [sessionId]);
      useLayoutEffect(() => {
        if (open) {
          setPresent(true);
          return;
        }
        const timer = setTimeout(() => setPresent(false), 180);
        return () => clearTimeout(timer);
      }, [open]);
      useEffect(() => {
        mountedRef.current = true;
        return () => {
          mountedRef.current = false;
          dragCleanupRef.current?.();
          timersRef.current.forEach(clearTimeout);
          stopDeferTimer();
          pendingRef.current = null;
        };
      }, []);
      function enterUltra() {
        timersRef.current.forEach(clearTimeout);
        setMessage(true);
        timersRef.current = [
          setTimeout(() => { motion.current.burst = performance.now(); }, 220),
          setTimeout(() => { if (mountedRef.current) setMessage(false); }, 1800)
        ];
      }
      function showEffort(id) {
        const before = previewRef.current || (armedUltra ? ULTRA : savedEffort);
        previewRef.current = id;
        setPreview(id);
        if (id === ULTRA && before !== ULTRA) enterUltra();
        else if (id !== ULTRA) {
          timersRef.current.forEach(clearTimeout);
          motion.current.burst = 0;
          setMessage(false);
        }
      }
      // 向 sessions 服务实时询问该会话是否有进行中的回合。
      // ctx 只存在于 apply(ctx) 作用域，组件内拿不到，因此由模块级 sessionsRef 注入。
      async function sessionBusy() {
        const probe = sessionsRef.current;
        const key = sessionId;
        if (!probe || key === undefined || latest.current.locked) return true;
        try {
          // DSH 0.2.x 的 ISessions 没有 turnOf/state/isRunning；真实运行状态在
          // binding(id).session（SessionFace = ISession & ObservableSnapshot<SessionSnapshot>）里。
          if (typeof probe.binding === 'function') {
            const bound = probe.binding(key);
            const face = bound && bound.session;
            const snapshot = face && typeof face.getSnapshot === 'function' ? face.getSnapshot() : undefined;
            if (snapshot !== undefined && typeof snapshot.running === 'boolean') return snapshot.running;
          }
          if (typeof probe.turnOf === 'function') return Boolean(probe.turnOf(key));
          if (typeof probe.state === 'function') return Boolean(probe.state(key)?.turn);
          if (typeof probe.get === 'function') return Boolean(probe.get(key)?.turn);
          if (typeof probe.isRunning === 'function') return Boolean(probe.isRunning(key));
          if (typeof probe.running === 'function') return Boolean(probe.running(key));
        } catch { return true; }
        return true;
      }
      function stopDeferTimer() {
        if (deferTimerRef.current !== null) { clearInterval(deferTimerRef.current); deferTimerRef.current = null; }
      }
      // Keep one complete intent per session: native selection first, then prompt flags.
      function scheduleDeferredCommit() {
        if(deferTimerRef.current !== null) return;
        deferTimerRef.current = setInterval(async()=>{
          if(!pendingRef.current){stopDeferTimer();return}
          if(busyRef.current || await sessionBusy()) return;
          const next=pendingRef.current; pendingRef.current=null; stopDeferTimer(); void commit(next);
        },1200);
      }
      function enqueue(job){
        if (!latest.current.available || !sessionId) return;
        const previous=pendingRef.current;
        const combined={...previous,...job,...(job.selection?{origin:latest.current.nativeSelection}:{}),patch:{...previous?.patch,...job.patch}};
        if(busyRef.current){pendingRef.current=combined;scheduleDeferredCommit();return}
        pendingRef.current=null; stopDeferTimer(); void commit(combined);
      }
      async function commit(job){
        if(!job || busyRef.current) return;
        busyRef.current=true;setBusy(true);setError('');
        const token=++generation.current;
        const alive=()=>mountedRef.current && generation.current===token && latest.current.sessionId===sessionId;
        let queued=false;
        try {
          if(await sessionBusy()) {queued=true;pendingRef.current={...job,...pendingRef.current,patch:{...job.patch,...pendingRef.current?.patch}};scheduleDeferredCommit();return}
          if(!alive()) return;
          if(job.selection && job.origin && !sameRoute(job.origin,latest.current.nativeSelection)) {setPreview(null);previewRef.current=null;return}
          if(job.selection && !sameRoute(job.selection,latest.current.nativeSelection)){
            const result=await select(job.selection);
            if(!result?.ok) throw Error(result?.error?.message||t('failed'));
          }
          if(!alive())return;
          if(Object.keys(job.patch||{}).length && hostRef.current?.pluginEnabled===true) {
            const patch={...job.patch};
            if(patch.enabled===true) patch.selection=job.selection || latest.current.savedRoute;
            // Native selection was acknowledged; host independently checks its actual route and idle status.
            const payload=await writeHostState(sessionId,patch);
            if(alive()) acceptState(payload);
          }
        } catch(cause){
          if(alive()){
            setError(String(cause?.message || t('failed')));
            try{const payload=await readHostState(sessionId);if(alive())acceptState(payload)}catch{}
          }
        } finally {
          if(alive()){
            busyRef.current=false;setBusy(false);
            if(pendingRef.current) scheduleDeferredCommit();
            else if(!queued){setPreview(null);previewRef.current=null}
          }
        }
      }
      function chooseEffort(id){
        if(!selection || busyRef.current || !efforts.some(e=>e.id===id)) return;
        const wire=id===ULTRA?'max':id;
        showEffort(id);
        enqueue({selection:{...selection,reasoningEffort:wire},patch:{enabled:id===ULTRA}});
      }
      function close() {
        discardDrag();
        setOpen(false);
        triggerRef.current?.focus({ preventScroll: true });
      }
      useLayoutEffect(() => {
        if (!open) return;
        let layoutFrame = 0;
        function outside(event) {
          if (!rootRef.current?.contains(event.target) && !popupRef.current?.contains(event.target)) close();
        }
        function escape(event) {
          if (event.key !== 'Escape') return;
          event.preventDefault();
          event.stopPropagation();
          if (latest.current.pane === 'models') setPane('effort');
          else close();
        }
        function align() {
          const trigger = triggerRef.current?.getBoundingClientRect();
          const popup = popupRef.current;
          if (!trigger || !popup) return;
          const width = Math.min(272, innerWidth - 24);
          const left = Math.max(12, Math.min((trigger.left + trigger.right - width) / 2, innerWidth - width - 12));
          // 弹层已 portal 到 body，定位变量必须写在弹层自身（跨树无法从 root 继承）
          const anchor = popupRef.current ?? rootRef.current;
          anchor.style.setProperty('--dsh-codex-reasoning-effort-slider-left', `${left}px`);
          anchor.style.setProperty('--dsh-codex-reasoning-effort-slider-bottom', `${Math.max(12, innerHeight - trigger.top + 8)}px`);
        }
        function resized() {
          cancelAnimationFrame(layoutFrame);
          const until = performance.now() + 500;
          function settle() {
            align();
            if (performance.now() < until) layoutFrame = requestAnimationFrame(settle);
          }
          layoutFrame = requestAnimationFrame(settle);
        }
        document.addEventListener('pointerdown', outside);
        document.addEventListener('keydown', escape, true);
        window.addEventListener('resize', resized);
        document.addEventListener('scroll', align, true);
        align();
        return () => {
          document.removeEventListener('pointerdown', outside);
          document.removeEventListener('keydown', escape, true);
          window.removeEventListener('resize', resized);
          document.removeEventListener('scroll', align, true);
          cancelAnimationFrame(layoutFrame);
        };
      }, [open]);
      useEffect(() => {
        if (!present || pane !== 'effort') return;
        let frame = 0, width = 248, drawnWidth = -1;
        const rail = railRef.current, canvas = canvasRef.current, burst = burstRef.current, track = trackRef.current;
        if (!rail || !canvas || !burst) return;
        const bctx = burst.getContext('2d');
        // 白点画一次进位图，漂移交给 CSS transform（合成线程），主线程忙时也不卡。
        const sprites = [canvas];
        if (track && track.children.length < 2) {
          const twin = document.createElement('canvas');
          twin.className = 'dsh-codex-reasoning-effort-slider-particles';
          twin.setAttribute('aria-hidden', 'true');
          track.appendChild(twin);
        }
        if (track && track.children[1]) sprites.push(track.children[1]);
        const observer = new ResizeObserver(entries => {
          width = entries[0].contentRect.width || 248;
          rail.style.setProperty('--dsh-codex-reasoning-effort-slider-rail-width', `${width}px`);
        });
        observer.observe(rail);
        function paintDots(pixelWidth) {
          for (const surface of sprites) {
            surface.width = Math.round(pixelWidth * 2);
            surface.height = 52;
            const context = surface.getContext('2d');
            context.clearRect(0, 0, surface.width, surface.height);
            context.fillStyle = '#fff';
            particleSeeds.forEach(([px, py], i) => {
              const phase = i * 2.39;
              const x = ((px / 346 * pixelWidth) % pixelWidth) * 2;
              const y = (py + Math.cos(phase) * .55) * 26 / 36 * 2;
              const radius = (i % 7 === 0 ? 2.1 : i % 4 === 0 ? 1.55 : 1.1) * 26 / 36;
              context.globalAlpha = .62 + .26 * (.5 + .5 * Math.sin(phase * 1.1));
              context.beginPath(); context.arc(x, y, radius * 2, 0, Math.PI * 2); context.fill();
            });
            context.globalAlpha = 1;
          }
          drawnWidth = pixelWidth;
        }
        function draw(time) {
          if (Math.abs(width - drawnWidth) > 0.5) paintDots(width);
          const current = latest.current;
          const m = motion.current;
          const effortSpeed = current.effort === 'low' ? 0.18 : current.effort === 'high' ? 0.45 : 0.3;
          const speed = current.ultra ? (current.fast ? 1 : 0.65) : current.fast ? effortSpeed : 0.65;
          // 统一用 px/s：Ultra 单独 68（已定稿），Ultra+Fast 118 并带 1.2s easeOutBack 加速段——
          // 从 Ultra 的速度冲上去、轻微过冲再落定，肉眼能看出“由 Ultra 过渡而来”。
          const fillWidth = 26 + (width - 26) * (current.position || 0);
          const isMax = current.effort === 'max';
          const targetPx = current.ultra
            ? (current.fast ? 118 : 68)
            : isMax ? (current.fast ? 95 : 68)
            : current.fast ? 120 * effortSpeed : 0;
          if (m.changedAt === 0) { m.speed = targetPx; m.from = targetPx; m.target = targetPx; }
          if (targetPx !== m.target) { m.from = m.speed; m.target = targetPx; m.changedAt = time; }
          const span = current.ultra ? 1200 : isMax ? 800 : 600;
          const p = Math.min(1, Math.max(0, (time - m.changedAt) / span));
          const accelerating = m.target > m.from;
          const c1 = 1.70158, c3 = c1 + 1;
          const q = p - 1;
          const eased = accelerating ? 1 + c3 * q * q * q + c1 * q * q : p * p * (3 - 2 * p);
          m.speed = m.from + (m.target - m.from) * eased;
          const seconds = m.speed > 0.5 ? fillWidth / m.speed : 2.75;
          if (track) track.style.setProperty('--dsh-codex-reasoning-effort-slider-spark-duration', seconds.toFixed(2) + 's');
          bctx.clearRect(0, 0, 144, 144);
          if (current.open && m.burst && time - m.burst < 520) {
            const age = (time - m.burst) / 1000;
            for (let i = 0; i < 22; i++) {
              const angle = i * 2.399 + .18;
              const x = 72 + Math.cos(angle) * (43 + (48 + i % 5 * 12) * age * 2);
              const y = 72 + Math.sin(angle) * (43 + (48 + i % 4 * 10) * age * 2);
              bctx.beginPath(); bctx.arc(x, y, (i % 6 === 0 ? 2.3 : 1.35) * 2 * (1 - age), 0, Math.PI * 2);
              bctx.fillStyle = 'rgba(165,107,233,' + (.7 * (1 - age / .52)) + ')'; bctx.fill();
            }
          }
          frame = requestAnimationFrame(draw);
        }
        paintDots(width);
        frame = requestAnimationFrame(draw);
        return () => { cancelAnimationFrame(frame); observer.disconnect(); };
      }, [efforts.length, pane, present]);
      function ratioAt(event) {
        const box = railRef.current.getBoundingClientRect();
        return Math.max(0, Math.min(1, (event.clientX - box.left - 13) / (box.width - 26)));
      }
      function nearest(event) {
        return Math.round(ratioAt(event) * (efforts.length - 1));
      }
      function pointerDown(event) {
        // 运行中仍允许拖动预览，但松手时 chooseEffort 只排队，不写配置（避免 thinking 历史错配）
        if (busyRef.current || dragRef.current || event.isPrimary === false || event.button !== 0 || (disabled && !running) || efforts.length < 2) return;
        event.preventDefault();
        event.currentTarget.focus({ preventScroll: true });
        dragRef.current = true;
        dragPointerRef.current = event.pointerId;
        // Pointer capture is an optimization, not a prerequisite: a lost
        // capture is not the same as cancellation of the physical gesture.
        const active = e => dragRef.current && e.pointerId === dragPointerRef.current;
        const move = e => {
          if (!active(e)) return;
          if (e.pointerType === 'mouse' && e.buttons === 0) { dragHandlersRef.current.discard(); return; }
          dragHandlersRef.current.move(e);
        };
        const up = e => { if (active(e)) dragHandlersRef.current.finish(e); };
        const cancel = e => { if (active(e)) dragHandlersRef.current.discard(e); };
        const blur = () => dragHandlersRef.current.discard();
        const events = [['pointermove',move],['pointerup',up],['pointercancel',cancel],['blur',blur]];
        for (const [name,handler] of events) window.addEventListener(name,handler,true);
        dragCleanupRef.current = () => {
          for (const [name,handler] of events) window.removeEventListener(name,handler,true);
          dragCleanupRef.current = null;
        };
        try { event.currentTarget.setPointerCapture(event.pointerId); } catch {}
        setDragging(true); setHovered(-1);
        setDragPos(ratioAt(event));
        showEffort(efforts[nearest(event)].id);
      }
      function pointerMove(event) {
        if (dragRef.current && event.pointerId === dragPointerRef.current) {
          setDragPos(ratioAt(event));
          showEffort(efforts[nearest(event)].id);
        } else {
          const i = nearest(event), box = railRef.current.getBoundingClientRect();
          const tickX = box.left + 13 + i / Math.max(1, efforts.length - 1) * (box.width - 26);
          setHovered(Math.abs(event.clientX - tickX) < 10 && i !== index ? i : -1);
        }
      }
      function finish(event) {
        if (!dragRef.current || event.pointerId !== dragPointerRef.current) return;
        const next = efforts[nearest(event)]?.id;
        dragCleanupRef.current?.();
        dragRef.current = false;
        dragPointerRef.current = null;
        setDragging(false);
        setDragPos(null);
        chooseEffort(next);
      }
      function discardDrag(event) {
        if (!dragRef.current || (event?.pointerId !== undefined && event.pointerId !== dragPointerRef.current)) return;
        dragCleanupRef.current?.();
        dragRef.current = false;
        dragPointerRef.current = null;
        setDragging(false);
        setDragPos(null);
        previewRef.current = null;
        setPreview(null);
        timersRef.current.forEach(clearTimeout);
        motion.current.burst = 0;
        setMessage(false);
      }
      dragHandlersRef.current = {move:pointerMove,finish,discard:discardDrag};
      function keyDown(event) {
        let next = index;
        if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next++;
        else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next--;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = efforts.length - 1;
        else return;
        event.preventDefault();
        chooseEffort(efforts[Math.max(0, Math.min(efforts.length - 1, next))]?.id);
      }
      function chooseModel(provider, nextModel) {
        if (disabled || busyRef.current) return;
        const same = selection?.provider === provider && selection?.model === nextModel.id;
        const id = same ? savedEffort : nextModel.reasoning?.defaultEffort;
        setPane('effort');
        timersRef.current.forEach(clearTimeout);
        motion.current.burst = 0;
        setMessage(false);
        enqueue({selection:{provider,model:nextModel.id,...(id?{reasoningEffort:id}:{})},patch:{enabled:false}});
      }
      function modelKeyDown(event) {
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
        const options = [...popupRef.current.querySelectorAll('.dsh-codex-reasoning-effort-slider-models button:not(:disabled)')];
        if (!options.length) return;
        event.preventDefault();
        const active = options.indexOf(document.activeElement);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1
          : (active + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
        options[next].focus({ preventScroll: true });
        options[next].scrollIntoView({ block: 'nearest' });
      }
      const classes = `dsh-codex-reasoning-effort-slider-popup${!open ? ' closed' : ''}${ultra ? ' ultra' : ''}${fast ? ' fast-mode' : ''}${message ? ' message' : ''}${running ? ' locked' : ''}`;
      const status = error || state.error || '';
      const currentLabel = labelOf(efforts.find(e=>e.id===displayed),displayed,state.retainedEffort);
      const triggerLabel = currentLabel;
      const pendingStop = preview !== null && preview !== savedEffort;
      const modelCount = state.groups.reduce((count, provider) => count + provider.models.length, 0);
      const menuHeight = 34 + Math.max(1, modelCount) * 30 + (state.groups.length > 1 ? state.groups.length * 22 : 0);
      const modelsView = h('div', { className: `dsh-codex-reasoning-effort-slider-pane dsh-codex-reasoning-effort-slider-models${pane !== 'models' ? ' hidden' : ''}`,
        role: 'menu', 'aria-label': t('model'), inert: pane !== 'models' ? '' : undefined, onKeyDown: modelKeyDown },
        h('div', { className: 'dsh-codex-reasoning-effort-slider-menu-title' }, t('choose'),
          h('button', { className: 'dsh-codex-reasoning-effort-slider-menu-back', role: 'menuitem', 'aria-label': t('back'), title: t('back'), onClick: () => setPane('effort') }, icon('back', true))),
        ...state.groups.map(provider => h('div', { key: provider.id },
          state.groups.length > 1 ? h('div', { className: 'dsh-codex-reasoning-effort-slider-group' }, provider.name) : null,
          ...provider.models.map(option => h('button', {
            key: option.id, className: 'dsh-codex-reasoning-effort-slider-option', role: 'menuitemradio',
            'aria-checked': selection?.provider === provider.id && selection?.model === option.id,
            disabled: busy, onClick: () => chooseModel(provider.id, option)
          }, h('span', { className: 'dsh-codex-reasoning-effort-slider-option-name', title: option.name }, option.name),
          selection?.provider === provider.id && selection?.model === option.id ? icon('check', true) : null)))),
        !state.groups.length ? h('div', { className: 'dsh-codex-reasoning-effort-slider-status' }, state.status === 'loading' ? t('loading') : t('empty')) : null);
      // 弹层必须 portal 到 body：聊天面板带 backdrop-filter 时会给 position:fixed 的后代
      // 重新创建包含块，弹层会按面板坐标漂移。
      const popupNode = h('section', { className: classes, ref: popupRef, role: 'dialog', 'data-effort': visualEffort || '', 'aria-label': pane === 'models' ? t('model') : t('effort'),
        'aria-hidden': !open, inert: !open ? '' : undefined, style: { '--dsh-codex-reasoning-effort-slider-height': `${pane === 'models' ? menuHeight : teamAvailable ? 144 : 104}px` } },
          modelsView,
          h('div', { className: `dsh-codex-reasoning-effort-slider-pane dsh-codex-reasoning-effort-slider-main${teamAvailable ? ' with-team' : ''}${pane !== 'effort' ? ' hidden' : ''}`, inert: pane !== 'effort' ? '' : undefined },
            h('button',{className:`dsh-codex-reasoning-effort-slider-tool dsh-codex-reasoning-effort-slider-fast${fast?' active':''}`,'aria-label':t('fast'),'aria-pressed':fast,disabled:busy||!hostState?.pluginEnabled,onClick:()=>enqueue({patch:{fast:!fast}})},
              h('svg', { className: 'dsh-codex-reasoning-effort-slider-bolt', viewBox: '0 0 24 24', 'aria-hidden': true },
                h('path', { d: 'M14.4 2Q16 .2 15.8 2.5L15.1 8.5H20.5Q22 8.5 21 9.8L10.7 21.7Q9 23.4 9.2 21.2L10 14.2H4.2Q2.6 14.2 3.6 12.9L14.4 2Z' })),
              h('span', { className: 'dsh-codex-reasoning-effort-slider-tooltip', role: 'tooltip' },
                h('span', null, t('fast')), h('span', null, t('usage')), h('span', null, t('visual')))),
            h('button', { className: 'dsh-codex-reasoning-effort-slider-model-link', onClick: () => setPane('models'), 'aria-label': t('model'), title: ultra ? modelName + ' · Ultra = max 档 + 提示词' : modelName },
              h('span', { className: 'dsh-codex-reasoning-effort-slider-heading' }, currentLabel || t('choose'), icon('chevron', true)),
              h('span', { className: 'dsh-codex-reasoning-effort-slider-model' }, modelName)),
            h('div', { className: 'dsh-codex-reasoning-effort-slider-warning' }, h('span', null, t('warning'))),
            h('button',{className:'dsh-codex-reasoning-effort-slider-tool dsh-codex-reasoning-effort-slider-reset',disabled:busy||!selection,'aria-label':t('reset'),onClick:()=>{
              const id=model?.reasoning?.defaultEffort;
              if(id) showEffort(id);
              enqueue({...(id?{selection:{...selection,reasoningEffort:id}}:{}),patch:{fast:false,enabled:false}});
            }},icon('reset'),h('span',{className:'dsh-codex-reasoning-effort-slider-tooltip',role:'tooltip'},t('reset'))),
            efforts.length ? h('div', { className: `dsh-codex-reasoning-effort-slider-rail${dragging ? ' dragging' : ''}`, ref: railRef,
              'data-effort': visualEffort || '', 'data-locked': locked ? '' : undefined,
              style: { '--dsh-codex-reasoning-effort-slider-pos': dragPos === null ? fraction : dragPos }, role: 'slider', tabIndex: 0,
              'aria-label': t('effort'), 'aria-valuemin': 0, 'aria-valuemax': efforts.length - 1,
              'aria-valuenow': index, 'aria-valuetext': currentLabel, 'aria-disabled': busy || disabled,
              onPointerDown: pointerDown, onPointerMove: pointerMove, onPointerUp: finish,
              onPointerCancel: discardDrag,
              onPointerLeave: () => setHovered(-1), onKeyDown: keyDown
            }, h('div', { className: 'dsh-codex-reasoning-effort-slider-fill' }),
            ...efforts.map((effort, i) => h('i', { key: effort.id,
              className: `dsh-codex-reasoning-effort-slider-dot${i <= index ? ' passed' : ''}${i < index ? ' covered' : ''}${hovered === i ? ' hovered' : ''}`,
              style: { '--dsh-codex-reasoning-effort-slider-tick': efforts.length > 1 ? i / (efforts.length - 1) : 0 } })),
            h('div', { className: 'dsh-codex-reasoning-effort-slider-sparks' },
              h('div', { className: 'dsh-codex-reasoning-effort-slider-sparks-track', ref: trackRef },
                h('canvas', { ref: canvasRef, className: 'dsh-codex-reasoning-effort-slider-particles', width: 496, height: 52 }))),
            h('div', { className: 'dsh-codex-reasoning-effort-slider-knob' }), h('canvas', { ref: burstRef, className: 'dsh-codex-reasoning-effort-slider-burst', width: 144, height: 144 }))
              : h('div', { className: 'dsh-codex-reasoning-effort-slider-noeffort' }, t('unsupported')),
            teamAvailable ? h('div', {className:'dsh-codex-reasoning-effort-slider-team-row',title:t('teamHelp')},
              h('span',{className:'dsh-codex-reasoning-effort-slider-team-label'},h(IconAgentsOutlineRegular,{size:14}), t('team')),
              h(Switch,{label:t('team'),checked:teamEnabled,disabled:teamLocked || busy,onChange:next=>changeTeam(next)})) : null),

          busy ? h('div', { className: 'dsh-codex-reasoning-effort-slider-sr', role: 'status' }, t('busy')) : null,
          status ? h('div', { className: 'dsh-codex-reasoning-effort-slider-status dsh-codex-reasoning-effort-slider-error', role: 'alert' },
            h('span', { className: 'dsh-codex-reasoning-effort-slider-error-text', title: status }, status),
            h('button', { className: 'dsh-codex-reasoning-effort-slider-menu-back', 'aria-label': t('retry'), title: t('retry'),
              onClick: () => { setError(''); load(); } }, icon('reset', true))) : null);
      return h('div', { className: 'dsh-codex-reasoning-effort-slider-root', ref: rootRef, 'data-dsh-codex-reasoning-effort-slider-session': true },
        h('style', null, styles),
        h('button', { className: `dsh-codex-reasoning-effort-slider-trigger${ultra ? ' ultra' : ''}`, 'data-effort': visualEffort || '', ref: triggerRef, disabled,
          'aria-label': `${modelName} ${triggerLabel}${teamEnabled ? ' · ' + t('team') : ''}${pendingStop ? ' · pending' : ''}`, 'aria-expanded': open, 'aria-haspopup': 'dialog', 'aria-busy': busy || pendingStop,
          onClick: () => {
            if (open) close();
            else { setPane(model ? 'effort' : 'models'); setOpen(true); load(); }
          }
        }, fast ? h('svg', { className: 'dsh-codex-reasoning-effort-slider-trigger-bolt', viewBox: '0 0 24 24', 'aria-hidden': true },
          h('path', { d: 'M14.4 2Q16 .2 15.8 2.5L15.1 8.5H20.5Q22 8.5 21 9.8L10.7 21.7Q9 23.4 9.2 21.2L10 14.2H4.2Q2.6 14.2 3.6 12.9L14.4 2Z' })) : null,
        h('span', { className: 'dsh-codex-reasoning-effort-slider-compact' }, icon('model')),
        h('span', { className: 'dsh-codex-reasoning-effort-slider-caption' }, modelName,
          teamEnabled ? h('span',{className:'dsh-codex-reasoning-effort-slider-team-icon','aria-hidden':true},h(IconAgentsOutlineRegular,{size:14})) : null,
          triggerLabel ? h('span', { className: 'dsh-codex-reasoning-effort-slider-trigger-effort' }, ` ${triggerLabel}`) : null), icon('down', true)),
        typeof document !== 'undefined' ? ReactDOM.createPortal(popupNode, document.body) : popupNode,
        teamConfirm ? h(Modal,{open:true,tone:'warning',title:t('teamConfirm'),closeLabel:t('cancel'),
          onClose:()=>{if(!teamBusy){setTeamConfirm(false);setTeamFailure('')}},
          footer:h(React.Fragment,null,
            h(Button,{variant:'outline',disabled:teamBusy,'data-modal-autofocus':true,onClick:()=>{setTeamConfirm(false);setTeamFailure('')}},t('cancel')),
            h(Button,{variant:'primary',disabled:teamBusy||teamLocked,onClick:()=>changeTeam(false,true)},t('confirm')))},
          h('p',{className:'dsh-codex-reasoning-effort-slider-team-warning'},t('teamWarning')),
          teamFailure ? h('p',{role:'alert'},teamFailure) : null) : null,
        teamNotice ? h(Toast,{text:teamNotice,icon:h(IconWarningOutlineRegular),onDone:()=>setTeamNotice('')}) : null);
    }
    return {
      inject: ['slots', 'modelDirectories', 'sessions', 'locale', 'remote', 'remote.session'],
      apply(ctx) {
        ctx.effect(() => { sessionsRef.current=ctx.sessions;return()=>{sessionsRef.current=undefined;}; });
        ctx.inject(['remote.effortSlider'],scope=>{
          const remote=scope.remote.effortSlider;remoteRef.current=remote;
          scope.effect(()=>()=>{if(remoteRef.current===remote)remoteRef.current=undefined});
        });
        ctx.effect(()=>{
          remoteRef.ready=ctx.remote.$mount(effortRemoteContribution(require('zod').z)).catch(()=>undefined);
          return async()=>{const dispose=await remoteRef.ready;remoteRef.ready=undefined;if(typeof dispose==='function')await dispose()};
        });
        ctx.effect(() => ctx.locale.register(NS, { zh, en }));
        ctx.inject(['remote.agentTeams'], scope => {
          const service = scope.remote.agentTeams;
          const controller = {set:(sessionId,enabled)=>setOfficialTeamMode(service,scope.get?.('configForms'),sessionId,enabled)};
          teamRef.current = controller;
          scope.effect(()=>()=>{if(teamRef.current===controller)teamRef.current=undefined});
        });
        ctx.slots.inject('conversation.input.model', () => ctx.slots.register({
          name: 'conversation.input.model',
          // single slot 的官方替换方式：不同 priority 可共存，最低的渲染。
          priority: -1,
          locale: NS,
          inject(sessionId) {
            const directory = ctx.modelDirectories.directoryFor(sessionId);
            const address=ctx.sessions.subagentAddress(sessionId); const available=address===undefined||address.mode==='continuable';
            return {
              available, directory: directory.store, sessionId,
              load: () => { if (available) directory.load().catch(() => {}); },
              select: selection => available ? directory.select(selection) : Promise.resolve(undefined)
            };
          }
        }, props=>h(Selector,{...props,key:props.sessionId})));
      }
    };
  }
});
