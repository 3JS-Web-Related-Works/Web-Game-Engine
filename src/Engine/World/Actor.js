/**
 * Actor.js — (UE equivalent: AActor)
 *
 * A typed, identified wrapper around a THREE.Object3D.
 * Everything placed in the World is an Actor — meshes, lights,
 * imported GLTF roots. Editor helpers (grid, axes) are NOT actors.
 *
 * The raw Object3D stays accessible via actor.object3D — the
 * Details panel mutates its transform directly for live editing.
 */

export class Actor {
  /**
   * @param {string} id            — world-assigned id, e.g. 'actor_0001'
   * @param {THREE.Object3D} object3D
   * @param {{ type?: string, assetId?: string }} opts
   */
  constructor(id, object3D, { type = 'mesh', assetId = null } = {}) {
    this.id       = id
    this.object3D = object3D
    this.type     = type
    this.assetId  = assetId

    // Back-reference so raycast hits can resolve to the Actor
    object3D.userData._actorId = id
  }

  get name()    { return this.object3D.name || '(unnamed)' }
  set name(v)   { this.object3D.name = v }

  get visible()  { return this.object3D.visible }
  set visible(v) { this.object3D.visible = v }

  // ─── Serialisation ─────────────────────────────────────────────────────

  toJSON() {
    const o = this.object3D
    return {
      id:      this.id,
      name:    this.name,
      type:    this.type,
      assetId: this.assetId,
      visible: this.visible,
      transform: {
        position: o.position.toArray(),
        rotation: [o.rotation.x, o.rotation.y, o.rotation.z],
        scale:    o.scale.toArray(),
      },
    }
  }
}
