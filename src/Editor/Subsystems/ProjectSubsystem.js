/**
 * ProjectSubsystem.js — project lifecycle: new / save / load.
 *
 * Serialises the World + AssetSubsystem into one JSON file
 * (browser download) and restores from it. Emits 'project:changed'
 * for the TopBar title and 'project:reset' so the UI can clear
 * imported-asset lists and selection.
 */

import { Subsystem } from '../../Engine/Core/Subsystem.js'
import { events }    from '../../Engine/Core/EventBus.js'

export class ProjectSubsystem extends Subsystem {

  async init() {
    this.name    = 'Untitled Project'
    this.isDirty = false

    // Any world change marks the project dirty.
    this._unsub = events.on('world:changed', () => this.markDirty())

    this._notify()
  }

  // ─── New ───────────────────────────────────────────────────────────────

  newProject() {
    events.emit('project:reset', {})
    this.engine.getSubsystem('selection')?.clear()
    this.engine.world.clear()
    this.engine.getSubsystem('assets').disposeAll()
    this.engine.getSubsystem('assets').fromJSON([])

    this.name    = 'Untitled Project'
    this.isDirty = false
    this._notify()
    console.log('[Project] New project created')
  }

  // ─── Save ──────────────────────────────────────────────────────────────

  save() {
    const data = {
      version:     1,
      projectName: this.name,
      savedAt:     new Date().toISOString(),
      assets:      this.engine.getSubsystem('assets').toJSON(),
      scene:       this.engine.world.toJSON(),
    }

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href     = url
    a.download = `${this.name}.project.json`
    a.click()
    URL.revokeObjectURL(url)

    this.isDirty = false
    this._notify()
    console.log(`[Project] Saved "${this.name}"`)
  }

  // ─── Load ──────────────────────────────────────────────────────────────

  async load(file) {
    let data
    try {
      data = JSON.parse(await file.text())
    } catch {
      console.error(`[Project] "${file.name}" is not valid JSON`)
      throw new Error('Invalid project file')
    }
    if (!data.version) {
      console.error('[Project] Unrecognised project file format')
      throw new Error('Unrecognised project file format')
    }

    events.emit('project:reset', {})
    this.engine.getSubsystem('selection')?.clear()

    const assets = this.engine.getSubsystem('assets')
    assets.fromJSON(data.assets ?? [])
    await this.engine.world.fromJSON(data.scene, assets)

    this.name    = data.projectName ?? 'Untitled Project'
    this.isDirty = false
    this._notify()
    console.log(`[Project] Loaded "${this.name}" — ${data.scene?.actors?.length ?? 0} actors`)
  }

  // ─── Dirty tracking ────────────────────────────────────────────────────

  markDirty() {
    if (this.isDirty) return
    this.isDirty = true
    this._notify()
  }

  _notify() {
    events.emit('project:changed', { name: this.name, isDirty: this.isDirty })
  }

  shutdown() {
    this._unsub?.()
  }
}
