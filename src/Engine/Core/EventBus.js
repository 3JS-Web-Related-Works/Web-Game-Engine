/**
 * EventBus.js — the delegate system (UE equivalent: DECLARE_MULTICAST_DELEGATE)
 *
 * The ONLY communication channel between layers.
 * Engine/Editor emit events; the UI bridge listens. The engine
 * never imports UI code — coupling flows one direction only.
 *
 * Event catalogue:
 *   'world:changed'      {}                          — actors added/removed/renamed
 *   'selection:changed'  { actor | null }            — editor selection
 *   'log:entry'          { level, message }          — engine log line
 *   'project:changed'    { name, isDirty }           — project meta
 *   'project:reset'      {}                          — new project / load started
 *   'asset:imported'     { id, name, type, ext, assetId, actorId }
 *   'input:click'        { event }                   — viewport click (not drag)
 */

class EventBus {
  constructor() {
    this._listeners = new Map()
  }

  /** Subscribe. Returns an unsubscribe function. */
  on(event, fn) {
    if (!this._listeners.has(event)) this._listeners.set(event, new Set())
    this._listeners.get(event).add(fn)
    return () => this.off(event, fn)
  }

  off(event, fn) {
    this._listeners.get(event)?.delete(fn)
  }

  emit(event, payload) {
    const set = this._listeners.get(event)
    if (!set) return
    for (const fn of set) {
      try { fn(payload) } catch (err) {
        // Never let a bad listener break the emitter
        console.error(`[EventBus] listener for "${event}" threw:`, err)
      }
    }
  }
}

// Single shared bus
export const events = new EventBus()
