// Preloaded into the e2e servers. Any connection that leaves this computer is refused and
// logged as "[e2e-block]", so the browser suite can never reach a real Sanity dataset.
import net from 'node:net'

const original = net.Socket.prototype.connect
const local = new Set(['localhost', '127.0.0.1', '::1', '0.0.0.0', '::'])

net.Socket.prototype.connect = function (...args) {
  const first = args[0]
  const options = Array.isArray(first) ? first[0] : first
  if (options && typeof options === 'object' && !options.path) {
    const host = options.host ?? 'localhost'
    if (!local.has(host)) {
      console.error(`[e2e-block] refused connection to ${host}:${options.port}`)
      const error = new Error(`e2e: outside connection to ${host} refused`)
      process.nextTick(() => this.destroy(error))
      return this
    }
  }
  return original.apply(this, args)
}
