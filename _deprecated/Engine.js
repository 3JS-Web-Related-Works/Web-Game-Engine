/**
 * Engine.js
 * Orchestrates all engine systems.
 * Owns camera, controls, and the render loop.
 *
 * Usage (main.js):
 *   const engine = await Engine.create()   // auto-detects WebGPU / WebGL
 *   engine.start()
 *
 *   // or force a renderer:
 *   const engine = await Engine.create({ prefer: 'webgl' })
 *   const engine = await Engine.create({ prefer: 'webgpu' })
 */

import * as THREE        from 'three'
import { OrbitControls } from 'three/examples/jsm/Addons.js'

import { FPS }                      from '../Debug/FPS.js'
import { install as installLogger } from './EngineLogger.js'
import { sceneManager }             from './SceneManager.js'
import { selectionManager }         from './SelectionManager.js'
import { OutlineSystem }            from './OutlineSystem.js'
import { RendererFactory }          from './Renderers/RendererFactory.js'

export class Engine {

  constructor() {
    // Private — use Engine.create() which is async
    this._tickCallbacks = []   // registered via onTick()
  }

  /**
   * Async factory. Awaits renderer init (needed for WebGPU).
   * @param {{ prefer?: 'webgl' | 'webgpu' }} [options]
   * @returns {Promise<Engine>}
   */
  static async create(options = {}) {
    const engine = new Engine()
    await engine._init(options)
    return engine
  }

  async _init({ prefer } = {}) {
    // ─── Logger ──────────────────────────────────────────────────────
    installLogger()

    // ─── Scene ───────────────────────────────────────────────────────
    sceneManager.init()
    this.scene = sceneManager.scene

    // ─── Camera ──────────────────────────────────────────────────────
    this.camera = new THREE.PerspectiveCamera(
      75, window.innerWidth / window.innerHeight, 0.1, 1000
    )
    this.camera.position.set(0, 4, 12)
    this.camera.lookAt(0, 0, -1)

    // ─── Renderer (async — WebGPU needs adapter init) ─────────────────
    this.renderer = await RendererFactory.create({ prefer })

    // ─── Controls ────────────────────────────────────────────────────
    this.controls = new OrbitControls(this.camera, this.renderer.domElement)

    // ─── Debug ───────────────────────────────────────────────────────
    this.fps = new FPS()

    // ─── Outline (passes renderer type so it knows WebGL vs WebGPU) ──
    this.outline = new OutlineSystem(this.renderer)

    const _origSelect = selectionManager.select.bind(selectionManager)
    selectionManager.select = (object) => {
      _origSelect(object)
      this.outline.onSelect(object)
    }

    // ─── Grid helper ref ─────────────────────────────────────────────
    this._gridHelper = this.scene.children.find(
      (c) => c instanceof THREE.GridHelper
    )

    // ─── Click-to-select ─────────────────────────────────────────────
    this._initSelection()

    // ─── Resize ──────────────────────────────────────────────────────
    window.addEventListener('resize', this._onResize.bind(this))

    // ─── Global debug ref ────────────────────────────────────────────
    window.__editor = {
      scene:  this.scene,
      camera: this.camera,
      renderer: this.renderer,
      sceneManager,
      selectionManager,
      engine: this,
    }
  }

  // ─── Selection input ───────────────────────────────────────────────────

  _initSelection() {
    let downPos = null

    this.renderer.domElement.addEventListener('pointerdown', (e) => {
      downPos = { x: e.clientX, y: e.clientY }
    })

    this.renderer.domElement.addEventListener('pointerup', (e) => {
      if (!downPos) return
      const dx = Math.abs(e.clientX - downPos.x)
      const dy = Math.abs(e.clientY - downPos.y)
      downPos = null
      if (dx > 4 || dy > 4) return
      selectionManager.raycastFromEvent(e, this.renderer.domElement, this.camera)
    })
  }

  // ─── Grid offset ───────────────────────────────────────────────────────

  _updateGridOffset() {
    if (this._gridHelper) {
      this._gridHelper.position.y =
        this.camera.position.y >= 0 ? -0.0001 : 0.0001
    }
  }

  // ─── Resize ────────────────────────────────────────────────────────────

  _onResize() {
    const w = window.innerWidth
    const h = window.innerHeight
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h)
  }

  // ─── Render loop ───────────────────────────────────────────────────────

  async _tick() {
    requestAnimationFrame(this._tick.bind(this))

    this.controls.update()
    this._updateGridOffset()
    this.fps.update()

    // Run external tick callbacks (e.g. TestScene.update)
    for (const fn of this._tickCallbacks) fn()

    // Pass 1 — main scene
    this.renderer.clear()
    await this.renderer.render(this.scene, this.camera)

    // Pass 2 — selection outline (WebGL only, no-op on WebGPU)
    if (selectionManager.selected) {
      this.outline.render(this.renderer, this.camera, selectionManager.selected)
    }
  }

  // ─── Public API ────────────────────────────────────────────────────────

  /**
   * Register a callback to run every tick.
   * @param {() => void} fn
   */
  onTick(fn) {
    this._tickCallbacks.push(fn)
  }

  start() {
    this._tick()
  }
}
