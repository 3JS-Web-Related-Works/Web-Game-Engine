/**
 * BaseRenderer.js
 * Abstract base class for all renderer implementations.
 * Defines the contract that Engine.js and OutlineSystem.js depend on.
 * Never instantiate this directly — use RendererFactory.js.
 */

export class BaseRenderer {
  constructor() {
    if (new.target === BaseRenderer) {
      throw new Error('BaseRenderer is abstract — use WebGLRendererImpl or WebGPURendererImpl')
    }

    /** @type {HTMLCanvasElement} */
    this.domElement = null

    /** The raw Three.js renderer instance */
    this.instance = null

    /** @type {'webgl' | 'webgpu'} */
    this.type = null
  }

  // ─── Interface — all subclasses must implement these ──────────────────

  /** @param {THREE.Scene} scene @param {THREE.Camera} camera */
  render(scene, camera)   { throw new Error('render() not implemented') }

  /** Clear color + depth + stencil */
  clear()                 { throw new Error('clear() not implemented') }

  /** Clear depth buffer only */
  clearDepth()            { throw new Error('clearDepth() not implemented') }

  /** @param {number} w @param {number} h */
  setSize(w, h)           { throw new Error('setSize() not implemented') }

  /** @param {number} ratio */
  setPixelRatio(ratio)    { throw new Error('setPixelRatio() not implemented') }

  /** Free GPU resources */
  dispose()               { throw new Error('dispose() not implemented') }

  // ─── Shared resize listener ───────────────────────────────────────────

  _attachResizeListener() {
    this._resizeHandler = () => this.setSize(window.innerWidth, window.innerHeight)
    window.addEventListener('resize', this._resizeHandler)
  }

  _detachResizeListener() {
    if (this._resizeHandler) {
      window.removeEventListener('resize', this._resizeHandler)
    }
  }
}
