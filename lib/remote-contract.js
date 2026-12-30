/** Shared wire contract, embedded in the client at build time. No custom HTTP route. */
function effortRemoteContribution(z) {
  const text = (limit) => z.string().min(1).max(limit)
  const selection = z.object({ provider: text(256), model: text(256), reasoningEffort: text(64) }).strict()
  const sessionId = text(200)
  const count = z.number().int().nonnegative()
  const persistent = z.object({
    available:z.boolean(), enabled:z.boolean(), phase:text(32), status:z.string().max(180),
    wakeAt:count.nullable(), checks:count, reason:z.string().nullable(), evidence:text(360).optional(),
    deadline:count.optional(), remainingSeconds:count.optional(), remainingSteps:count.optional(), remainingChecks:count.optional(),
  }).strict()
  const state = z.object({ persistent, enabled: z.boolean(), fast: z.boolean(), pluginEnabled: z.boolean(), selection: selection.nullable() }).strict()
  const patch = z.object({ persistent:z.boolean().optional(), enabled: z.boolean().optional(), fast: z.boolean().optional(), selection: selection.optional() }).strict()
  const make = (method, parameters) => ({
    id: `dsh-effort-slider#effortSlider/${method}`, service: 'effortSlider', namespace: 'effortSlider', method,
    invocation: { kind: 'direct' }, parameters: parameters.map(([name, schema]) => ({name, wire:name, source:'json', codec:{mode:'strict',typeSymbol:`dsh-effort-slider#${name}`,create:()=>schema}})),
    result: { mode:'strict', typeSymbol:'dsh-effort-slider#State', create:()=>state },
  })
  return { package:'dsh-effort-slider', descriptors:[make('read',[['sessionId',sessionId]]),make('write',[['sessionId',sessionId],['patch',patch]])] }
}
export { effortRemoteContribution }
