/**
 * OutlineSystem.js
 * Stencil-based selection outline for WebGL.
 * Gracefully degrades to no outline on WebGPU
 * (WebGPU stencil support in Three.js is still in progress).
 *
 * Engine.js calls:
 *   outlineSystem.onSelect(object)
 *   outlineSystem.render(renderer, camera, object)
 */

import * as THREE from 'three'

export class OutlineSystem {
  /**
   * @param {{ type: 'webgl' | 'webgpu' }} renderer
   */
  constructor(renderer) {
    this._rendererType = renderer.type
    this._scene        = new THREE.Scene()
    this._maskMesh     = null
    this._ringMesh     = null

    if (this._rendererType === 'webgpu') {
      console.warn('[OutlineSystem] Stencil outline not yet supported on WebGPU — outline disabled')
      return
    }

    this._maskMaterial = new THREE.MeshBasicMaterial({
      colorWrite:   false,
      depthWrite:   false,
      side:         THREE.DoubleSide,
      stencilWrite: true,
      stencilRef:   1,
      stencilFunc:  THREE.AlwaysStencilFunc,
      stencilZPass: THREE.ReplaceStencilOp,
    })

    this._ringMaterial = new THREE.MeshBasicMaterial({
      color:        0xff7a1a,
      side:         THREE.DoubleSide,
      depthTest:    false,
      depthWrite:   false,
      stencilWrite: true,
      stencilRef:   1,
      stencilFunc:  THREE.NotEqualStencilFunc,
      stencilZPass: THREE.ReplaceStencilOp,
    })
  }

  // ─── Called when selection changes ────────────────────────────────────

  onSelect(object) {
    if (this._rendererType === 'webgpu') return

    this._dispose()
    if (!object || !object.geometry) return

    this._maskMesh = new THREE.Mesh(object.geometry, this._maskMaterial)
    this._ringMesh = new THREE.Mesh(object.geometry, this._ringMaterial)
    this._ringMesh.renderOrder = 1

    this._scene.add(this._maskMesh, this._ringMesh)
    this._sync(object)
  }

  // ─── Called every frame ───────────────────────────────────────────────

  render(renderer, camera, object) {
    if (this._rendererType === 'webgpu') return
    if (!this._maskMesh || !this._ringMesh) return

    this._sync(object)

    const gl = renderer.instance.getContext()

    // Clear depth + stencil so the outline pass starts fresh each frame.
    // Color is preserved — we draw the outline on top of the main scene.
    renderer.clearDepth()
    gl.clearStencil(0)
    gl.clear(gl.STENCIL_BUFFER_BIT)

    renderer.render(this._scene, camera)
  }

  // ─── Internal ─────────────────────────────────────────────────────────

  _sync(object) {
    if (!this._maskMesh || !this._ringMesh) return
    const THICKNESS = 1.03

    object.updateWorldMatrix(true, false)

    this._maskMesh.position.copy(object.position)
    this._maskMesh.quaternion.copy(object.quaternion)
    this._maskMesh.scale.copy(object.scale)

    this._ringMesh.position.copy(object.position)
    this._ringMesh.quaternion.copy(object.quaternion)
    this._ringMesh.scale.copy(object.scale).multiplyScalar(THICKNESS)
  }

  _dispose() {
    if (this._maskMesh) this._scene.remove(this._maskMesh)
    if (this._ringMesh) this._scene.remove(this._ringMesh)
    this._maskMesh = null
    this._ringMesh = null
  }
}
