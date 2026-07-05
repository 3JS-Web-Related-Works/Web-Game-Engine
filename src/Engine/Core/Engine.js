/**
 * Engine.js — the engine root (UE equivalent: GEngine / UGameEngine)
 *
 * Owns: the World, the camera, and all Subsystems.
 * Runs: the frame loop (tick subsystems → render world → postRender subsystems).
 *
 * The runtime Engine knows NOTHING about selection, outlines, project
 * files, or React — those are Editor concerns (see Editor/EditorEngine.js),
 * exactly like UE's Engine vs UnrealEd module split.
 *
 * Usage:
 *   const engine = await Engine.create({ prefer: 'webgl' })
 *   engine.start()
 */

import * as THREE from 'three'

import { World }                  from '../World/World.js'
import { LogSubsystem }           from '../Subsystems/LogSubsystem.js'
import { RendererSubsystem }      from '../Subsystems/RendererSubsystem.js'
import { EnvironmentSubsystem }   from '../Subsystems/EnvironmentSubsystem.js'
import { AssetSubsystem }         from '../Subsystems/AssetSubsystem.js'
import { InputSubsystem }         from '../Subsystems/InputSubsystem.js'

export class Engine {

  constructor() {
    /** @type {World} */
    this.world  = null
    /** @type {THREE.PerspectiveCamera} */
    this.camera = null
    /** @type {Map<string, import('./Subsystem.js').Subsystem>} */
    this.subsystems = new Map()

    this._lastTime = 0
    this._running  = false
    this._tickCallbacks = new Set()
  }

  /** Register a per-frame callback (level scripts, animations). Returns unsubscribe. */
  onTick(fn) {
    this._tickCallbacks.add(fn)
    return () => this._tickCallbacks.delete(fn)
  }

  /**
   * Async factory — renderer init (WebGPU) requires await.
   * Works for subclasses: EditorEngine.create() builds an EditorEngine.
   * @param {{ prefer?: 'webgl' | 'webgpu' }} options
   */
  static async create(options = {}) {
    const engine = new this()
    await engine._init(options)
    return engine
  }

  async _init(options) {
    this.world = new World()

    this.camera = new THREE.PerspectiveCamera(
      75, window.innerWidth / window.innerHeight, 0.1, 1000
    )
    this.camera.position.set(0, 4, 12)
    this.camera.lookAt(0, 0, -1)

    // Register, then init in registration order.
    this._registerSubsystems(options)
    for (const sub of this.subsystems.values()) await sub.init()

    window.addEventListener('resize', this._onResize.bind(this))
  }

  /**
   * Runtime subsystems. EditorEngine extends this list.
   * Order matters: input needs the renderer's canvas, so renderer first.
   */
  _registerSubsystems(options) {
    this.addSubsystem('log',         new LogSubsystem(this))
    this.addSubsystem('renderer',    new RendererSubsystem(this, options))
    this.addSubsystem('environment', new EnvironmentSubsystem(this))
    this.addSubsystem('assets',      new AssetSubsystem(this))
    this.addSubsystem('input',       new InputSubsystem(this))
  }

  // ─── Subsystem access ──────────────────────────────────────────────────

  addSubsystem(name, subsystem) {
    this.subsystems.set(name, subsystem)
  }

  /** @returns {import('./Subsystem.js').Subsystem} */
  getSubsystem(name) {
    return this.subsystems.get(name)
  }

  /** Convenience — the renderer subsystem is used constantly. */
  get renderer() {
    return this.getSubsystem('renderer')
  }

  // ─── Frame loop ────────────────────────────────────────────────────────

  start() {
    if (this._running) return
    this._running  = true
    this._lastTime = performance.now()
    this._tick()
  }

  stop() {
    this._running = false
  }

  async _tick() {
    if (!this._running) return
    requestAnimationFrame(this._tick.bind(this))

    const now = performance.now()
    const dt  = (now - this._lastTime) / 1000
    this._lastTime = now

    // 1. Update — subclasses extend this (controls, debug, etc.)
    this.update(dt)

    // 2. Render the world
    this.renderer.clear()
    await this.renderer.render(this.world.scene, this.camera)

    // 3. Post-render overlays (selection outline lives here in the editor)
    for (const sub of this.subsystems.values()) sub.postRender()
  }

  /** Per-frame update. Subclasses call super.update(dt) first. */
  update(dt) {
    for (const sub of this.subsystems.values()) sub.tick(dt)
    for (const fn of this._tickCallbacks) fn(dt)
  }

  // ─── Resize ────────────────────────────────────────────────────────────

  _onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight
    this.camera.updateProjectionMatrix()
    // Renderer impls handle their own canvas resize.
  }

  // ─── Shutdown ──────────────────────────────────────────────────────────

  shutdown() {
    this.stop()
    const subs = [...this.subsystems.values()].reverse()
    for (const sub of subs) sub.shutdown()
    this.subsystems.clear()
  }
}
