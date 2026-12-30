import { Remote, RemoteError, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'

// Invoke the library's standard decorator initializer from JavaScript (no compiler needed).
const initializers = []
export class EffortSliderService extends TypertRemoteService {
  constructor(ctx, controller) {
    super(ctx, 'effortSlider')
    for (const initialize of initializers) initialize.call(this)
    this.controller = controller
  }
  async read(sessionId) { this.owner(); return this.controller.read(sessionId) }
  async write(sessionId, patch) { this.owner(); return this.controller.write(sessionId, patch) }
  owner() {
    if (this.ctx.invocation?.peer.principal.kind !== 'owner') throw new RemoteError('gateway/forbidden', 'Owner session required', {})
  }
}
for (const name of ['read', 'write']) {
  Remote({ name, resources:{session: sessionId => sessionId} })(EffortSliderService.prototype[name], {
    name, kind:'method', private:false, static:false, addInitializer: fn => initializers.push(fn),
  })
}
