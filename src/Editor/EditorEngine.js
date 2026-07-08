/**
 * EditorEngine.js — (UE equivalent: UEditorEngine in the UnrealEd module)
 *
 * Extends the runtime Engine with editor-only capability:
 * orbit controls, FPS readout, viewport helpers, selection,
 * outline, and project save/load.
 *
 * Ship a runtime build? Use Engine. Build the editor? Use this.
 */

import { OrbitControls } from 'three/examples/jsm/Addons.js'

import { Engine }                  from '../Engine/Core/Engine.js'
import { FPS }                     from '../Debug/FPS.js'
import { EditorHelpersSubsystem }  from './Subsystems/EditorHelpersSubsystem.js'
import { SelectionSubsystem }      from './Subsystems/SelectionSubsystem.js'
import { OutlineSubsystem }        from './Subsystems/OutlineSubsystem.js'
import { GizmoSubsystem }          from './Subsystems/GizmoSubsystem.js'
import { ProjectSubsystem }        from './Subsystems/ProjectSubsystem.js'
import { LevelSubsystem }          from './Subsystems/LevelSubsystem.js'

export class EditorEngine extends Engine {

  _registerSubsystems(options) {
    super._registerSubsystems(options)            // log, renderer, assets, input
    this.addSubsystem('helpers',   new EditorHelpersSubsystem(this))
    this.addSubsystem('selection', new SelectionSubsystem(this))
    this.addSubsystem('outline',   new OutlineSubsystem(this))
    this.addSubsystem('gizmo',     new GizmoSubsystem(this))
    this.addSubsystem('project',   new ProjectSubsystem(this))
    this.addSubsystem('level',     new LevelSubsystem(this))
  }

  async _init(options) {
    await super._init(options)

    // Editor viewport navigation + debug overlay
    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.fps      = new FPS()

    window.__editor = this   // console debugging
  }

  update(dt) {
    super.update(dt)         // ticks all subsystems
    this.controls.update()
    this.fps.update()
  }
}
