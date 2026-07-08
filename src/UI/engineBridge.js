/**
 * engineBridge.js — the ONLY file where UI and Engine meet.
 *
 *   Engine → UI:  EventBus events are translated into Zustand updates.
 *   UI → Engine:  components call the action functions below; they
 *                 forward into editor subsystems.
 *
 * React components NEVER import engine modules directly, and engine
 * modules NEVER import the store. (UE parallel: Slate talks to the
 * editor through UEditorEngine APIs and delegates, not by reaching
 * into engine internals.)
 */

import * as THREE     from 'three'
import { events }     from '../Engine/Core/EventBus.js'
import useEditorStore from './store/useEditorStore.js'

let _editor = null

/** Call once from main.js after the editor engine is created. */
export function initEngineBridge(editor) {
  _editor = editor
  const store = useEditorStore.getState

  // ── Engine → UI ────────────────────────────────────────────────────────

  const syncWorld = () => {
    const actors = _editor.world.getAllActors().map((a) => ({
      sceneId: a.id,
      name:    a.name,
      type:    a.type,
      visible: a.visible,
    }))
    store().setSceneObjects(actors)
  }
  events.on('world:changed', syncWorld)

  events.on('selection:changed', ({ actor }) => {
    store().setSelectedObject(
      actor
        ? {
            sceneId:  actor.id,
            name:     actor.name,
            type:     actor.type,
            position: actor.object3D.position.toArray(),
            rotation: [
              actor.object3D.rotation.x,
              actor.object3D.rotation.y,
              actor.object3D.rotation.z,
            ],
            scale:    actor.object3D.scale.toArray(),
            visible:  actor.visible,
            ref:      actor.object3D,   // Details panel mutates this live
          }
        : null
    )
  })

  // Live transform edit from the gizmo → refresh the selected snapshot so
  // the Details panel's number fields track the drag in real time.
  events.on('actor:transformed', ({ actor }) => {
    const current = store().selectedObject
    if (!current || current.sceneId !== actor.id) return
    store().setSelectedObject({
      ...current,
      position: actor.object3D.position.toArray(),
      rotation: [
        actor.object3D.rotation.x,
        actor.object3D.rotation.y,
        actor.object3D.rotation.z,
      ],
      scale: actor.object3D.scale.toArray(),
    })
  })

  events.on('log:entry', ({ level, message }) => {
    store().addLog(level, message)
  })

  events.on('project:changed', ({ name, isDirty }) => {
    store().setProjectMeta({ name, isDirty })
  })

  events.on('project:reset', () => {
    store().setImportedAssets([])
    store().setSelectedObject(null)
  })

  events.on('asset:imported', (asset) => {
    store().addImportedAsset({
      id:      asset.assetId,
      name:    asset.name,
      type:    asset.type,
      ext:     asset.ext,
      assetId: asset.assetId,
    })
  })

  // Registry replaced wholesale (project load) — rebuild the browser list.
  // ext is cosmetic on the tile; blob: paths carry no real extension.
  const EXT_BY_TYPE = { level: 'level', mesh: 'glb', texture: 'png', hdri: 'hdr', audio: 'mp3', material: 'mat' }
  events.on('assets:changed', ({ entries }) => {
    store().setImportedAssets(entries.map((e) => ({
      id:      e.id,
      name:    e.name,
      type:    e.type,
      ext:     EXT_BY_TYPE[e.type] ?? '',
      assetId: e.id,
    })))
  })

  events.on('level:changed', ({ name, assetId, isDirty }) => {
    store().setCurrentLevel({ name, assetId, isDirty })
  })

  // Initial sync — direct call, NOT an event: a broadcast here would mark
  // the freshly booted (empty) level and project as dirty.
  syncWorld()
}

// ── UI → Engine actions ───────────────────────────────────────────────────

export const getEditor = () => _editor

export function selectActor(actorId) {
  _editor?.getSubsystem('selection').selectById(actorId)
}

export function clearSelection() {
  _editor?.getSubsystem('selection').clear()
}

/** Remove an actor from the world (Outliner X button). */
export function deleteActor(actorId) {
  if (!_editor) return
  const selection = _editor.getSubsystem('selection')
  if (selection.selected?.id === actorId) selection.clear()   // detach gizmo/outline first
  _editor.world.destroyActor(actorId)
}

/** Remove whatever is currently selected (Delete key). */
export function deleteSelectedActor() {
  const selected = _editor?.getSubsystem('selection').selected
  if (selected) deleteActor(selected.id)
}

// ── Transform gizmo ─────────────────────────────────────────────────────────

/** @param {'select'|'translate'|'rotate'|'scale'} mode */
export function setGizmoMode(mode) {
  _editor?.getSubsystem('gizmo').setMode(mode)
}

/** @param {'world'|'local'} space */
export function setGizmoSpace(space) {
  _editor?.getSubsystem('gizmo').setSpace(space)
}

/** @param {{ enabled: boolean, translate: number, rotate: number, scale: number }} snap */
export function setGizmoSnap(snap) {
  _editor?.getSubsystem('gizmo').setSnap(snap)
}

export function importAssetFile(file) {
  return _editor?.getSubsystem('assets').importGLTF(file)
}

export function saveProject() {
  _editor?.getSubsystem('project').save()
}

export function loadProject(file) {
  return _editor?.getSubsystem('project').load(file)
}

export function newProject() {
  _editor?.getSubsystem('project').newProject()
}

/** Snapshot the scene to sessionStorage and reload (renderer switch). */
export function reloadWithSceneRestore() {
  _editor?.getSubsystem('project').snapshotToSessionAndReload()
}

