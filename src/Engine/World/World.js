/**
 * World.js — (UE equivalent: UWorld)
 *
 * Owns the THREE.Scene and every Actor in it.
 * The ONLY way content enters or leaves the scene is through
 * spawnActor / destroyActor — so the World always knows its contents
 * and can serialise them.
 *
 * Emits 'world:changed' on any structural change. The UI bridge
 * listens and refreshes the Outliner — the World never touches React.
 */

import * as THREE from 'three'
import { Actor }  from './Actor.js'
import { events } from '../Core/EventBus.js'

export class World {
  constructor() {
    this.scene = new THREE.Scene()

    /** @type {Map<string, Actor>} */
    this._actors = new Map()
    this._idCounter = 0
  }

  // ─── Spawn / Destroy ───────────────────────────────────────────────────

  /**
   * Place an Object3D in the world as an Actor.
   * @param {THREE.Object3D} object3D
   * @param {{ name?: string, type?: string, assetId?: string }} opts
   * @returns {Actor}
   */
  spawnActor(object3D, opts = {}) {
    const id = `actor_${String(++this._idCounter).padStart(4, '0')}`
    if (opts.name) object3D.name = opts.name

    const actor = new Actor(id, object3D, opts)
    this.scene.add(object3D)
    this._actors.set(id, actor)

    events.emit('world:changed', {})
    return actor
  }

  destroyActor(id) {
    const actor = this._actors.get(id)
    if (!actor) return
    actor.object3D.parent?.remove(actor.object3D)
    this._actors.delete(id)
    events.emit('world:changed', {})
  }

  clear() {
    for (const id of [...this._actors.keys()]) {
      const actor = this._actors.get(id)
      actor.object3D.parent?.remove(actor.object3D)
      this._actors.delete(id)
    }
    this._idCounter = 0
    events.emit('world:changed', {})
  }

  // ─── Queries ───────────────────────────────────────────────────────────

  getActor(id)        { return this._actors.get(id) }
  getAllActors()      { return [...this._actors.values()] }

  /** Object3Ds that raycasting should test (actor roots). */
  raycastTargets()    { return [...this._actors.values()].map((a) => a.object3D) }

  /** Resolve a raycast hit (possibly a deep child mesh) to its Actor. */
  resolveActor(object3D) {
    let o = object3D
    while (o) {
      if (o.userData._actorId) return this._actors.get(o.userData._actorId)
      o = o.parent
    }
    return null
  }

  // ─── Serialisation ─────────────────────────────────────────────────────

  toJSON() {
    return {
      version: 1,
      name:    this.scene.name || 'Untitled Scene',
      actors:  [...this._actors.values()].map((a) => a.toJSON()),
    }
  }

  /**
   * Rebuild the world from JSON.
   * Asset-backed actors are reloaded through the AssetSubsystem;
   * others restore as empty groups (lights/primitives serialisation
   * can be added per-type later).
   * @param {object} data
   * @param {import('../Subsystems/AssetSubsystem.js').AssetSubsystem} assets
   */
  async fromJSON(data, assets) {
    this.clear()
    if (!data?.actors) return

    for (const entry of data.actors) {
      let object3D
      if (entry.assetId && assets) {
        const gltf = await assets.load(entry.assetId)
        object3D = gltf.scene.clone()
      } else {
        object3D = new THREE.Group()
      }

      object3D.name    = entry.name
      object3D.visible = entry.visible ?? true
      const { position, rotation, scale } = entry.transform
      object3D.position.fromArray(position)
      object3D.rotation.set(...rotation)
      object3D.scale.fromArray(scale)

      this.spawnActor(object3D, { type: entry.type, assetId: entry.assetId })
    }
  }
}
