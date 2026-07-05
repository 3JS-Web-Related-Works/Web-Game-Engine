/**
 * sceneSync.js
 * One-way bridge: SceneManager → Zustand store.
 *
 * Call syncScene() any time the scene graph changes
 * (after add, remove, rename, visibility toggle).
 * React components subscribed to useEditorStore will
 * re-render automatically.
 */

import { sceneManager } from './Engine Core/SceneManager.js'
import useEditorStore   from './UI/store/useEditorStore.js'

/**
 * Snapshot the current scene objects and push to Zustand.
 */
export function syncScene() {
  const objects = sceneManager.getAll().map((obj) => ({
    sceneId: obj.userData._sceneId,
    name:    obj.name || '(unnamed)',
    type:    obj.userData._type ?? inferType(obj),
    visible: obj.visible,
  }))

  useEditorStore.getState().setSceneObjects(objects)
}

/**
 * Infer a display type from the Three.js object if _type isn't set.
 * @param {THREE.Object3D} obj
 */
function inferType(obj) {
  const tag = obj.constructor?.name ?? 'Object3D'
  if (tag === 'Mesh')          return 'mesh'
  if (tag === 'Group')         return 'group'
  if (tag.includes('Light'))  return 'light'
  if (tag.includes('Camera')) return 'camera'
  if (tag.includes('Helper')) return 'helper'
  return 'object'
}
