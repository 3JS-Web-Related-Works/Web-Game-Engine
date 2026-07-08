/**
 * LevelSubsystem.js — (UE equivalent: level/.umap handling in UnrealEd)
 *
 * A Level is a named, serialized snapshot of the World, stored as an
 * asset (type 'level') in the AssetSubsystem registry — so it shows up
 * in the Content Browser, can be re-opened, and rides along inside the
 * project file like any other asset.
 *
 * Also owns viewport drag & drop: dragging a mesh asset from the
 * Content Browser onto the canvas spawns an instance at the raycast
 * hit point (or on the ground plane if nothing is hit) — UE-style.
 */

import * as THREE    from 'three'
import { Subsystem } from '../../Engine/Core/Subsystem.js'
import { events }    from '../../Engine/Core/EventBus.js'
import { AssetType } from '../../Engine/Subsystems/AssetSubsystem.js'

export const ASSET_DRAG_TYPE = 'application/x-asset-id'

export class LevelSubsystem extends Subsystem {

  async init() {
    this.currentLevel = { assetId: null, name: 'Untitled Level' }
    this.isDirty      = false

    this._raycaster   = new THREE.Raycaster()
    this._pointer     = new THREE.Vector2()
    this._groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)

    // Viewport drop target — the renderer canvas (React-free, engine-side).
    const canvas = this.engine.renderer.domElement
    this._onDragOver = (e) => {
      if (!e.dataTransfer?.types.includes(ASSET_DRAG_TYPE)) return
      e.preventDefault()                     // required to allow drop
      e.dataTransfer.dropEffect = 'copy'
    }
    this._onDrop = (e) => {
      const assetId = e.dataTransfer?.getData(ASSET_DRAG_TYPE)
      if (!assetId) return
      e.preventDefault()
      this._dropAsset(assetId, e.clientX, e.clientY)
    }
    canvas.addEventListener('dragover', this._onDragOver)
    canvas.addEventListener('drop',     this._onDrop)

    // Any world edit marks the CURRENT LEVEL dirty (transition-only —
    // no event spam while a level load spawns dozens of actors).
    this._unsubWorld = events.on('world:changed', () => {
      if (this.isDirty) return
      this.isDirty = true
      this._notify()
    })

    // New project / project load replaces the scene — back to an untitled level.
    this._unsubReset = events.on('project:reset', () => {
      this.currentLevel = { assetId: null, name: 'Untitled Level' }
      this.isDirty      = false
      this._notify()
    })

    this._notify()
  }

  // ─── Level lifecycle ─────────────────────────────────────────────────────

  /**
   * Serialize the World into a level asset. Saves over the current level,
   * or registers a new one (optionally under a new name → "Save As").
   * @param {string} [name] — new level name; omit to save over the current.
   */
  saveLevel(name) {
    const assets = this.engine.getSubsystem('assets')
    const data   = this.engine.world.toJSON()
    // Scene-level environment (fog, …) rides inside the level data.
    data.environment = this.engine.getSubsystem('environment').toJSON()

    const saveAsNew = !this.currentLevel.assetId || (name && name !== this.currentLevel.name)

    if (saveAsNew) {
      const levelName = name || this.currentLevel.name
      data.name = levelName
      const assetId = assets.register({
        name: levelName, type: AssetType.LEVEL, path: null, tags: ['level'], data,
      })
      this.currentLevel = { assetId, name: levelName }

      // Same event the GLTF import path uses — puts the tile in the browser.
      events.emit('asset:imported', {
        id: assetId, name: levelName, type: 'level', ext: 'level', assetId,
      })
      console.log(`[Level] Saved new level "${levelName}" (${assetId})`)
    } else {
      data.name = this.currentLevel.name
      assets.updateEntry(this.currentLevel.assetId, { data })
      console.log(`[Level] Saved "${this.currentLevel.name}" (${this.currentLevel.assetId})`)
    }

    this.isDirty = false
    this._notify()
    return this.currentLevel
  }

  /** Rebuild the World from a level asset. */
  async openLevel(assetId) {
    const assets = this.engine.getSubsystem('assets')
    const entry  = assets.getById(assetId)
    if (!entry || entry.type !== AssetType.LEVEL) {
      console.error(`[Level] Not a level asset: ${assetId}`)
      return
    }

    this.engine.getSubsystem('selection')?.clear()
    await this.engine.world.fromJSON(entry.data, assets)
    this.engine.getSubsystem('environment').fromJSON(entry.data.environment)

    this.currentLevel = { assetId, name: entry.name }
    // The load itself fired world:changed — freshly opened is NOT dirty.
    this.isDirty = false
    this._notify()
    console.log(`[Level] Opened "${entry.name}" — ${entry.data?.actors?.length ?? 0} actors`)
  }

  /** Empty world, untitled level. Registered assets are kept. */
  newLevel() {
    this.engine.getSubsystem('selection')?.clear()
    this.engine.world.clear()
    this.engine.getSubsystem('environment').fromJSON(null)   // fog off

    this.currentLevel = { assetId: null, name: 'Untitled Level' }
    this.isDirty      = false
    this._notify()
    console.log('[Level] New level')
  }

  /**
   * Spawn a mesh asset at the point the camera is looking at
   * (Place Actors window click — same raycast as viewport drag-drop).
   */
  async placeAtViewCenter(assetId) {
    const rect  = this.engine.renderer.domElement.getBoundingClientRect()
    const point = this._raycastDropPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
    const actor = await this.engine.getSubsystem('assets').spawnFromAsset(assetId, point)
    this.engine.getSubsystem('selection')?.select(actor)
    return actor
  }

  _notify() {
    events.emit('level:changed', { ...this.currentLevel, isDirty: this.isDirty })
  }

  // ─── Viewport drop → raycast placement ───────────────────────────────────

  async _dropAsset(assetId, clientX, clientY) {
    const point = this._raycastDropPoint(clientX, clientY)
    try {
      const actor = await this.engine.getSubsystem('assets').spawnFromAsset(assetId, point)
      this.engine.getSubsystem('selection')?.select(actor)
    } catch (err) {
      console.error(`[Level] Drop failed: ${err.message}`)
    }
  }

  /** Hit point on world geometry, else on the ground plane, else origin. */
  _raycastDropPoint(clientX, clientY) {
    const rect = this.engine.renderer.domElement.getBoundingClientRect()
    this._pointer.x =  ((clientX - rect.left) / rect.width)  * 2 - 1
    this._pointer.y = -((clientY - rect.top)  / rect.height) * 2 + 1
    this._raycaster.setFromCamera(this._pointer, this.engine.camera)

    const hits = this._raycaster.intersectObjects(
      this.engine.world.raycastTargets(), true
    )
    if (hits.length > 0) return hits[0].point.clone()

    const onPlane = new THREE.Vector3()
    if (this._raycaster.ray.intersectPlane(this._groundPlane, onPlane)) return onPlane

    return new THREE.Vector3(0, 0, 0)
  }

  shutdown() {
    this._unsubWorld?.()
    this._unsubReset?.()
    const canvas = this.engine.renderer.domElement
    canvas.removeEventListener('dragover', this._onDragOver)
    canvas.removeEventListener('drop',     this._onDrop)
  }
}