// ── Levels ──────────────────────────────────────────────────────────────────

export function newLevel() {
  _editor?.getSubsystem('level').newLevel()
}

/** @param {string} [name] — omit to save over the current level */
export function saveLevel(name) {
  return _editor?.getSubsystem('level').saveLevel(name)
}

export function openLevel(assetId) {
  return _editor?.getSubsystem('level').openLevel(assetId)
}

/**
 * Add a light to the world (Environment Mixer "+ Add Light").
 * @param {'AmbientLight'|'DirectionalLight'|'PointLight'|'SpotLight'|'HemisphereLight'} className
 */
export function addLight(className) {
  return _editor?.getSubsystem('environment').createLight(className)
}

/** Add the shader skybox sphere (blue sky + clouds). Singleton per level. */
export function addSkybox() {
  return _editor?.getSubsystem('environment').createSkybox()
}

/** Spawn a mesh asset where the camera is looking (Place Actors click). */
export function placeActor(assetId) {
  return _editor?.getSubsystem('level').placeAtViewCenter(assetId)
}

// ── Sky sphere params (Environment Mixer "Sky Sphere" section) ─────────────

/** Params of the current skybox, or null when no skybox exists. */
export function getSkyParams() {
  const sky = _editor?.world.getAllActors().find((a) => a.type === 'skybox')
  return sky?.object3D.userData.sky?.get() ?? null
}

export function setSkyParam(key, value) {
  const sky = _editor?.world.getAllActors().find((a) => a.type === 'skybox')
  sky?.object3D.userData.sky?.set(key, value)
}

// ── Height fog ──────────────────────────────────────────────────────────────

export function getFog() {
  return _editor?.getSubsystem('environment').getFog() ?? { enabled: false, color: '#aab6c2', density: 0.012 }
}

export function setFog(patch) {
  _editor?.getSubsystem('environment').setFog(patch)
}

// ── Static Mesh Details window ──────────────────────────────────────────────

/**
 * Load a mesh asset and collect UE-style details. `materials[].ref` are the
 * LIVE cached materials — mutating them updates every placed instance
 * (clones share materials), exactly like editing the asset in UE.
 */
export async function getMeshAssetDetails(assetId) {
  if (!_editor) return null
  const assets = _editor.getSubsystem('assets')
  const entry  = assets.getById(assetId)
  if (!entry || entry.type !== 'mesh') return null

  const gltf = await assets.load(assetId)

  let meshCount = 0, vertices = 0, triangles = 0
  const materials = []
  const seen = new Set()

  gltf.scene.traverse((o) => {
    if (!o.isMesh) return
    meshCount++
    const geo = o.geometry
    const pos = geo?.attributes?.position
    if (pos) {
      vertices  += pos.count
      triangles += Math.floor((geo.index ? geo.index.count : pos.count) / 3)
    }
    const mats = Array.isArray(o.material) ? o.material : [o.material]
    for (const m of mats) {
      if (!m || seen.has(m.uuid)) continue
      seen.add(m.uuid)
      materials.push({
        ref:       m,                                   // live — edits hit all instances
        name:      m.name || `Material ${materials.length + 1}`,
        type:      m.type,
        color:     m.color     ? '#' + m.color.getHexString()    : null,
        emissive:  m.emissive  ? '#' + m.emissive.getHexString() : null,
        roughness: typeof m.roughness === 'number' ? m.roughness : null,
        metalness: typeof m.metalness === 'number' ? m.metalness : null,
        wireframe: !!m.wireframe,
      })
    }
  })

  // Bounding box of the source scene
  const box  = new THREE.Box3().setFromObject(gltf.scene)
  const size = box.getSize(new THREE.Vector3())

  return {
    name: entry.name,
    ext:  'glb',
    stats: {
      meshCount, vertices, triangles,
      bounds: [size.x, size.y, size.z].map((n) => +n.toFixed(2)),
    },
    materials,
    // shadow flags read from the first mesh (applied to all on toggle)
    castShadow:    gltf.scene.children.some((c) => c.castShadow),
    receiveShadow: gltf.scene.children.some((c) => c.receiveShadow),
    sceneRef: gltf.scene,   // live — for shadow toggles
  }
}

/** Toggle shadow flags on the cached asset scene AND all placed instances. */
export function setMeshAssetShadow(assetId, { cast, receive }) {
  if (!_editor) return
  const apply = (root) => root.traverse((o) => {
    if (!o.isMesh) return
    if (cast    !== undefined) o.castShadow    = cast
    if (receive !== undefined) o.receiveShadow = receive
  })
  _editor.getSubsystem('assets').load(assetId).then((gltf) => apply(gltf.scene))
  for (const actor of _editor.world.getAllActors()) {
    if (actor.assetId === assetId) apply(actor.object3D)
  }
}

/**
 * Snapshot of all light actors for the Environment Mixer.
 * `ref` is the live THREE light — the window mutates intensity/color
 * on it directly (same live-edit pattern as the Details panel).
 */
export function getLights() {
  if (!_editor) return []
  return _editor.world.getAllActors()
    .filter((a) => a.type === 'light')
    .map((a) => ({
      actorId:   a.id,
      name:      a.name,
      className: a.object3D.type,                    // 'DirectionalLight' etc.
      intensity: a.object3D.intensity ?? 1,
      color:     '#' + (a.object3D.color?.getHexString?.() ?? 'ffffff'),
      ref:       a.object3D,
    }))
}
