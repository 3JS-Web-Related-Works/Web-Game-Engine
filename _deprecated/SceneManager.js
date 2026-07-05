/**
 * SceneManager
 * Owns the Three.js scene graph.
 * Serialises / deserialises scene data to/from JSON.
 * Bridges asset references (by id) ↔ live Three.js objects.
 */

import * as THREE from 'three'
import { assetRegistry } from './Asset/AssetRegistry.js'
import { assetLoader }   from './Asset/AssetLoader.js'

// ─── Scene Object Schema ──────────────────────────────────────────────────
//
//  {
//    id:        'obj_001',
//    name:      'Cube',
//    type:      'mesh' | 'light' | 'camera' | 'group' | 'helper',
//    assetId:   'asset_001',   // null for primitives / lights
//    parent:    'obj_000',     // null = scene root
//    transform: {
//      position: [x, y, z],
//      rotation: [x, y, z],   // Euler radians
//      scale:    [x, y, z],
//    },
//    visible:   true,
//    userData:  {},            // arbitrary extra data
//  }
//
// ─────────────────────────────────────────────────────────────────────────

export class SceneManager {
  constructor() {
    this.scene = new THREE.Scene()

    /** @type {Map<string, THREE.Object3D>} sceneObjectId → Three.js object */
    this._objects = new Map()

    this._idCounter = 0
  }

  // ─── Scene setup ─────────────────────────────────────────────────────────

  init() {
    // Default helpers — not serialised, always added fresh
    const grid = new THREE.GridHelper(10, 10)
    grid.position.y = -0.0001
    grid.material.polygonOffset      = true
    grid.material.polygonOffsetFactor = 1
    grid.material.polygonOffsetUnits  = 1

    const axes = new THREE.AxesHelper(2)

    this.scene.add(grid, axes)
    return this
  }

  // ─── Add objects ─────────────────────────────────────────────────────────

  /**
   * Add a raw Three.js object directly (e.g. during scene load).
   * @param {THREE.Object3D} object
   * @param {string} [parentId]
   * @returns {string} generated scene object id
   */
  addObject(object, parentId = null) {
    const id = `obj_${String(++this._idCounter).padStart(4, '0')}`
    object.userData._sceneId = id

    const parent = parentId
      ? this._objects.get(parentId) ?? this.scene
      : this.scene

    parent.add(object)
    this._objects.set(id, object)
    return id
  }

  /**
   * Load an asset from the registry and add it to the scene.
   * @param {string} assetId
   * @param {{ position?, rotation?, scale?, name? }} [opts]
   * @returns {Promise<string>} scene object id
   */
  async addAsset(assetId, opts = {}) {
    const gltf = await assetLoader.load(assetId)
    const root = gltf.scene.clone()

    const entry = assetRegistry.getById(assetId)
    root.name = opts.name ?? entry?.name ?? 'Object'

    if (opts.position) root.position.fromArray(opts.position)
    if (opts.rotation) root.rotation.fromArray(opts.rotation)
    if (opts.scale)    root.scale.fromArray(opts.scale)

    return this.addObject(root)
  }

  // ─── Remove ───────────────────────────────────────────────────────────────

  removeObject(sceneId) {
    const obj = this._objects.get(sceneId)
    if (!obj) return console.warn(`[SceneManager] Unknown scene id: ${sceneId}`)
    obj.parent?.remove(obj)
    this._objects.delete(sceneId)

    // Release asset ref if applicable
    if (obj.userData._assetId) assetLoader.release(obj.userData._assetId)
  }

  // ─── Lookup ───────────────────────────────────────────────────────────────

  getObject(sceneId) { return this._objects.get(sceneId) }

  getAll() { return [...this._objects.values()] }

  // ─── Serialise ────────────────────────────────────────────────────────────

  toJSON() {
    const objects = []

    this._objects.forEach((obj, id) => {
      objects.push({
        id,
        name:     obj.name,
        type:     obj.userData._type ?? 'object',
        assetId:  obj.userData._assetId ?? null,
        parent:   obj.parent?.userData._sceneId ?? null,
        visible:  obj.visible,
        transform: {
          position: obj.position.toArray(),
          rotation: [obj.rotation.x, obj.rotation.y, obj.rotation.z],
          scale:    obj.scale.toArray(),
        },
        userData: { ...obj.userData },
      })
    })

    return {
      version:  1,
      name:     this.scene.name || 'Untitled Scene',
      background: this.scene.background instanceof THREE.Color
        ? '#' + this.scene.background.getHexString()
        : null,
      objects,
    }
  }

  // ─── Deserialise ──────────────────────────────────────────────────────────

  async fromJSON(data, onProgress) {
    // Clear current scene objects
    for (const id of [...this._objects.keys()]) this.removeObject(id)

    if (data.background) this.scene.background = new THREE.Color(data.background)

    const total  = data.objects.length
    let   loaded = 0

    for (const entry of data.objects) {
      let obj

      if (entry.assetId) {
        const gltf = await assetLoader.load(entry.assetId)
        obj = gltf.scene.clone()
        obj.userData._assetId = entry.assetId
      } else {
        obj = new THREE.Group()
      }

      obj.name    = entry.name
      obj.visible = entry.visible ?? true
      obj.userData._type    = entry.type
      obj.userData._sceneId = entry.id

      const { position, rotation, scale } = entry.transform
      obj.position.fromArray(position)
      obj.rotation.set(...rotation)
      obj.scale.fromArray(scale)

      Object.assign(obj.userData, entry.userData)

      const parent = entry.parent
        ? this._objects.get(entry.parent) ?? this.scene
        : this.scene

      parent.add(obj)
      this._objects.set(entry.id, obj)

      // Keep id counter in sync
      const num = parseInt(entry.id.split('_')[1], 10)
      if (num >= this._idCounter) this._idCounter = num

      onProgress?.(++loaded, total)
    }

    console.log(`[SceneManager] Loaded scene "${data.name}" — ${total} objects`)
  }

  // ─── Helpers ─────────────────────────────────────────────────────────────

  clear() {
    for (const id of [...this._objects.keys()]) this.removeObject(id)
    assetLoader.disposeAll()
  }
}

// Singleton
export const sceneManager = new SceneManager()
