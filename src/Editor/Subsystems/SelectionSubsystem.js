/**
 * SelectionSubsystem.js — (UE equivalent: editor selection in UUnrealEdEngine)
 *
 * Single source of truth for "what is selected".
 * Listens for 'input:click' → raycasts → resolves the hit to an Actor.
 * Emits 'selection:changed' with the Actor (or null).
 * No monkey-patching, no UI imports.
 */

import * as THREE    from 'three'
import { Subsystem } from '../../Engine/Core/Subsystem.js'
import { events }    from '../../Engine/Core/EventBus.js'

export class SelectionSubsystem extends Subsystem {

  async init() {
    /** @type {import('../../Engine/World/Actor.js').Actor | null} */
    this.selected = null

    this._raycaster = new THREE.Raycaster()
    this._pointer   = new THREE.Vector2()

    this._unsub = events.on('input:click', ({ event }) => this._pick(event))
  }

  // ─── Public API ────────────────────────────────────────────────────────

  select(actor) {
    this.selected = actor ?? null
    events.emit('selection:changed', { actor: this.selected })
  }

  selectById(actorId) {
    this.select(this.engine.world.getActor(actorId) ?? null)
  }

  clear() { this.select(null) }

  // ─── Raycast picking ───────────────────────────────────────────────────

  _pick(event) {
    // A click that landed on a gizmo handle is a transform drag, not a
    // selection change — leave the current selection alone.
    if (this.engine.getSubsystem('gizmo')?.isDragging()) return

    const canvas = this.engine.renderer.domElement
    const rect   = canvas.getBoundingClientRect()
    this._pointer.x =  ((event.clientX - rect.left) / rect.width)  * 2 - 1
    this._pointer.y = -((event.clientY - rect.top)  / rect.height) * 2 + 1

    this._raycaster.setFromCamera(this._pointer, this.engine.camera)
    const hits = this._raycaster.intersectObjects(
      this.engine.world.raycastTargets(), true
    )

    if (hits.length === 0) return this.clear()

    const actor = this.engine.world.resolveActor(hits[0].object)
    this.select(actor)
  }

  shutdown() {
    this._unsub?.()
  }
}
