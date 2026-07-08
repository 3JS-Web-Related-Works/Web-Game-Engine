/**
 * SkySphereGL.js — shader skybox for the WebGL renderer.
 *
 * A big inward-facing sphere running the GLSL sky shader
 * (src/shaders/vertex.glsl + fragment.glsl): gradient blue sky with
 * wind-animated FBM clouds. Lazy-imported by the EnvironmentSubsystem
 * so the WebGPU path never pays for it.
 *
 * All look parameters are live uniforms, exposed through the unified
 * `mesh.userData.sky` adapter (same interface as SkySphereGPU) so the
 * Environment Mixer can edit them and levels can serialize them.
 */

import * as THREE     from 'three'
import vertexShader   from '../../shaders/vertex.glsl?raw'
import fragmentShader from '../../shaders/fragment.glsl?raw'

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

  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uTime:          { value: 0 },
      uZenithColor:   { value: new THREE.Color(p.zenith) },
      uHorizonColor:  { value: new THREE.Color(p.horizon) },
      uCloudColor:    { value: new THREE.Color(p.cloudColor) },
      uCloudScale:    { value: p.scale },
      uCloudCoverage: { value: p.coverage },
      uCloudSpeed:    { value: p.speed },
    },
    side:       THREE.BackSide,
    depthWrite: false,
    fog:        false,
  })

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(SKY_RADIUS, 48, 24), material)
  // Draw LAST among opaques (depth test on, depth write off): the depth
  // test rejects sky pixels hidden behind geometry — no wasted shading.
  mesh.renderOrder = 999

  // Self-contained clock — works no matter how the mesh was (re)created.
  mesh.onBeforeRender = () => {
    material.uniforms.uTime.value = performance.now() / 1000
  }

  // Unified param adapter (same shape as the GPU version)
  const u = material.uniforms
  mesh.userData.sky = {
    get: () => ({
      zenith:     '#' + u.uZenithColor.value.getHexString(),
      horizon:    '#' + u.uHorizonColor.value.getHexString(),
      cloudColor: '#' + u.uCloudColor.value.getHexString(),
      scale:      u.uCloudScale.value,
      coverage:   u.uCloudCoverage.value,
      speed:      u.uCloudSpeed.value,
    }),
    set: (key, value) => {
      switch (key) {
        case 'zenith':     u.uZenithColor.value.set(value);  break
        case 'horizon':    u.uHorizonColor.value.set(value); break
        case 'cloudColor': u.uCloudColor.value.set(value);   break
        case 'scale':      u.uCloudScale.value    = value;   break
        case 'coverage':   u.uCloudCoverage.value = value;   break
        case 'speed':      u.uCloudSpeed.value    = value;   break
      }
    },
  }

  return mesh
}
