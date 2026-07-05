/**
 * AssetLoader.js
 * Loads assets from disk/network into Three.js objects.
 * Uses a cache so each asset is only loaded once.
 * Tracks reference counts for safe disposal.
 */

import * as THREE        from 'three'
import { GLTFLoader }    from 'three/examples/jsm/loaders/GLTFLoader.js'
import { RGBELoader }    from 'three/examples/jsm/loaders/RGBELoader.js'
import { AssetType, assetRegistry } from './AssetRegistry.js'

export class AssetLoader {
  constructor() {
    this._cache    = new Map()   // assetId → loaded object
    this._refCount = new Map()   // assetId → number
    this._pending  = new Map()   // assetId → Promise

    this._gltfLoader    = new GLTFLoader()
    this._textureLoader = new THREE.TextureLoader()
    this._rgbeLoader    = new RGBELoader()
    this._audioLoader   = new THREE.AudioLoader()
  }

  // ─── Load ─────────────────────────────────────────────────────────────────

  async load(assetId, onProgress) {
    if (this._cache.has(assetId)) {
      this._incRef(assetId)
      return this._cache.get(assetId)
    }
    if (this._pending.has(assetId)) return this._pending.get(assetId)

    const entry = assetRegistry.getById(assetId)
    if (!entry) throw new Error(`[AssetLoader] Unknown asset id: ${assetId}`)

    const promise = this._loadByType(entry, onProgress).then((result) => {
      this._cache.set(assetId, result)
      this._pending.delete(assetId)
      this._incRef(assetId)
      console.log(`[AssetLoader] Loaded "${entry.name}" (${entry.type})`)
      return result
    })

    this._pending.set(assetId, promise)
    return promise
  }

  async loadMany(assetIds, onProgress) {
    let loaded = 0
    return Promise.all(assetIds.map((id) =>
      this.load(id, () => onProgress?.(++loaded, assetIds.length))
    ))
  }

  // ─── Internal loaders ────────────────────────────────────────────────────

  _loadByType(entry, onProgress) {
    const prog = onProgress
      ? (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total) }
      : undefined

    switch (entry.type) {
      case AssetType.MESH:
        return new Promise((res, rej) => this._gltfLoader.load(entry.path, res, prog, rej))
      case AssetType.TEXTURE:
        return new Promise((res, rej) => this._textureLoader.load(entry.path, res, prog, rej))
      case AssetType.HDRI:
        return new Promise((res, rej) => this._rgbeLoader.load(entry.path, res, prog, rej))
      case AssetType.AUDIO:
        return new Promise((res, rej) => this._audioLoader.load(entry.path, res, prog, rej))
      default:
        return Promise.reject(new Error(`[AssetLoader] Unsupported type: ${entry.type}`))
    }
  }

  // ─── Reference counting ───────────────────────────────────────────────────

  _incRef(id) {
    this._refCount.set(id, (this._refCount.get(id) ?? 0) + 1)
  }

  release(assetId) {
    const count = (this._refCount.get(assetId) ?? 0) - 1
    if (count <= 0) this._disposeAsset(assetId)
    else this._refCount.set(assetId, count)
  }

  _disposeAsset(assetId) {
    const asset = this._cache.get(assetId)
    if (!asset) return
    if (asset.dispose) asset.dispose()
    if (asset.scene) asset.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose()
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material]
        mats.forEach((m) => m.dispose())
      }
    })
    this._cache.delete(assetId)
    this._refCount.delete(assetId)
    console.log(`[AssetLoader] Disposed: ${assetId}`)
  }

  // ─── Helpers ─────────────────────────────────────────────────────────────

  isLoaded(id)   { return this._cache.has(id) }
  isPending(id)  { return this._pending.has(id) }
  getCached(id)  { return this._cache.get(id) }
  disposeAll()   { [...this._cache.keys()].forEach((id) => this._disposeAsset(id)) }
}

// Singleton
export const assetLoader = new AssetLoader()
