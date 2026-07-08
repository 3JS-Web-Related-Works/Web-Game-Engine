/**
 * EnvironmentSubsystem.js — world environment factory.
 *
 * The editor boots into a BLACK, unlit scene: no sky, no ambient, no
 * IBL. Everything visible is content the user adds — lights and the
 * shader skybox — through the Environment Light Mixer.
 *
 * Lights and the skybox are spawned as ACTORS: they show in the
 * Outliner and serialize with the level. The skybox rebuild on level
 * load is renderer-specific, so this subsystem registers a 'skybox'
 * builder with the World (the World itself stays renderer-agnostic).
 *
 * Renderer split (same lazy-import pattern as RendererFactory):
 *   WebGL  → SkySphereGL  (GLSL ShaderMaterial, src/shaders/*.glsl)
 *   WebGPU → SkySphereGPU (TSL node material)
 */

import * as THREE    from 'three'
import { Subsystem } from '../Core/Subsystem.js'

export class EnvironmentSubsystem extends Subsystem {

  async init() {
    // Level loads need to rebuild the skybox with the active renderer's
    // material — serialized shader params ride on the actor entry.
    this.engine.world.registerBuilder('skybox', (entry) => this._createSkyMesh(entry?.sky))

    // Height fog state (exponential fog; applied to the scene)
    this._fog = { enabled: false, color: '#aab6c2', density: 0.012 }

    console.log('[Environment] Ready — scene starts unlit (add lights via the Mixer)')
  }

  // ─── Lights ────────────────────────────────────────────────────────────

  /**
   * Create a light of the given class with sensible defaults and spawn
   * it into the world as an Actor (visible in Outliner, serialises).
   * @param {'AmbientLight'|'DirectionalLight'|'PointLight'|'SpotLight'|'HemisphereLight'} className
   * @returns {import('../World/Actor.js').Actor | null}
   */
  createLight(className) {
    let light
    switch (className) {
      case 'AmbientLight':
        light = new THREE.AmbientLight(0xffffff, 0.5)
        break
      case 'DirectionalLight':
        light = new THREE.DirectionalLight(0xffffff, 1.5)
        light.position.set(5, 8, 5)
        break
      case 'PointLight':
        light = new THREE.PointLight(0xffffff, 2)
        light.position.set(0, 3, 0)
        break
      case 'SpotLight':
        light = new THREE.SpotLight(0xffffff, 2, 0, Math.PI / 6, 0.3)
        light.position.set(0, 5, 0)
        break
      case 'HemisphereLight':
        light = new THREE.HemisphereLight(0xbde3ff, 0x4c3a2d, 0.8)
        break
      default:
        console.error(`[Environment] Unknown light class: ${className}`)
        return null
    }

    // UE-style numbering: PointLight, PointLight2, PointLight3…
    const existing = this.engine.world.getAllActors()
      .filter((a) => a.type === 'light' && a.object3D.type === className).length
    const name = existing === 0 ? className : `${className}${existing + 1}`

    const actor = this.engine.world.spawnActor(light, { name, type: 'light' })
    console.log(`[Environment] Added ${name}`)
    return actor
  }

  // ─── Skybox ────────────────────────────────────────────────────────────

  /**
   * Spawn the shader skybox sphere (blue sky + procedural clouds) as an
   * Actor. Only one can exist — returns the existing one if present.
   * @returns {Promise<import('../World/Actor.js').Actor>}
   */
  async createSkybox() {
    const existing = this.engine.world.getAllActors().find((a) => a.type === 'skybox')
    if (existing) {
      console.warn('[Environment] Skybox already exists')
      return existing
    }

    const mesh  = await this._createSkyMesh()
    const actor = this.engine.world.spawnActor(mesh, { name: 'SkySphere', type: 'skybox' })
    console.log(`[Environment] Skybox added (${this.engine.renderer.type} shader)`)
    return actor
  }

  /** Renderer-appropriate sky sphere mesh (lazy-imports the shader module). */
  async _createSkyMesh(params) {
    if (this.engine.renderer.type === 'webgpu') {
      const { createSkySphereMesh } = await import('../Environment/SkySphereGPU.js')
      return createSkySphereMesh(params)
    }
    const { createSkySphereMesh } = await import('../Environment/SkySphereGL.js')
    return createSkySphereMesh(params)
  }

  // ─── Height fog ────────────────────────────────────────────────────────

  /** @param {{ enabled?: boolean, color?: string, density?: number }} patch */
  setFog(patch = {}) {
    Object.assign(this._fog, patch)
    const scene = this.engine.world.scene
    scene.fog = this._fog.enabled
      ? new THREE.FogExp2(new THREE.Color(this._fog.color), this._fog.density)
      : null
  }

  getFog() { return { ...this._fog } }

  // ─── Environment serialization (levels / session restore) ─────────────

  toJSON()      { return { fog: this.getFog() } }

  fromJSON(data) {
    this.setFog(data?.fog ?? { enabled: false, color: '#aab6c2', density: 0.012 })
  }
}
