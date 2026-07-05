/**
 * EditorHelpersSubsystem.js — editor-only viewport visuals.
 *
 * Grid and axes are EDITOR DRAWING, not world content (same as UE:
 * the editor grid isn't an actor in your level). They're added
 * straight to the scene, bypassing the World, so they never appear
 * in the Outliner and can never be selected.
 */

import * as THREE    from 'three'
import { Subsystem } from '../../Engine/Core/Subsystem.js'

export class EditorHelpersSubsystem extends Subsystem {

  async init() {
    const scene = this.engine.world.scene

    this._grid = new THREE.GridHelper(20, 20)
    this._grid.material.polygonOffset       = true
    this._grid.material.polygonOffsetFactor = 1
    this._grid.material.polygonOffsetUnits  = 1

    this._axes = new THREE.AxesHelper(2)

    scene.add(this._grid, this._axes)
  }

  /** Flip the grid offset to whichever side the camera is on (no z-fighting). */
  tick() {
    this._grid.position.y =
      this.engine.camera.position.y >= 0 ? -0.0001 : 0.0001
  }

  shutdown() {
    this._grid?.parent?.remove(this._grid)
    this._axes?.parent?.remove(this._axes)
  }
}
