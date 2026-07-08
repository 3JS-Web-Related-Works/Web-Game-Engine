/**
 * Presets.js — built-in primitive mesh assets (UE: basic shapes in
 * Place Actors). The GLBs live in src/assets/Presets; Vite turns the
 * imports into served URLs, so unlike disk-imported files these assets
 * survive page reloads and renderer switches.
 *
 * Registered at boot. Idempotent: a session restore may already carry
 * the preset entries, in which case registration is skipped.
 */

import { events }     from '../Engine/Core/EventBus.js'
import cubeUrl        from '../assets/Presets/Cube.glb?url'
import sphereUrl      from '../assets/Presets/sphere.glb?url'
import planeUrl       from '../assets/Presets/plane.glb?url'
import cylinderUrl    from '../assets/Presets/cylinder.glb?url'
import coneUrl        from '../assets/Presets/Cone.glb?url'
import torusUrl       from '../assets/Presets/Torus.glb?url'

export const PRESETS = [
  { name: 'Cube',     url: cubeUrl },
  { name: 'Sphere',   url: sphereUrl },
  { name: 'Plane',    url: planeUrl },
  { name: 'Cylinder', url: cylinderUrl },
  { name: 'Cone',     url: coneUrl },
  { name: 'Torus',    url: torusUrl },
]

/** @param {import('../Engine/Core/Engine.js').Engine} engine */
export function registerPresets(engine) {
  const assets = engine.getSubsystem('assets')

  for (const preset of PRESETS) {
    const exists = assets.getAll().some(
      (e) => e.tags?.includes('preset') && e.name === preset.name
    )
    if (exists) continue

    const assetId = assets.register({
      name: preset.name,
      type: 'mesh',
      path: preset.url,
      tags: ['preset'],
    })

    // Same event as GLTF import — puts the tile in the Content Browser.
    events.emit('asset:imported', {
      id: assetId, name: preset.name, type: 'mesh', ext: 'glb', assetId,
    })
  }

  console.log(`[Presets] ${PRESETS.length} primitive assets available`)
}
