/**
 * TestLevel.js — spawns test content into the world.
 *
 * Note the UE parallel: lights are Actors too, so they appear
 * in the Outliner and serialise with the level.
 */

import * as THREE from 'three'

export function buildTestLevel(engine) {
  const world = engine.world
  const spin  = []   // { object3D, rx, ry }

  // ─── Lights (as actors) ──────────────────────────────────────────────
  world.spawnActor(new THREE.AmbientLight(0xffffff, 0.4),
    { name: 'AmbientLight', type: 'light' })

  const dir = new THREE.DirectionalLight(0xffffff, 1.2)
  dir.position.set(5, 8, 5)
  world.spawnActor(dir, { name: 'DirectionalLight', type: 'light' })

  const point = new THREE.PointLight(0xff6030, 2, 12)
  point.position.set(-3, 3, -3)
  world.spawnActor(point, { name: 'PointLight', type: 'light' })

  // ─── Floor ───────────────────────────────────────────────────────────
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20),
    new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.9 })
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -1
  world.spawnActor(floor, { name: 'Floor', type: 'mesh' })

  // ─── Material test row (Z = 0) ───────────────────────────────────────
  const add = (name, geo, mat, pos, rot) => {
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.set(...pos)
    world.spawnActor(mesh, { name, type: 'mesh' })
    if (rot) spin.push({ object3D: mesh, ...rot })
  }

  add('Normal Cube',
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshNormalMaterial(),
    [-6, 0, 0], { rx: 0.004, ry: 0.007 })

  add('PBR Sphere',
    new THREE.SphereGeometry(0.6, 32, 32),
    new THREE.MeshStandardMaterial({ color: 0x4488ff, roughness: 0.3, metalness: 0.7 }),
    [-3, 0, 0], { rx: 0.002, ry: 0.005 })

  add('Phong Cylinder',
    new THREE.CylinderGeometry(0.5, 0.5, 1.2, 32),
    new THREE.MeshPhongMaterial({ color: 0xff4444, shininess: 120 }),
    [0, 0, 0], { rx: 0.003, ry: 0.006 })

  add('Basic Torus',
    new THREE.TorusGeometry(0.5, 0.2, 16, 64),
    new THREE.MeshBasicMaterial({ color: 0x44ff88 }),
    [3, 0, 0], { rx: 0.005, ry: 0.004 })

  add('Wireframe Cone',
    new THREE.ConeGeometry(0.6, 1.2, 16),
    new THREE.MeshBasicMaterial({ color: 0xffaa00, wireframe: true }),
    [6, 0, 0], { rx: 0.006, ry: 0.003 })

  // ─── Edge-case row (Z = -3) ──────────────────────────────────────────
  add('Glass Sphere',
    new THREE.SphereGeometry(0.6, 32, 32),
    new THREE.MeshStandardMaterial({ color: 0xaaddff, transparent: true, opacity: 0.35 }),
    [-4, 0, -3], { rx: 0.001, ry: 0.004 })

  add('Metal Sphere',
    new THREE.SphereGeometry(0.6, 32, 32),
    new THREE.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.05, metalness: 1.0 }),
    [0, 0, -3], { rx: 0.002, ry: 0.003 })

  add('Emissive Knot',
    new THREE.TorusKnotGeometry(0.5, 0.18, 100, 16),
    new THREE.MeshStandardMaterial({
      color: 0x220044, emissive: 0x9900ff, emissiveIntensity: 0.8,
    }),
    [4, 0, -3], { rx: 0.003, ry: 0.007 })

  // ─── Animate via the engine tick ─────────────────────────────────────
  engine.onTick(() => {
    for (const { object3D, rx, ry } of spin) {
      object3D.rotation.x += rx
      object3D.rotation.y += ry
    }
  })
}
