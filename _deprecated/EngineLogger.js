/**
 * EngineLogger.js
 * Intercepts console.warn and console.error and
 * forwards them into the Zustand log store so the
 * editor's Log panel shows engine messages.
 *
 * Call install() once at startup.
 */

import useEditorStore from '../UI/store/useEditorStore.js'

const _origWarn  = console.warn.bind(console)
const _origError = console.error.bind(console)
const _origLog   = console.log.bind(console)

export function install() {
  console.warn = (...args) => {
    _origWarn(...args)
    useEditorStore.getState().addLog('warn', args.map(String).join(' '))
  }

  console.error = (...args) => {
    _origError(...args)
    useEditorStore.getState().addLog('error', args.map(String).join(' '))
  }

  console.log = (...args) => {
    _origLog(...args)
    useEditorStore.getState().addLog('info', args.map(String).join(' '))
  }
}

export function uninstall() {
  console.warn  = _origWarn
  console.error = _origError
  console.log   = _origLog
}

/** Manually push a message — use this for engine-level events. */
export function log(level, message) {
  useEditorStore.getState().addLog(level, message)
}
