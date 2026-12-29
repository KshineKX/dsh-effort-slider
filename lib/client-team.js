// The host owns actual Team mode and its persisted projection. No private
// settings file edits, no new Host RPC, no optimistic session state.
export async function setOfficialTeamMode(service, configForms, sessionId, enabled) {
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

export function teamConfirmationRequired(enabled, selection) {
  return enabled === false && selection !== undefined && selection.lastUsed !== null
}
