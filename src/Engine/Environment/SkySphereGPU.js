/**
 * SkySphereGPU.js — shader skybox for the WebGPU renderer.
 *
 * TSL twin of SkySphereGL: raw GLSL ShaderMaterials don't compile on the
 * WebGPU renderer, so the same sky (gradient blue + FBM clouds projected
 * onto a cloud plane, wind-animated) is expressed as a node material.
 * MaterialX fractal noise stands in for the hand-rolled GLSL FBM.
 *
 * All look parameters are uniform nodes, exposed through the unified
 * `mesh.userData.sky` adapter (same interface as SkySphereGL) so the
 * Environment Mixer can edit them and levels can serialize them.
 */

import * as THREE from 'three/webgpu'
import {
  positionLocal, normalize, clamp, mix, smoothstep, pow, abs, float,
  vec2, vec3, time, uniform, mx_fractal_noise_float, mx_noise_float,
} from 'three/tsl'

export const SKY_RADIUS = 450   // inside the camera far plane (1000)

export const SKY_DEFAULTS = {
  zenith:     '#1251b8',
  horizon:    '#bfdbf7',
  cloudColor: '#ffffff',
  scale:      0.6,
  coverage:   0.45,
  speed:      0.008,
}

export function createSkySphereMesh(params = {}) {
  const p = { ...SKY_DEFAULTS, ...params }

  // Live-editable uniforms (Environment Mixer writes .value)
  const zenith   = uniform(new THREE.Color(p.zenith))
  const horizon  = uniform(new THREE.Color(p.horizon))
  const cloudCol = uniform(new THREE.Color(p.cloudColor))
  const scale    = uniform(p.scale)
  const coverage = uniform(p.coverage)
  const speed    = uniform(p.speed)

  // Local position IS the view direction (sphere centered on its origin)
  const dir = normalize(positionLocal)

  // Vertical gradient, darkened below the horizon
  const h        = clamp(dir.y, 0.0, 1.0)
  const gradient = mix(horizon, zenith, pow(h, 0.45))
  const sky      = mix(gradient, horizon.mul(0.35), smoothstep(0.0, 0.25, dir.y.negate()))

  // Cloud-plane projection + wind drift (mirrors the GLSL shader)
  const uv = dir.xz.div(abs(dir.y).add(0.08)).mul(scale)
    .add(time.mul(speed).mul(vec2(1.0, 0.35)))

  // MaterialX fractal noise is signed — remap to ~[0, 1].
  // Perf: 4-octave shape + ONE detail sample per pixel.
  const shape  = mx_fractal_noise_float(vec3(uv, 0.0), 4).mul(0.5).add(0.5)
  const detail = mx_noise_float(vec3(uv.mul(2.7), 0.0)).mul(0.5).add(0.5)
  const d      = shape.mul(0.75).add(detail.mul(0.35))

  const threshold = float(1.0).sub(coverage)
  const cloud = smoothstep(threshold, threshold.add(0.28), d)
    .mul(smoothstep(0.0, 0.12, dir.y))          // fade out at the horizon

  const cloudShade = mix(cloudCol, cloudCol.mul(0.82), smoothstep(0.5, 1.0, d))
  const color      = mix(sky, cloudShade, cloud.mul(0.95))

  const material = new THREE.MeshBasicNodeMaterial({
    side:       THREE.BackSide,
    depthWrite: false,
    fog:        false,
  })
  material.colorNode = color

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(SKY_RADIUS, 48, 24), material)
  // Draw LAST among opaques (depth test on, depth write off): pixels covered
  // by scene geometry are rejected by the depth test — no wasted shading.
  mesh.renderOrder = 999

  // Unified param adapter (same shape as the GL version)
  mesh.userData.sky = {
    get: () => ({
      zenith:     '#' + zenith.value.getHexString(),
      horizon:    '#' + horizon.value.getHexString(),
      cloudColor: '#' + cloudCol.value.getHexString(),
      scale:      scale.value,
      coverage:   coverage.value,
      speed:      speed.value,
    }),
    set: (key, value) => {
      switch (key) {
        case 'zenith':     zenith.value.set(value);   break
        case 'horizon':    horizon.value.set(value);  break
        case 'cloudColor': cloudCol.value.set(value); break
        case 'scale':      scale.value    = value;    break
        case 'coverage':   coverage.value = value;    break
        case 'speed':      speed.value    = value;    break
      }
    },
  }

  return mesh
}
