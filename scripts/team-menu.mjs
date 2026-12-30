// Restore the original single slider model seat. Add one native Switch for
// Team mode, driven by official projections and the authenticated Team Remote.
export function integrateTeam(source, teamCode) {
  function replace(before, after) {
    const i = source.indexOf(before)
    if (i < 0 || source.indexOf(before, i + before.length) >= 0) throw Error('team-menu build anchor mismatch: ' + before.slice(0, 100))
    source = source.slice(0, i) + after + source.slice(i + before.length)
  }
  replace("    const ReactDOM = require('react-dom');", "    const ReactDOM = require('react-dom');\n    const { Switch, Modal, Button, Toast, IconAgentsOutlineRegular, IconWarningOutlineRegular } = require('@deepseek-ai/dsh-client-ui-primitives/client');")
  replace("    const sessionsRef = { current: undefined };", "    const sessionsRef = { current: undefined };\n    const teamRef = { current: undefined };\n" + teamCode)
  replace("      choose: '选择模型', effort: '思考等级',", "      team: '智能体团队协作', teamHelp: '通过共享任务板协调多个智能体；可能增加 Token 开销', teamFailed: '团队协作切换失败', teamDefaultFailed: '当前会话已切换，新会话默认值未确认', teamConfirm: '确认关闭智能体团队协作？', teamWarning: '关闭会停止共享任务工具和团队协调指令，可能影响缓存复用、Token 开销及协作效果。', cancel: '取消', confirm: '确认关闭', choose: '选择模型', effort: '思考等级',")
  replace("      choose: 'Select model', effort: 'Reasoning effort',", "      team: 'Agent teamwork', teamHelp: 'Coordinate agents with a shared task board; token usage may increase', teamFailed: 'Team mode change failed', teamDefaultFailed: 'Session updated; new-session default not confirmed', teamConfirm: 'Disable agent teamwork?', teamWarning: 'Disabling stops shared task tools and coordination instructions; cache reuse, token usage and collaboration may be affected.', cancel: 'Cancel', confirm: 'Disable', choose: 'Select model', effort: 'Reasoning effort',")
  replace("function Selector({ directory, load, select, available, locked, sessionId, t }) {", `function Selector({ directory, load, select, available, locked, sessionId, t, useProjection, useSession, useSessions }) {
      // Exactly the host's root-session availability and persisted Team projection.
      const teamMode = useProjection?.('agentTeam');
      const modelSelection = useProjection?.('modelSelection');
      const addressedChild = useSession?.(s=>s.subagent !== null);
      const listedChild = useSessions?.(s=>s.byId[sessionId]?.origin === 'subagent');
      const teamAvailable = !addressedChild && !listedChild && teamMode !== undefined && teamMode !== null;
      const teamEnabled = teamAvailable && teamMode.enabled === true;
      const [teamBusy, setTeamBusy] = useState(false);
      const [teamConfirm, setTeamConfirm] = useState(false);
      const [teamNotice, setTeamNotice] = useState('');
      const [teamFailure, setTeamFailure] = useState('');
      const teamPending = useRef(false);
      const teamGeneration = useRef(0);
`)
  replace("      const disabled = Boolean(locked || !available || running);", `      const disabled = Boolean(locked || !available || running);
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
`)
  // A native /model selection made after a queued slider selection takes precedence.
  replace("        const combined={...previous,...job,patch:{...previous?.patch,...job.patch}};", "        const combined={...previous,...job,...(job.selection?{origin:latest.current.nativeSelection}:{}),patch:{...previous?.patch,...job.patch}};")
  replace("          if(!alive()) return;\n          if(job.selection &&", "          if(!alive()) return;\n          if(job.selection && job.origin && !sameRoute(job.origin,latest.current.nativeSelection)) {setPreview(null);previewRef.current=null;return}\n          if(job.selection &&")
  replace("onPointerCancel: finish, onLostPointerCapture: finish,", "onPointerCancel: discardDrag, onLostPointerCapture: discardDrag,")
  replace("      .dsh-codex-reasoning-effort-slider-main{height:104px}", `      .dsh-codex-reasoning-effort-slider-main{height:104px}
      .dsh-codex-reasoning-effort-slider-main.with-team{height:144px}
      .dsh-codex-reasoning-effort-slider-team-row{position:absolute;left:12px;right:12px;bottom:4px;height:36px;border-top:1px solid var(--dsw-alias-border-l2);display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:13px;color:var(--dsw-alias-label-primary)}
      .dsh-codex-reasoning-effort-slider-team-label{display:inline-flex;align-items:center;gap:6px;min-width:0}
      .dsh-codex-reasoning-effort-slider-team-icon{display:inline-flex;flex:none;align-items:center;color:var(--dsw-alias-label-primary);margin-left:5px;vertical-align:middle}
      .dsh-codex-reasoning-effort-slider-team-warning{font-size:14px;line-height:1.6}
`)
  replace("pane === 'models' ? menuHeight : 104", "pane === 'models' ? menuHeight : teamAvailable ? 144 : 104")
  replace("dsh-codex-reasoning-effort-slider-main${pane !== 'effort' ? ' hidden' : ''}", "dsh-codex-reasoning-effort-slider-main${teamAvailable ? ' with-team' : ''}${pane !== 'effort' ? ' hidden' : ''}")
  replace(" : h('div', { className: 'dsh-codex-reasoning-effort-slider-noeffort' }, t('unsupported'))),", ` : h('div', { className: 'dsh-codex-reasoning-effort-slider-noeffort' }, t('unsupported')),
            teamAvailable ? h('div', {className:'dsh-codex-reasoning-effort-slider-team-row',title:t('teamHelp')},
              h('span',{className:'dsh-codex-reasoning-effort-slider-team-label'},h(IconAgentsOutlineRegular,{size:14}), t('team')),
              h(Switch,{label:t('team'),checked:teamEnabled,disabled:teamLocked || busy,onChange:next=>changeTeam(next)})) : null),
`)
  replace("${modelName} ${triggerLabel}${pendingStop ? ' · pending' : ''}", "${modelName} ${triggerLabel}${teamEnabled ? ' · ' + t('team') : ''}${pendingStop ? ' · pending' : ''}")
  replace("h('span', { className: 'dsh-codex-reasoning-effort-slider-caption' }, modelName,", "h('span', { className: 'dsh-codex-reasoning-effort-slider-caption' }, modelName,\n          teamEnabled ? h('span',{className:'dsh-codex-reasoning-effort-slider-team-icon','aria-hidden':true},h(IconAgentsOutlineRegular,{size:14})) : null,")
  replace("typeof document !== 'undefined' ? ReactDOM.createPortal(popupNode, document.body) : popupNode);", `typeof document !== 'undefined' ? ReactDOM.createPortal(popupNode, document.body) : popupNode,
        teamConfirm ? h(Modal,{open:true,tone:'warning',title:t('teamConfirm'),closeLabel:t('cancel'),
          onClose:()=>{if(!teamBusy){setTeamConfirm(false);setTeamFailure('')}},
          footer:h(React.Fragment,null,
            h(Button,{variant:'outline',disabled:teamBusy,'data-modal-autofocus':true,onClick:()=>{setTeamConfirm(false);setTeamFailure('')}},t('cancel')),
            h(Button,{variant:'primary',disabled:teamBusy||teamLocked,onClick:()=>changeTeam(false,true)},t('confirm')))},
          h('p',{className:'dsh-codex-reasoning-effort-slider-team-warning'},t('teamWarning')),
          teamFailure ? h('p',{role:'alert'},teamFailure) : null) : null,
        teamNotice ? h(Toast,{text:teamNotice,icon:h(IconWarningOutlineRegular),onDone:()=>setTeamNotice('')}) : null);`)
  replace("        ctx.effect(() => ctx.locale.register(NS, { zh, en }));", `        ctx.effect(() => ctx.locale.register(NS, { zh, en }));
        ctx.inject(['remote.agentTeams'], scope => {
          const service = scope.remote.agentTeams;
          const controller = {set:(sessionId,enabled)=>setOfficialTeamMode(service,scope.get?.('configForms'),sessionId,enabled)};
          teamRef.current = controller;
          scope.effect(()=>()=>{if(teamRef.current===controller)teamRef.current=undefined});
        });`)
  return source
}
