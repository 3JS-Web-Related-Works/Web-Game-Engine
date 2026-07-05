/**
 * GizmoSubsystem.js — transform gizmo (UE equivalent: the editor widget /
 * FWidget that draws the translate/rotate/scale handles on the selected actor).
 *
 * Wraps three's TransformControls. Attaches to the selected actor's Object3D
 * on 'selection:changed', drives the OrbitControls out of the way while a
 * handle is being dragged, and re-broadcasts live transform edits as
 * 'actor:transformed' so the Details panel (and anything else) can follow.
 *
 * Unlike the stencil OutlineSubsystem, the gizmo helper renders in the normal
 * world pass, so it works on both WebGL and WebGPU.
 *
 * Mode / space / snap are pushed in from the UI via the engine bridge; this
 * subsystem never imports the store or React.
 */

import * as THREE          from 'three'
import { TransformControls } from 'three/examples/jsm/Addons.js'
import { Subsystem }       from '../../Engine/Core/Subsystem.js'
import { events }          from '../../Engine/Core/EventBus.js'

export class GizmoSubsystem extends Subsystem {

  async init() {
    /** @type {import('../../Engine/World/Actor.js').Actor | null} */
    this._selected = null

    // 'select' means "no gizmo" — pointer picks only.
    this._mode = 'translate'

    this._control = new TransformControls(
      this.engine.camera, this.engine.renderer.domElement
    )
    this._control.setSpace('world')

    // The drawable part lives in the world scene (rendered in the main pass).
    this.engine.world.scene.add(this._control.getHelper())

    // While a handle is grabbed, freeze the orbit camera.
    this._control.addEventListener('dragging-changed', (e) => {
      if (this.engine.controls) this.engine.controls.enabled = !e.value
    })

    // Live transform edits → tell the UI to re-read the object.
    this._control.addEventListener('objectChange', () => {
      if (this._selected) events.emit('actor:transformed', { actor: this._selected })
    })

    this._unsub = events.on('selection:changed', ({ actor }) => {
      this._selected = actor ?? null
      this._applyAttach()
    })
  }

  // ─── Attach / detach ─────────────────────────────────────────────────────

  _applyAttach() {
    if (this._selected && this._mode !== 'select') {
      this._control.attach(this._selected.object3D)
    } else {
      this._control.detach()
    }
  }

  // ─── UI-driven configuration (via engineBridge) ─────────────────────────

  /** @param {'select'|'translate'|'rotate'|'scale'} mode */
  setMode(mode) {
    this._mode = mode
    if (mode !== 'select') this._control.setMode(mode)
    this._applyAttach()
  }

  /** @param {'world'|'local'} space */
  setSpace(space) {
    this._control.setSpace(space)
  }

  /**
   * @param {{ enabled: boolean, translate: number, rotate: number, scale: number }} snap
   * `rotate` is in degrees (TransformControls wants radians).
   */
  setSnap({ enabled, translate, rotate, scale }) {
    this._control.setTranslationSnap(enabled ? translate : null)
    this._control.setRotationSnap(enabled ? THREE.MathUtils.degToRad(rotate) : null)
    this._control.setScaleSnap(enabled ? scale : null)
  }

  /** True while a handle is being dragged — the SelectionSubsystem consults this. */
  isDragging() {
    return this._control?.dragging === true
  }

  shutdown() {
    this._unsub?.()
    this._control.detach()
    this._control.getHelper().removeFromParent()
    this._control.dispose()
  }
}
