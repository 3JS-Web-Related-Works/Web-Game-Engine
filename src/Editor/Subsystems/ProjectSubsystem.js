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
    // Registry replaced wholesale — let the Content Browser resync its list.
    events.emit('assets:changed', { entries: assets.getAll() })
    await this.engine.world.fromJSON(data.scene, assets)

    this.name    = data.projectName ?? 'Untitled Project'
    this.isDirty = false
    this._notify()
    console.log(`[Project] Loaded "${this.name}" — ${data.scene?.actors?.length ?? 0} actors`)
  }

  // ─── Session snapshot — scene survives a renderer-switch reload ────────

  static SESSION_KEY = 'webengine.sceneRestore'

  /** Serialize the whole editing session into sessionStorage, then reload. */
  snapshotToSessionAndReload() {
    const levelSub = this.engine.getSubsystem('level')
    const snapshot = {
      assets:      this.engine.getSubsystem('assets').toJSON(),
      scene:       this.engine.world.toJSON(),
      environment: this.engine.getSubsystem('environment').toJSON(),
      level:       levelSub ? { ...levelSub.currentLevel, isDirty: levelSub.isDirty } : null,
      projectName: this.name,
      isDirty:     this.isDirty,
    }
    sessionStorage.setItem(ProjectSubsystem.SESSION_KEY, JSON.stringify(snapshot))
    console.log('[Project] Scene snapshot saved — reloading for renderer switch')
    window.location.reload()
  }

  /** Restore a pre-reload snapshot if one exists. Returns true if restored. */
  async restoreFromSession() {
    const raw = sessionStorage.getItem(ProjectSubsystem.SESSION_KEY)
    if (!raw) return false
    sessionStorage.removeItem(ProjectSubsystem.SESSION_KEY)

    let snapshot
    try {
      snapshot = JSON.parse(raw)
    } catch {
      console.error('[Project] Corrupt session snapshot — starting fresh')
      return false
    }

    const assets = this.engine.getSubsystem('assets')
    assets.fromJSON(snapshot.assets ?? [])
    events.emit('assets:changed', { entries: assets.getAll() })

    await this.engine.world.fromJSON(snapshot.scene, assets)
    this.engine.getSubsystem('environment').fromJSON(snapshot.environment)

    const levelSub = this.engine.getSubsystem('level')
    if (levelSub && snapshot.level) {
      levelSub.currentLevel = { assetId: snapshot.level.assetId, name: snapshot.level.name }
      levelSub.isDirty      = snapshot.level.isDirty ?? false
      levelSub._notify()
    }

    this.name    = snapshot.projectName ?? 'Untitled Project'
    this.isDirty = snapshot.isDirty ?? false
    this._notify()
    console.log(`[Project] Scene restored after renderer switch — ${snapshot.scene?.actors?.length ?? 0} actors`)
    return true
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
