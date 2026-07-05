/**
 * OutlineSubsystem.js — selection outline (stencil-based, WebGL).
 *
 * Listens for 'selection:changed' and rebuilds the outline clones.
 * Draws in postRender(), after the main world pass.
 *
 * Now handles GLTF groups correctly: the whole hierarchy is cloned
 * and every child mesh gets the mask/ring material, so imported
 * models outline properly — not just single-geometry primitives.
 *
 * WebGPU: stencil support in Three.js WebGPU is incomplete, so the
 * outline is disabled there (logged once).
 */

import * as THREE    from 'three'
import { Subsystem } from '../../Engine/Core/Subsystem.js'
import { events }    from '../../Engine/Core/EventBus.js'

const OUTLINE_SCALE = 1.03

export class OutlineSubsystem extends Subsystem {

  async init() {
    this._enabled = this.engine.renderer.type === 'webgl'
    if (!this._enabled) {
      console.warn('[Outline] Disabled on WebGPU (stencil not supported yet)')
    }

    this._scene    = new THREE.Scene()
    this._selected = null
    this._mask     = null
    this._ring     = null

    this._maskMaterial = new THREE.MeshBasicMaterial({
      colorWrite: false, depthWrite: false, side: THREE.DoubleSide,
      stencilWrite: true, stencilRef: 1,
      stencilFunc: THREE.AlwaysStencilFunc,
      stencilZPass: THREE.ReplaceStencilOp,
    })

    this._ringMaterial = new THREE.MeshBasicMaterial({
      color: 0xff7a1a, side: THREE.DoubleSide,
      depthTest: false, depthWrite: false,
      stencilWrite: true, stencilRef: 1,
      stencilFunc: THREE.NotEqualStencilFunc,
      stencilZPass: THREE.ReplaceStencilOp,
    })

    this._unsub = events.on('selection:changed', ({ actor }) => {
      this._selected = actor
      this._rebuild()
    })
  }

  // ─── Build clones for the selected actor ───────────────────────────────

  _rebuild() {
    if (this._mask) this._scene.remove(this._mask)
    if (this._ring) this._scene.remove(this._ring)
    this._mask = this._ring = null

    if (!this._enabled || !this._selected) return

    const source = this._selected.object3D
    this._mask = this._makeClone(source, this._maskMaterial, 0)
    this._ring = this._makeClone(source, this._ringMaterial, 1)
    this._scene.add(this._mask, this._ring)
    this._sync()
  }

  /** Clone the full hierarchy with every mesh forced to one material. */
  _makeClone(source, material, renderOrder) {
    const clone = source.clone(true)
    clone.traverse((o) => {
      o.renderOrder = renderOrder
      if (o.isMesh) o.material = material
    })
    return clone
  }

  _sync() {
    if (!this._mask || !this._selected) return
    const src = this._selected.object3D

    this._mask.position.copy(src.position)
    this._mask.quaternion.copy(src.quaternion)
    this._mask.scale.copy(src.scale)

    this._ring.position.copy(src.position)
    this._ring.quaternion.copy(src.quaternion)
    this._ring.scale.copy(src.scale).multiplyScalar(OUTLINE_SCALE)
  }

  // ─── Draw after the main pass ──────────────────────────────────────────

  postRender() {
    if (!this._enabled || !this._selected || !this._mask) return

    const renderer = this.engine.renderer
    this._sync()

    // Fresh depth + stencil; colour preserved so we draw on top.
    const gl = renderer.instance.getContext()
    renderer.clearDepth()
    gl.clearStencil(0)
    gl.clear(gl.STENCIL_BUFFER_BIT)

    renderer.render(this._scene, this.engine.camera)
  }

  shutdown() {
    this._unsub?.()
  }
}
