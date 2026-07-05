/**
 * InputSubsystem.js — viewport pointer input.
 *
 * Detects clean clicks on the canvas (down + up within 4px,
 * i.e. not an orbit drag) and emits 'input:click'.
 * Who cares about clicks (the editor's SelectionSubsystem)
 * is none of this subsystem's business — pure decoupling.
 */

import { Subsystem } from '../Core/Subsystem.js'
import { events }    from '../Core/EventBus.js'

const DRAG_THRESHOLD_PX = 4

export class InputSubsystem extends Subsystem {

  async init() {
    const canvas = this.engine.renderer.domElement
    this._down = null

    this._onDown = (e) => { this._down = { x: e.clientX, y: e.clientY } }
    this._onUp   = (e) => {
      if (!this._down) return
      const dx = Math.abs(e.clientX - this._down.x)
      const dy = Math.abs(e.clientY - this._down.y)
      this._down = null
      if (dx > DRAG_THRESHOLD_PX || dy > DRAG_THRESHOLD_PX) return
      events.emit('input:click', { event: e })
    }

    canvas.addEventListener('pointerdown', this._onDown)
    canvas.addEventListener('pointerup',   this._onUp)
  }

  shutdown() {
    const canvas = this.engine.renderer.domElement
    canvas.removeEventListener('pointerdown', this._onDown)
    canvas.removeEventListener('pointerup',   this._onUp)
  }
}
