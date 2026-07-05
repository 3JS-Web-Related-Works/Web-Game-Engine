/**
 * WebGLRendererImpl.js
 * Three.js WebGLRenderer wrapped in the BaseRenderer interface.
 * Supports stencil buffer for the selection outline system.
 */

import * as THREE      from 'three'
import { BaseRenderer } from './BaseRenderer.js'

export class WebGLRendererImpl extends BaseRenderer {

  /**
   * @param {HTMLElement} [container=document.body]
   */
  constructor(container = document.body) {
    super()
    this.type = 'webgl'

    this.instance = new THREE.WebGLRenderer({
      antialias: true,
      stencil:   true,
      powerPreference: 'high-performance',
    })

    this.instance.setSize(window.innerWidth, window.innerHeight)
    this.instance.setPixelRatio(Math.min(window.devicePixelRatio, 1))
    this.instance.autoClear = false

    this.domElement = this.instance.domElement
    container.appendChild(this.domElement)

    this._attachResizeListener()

    console.log('[Renderer] WebGL renderer initialised')
  }

  // ─── BaseRenderer interface ───────────────────────────────────────────

  render(scene, camera) {
    this.instance.render(scene, camera)
  }

  clear() {
    this.instance.clear()
  }

  clearDepth() {
    this.instance.clearDepth()
  }

  setSize(w, h) {
    this.instance.setSize(w, h)
  }

  setPixelRatio(ratio) {
    this.instance.setPixelRatio(ratio)
  }

  dispose() {
    this._detachResizeListener()
    this.instance.dispose()
    this.domElement.remove()
  }
}
