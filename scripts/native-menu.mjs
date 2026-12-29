// Add the slider to the native model menu without replacing any native slot.
// The right-list slot contributes a headless, session-keyed controller only;
// a native detail pane renders its view while mounted. Closing the menu must
// not cancel pending selections or prompt writes.
export function integrateNativeMenu(source) {
  function replace(before, after) {
    const first = source.indexOf(before)
    if (first < 0 || source.indexOf(before, first + before.length) >= 0) throw Error('native-menu build anchor mismatch: ' + before.slice(0, 100))
    source = source.slice(0, first) + after + source.slice(first + before.length)
  }
  function cut(start, end, after = '') {
    const i = source.indexOf(start), j = source.indexOf(end, i + start.length)
    if (i < 0 || j < 0) throw Error('native-menu build range mismatch: ' + start)
    source = source.slice(0, i) + after + source.slice(j)
  }
  replace("    const ReactDOM = require('react-dom');\n", '')
  replace("      choose: '选择模型', effort: '思考等级',", "      slider: '思考滑杆', ultraHelp: 'Ultra = Max + 增强提示词', fastHelp: 'Fast：速度优先提示词', choose: '选择模型', effort: '思考等级',")
  replace("      choose: 'Select model', effort: 'Reasoning effort',", "      slider: 'Effort slider', ultraHelp: 'Ultra = Max + enhancement prompt', fastHelp: 'Fast: speed-first prompt', choose: 'Select model', effort: 'Reasoning effort',")
  replace('    function Selector({ directory, load, select, available, locked: ownerLocked, sessionId, t, useSession }) {', `    const MENU_KEY = 'effort-slider';
    // Per-session bridges are shared by the controller, native option and pane.
    // Only a rendered view and non-sensitive status cross the bridge.
    function channel(initial) {
      let value = initial;
      const listeners = new Set();
      return {
        get: () => value,
        subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener); },
        set: next => { if (Object.is(value, next)) return; value = next; for (const listener of listeners) listener(); }
      };
    }
    const bridges = new Map();
    function bridgeFor(sessionId) {
      let bridge = bridges.get(sessionId);
      if (!bridge) {
        bridge = { open: channel(false), locked: channel(false), view: channel(null), summary: channel(''), available: channel(false) };
        bridges.set(sessionId, bridge);
      }
      return bridge;
    }
    function MenuOption({ bridge, locked, openPane, t }) {
      const summary = useSyncExternalStore(bridge.summary.subscribe, bridge.summary.get);
      const available = useSyncExternalStore(bridge.available.subscribe, bridge.available.get);
      if (!available) return null;
      return h('button', { type: 'button', role: 'menuitem', 'data-model-menu-pane': MENU_KEY,
        className: 'dsh-codex-reasoning-effort-slider-option-row', disabled: locked,
        onClick: () => openPane({ key: MENU_KEY, title: t('slider') }) },
        h('span', {className:'dsh-codex-reasoning-effort-slider-option-title'}, t('slider')),
        summary ? h('span', {className:'dsh-codex-reasoning-effort-slider-option-state'}, summary) : null,
        icon('chevron', true));
    }
    function MenuPane({ bridge, locked, t }) {
      const view = useSyncExternalStore(bridge.view.subscribe, bridge.view.get);
      const container = useRef(null);
      useLayoutEffect(() => {
        bridge.open.set(true);
        container.current?.querySelector('[role=slider]')?.focus({preventScroll:true});
        return () => { bridge.open.set(false); bridge.locked.set(false); };
      }, [bridge]);
      useLayoutEffect(() => { bridge.locked.set(locked === true); }, [bridge, locked]);
      return h('div', {ref:container}, view || h('div', {role:'status'}, t('loading')));
    }
    function Selector({ directory, load, select, available, locked: ownerLocked, sessionId, t, useSession, bridge }) {`)
  replace("      const locked = Boolean(ownerLocked || unavailableSession);", "      const paneLocked = useSyncExternalStore(bridge.locked.subscribe, bridge.locked.get);\n      const locked = Boolean(ownerLocked || unavailableSession || paneLocked);")
  replace("      const [open, setOpen] = useState(false);\n      const [present, setPresent] = useState(false);\n      const [pane, setPane] = useState('effort');", "      const open = useSyncExternalStore(bridge.open.subscribe, bridge.open.get);\n      const present = open, pane = 'effort';")
  replace("      const rootRef = useRef(null), popupRef = useRef(null), railRef = useRef(null);", "      const popupRef = useRef(null), railRef = useRef(null);")
  replace("      const canvasRef = useRef(null), burstRef = useRef(null), triggerRef = useRef(null), trackRef = useRef(null);", "      const canvasRef = useRef(null), burstRef = useRef(null), trackRef = useRef(null);")
  cut("      useLayoutEffect(() => {\n        if (open) {\n          setPresent(true);", "      useEffect(() => {\n        mountedRef.current = true;")
  cut("      function close() {\n", "      useEffect(() => {\n        if (!present || pane !== 'effort') return;", `      useEffect(() => {
        if (!open) discardDrag();
      }, [open]);
`)
  replace("        event.preventDefault();\n        chooseEffort(efforts[Math.max(0, Math.min(efforts.length - 1, next))]?.id);", "        event.preventDefault();\n        event.stopPropagation();\n        chooseEffort(efforts[Math.max(0, Math.min(efforts.length - 1, next))]?.id);")
  cut("      function chooseModel(provider, nextModel) {", "      const classes = ")
  // Keep the same animation/rail, but the native menu owns positioning and model switching.
  replace("const classes = `dsh-codex-reasoning-effort-slider-popup${!open ? ' closed' : ''}", "const classes = `dsh-codex-reasoning-effort-slider-popup native-pane")
  replace("      const triggerLabel = currentLabel;", "")
  replace("      const pendingStop = preview !== null && preview !== savedEffort;", "")
  cut("      const modelCount =", "      const popupNode = ")
  const start = source.indexOf("      const popupNode = ")
  const end = source.indexOf("            h('button',{className:`dsh-codex-reasoning-effort-slider-tool", start)
  if (start < 0 || end < 0) throw Error('native-menu popup anchor')
  source = source.slice(0,start) + `      const popupNode = h('section', { className: classes, ref: popupRef, 'data-effort': visualEffort || '', 'aria-label': t('slider') },
          h('div', { className: 'dsh-codex-reasoning-effort-slider-pane dsh-codex-reasoning-effort-slider-main' },
` + source.slice(end)
  cut("            h('button', { className: 'dsh-codex-reasoning-effort-slider-model-link'", "            h('div', { className: 'dsh-codex-reasoning-effort-slider-warning'", `            h('div', { className: 'dsh-codex-reasoning-effort-slider-model-link', title: ultra ? t('ultraHelp') : modelName },
              h('span', { className: 'dsh-codex-reasoning-effort-slider-heading' }, currentLabel || t('choose')),
              h('span', { className: 'dsh-codex-reasoning-effort-slider-model' }, modelName)),
`)
  replace("role: 'slider', tabIndex: 0,", "role: 'slider', tabIndex: 0,")
  replace("onPointerCancel: finish, onLostPointerCapture: finish,", "onPointerCancel: discardDrag, onLostPointerCapture: discardDrag,")
  replace(" : h('div', { className: 'dsh-codex-reasoning-effort-slider-noeffort' }, t('unsupported'))),", " : h('div', { className: 'dsh-codex-reasoning-effort-slider-noeffort' }, t('unsupported'))),\n          h('div', {className:'dsh-codex-reasoning-effort-slider-explain'}, ultra ? t('ultraHelp') : fast ? t('fastHelp') : '\\u00a0'),")
  cut("      return h('div', { className: 'dsh-codex-reasoning-effort-slider-root'", "    return {\n      inject:", `      // Publishing a tree is separate from mounting it. Rendering inside the
      // native pane preserves the native menu's focus, Escape and outside-click.
      useLayoutEffect(() => {
        bridge.available.set(Boolean(available && model));
        bridge.summary.set([armedUltra ? 'Ultra' : '', fast ? 'Fast' : ''].filter(Boolean).join(' · '));
        bridge.view.set(popupNode);
      });
      useLayoutEffect(() => () => {
        bridge.available.set(false); bridge.summary.set(''); bridge.view.set(null);
      }, [bridge]);
      return null;
    }
`)
  // A later native selection takes precedence over a queued slider selection.
  replace("        const combined={...previous,...job,patch:{...previous?.patch,...job.patch}};", "        const combined={...previous,...job,...(job.selection?{origin:latest.current.nativeSelection}:{}),patch:{...previous?.patch,...job.patch}};")
  replace("          if(!alive()) return;\n          if(job.selection &&", "          if(!alive()) return;\n          if(job.selection && job.origin && !sameRoute(job.origin,latest.current.nativeSelection)) {setPreview(null);previewRef.current=null;return}\n          if(job.selection &&")
  // Only the two visible native menu contributions render controls.
  replace("        ctx.slots.inject('conversation.input.right', () => ctx.slots.register({", `        ctx.effect(() => () => bridges.clear());
        ctx.slots.inject('conversation.input.model.options', () => ctx.slots.register({
          name: 'conversation.input.model.options', id: MENU_KEY, locale: NS,
          inject: sessionId => ({bridge:bridgeFor(sessionId)})
        }, MenuOption));
        ctx.slots.inject('conversation.input.model.pane', () => ctx.slots.register({
          name: 'conversation.input.model.pane', key: MENU_KEY, locale: NS,
          inject: sessionId => ({bridge:bridgeFor(sessionId)})
        }, MenuPane));
        ctx.slots.inject('conversation.input.right', () => ctx.slots.register({`)
  replace("available, directory: directory.store, sessionId,", "available, directory: directory.store, sessionId, bridge:bridgeFor(sessionId),")
  // Styles for official menu row geometry and the inline slider pane.
  replace("    const styles = `", "    const styles = `" + `
      .dsh-codex-reasoning-effort-slider-option-row{display:flex;align-items:center;gap:6px;box-sizing:border-box;width:100%;height:34px;padding:0 8px;border:0;border-radius:var(--dsw-radius-md);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;font-weight:400;text-align:start;cursor:pointer}
      .dsh-codex-reasoning-effort-slider-option-row:hover,.dsh-codex-reasoning-effort-slider-option-row:focus-visible{outline:none;background:var(--dsw-alias-interactive-bg-hover)}
      .dsh-codex-reasoning-effort-slider-option-row:disabled{opacity:.5;cursor:default}
      .dsh-codex-reasoning-effort-slider-option-title{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .dsh-codex-reasoning-effort-slider-option-state,.dsh-codex-reasoning-effort-slider-option-row svg{flex:none;color:var(--dsw-alias-label-tertiary)}
      .dsh-codex-reasoning-effort-slider-option-row svg{width:12px;height:12px}
`)
  replace("      .dsh-codex-reasoning-effort-slider-sr{", `      .dsh-codex-reasoning-effort-slider-popup.native-pane{position:relative;inset:auto;width:100%;max-width:100%;height:134px;max-height:none;box-shadow:none;backdrop-filter:none;background:transparent;border-radius:0;transform:none;transition:none;z-index:auto}
      .native-pane .dsh-codex-reasoning-effort-slider-main{bottom:auto;top:0}
      .native-pane .dsh-codex-reasoning-effort-slider-model-link{cursor:default}
      .native-pane .dsh-codex-reasoning-effort-slider-explain{position:absolute;bottom:3px;left:6px;right:6px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:16px}
      .native-pane .dsh-codex-reasoning-effort-slider-tooltip{bottom:auto;top:calc(100% + 2px)}
      .native-pane .dsh-codex-reasoning-effort-slider-fast .dsh-codex-reasoning-effort-slider-tooltip{left:0;transform:none}
      .native-pane .dsh-codex-reasoning-effort-slider-reset .dsh-codex-reasoning-effort-slider-tooltip{right:0}
      .dsh-codex-reasoning-effort-slider-sr{`)
  // A style node is part of the native option and pane, not the composer.
  replace("        h('span', {className:'dsh-codex-reasoning-effort-slider-option-title'}, t('slider')),", "        h('style', null, styles),\n        h('span', {className:'dsh-codex-reasoning-effort-slider-option-title'}, t('slider')),")
  replace("const popupNode = h('section', { className: classes, ref: popupRef, 'data-effort': visualEffort || '', 'aria-label': t('slider') },", "const popupNode = h('section', { className: classes, ref: popupRef, 'data-effort': visualEffort || '', 'aria-label': t('slider') },\n          h('style', null, styles),")
  return source
}
