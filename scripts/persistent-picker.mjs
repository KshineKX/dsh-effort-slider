import fs from 'node:fs'

const read = name => fs.readFileSync(new URL(name, import.meta.url), 'utf8').replace(/\r\n/g, '\n').trimEnd()

// Keep the original MIT bundle pristine. Every insertion uses build-client's
// single-anchor check so a changed upstream file fails the build visibly.
export function addPersistentPicker(patch) {
  const change = (label, before, after) => patch('Persistent: ' + label, before, after)
  change('controls', '    const zh = {', read('merge-visual.js') + '\n' + read('persistent-controls.js') + '\n' + read('response-indicator.js') + '\n    const zh = {')
  const endStyles = '    `;\n    const particleSeeds ='
  change('styles', endStyles, (read('persistent-picker.css') + '\n' + read('response-indicator.css') + '\n' + read('merge-visual.css')).replaceAll('pickerNS', 'dsh-codex-reasoning-effort-slider') + '\n' + endStyles)
  change('Chinese', '    const zh = {', `    const zh = {
      holdPersistent: '继续按住即可启用', persistent: '持续模式', startPersistent: '开启持续模式', stopPersistent: '关闭持续模式',
      noPersistent: '当前会话暂时无法开启持续模式', persistentWarning: '更快消耗使用额度',
      persistentBusy: '请等当前轮次结束后再开启', persistentFailed: '无法确认持续模式状态',
      persistent_working: '处理中', persistent_resting: '等待复查', persistent_completed: '已完成',
      persistent_stopped: '已停止', persistent_blocked: '等待处理', persistent_limit: '已达上限',`)
  change('English', '    const en = {', `    const en = {
      holdPersistent: 'Keep holding to enable', persistent: 'Persistent', startPersistent: 'Enable Persistent mode', stopPersistent: 'Disable Persistent mode',
      noPersistent: 'Persistent mode is unavailable in this session', persistentWarning: 'Consumes usage limits faster',
      persistentBusy: 'Finish the current turn first', persistentFailed: 'Could not confirm Persistent status',
      persistent_working: 'Working', persistent_resting: 'Resting', persistent_completed: 'Completed',
      persistent_stopped: 'Stopped', persistent_blocked: 'Blocked', persistent_limit: 'Limit reached',`)

  change('shared Remote hydration', `      useEffect(() => {
        if (!sessionId || !available) return;
        let alive = true; const ticket=generation.current;
        readHostState(sessionId).then(payload => {if(alive && ticket===generation.current && !busyRef.current) acceptState(payload)}).catch(() => {if(alive && ticket===generation.current && !busyRef.current) setError(t('failed'))});
        return () => {alive=false};
      }, [sessionId, available, open]);`, `      const focusPersistentRef = useRef(false);
      const mode = usePersistent(sessionId, available, open, acceptState, generation, busyRef);
      const responseIndicator = useResponseIndicator(rootRef, sessionId, mode, t);
      latest.current.lockEffort = mode.locked;
${read('picker-drag.js')}
      useEffect(() => {
        if (!mode.locked) return;
        discardDrag();
        stopDeferTimer();
        pendingRef.current = null;
        setPreview(null);
        previewRef.current = null;
        timersRef.current.forEach(clearTimeout);
        setMessage(false);
        setPane('effort');
      }, [mode.locked]);`)
  change('serialize active Fast', 'if(await sessionBusy())', 'if(!(latest.current.lockEffort && !job.selection && typeof job.patch.fast === "boolean" && job.patch.enabled === undefined) && await sessionBusy())')
  change('lock route changes', 'if (!hostState?.enabled ||', 'if (mode.locked || !hostState?.enabled ||')
  change('rerun after unlocking', 'hostState?.enabled, state.pending]);', 'hostState?.enabled, state.pending, mode.locked]);')
  change('lock effort', 'function chooseEffort(id){', 'function chooseEffort(id){ if (latest.current.lockEffort) return;')
  for (const anchor of ['function keyDown(event)', 'function chooseModel(provider, nextModel)']) {
    change(anchor, anchor + ' {', anchor + ' {\n        if (latest.current.lockEffort) return;')
  }
  change('keyboard entry', `          onClick: () => {
            if (open) close();`, `          onClick: event => {
            focusPersistentRef.current = event?.detail === 0;
            if (open) close();`)
  // Keep the text heading clickable without a separate arrow or tab stop.
  change('plain model menu heading', `        h('div', { className: 'dsh-codex-reasoning-effort-slider-menu-title' }, t('choose'),
          h('button', { className: 'dsh-codex-reasoning-effort-slider-menu-back', role: 'menuitem', 'aria-label': t('back'), title: t('back'), onClick: () => setPane('effort') }, icon('back', true))),`,
    `        h('button', { type: 'button', className: NS + '-menu-title', role: 'menuitem', tabIndex: -1,
          'aria-label': t('choose') + ' · ' + t('back'), onClick: leaveModels }, t('choose')),`)
  change('focusable menu when the catalog is empty', "role: 'menu', 'aria-label': t('model'),",
    "role: 'menu', tabIndex: -1, 'aria-label': t('model'),")
  change('return from models', '      function modelKeyDown(event) {', `      function leaveModels() {
        focusPersistentRef.current = 'model-link';
        setPane('effort');
      }
      function modelKeyDown(event) {
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          event.stopPropagation();
          leaveModels();
          return;
        }`)
  change('escape returns focus', "if (latest.current.pane === 'models') setPane('effort');",
    "if (latest.current.pane === 'models') leaveModels();")
  change('return focus after selection', "nextModel.reasoning?.defaultEffort;\n        setPane('effort');", "nextModel.reasoning?.defaultEffort;\n        leaveModels();")
  change('navigate only the selectable models',
    ".dsh-codex-reasoning-effort-slider-models button:not(:disabled)",
    '.dsh-codex-reasoning-effort-slider-models [role="menuitemradio"]:not(:disabled)')
  change('unfocused arrow keys start at a boundary',
    ": (active + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;",
    ": active < 0 ? (event.key === 'ArrowDown' ? 0 : options.length - 1)\n          : (active + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;")
  change('focus inside popup', `        let layoutFrame = 0;`, `        let layoutFrame = 0;
        if (focusPersistentRef.current || pane === 'models') {
          const panel = popupRef.current;
          const focus = focusPersistentRef.current;
          focusPersistentRef.current = false;
          if (pane === 'models') {
            const menu = panel?.querySelector('[role="menu"]');
            const item = menu?.querySelector('[role="menuitemradio"][aria-checked="true"]:not(:disabled)')
              || menu?.querySelector('[role="menuitemradio"]:not(:disabled)');
            if (menu && !menu.contains(document.activeElement)) {
              (item || menu).focus({ preventScroll: true });
              item?.scrollIntoView({ block: 'nearest' });
            }
          } else {
            const key = focus === 'model-link' ? focus : mode.enabled ? 'persistent' : 'rail';
            const element = panel?.querySelector('.' + NS + '-' + key + ':not(:disabled)')
              || panel?.querySelector('.' + NS + '-persistent');
            element?.focus({ preventScroll: true });
          }
        }`)
  change('drop obsolete pointer reference', 'dragRef = useRef(false), dragPointerRef = useRef(null), mountedRef', 'dragRef = useRef(false), mountedRef')
  change('release horizontal anchor on close', '      function close() {', '      function close() {\n        popupLeft.current = null;')
  change('measure again after viewport resize', '        function resized() {', '        function resized() {\n          popupLeft.current = null;')
  change('right-align to trigger', 'const width = Math.min(272, innerWidth - 24);', 'const width = Math.min(256, innerWidth - 24);')
  change('anchor', '(trigger.left + trigger.right - width) / 2', '(popupLeft.current ??= trigger.right - width)')
  change('update anchor on chip changes', '      }, [open]);\n      useEffect(() => {\n        if (!present || pane', '      }, [open, displayed, mode.enabled, fast, modelName]);\n      useEffect(() => {\n        if (activeRail || !present || pane')
  // A composer near the top edge must have room for both the heading and rail.
  change('fit the visible pane', 'Math.max(12, innerHeight - trigger.top + 8)',
    "pickerBottom(trigger, innerHeight, parseFloat(popup.style.getPropertyValue('--' + NS + '-height')) || 98)")
  change('realign when pane changes', '[open, displayed, mode.enabled, fast, modelName]);',
    '[open, displayed, mode.enabled, fast, modelName, pane]);')
  change('stop canvas while active', '      }, [efforts.length, pane, present]);', '      }, [efforts.length, pane, present, activeRail]);')
  change('preserve heading', "if (id === ULTRA && before !== ULTRA) enterUltra();", "if (id === ULTRA && before !== ULTRA && !dragRef.current) enterUltra();")
  change('suppress prior full-panel notices while captured', "message ? ' message' : ''", "message && !dragging && !handoff ? ' message' : ''")
  change('header', '      const triggerLabel = currentLabel;', `      const triggerLabel = currentLabel;
      const effortName = displayed === 'xhigh' ? 'Extra High' : currentLabel;
      const caption = activeRail || holding || handoff === 'in' ? t('persistent') : effortName;
      const chipText = mode.enabled ? t('persistent') : effortName;
      const activePhase = mode.record?.phase || 'off';
      const notice = !!mode.warning && mode.enabled && activePhase === 'armed' && !mode.failed && !mode.pending;
      const summary = mode.failed ? persistentSummary(mode, t)
        : holding ? t('holdPersistent')
        : previewUltra || notice && activeRail ? t('persistentWarning')
        : mergedPreview || handoff ? '' : persistentSummary(mode, t);
      const detail = mode.failed ? summary : '';
      const canStart = Boolean(sessionId && available && !disabled && !busy && !dragging &&
        !pendingRef.current && model && selection);
      const attributes = { 'data-persistent': mode.enabled ? 'on' : 'off', 'data-phase': activePhase };`)
  change('role when locked', "'aria-label': t('effort'), 'aria-valuemin'", "'aria-label': mode.enabled ? t('persistent') : t('effort'), 'aria-valuemin'")
  change('panel', 'className: classes, ref: popupRef', `className: classes, ...attributes, 'data-persistent': activeRail ? 'on' : 'off',
        'data-joining': joining, 'data-holding': holding, 'data-snapping': snapping,
        'data-split': mergedPreview, 'data-warning': notice && activeRail, ref: popupRef`)
  change('height', "pane === 'models' ? menuHeight : teamAvailable ? 144 : 104", "pane === 'models' ? menuHeight : teamAvailable ? 144 : 98")
  change('model title', `onClick: () => setPane('models'), 'aria-label': t('model'), title: ultra ? modelName + ' · Ultra = max 档 + 提示词' : modelName },
              h('span', { className: 'dsh-codex-reasoning-effort-slider-heading' }, currentLabel || t('choose')),
              h('span', { className: 'dsh-codex-reasoning-effort-slider-model' }, h('span',{className:'dsh-codex-reasoning-effort-slider-model-name'},modelName), icon('chevron', true))),`, `disabled: mode.locked, onClick: () => setPane('models'), 'aria-label': mode.enabled ? caption : t('model'),
              title: detail || undefined },
              h('span', { className: NS + '-heading' }, caption || t('choose')),
              summary
                ? h('span', { className: NS + '-persistent-status', role: mode.failed ? 'alert' : 'status' }, summary)
                : h('span', { className: NS + '-model' }, h('span', { className: NS + '-model-name' }, modelName), icon('chevron', true))),`)
  change('independent Fast switch', 'disabled:busy||!hostState?.pluginEnabled', 'disabled:!!mode.pending||busy||!hostState?.pluginEnabled')
  change('no stale quick mode copy zh', "fast: '快速模式', usage: '优先交付，减少发散', visual: '(注入快速提示词)',", "fast: '快速模式',")
  change('no stale quick mode copy en', "fast: 'Fast mode', usage: 'Shortest path to usable', visual: '(Injects a prompt)',", "fast: 'Fast mode',")
  change('fast help', "h('span', null, t('fast')), h('span', null, t('usage')), h('span', null, t('visual'))", "t('fast')")
  change('reset lock', 'disabled:busy||!selection', 'disabled:mode.locked||busy||!selection')
  change('disable model buttons', 'disabled: busy, onClick: () => chooseModel', 'disabled: mode.locked || busy, onClick: () => chooseModel')
  change('fixed rail with no levels', "efforts.length ? h('div', { className: `dsh-codex-reasoning-effort-slider-rail", "efforts.length || mode.enabled ? h('div', { className: `dsh-codex-reasoning-effort-slider-rail")
  change('slider maximum', "'aria-valuemax': efforts.length - 1", "'aria-valuemax': Math.max(0, efforts.length - 1)")
  change('cancel dwell on capture loss', 'onPointerCancel: discardDrag,', 'onPointerCancel: discardDrag, onLostPointerCapture: lostCapture,')
  change('rail keyboard', "role: 'slider', tabIndex: 0,", "role: 'slider', tabIndex: mode.locked ? -1 : 0,")
  change('rail state', "'aria-valuetext': currentLabel, 'aria-disabled': busy || disabled", "'aria-valuetext': mode.enabled ? caption : currentLabel, 'aria-disabled': mode.locked || busy || disabled")
  change('animation', `}, h('div', { className: 'dsh-codex-reasoning-effort-slider-fill' }),`, `}, activeRail ? persistentParticles(fast) : null, h('div', { className: 'dsh-codex-reasoning-effort-slider-fill' }),`)
  change('switch', `h('div', { className: 'dsh-codex-reasoning-effort-slider-noeffort' }, t('unsupported')),`, `h('div', { className: NS + '-noeffort' }, t('unsupported')),
            persistentButton(mode, canStart, t, holding, { down:buttonDown, move:pointerMove, up:finish,
              cancel:discardDrag, click:buttonClick, dragging }),
            joining ? mergeBridge(join, joining) : null,`)
  const modelSeat = "        ctx.slots.inject('conversation.input.model', () => ctx.slots.register({"
  change('register the response dock above the card', modelSeat, `        ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
          name: 'conversation.input.dock', id: 'dsh-effort-slider-response', order: 100,
          inject: sessionId => ({ responseSessionId: sessionId })
        }, ResponseDock));
` + modelSeat)
  change('live response indicator', "        h('style', null, styles),", "        h('style', null, styles), responseIndicator,")
  change('keep stop accessible', 'ref: triggerRef, disabled,', `ref: triggerRef, ...attributes, disabled: disabled && !mode.enabled,
          title: detail || undefined,`)
  change('chip text', '${modelName} ${triggerLabel}', '${modelName} ${chipText || triggerLabel}')
  change('chip visible', "triggerLabel ? h('span', { className: 'dsh-codex-reasoning-effort-slider-trigger-effort' }, ` ${triggerLabel}`)", "chipText ? h('span', { className: 'dsh-codex-reasoning-effort-slider-trigger-effort' }, ` ${chipText}`)")
  change('open on effort when active', "else { setPane(model ? 'effort' : 'models');", "else { setPane(model || mode.enabled ? 'effort' : 'models');")
}
