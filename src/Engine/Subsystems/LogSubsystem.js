/**
 * LogSubsystem.js — engine logging
 *
 * Intercepts console.log/warn/error and re-emits them as
 * 'log:entry' events. The UI bridge feeds those into the
 * Log panel. The engine never imports the store.
 */

import { Subsystem } from '../Core/Subsystem.js'
import { events }    from '../Core/EventBus.js'

export class LogSubsystem extends Subsystem {

  async init() {
    this._orig = {
      log:   console.log.bind(console),
      warn:  console.warn.bind(console),
      error: console.error.bind(console),
    }

    console.log   = (...a) => { this._orig.log(...a);   this._emit('info',  a) }
    console.warn  = (...a) => { this._orig.warn(...a);  this._emit('warn',  a) }
    console.error = (...a) => { this._orig.error(...a); this._emit('error', a) }
  }

  _emit(level, args) {
    events.emit('log:entry', { level, message: args.map(String).join(' ') })
  }

  shutdown() {
    console.log   = this._orig.log
    console.warn  = this._orig.warn
    console.error = this._orig.error
  }
}
