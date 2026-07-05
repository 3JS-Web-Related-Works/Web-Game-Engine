/**
 * SelectionManager
 * Single source of truth for "what is selected".
 *
 * Both the viewport (raycast click) and the Outliner (list click)
 * route through here. It updates:
 *   - the stencil outline mesh (built in main.js via select() patch)
 *   - the Zustand store (Outliner highlight + Details panel)
 */

import * as THREE from 'three'
import { sceneManager } from './SceneManager.js'
import useEditorStore   from '../UI/store/useEditorStore.js'

export class SelectionManager {
  constructor() {
    /** @type {THREE.Object3D | null} */
    this.selected = null

    this._raycaster = new THREE.Raycaster()
    this._pointer   = new THREE.Vector2()
  }

  // ─── Core select ───────────────────────────────────────────────────────

  /**
   * Select an object (or null to clear).
   * @param {THREE.Object3D | null} object
   */
  select(object) {
    this.selected = object

    // Drive React UI (Outliner highlight + Details panel)
    useEditorStore.getState().setSelectedObject(
      object
        ? {
            sceneId:  object.userData._sceneId ?? null,
            name:     object.name || '(unnamed)',
            type:     object.userData._type ?? object.type,
            position: object.position.toArray(),
            rotation: [object.rotation.x, object.rotation.y, object.rotation.z],
            scale:    object.scale.toArray(),
            visible:  object.visible,
            ref:      object,
          }
        : null
    )
  }

  /** Select by scene id (used by the Outliner). */
  selectById(sceneId) {
    const obj = sceneManager.getObject(sceneId)
    this.select(obj ?? null)
  }

  clear() {
    this.select(null)
  }

  // ─── Raycast from a pointer event ────────────────────────────────────────

  /**
   * @param {PointerEvent | MouseEvent} event
   * @param {HTMLElement} domElement
   * @param {THREE.Camera} camera
   */
  raycastFromEvent(event, domElement, camera) {
    const rect = domElement.getBoundingClientRect()
    this._pointer.x =  ((event.clientX - rect.left) / rect.width)  * 2 - 1
    this._pointer.y = -((event.clientY - rect.top)  / rect.height) * 2 + 1

    this._raycaster.setFromCamera(this._pointer, camera)

    // Only test registered scene objects (skip helpers)
    const selectable = sceneManager.getAll()
    const intersects = this._raycaster.intersectObjects(selectable, true)

    if (intersects.length === 0) {
      this.clear()
      return null
    }

    // Walk up to the registered root object (hit may be a child mesh)
    let obj = intersects[0].object
    while (obj && obj.userData._sceneId === undefined && obj.parent) {
      obj = obj.parent
    }

    this.select(obj)
    return obj
  }
}

// Singleton
export const selectionManager = new SelectionManager()
