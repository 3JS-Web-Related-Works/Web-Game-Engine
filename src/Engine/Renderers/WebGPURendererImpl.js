/**
 * WebGPURendererImpl.js
 * Three.js WebGPURenderer wrapped in the BaseRenderer interface.
 *
 * Loaded lazily by RendererFactory (dynamic import) so the heavy
 * three/webgpu module never affects startup when WebGPU isn't used.
 *
 * Notes:
 *  - render() is async (renderAsync) — Engine awaits it
 *  - init() must be awaited before the first render
 *  - WebGPU clears automatically per frame; we keep autoClear ON
 */

import * as THREE       from 'three/webgpu'
import { BaseRenderer } from './BaseRenderer.js'

export class WebGPURendererImpl extends BaseRenderer {

  constructor(container = document.body) {
    super()
    this.type = 'webgpu'

    this.instance = new THREE.WebGPURenderer({
      antialias: true,
      powerPreference: 'high-performance',
    })

    this.instance.setSize(window.innerWidth, window.innerHeight)
    this.instance.setPixelRatio(Math.min(window.devicePixelRatio, 1))
    // Leave autoClear = true (default). WebGPU clears per render pass.

    this.domElement = this.instance.domElement
    container.appendChild(this.domElement)

    this.ready = false
    this._attachResizeListener()
  }

  /** Async GPU adapter/device setup — must be awaited before rendering. */
  async init() {
    await this.instance.init()
    this.ready = true
    console.log('[Renderer] WebGPU renderer initialised')
  }

  // ─── BaseRenderer interface ───────────────────────────────────────────

  async render(scene, camera) {
    if (!this.ready) return
    await this.instance.renderAsync(scene, camera)
  }

  // WebGPU clears automatically each frame — these are no-ops.
  clear()      {}
  clearDepth() {}

  setSize(w, h)        { this.instance.setSize(w, h) }
  setPixelRatio(ratio) { this.instance.setPixelRatio(ratio) }

  dispose() {
    this._detachResizeListener()
    this.instance.dispose?.()
    this.domElement.remove()
  }
}
