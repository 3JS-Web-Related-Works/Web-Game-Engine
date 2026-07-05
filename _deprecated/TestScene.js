/**
 * TestScene.js
 * Populates the scene with test objects to verify both
 * WebGL and WebGPU renderers work correctly.
 *
 * Tests covered:
 *  - MeshNormalMaterial        (no lighting needed)
 *  - MeshStandardMaterial      (PBR, needs lights)
 *  - MeshBasicMaterial         (unlit, flat color)
 *  - MeshPhongMaterial         (classic specular)
 *  - Wireframe
 *  - Transparency + opacity
 *  - Point light, directional light, ambient light
 *  - Multiple geometries: box, sphere, cylinder, torus, cone, plane
 *  - Rotation animation via update()
 *
 * Usage (main.js):
 *   import { TestScene } from './Engine Core/TestScene.js'
 *   const testScene = new TestScene(sceneManager)
 *   testScene.build()
 *
 *   // in animate loop:
 *   testScene.update()
 */

import * as THREE from 'three'

export class TestScene {
  /**
   * @param {import('./SceneManager.js').SceneManager} sceneManager
   */
  constructor(sceneManager) {
    this._sm      = sceneManager
    this._animating = []   // { obj, rx, ry } — objects to rotate each frame
  }

  // ─── Build ─────────────────────────────────────────────────────────────

  build() {
    this._addLights()
    this._addFloor()
    this._addObjects()
    console.log('[TestScene] Built — testing both renderers')
  }

  // ─── Lights ────────────────────────────────────────────────────────────

  _addLights() {
    const scene = this._sm.scene

    // Ambient — base fill
    const ambient = new THREE.AmbientLight(0xffffff, 0.4)
    ambient.name = 'AmbientLight'
    scene.add(ambient)

    // Directional — main sun
    const dir = new THREE.DirectionalLight(0xffffff, 1.2)
    dir.position.set(5, 8, 5)
    dir.name = 'DirectionalLight'
    scene.add(dir)

    // Point light — coloured accent
    const point = new THREE.PointLight(0xff6030, 2, 12)
    point.position.set(-3, 3, -3)
    point.name = 'PointLight'
    scene.add(point)

    // Point light helper so it's visible
    const pointHelper = new THREE.PointLightHelper(point, 0.3)
    scene.add(pointHelper)
  }

  // ─── Floor ─────────────────────────────────────────────────────────────

  _addFloor() {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 20),
      new THREE.MeshStandardMaterial({
        color:     0x222222,
        roughness: 0.9,
        metalness: 0.1,
      })
    )
    mesh.name            = 'Floor'
    mesh.userData._type  = 'mesh'
    mesh.rotation.x      = -Math.PI / 2
    mesh.position.y      = -1
    this._sm.addObject(mesh)
  }

  // ─── Objects ───────────────────────────────────────────────────────────

  _addObjects() {
    // ── Row 1: Material variety ──────────────────────────────────────
    //    Z = 0, spread along X

    // 1. MeshNormalMaterial — visualises face normals, no lighting
    this._add({
      name:     'Normal Cube',
      geo:      new THREE.BoxGeometry(1, 1, 1),
      mat:      new THREE.MeshNormalMaterial(),
      position: [-6, 0, 0],
      rotate:   { rx: 0.004, ry: 0.007 },
    })

    // 2. MeshStandardMaterial — PBR
    this._add({
      name:     'PBR Sphere',
      geo:      new THREE.SphereGeometry(0.6, 32, 32),
      mat:      new THREE.MeshStandardMaterial({
        color:     0x4488ff,
        roughness: 0.3,
        metalness: 0.7,
      }),
      position: [-3, 0, 0],
      rotate:   { rx: 0.002, ry: 0.005 },
    })

    // 3. MeshPhongMaterial — classic specular highlight
    this._add({
      name:     'Phong Cylinder',
      geo:      new THREE.CylinderGeometry(0.5, 0.5, 1.2, 32),
      mat:      new THREE.MeshPhongMaterial({
        color:    0xff4444,
        shininess: 120,
        specular:  0xffffff,
      }),
      position: [0, 0, 0],
      rotate:   { rx: 0.003, ry: 0.006 },
    })

    // 4. MeshBasicMaterial — flat unlit color
    this._add({
      name:     'Basic Torus',
      geo:      new THREE.TorusGeometry(0.5, 0.2, 16, 64),
      mat:      new THREE.MeshBasicMaterial({ color: 0x44ff88 }),
      position: [3, 0, 0],
      rotate:   { rx: 0.005, ry: 0.004 },
    })

    // 5. Wireframe
    this._add({
      name:     'Wireframe Cone',
      geo:      new THREE.ConeGeometry(0.6, 1.2, 16),
      mat:      new THREE.MeshBasicMaterial({
        color:     0xffaa00,
        wireframe: true,
      }),
      position: [6, 0, 0],
      rotate:   { rx: 0.006, ry: 0.003 },
    })

    // ── Row 2: Transparency + special ────────────────────────────────
    //    Z = -3

    // 6. Transparent sphere
    this._add({
      name:     'Glass Sphere',
      geo:      new THREE.SphereGeometry(0.6, 32, 32),
      mat:      new THREE.MeshStandardMaterial({
        color:       0xaaddff,
        transparent: true,
        opacity:     0.35,
        roughness:   0.05,
        metalness:   0.1,
      }),
      position: [-4, 0, -3],
      rotate:   { rx: 0.001, ry: 0.004 },
    })

    // 7. High-metalness sphere
    this._add({
      name:     'Metal Sphere',
      geo:      new THREE.SphereGeometry(0.6, 32, 32),
      mat:      new THREE.MeshStandardMaterial({
        color:     0xcccccc,
        roughness: 0.05,
        metalness: 1.0,
      }),
      position: [0, 0, -3],
      rotate:   { rx: 0.002, ry: 0.003 },
    })

    // 8. Emissive torus knot
    this._add({
      name:     'Emissive Knot',
      geo:      new THREE.TorusKnotGeometry(0.5, 0.18, 100, 16),
      mat:      new THREE.MeshStandardMaterial({
        color:         0x220044,
        emissive:      0x9900ff,
        emissiveIntensity: 0.8,
        roughness:     0.4,
        metalness:     0.2,
      }),
      position: [4, 0, -3],
      rotate:   { rx: 0.003, ry: 0.007 },
    })
  }

  // ─── Helper: create + register a mesh ────────────────────────────────

  _add({ name, geo, mat, position, rotate }) {
    const mesh           = new THREE.Mesh(geo, mat)
    mesh.name            = name
    mesh.userData._type  = 'mesh'
    mesh.position.set(...position)

    this._sm.addObject(mesh)

    if (rotate) {
      this._animating.push({ mesh, ...rotate })
    }
  }

  // ─── Update — call every frame ────────────────────────────────────────

  update() {
    for (const { mesh, rx, ry } of this._animating) {
      mesh.rotation.x += rx
      mesh.rotation.y += ry
    }
  }
}
