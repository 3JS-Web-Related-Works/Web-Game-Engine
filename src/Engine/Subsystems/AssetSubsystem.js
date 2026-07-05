/**
 * AssetSubsystem.js — (UE equivalent: AssetRegistry + AssetManager)
 *
 * One subsystem for the whole asset pipeline:
 *   - register()  catalogue an asset (metadata only)
 *   - load()      load + cache the Three.js object, ref-counted
 *   - importGLTF() full import: register → load → spawn actor
 *   - toJSON/fromJSON for project save/load
 */

import * as THREE      from 'three'
import { GLTFLoader }  from 'three/examples/jsm/loaders/GLTFLoader.js'
import { RGBELoader }  from 'three/examples/jsm/loaders/RGBELoader.js'
import { Subsystem }   from '../Core/Subsystem.js'
import { events }      from '../Core/EventBus.js'

export const AssetType = {
  MESH:     'mesh',
  TEXTURE:  'texture',
  MATERIAL: 'material',
  HDRI:     'hdri',
  AUDIO:    'audio',
}

export class AssetSubsystem extends Subsystem {

  async init() {
    this._entries  = new Map()   // assetId → metadata
    this._cache    = new Map()   // assetId → loaded object
    this._refCount = new Map()
    this._pending  = new Map()
    this._idCounter = 0

    this._gltfLoader    = new GLTFLoader()
    this._textureLoader = new THREE.TextureLoader()
    this._rgbeLoader    = new RGBELoader()
    this._audioLoader   = new THREE.AudioLoader()
  }

  // ─── Registry ──────────────────────────────────────────────────────────

  register({ name, type, path, tags = [] }) {
    const id = `asset_${String(++this._idCounter).padStart(4, '0')}`
    this._entries.set(id, { id, name, type, path, tags, lastModified: Date.now() })
    return id
  }

  getById(id)  { return this._entries.get(id) }
  getAll()     { return [...this._entries.values()] }

  // ─── Loading (cached, ref-counted) ─────────────────────────────────────

  async load(assetId) {
    if (this._cache.has(assetId)) {
      this._incRef(assetId)
      return this._cache.get(assetId)
    }
    if (this._pending.has(assetId)) return this._pending.get(assetId)

    const entry = this._entries.get(assetId)
    if (!entry) throw new Error(`[Assets] Unknown asset id: ${assetId}`)

    const promise = this._loadByType(entry).then((result) => {
      this._cache.set(assetId, result)
      this._pending.delete(assetId)
      this._incRef(assetId)
      return result
    })
    this._pending.set(assetId, promise)
    return promise
  }

  _loadByType(entry) {
    const wrap = (loader) =>
      new Promise((res, rej) => loader.load(entry.path, res, undefined, rej))

    switch (entry.type) {
      case AssetType.MESH:    return wrap(this._gltfLoader)
      case AssetType.TEXTURE: return wrap(this._textureLoader)
      case AssetType.HDRI:    return wrap(this._rgbeLoader)
      case AssetType.AUDIO:   return wrap(this._audioLoader)
      default: return Promise.reject(new Error(`[Assets] Unsupported type: ${entry.type}`))
    }
  }

  _incRef(id) { this._refCount.set(id, (this._refCount.get(id) ?? 0) + 1) }

  release(id) {
    const n = (this._refCount.get(id) ?? 0) - 1
    if (n <= 0) this._disposeAsset(id)
    else this._refCount.set(id, n)
  }

  _disposeAsset(id) {
    const asset = this._cache.get(id)
    if (!asset) return
    asset.dispose?.()
    asset.scene?.traverse((o) => {
      o.geometry?.dispose()
      const mats = Array.isArray(o.material) ? o.material : [o.material]
      mats.forEach((m) => m?.dispose())
    })
    this._cache.delete(id)
    this._refCount.delete(id)
  }

  disposeAll() {
    for (const id of [...this._cache.keys()]) this._disposeAsset(id)
  }

  // ─── GLTF import pipeline ──────────────────────────────────────────────

  /**
   * Import a local .gltf/.glb File: register → load → spawn into world.
   * @param {File} file
   */
  async importGLTF(file) {
    const url  = URL.createObjectURL(file)
    const name = file.name.replace(/\.(gltf|glb)$/i, '')
    console.log(`[Assets] Importing "${file.name}" (${(file.size / 1024).toFixed(1)} KB)`)

    const assetId = this.register({ name, type: AssetType.MESH, path: url, tags: ['imported'] })
    const gltf    = await this.load(assetId)

    const actor = this.engine.world.spawnActor(gltf.scene, {
      name, type: 'mesh', assetId,
    })

    events.emit('asset:imported', {
      id: assetId,
      name,
      type: 'mesh',
      ext: file.name.split('.').pop().toLowerCase(),
      assetId,
      actorId: actor.id,
    })

    console.log(`[Assets] "${name}" spawned (${assetId} → ${actor.id})`)
    return { assetId, actorId: actor.id, name }
  }

  // ─── Serialisation ─────────────────────────────────────────────────────

  toJSON()            { return [...this._entries.values()] }

  fromJSON(entries = []) {
    this._entries.clear()
    for (const e of entries) {
      this._entries.set(e.id, e)
      const n = parseInt(e.id.split('_')[1], 10)
      if (n >= this._idCounter) this._idCounter = n
    }
  }
}
