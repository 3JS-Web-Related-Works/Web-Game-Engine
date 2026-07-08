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

    /**
     * Type-specific actor rebuilders for fromJSON (e.g. the skybox needs
     * a renderer-specific material the World can't know about).
     * @type {Map<string, (entry: object) => THREE.Object3D | Promise<THREE.Object3D>>}
     */
    this._builders = new Map()
  }

  /** Register how to rebuild actors of a given type on level load. */
  registerBuilder(type, fn) {
    this._builders.set(type, fn)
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

  /**
   * Object3Ds that raycasting should test (actor roots).
   * The skybox surrounds the camera — including it would swallow every
   * click (deselect) and every drag-drop placement, so it's skipped.
   */
  raycastTargets() {
    return [...this._actors.values()]
      .filter((a) => a.type !== 'skybox')
      .map((a) => a.object3D)
  }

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
   * Asset-backed actors reload through the AssetSubsystem; lights are
   * reconstructed from their serialized params; anything else restores
   * as an empty group (primitive serialisation can be added per-type later).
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
      } else if (entry.light) {
        object3D = this._buildLight(entry.light)
      } else if (this._builders.has(entry.type)) {
        object3D = await this._builders.get(entry.type)(entry)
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

  /** Reconstruct a THREE light from serialized params (see Actor.toJSON). */
  _buildLight(p) {
    let light
    switch (p.className) {
      case 'AmbientLight':
        light = new THREE.AmbientLight(p.color, p.intensity)
        break
      case 'DirectionalLight':
        light = new THREE.DirectionalLight(p.color, p.intensity)
        break
      case 'PointLight':
        light = new THREE.PointLight(p.color, p.intensity, p.distance ?? 0, p.decay ?? 2)
        break
      case 'SpotLight':
        light = new THREE.SpotLight(
          p.color, p.intensity, p.distance ?? 0,
          p.angle ?? Math.PI / 3, p.penumbra ?? 0, p.decay ?? 2
        )
        break
      case 'HemisphereLight':
        light = new THREE.HemisphereLight(p.color, p.groundColor, p.intensity)
        break
      default:
        console.warn(`[World] Unknown light class "${p.className}" — restoring as group`)
        return new THREE.Group()
    }
    return light
  }
}
