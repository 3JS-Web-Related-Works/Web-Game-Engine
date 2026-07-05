/**
 * RendererFactory.js
 * Detects WebGPU support and returns the best available renderer.
 *
 * WebGPU is loaded LAZILY via dynamic import — the WebGPU module
 * (three/webgpu) is heavy and can fail at module-load time, so we
 * only import it when WebGPU is actually requested/available.
 * WebGL stays a normal static import (always available, cheap).
 *
 * Usage:
 *   const renderer = await RendererFactory.create()
 *   const renderer = await RendererFactory.create({ prefer: 'webgl' })
 *   const renderer = await RendererFactory.create({ prefer: 'webgpu' })
 */

import { WebGLRendererImpl } from './WebGLRendererImpl.js'

export class RendererFactory {

  /**
   * @param {{ prefer?: 'webgl' | 'webgpu', container?: HTMLElement }} options
   * @returns {Promise<import('./BaseRenderer.js').BaseRenderer>}
   */
  static async create({ prefer, container = document.body } = {}) {

    // ── Explicit WebGL ──────────────────────────────────────────────
    if (prefer === 'webgl') {
      console.log('[RendererFactory] Using WebGL (forced)')
      return new WebGLRendererImpl(container)
    }

    // ── Explicit WebGPU ─────────────────────────────────────────────
    if (prefer === 'webgpu') {
      const webgpu = await RendererFactory._tryWebGPU(container)
      if (webgpu) return webgpu
      console.warn('[RendererFactory] WebGPU unavailable — falling back to WebGL')
      return new WebGLRendererImpl(container)
    }

    // ── Auto-detect: try WebGPU, fall back to WebGL ─────────────────
    if (RendererFactory._isWebGPUSupported()) {
      const webgpu = await RendererFactory._tryWebGPU(container)
      if (webgpu) return webgpu
    }

    console.log('[RendererFactory] Using WebGL')
    return new WebGLRendererImpl(container)
  }

  /**
   * Attempt to dynamically import + init the WebGPU renderer.
   * Returns null on any failure (import error, init error, no support).
   */
  static async _tryWebGPU(container) {
    if (!RendererFactory._isWebGPUSupported()) {
      console.log('[RendererFactory] navigator.gpu not present')
      return null
    }

    try {
      // Lazy import — only pulled in when WebGPU is actually attempted
      const { WebGPURendererImpl } = await import('./WebGPURendererImpl.js')
      const r = new WebGPURendererImpl(container)
      await r.init()
      console.log('[RendererFactory] Using WebGPU')
      return r
    } catch (err) {
      console.warn('[RendererFactory] WebGPU init failed:', err?.message ?? err)
      return null
    }
  }

  static _isWebGPUSupported() {
    return typeof navigator !== 'undefined' && 'gpu' in navigator
  }
}
