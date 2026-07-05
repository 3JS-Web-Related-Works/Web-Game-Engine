/**
 * EnvironmentSubsystem.js — default world environment (UE equivalent:
 * the SkyAtmosphere / environment that every default level ships with).
 *
 * Owns the procedural sky and the PBR environment lighting derived
 * from it. It is NOT an Actor: it never appears in the Outliner,
 * can't be selected, and doesn't serialise as level content.
 *
 * Renderer split (same lazy-import pattern as RendererFactory):
 *   WebGL  → Sky      (GLSL ShaderMaterial)
 *   WebGPU → SkyMesh  (TSL node material — GLSL Sky won't compile there)
 *
 * Public API:
 *   engine.getSubsystem('environment').setSun(elevationDeg, azimuthDeg)
 *   e.g. setSun(25, 180) = day (default), setSun(3, 200) = sunset
 */

import * as THREE    from 'three'
import { Subsystem } from '../Core/Subsystem.js'

export class EnvironmentSubsystem extends Subsystem {

  async init() {
    this._sun  = new THREE.Vector3()
    this.elevation = 25    // degrees above the horizon
    this.azimuth   = 180   // degrees around Y

    const type = this.engine.renderer.type

    if (type === 'webgpu') {
      const { SkyMesh } = await import('three/examples/jsm/objects/SkyMesh.js')
      this._sky = new SkyMesh()
      this._sky.turbidity.value       = 8
      this._sky.rayleigh.value        = 1.5
      this._sky.mieCoefficient.value  = 0.005
      this._sky.mieDirectionalG.value = 0.8
      this._isNodeSky = true
    } else {
      const { Sky } = await import('three/examples/jsm/objects/Sky.js')
      this._sky = new Sky()
      const u = this._sky.material.uniforms
      u.turbidity.value       = 8
      u.rayleigh.value        = 1.5
      u.mieCoefficient.value  = 0.005
      u.mieDirectionalG.value = 0.8
      this._isNodeSky = false
    }

    // Radius must sit inside the camera far plane (1000).
    this._sky.scale.setScalar(450)
    this.engine.world.scene.add(this._sky)

    this.setSun(this.elevation, this.azimuth)
    console.log(`[Environment] Procedural sky initialised (${type})`)
  }

  // ─── Sun control ───────────────────────────────────────────────────────

  setSun(elevationDeg, azimuthDeg) {
    this.elevation = elevationDeg
    this.azimuth   = azimuthDeg

    const phi   = THREE.MathUtils.degToRad(90 - elevationDeg)
    const theta = THREE.MathUtils.degToRad(azimuthDeg)
    this._sun.setFromSphericalCoords(1, phi, theta)

    if (this._isNodeSky) this._sky.sunPosition.value.copy(this._sun)
    else this._sky.material.uniforms.sunPosition.value.copy(this._sun)

    // Re-derive PBR environment lighting from the new sky (WebGL only;
    // PMREMGenerator is WebGL-specific — WebGPU keeps the sky visual only).
    if (this.engine.renderer.type === 'webgl') this._buildEnvironment()
  }

  // ─── PBR environment from the sky ──────────────────────────────────────

  _buildEnvironment() {
    const renderer = this.engine.renderer
    const scene    = this.engine.world.scene

    this._pmrem ??= new THREE.PMREMGenerator(renderer.instance)

    // Render the sky alone into the env map, then put it back.
    this._sky.position.set(0, 0, 0)
    const envScene = new THREE.Scene()
    envScene.add(this._sky)

    this._envRT?.dispose()
    this._envRT = this._pmrem.fromScene(envScene)

    scene.add(this._sky)
    scene.environment = this._envRT.texture
  }

  // ─── Per-frame ─────────────────────────────────────────────────────────

  /** Sky follows the camera, so it can never clip the far plane. */
  tick() {
    this._sky?.position.copy(this.engine.camera.position)
  }

  // ─── Teardown ──────────────────────────────────────────────────────────

  shutdown() {
    this._sky?.parent?.remove(this._sky)
    this._envRT?.dispose()
    this._pmrem?.dispose()
    this.engine.world.scene.environment = null
  }
}
