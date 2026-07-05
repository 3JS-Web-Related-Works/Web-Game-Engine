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

import { events }     from '../Engine/Core/EventBus.js'
import useEditorStore from './store/useEditorStore.js'

let _editor = null

/** Call once from main.js after the editor engine is created. */
export function initEngineBridge(editor) {
  _editor = editor
  const store = useEditorStore.getState

  // ── Engine → UI ────────────────────────────────────────────────────────

  events.on('world:changed', () => {
    const actors = _editor.world.getAllActors().map((a) => ({
      sceneId: a.id,
      name:    a.name,
      type:    a.type,
      visible: a.visible,
    }))
    store().setSceneObjects(actors)
  })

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
      sceneId: asset.actorId,
    })
  })

  // Initial sync
  events.emit('world:changed', {})
}

// ── UI → Engine actions ───────────────────────────────────────────────────

export const getEditor = () => _editor

export function selectActor(actorId) {
  _editor?.getSubsystem('selection').selectById(actorId)
}

export function clearSelection() {
  _editor?.getSubsystem('selection').clear()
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
