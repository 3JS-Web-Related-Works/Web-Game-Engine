/**
 * RendererSubsystem.js — owns the active renderer implementation.
 *
 * Delegates to WebGL or WebGPU via RendererFactory (lazy WebGPU import).
 * The rest of the engine only ever talks to this subsystem, never to
 * a renderer impl directly.
 */

import { Subsystem }       from '../Core/Subsystem.js'
import { RendererFactory } from '../Renderers/RendererFactory.js'

export class RendererSubsystem extends Subsystem {

  /**
   * @param {import('../Core/Engine.js').Engine} engine
   * @param {{ prefer?: 'webgl' | 'webgpu' }} options
   */
  constructor(engine, options = {}) {
    super(engine)
    this._options = options
    this._impl    = null
  }

  async init() {
    this._impl = await RendererFactory.create(this._options)
  }

  // ─── Facade over the active impl ───────────────────────────────────────

  get type()       { return this._impl.type }
  get domElement() { return this._impl.domElement }
  get instance()   { return this._impl.instance }

  clear()              { this._impl.clear() }
  clearDepth()         { this._impl.clearDepth() }
  render(scene, cam)   { return this._impl.render(scene, cam) }
  setSize(w, h)        { this._impl.setSize(w, h) }

  shutdown() {
    this._impl?.dispose()
  }
}
