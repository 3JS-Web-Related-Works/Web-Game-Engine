/**
 * AssetRegistry.js
 * Central catalog of all known assets in the project.
 * Does NOT load anything — only tracks metadata.
 */

export const AssetType = {
  MESH:     'mesh',
  TEXTURE:  'texture',
  MATERIAL: 'material',
  HDRI:     'hdri',
  AUDIO:    'audio',
}

export class AssetRegistry {
  constructor() {
    /** @type {Map<string, AssetEntry>} */
    this._assets = new Map()
    this._idCounter = 0
  }

  // ─── Register ─────────────────────────────────────────────────────────────

  register({ name, type, path, tags = [] }) {
    const id = `asset_${String(++this._idCounter).padStart(4, '0')}`
    const entry = { id, name, type, path, tags, size: null, lastModified: Date.now() }
    this._assets.set(id, entry)
    console.log(`[AssetRegistry] Registered ${type}: "${name}" → ${id}`)
    return id
  }

  // ─── Lookup ───────────────────────────────────────────────────────────────

  getById(id)       { return this._assets.get(id) }
  getByType(type)   { return [...this._assets.values()].filter((a) => a.type === type) }
  getByTag(tag)     { return [...this._assets.values()].filter((a) => a.tags.includes(tag)) }
  getAll()          { return [...this._assets.values()] }

  // ─── Mutate ───────────────────────────────────────────────────────────────

  update(id, patch) {
    const entry = this._assets.get(id)
    if (!entry) return console.warn(`[AssetRegistry] Unknown id: ${id}`)
    Object.assign(entry, patch, { lastModified: Date.now() })
  }

  remove(id) {
    if (!this._assets.delete(id))
      console.warn(`[AssetRegistry] Cannot remove unknown id: ${id}`)
  }

  // ─── Serialise ────────────────────────────────────────────────────────────

  toJSON() { return [...this._assets.values()] }

  fromJSON(entries = []) {
    this._assets.clear()
    for (const entry of entries) {
      this._assets.set(entry.id, entry)
      const num = parseInt(entry.id.split('_')[1], 10)
      if (num >= this._idCounter) this._idCounter = num
    }
  }
}

// Singleton
export const assetRegistry = new AssetRegistry()
