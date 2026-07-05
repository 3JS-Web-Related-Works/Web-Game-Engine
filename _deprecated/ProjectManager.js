/**
 * ProjectManager.js
 * Owns the concept of a "project" — name, dirty state,
 * save/load, and new project reset.
 *
 * Usage:
 *   import { projectManager } from './ProjectManager.js'
 *
 *   projectManager.save()
 *   await projectManager.load(file)
 *   projectManager.newProject()
 */

import { assetRegistry } from './Asset/AssetRegistry.js'
import { sceneManager }  from './SceneManager.js'
import { syncScene }     from './sceneSync.js'
import { log }           from './EngineLogger.js'
import useEditorStore    from '../UI/store/useEditorStore.js'

class ProjectManager {
  constructor() {
    /** Current project name */
    this.name = 'Untitled Project'

    /** True when there are unsaved changes */
    this.isDirty = false

    /** @type {string[]} recently opened project names */
    this.recentFiles = JSON.parse(localStorage.getItem('recentFiles') ?? '[]')

    /** Project-level settings */
    this.settings = {
      units:    'meters',
      gridSize: 10,
      gridDivisions: 10,
    }
  }

  // ─── New ─────────────────────────────────────────────────────────────────

  newProject() {
    sceneManager.clear()
    assetRegistry.fromJSON([])
    useEditorStore.getState().setSceneObjects([])
    useEditorStore.getState().setSelectedObject(null)
    useEditorStore.getState().setImportedAssets?.([])

    this.name    = 'Untitled Project'
    this.isDirty = false

    syncScene()
    this._notifyDirty()
    log('info', '[Project] New project created')
  }

  // ─── Save ─────────────────────────────────────────────────────────────────

  save() {
    const data = this._serialize()
    const json = JSON.stringify(data, null, 2)
    const blob = new Blob([json], { type: 'application/json' })
    const url  = URL.createObjectURL(blob)

    const a    = document.createElement('a')
    a.href     = url
    a.download = `${this.name}.project.json`
    a.click()
    URL.revokeObjectURL(url)

    this.isDirty = false
    this._notifyDirty()
    this._pushRecentFile(this.name)

    log('info', `[Project] Saved "${this.name}"`)
  }

  // ─── Load ─────────────────────────────────────────────────────────────────

  async load(file) {
    let data
    try {
      const text = await file.text()
      data = JSON.parse(text)
    } catch {
      log('error', `[Project] Failed to parse "${file.name}" — invalid JSON`)
      throw new Error('Invalid project file')
    }

    if (!data.version) {
      log('error', '[Project] Missing version field — unrecognised file format')
      throw new Error('Unrecognised project file format')
    }

    // Restore registry then scene (scene references registry)
    assetRegistry.fromJSON(data.assets ?? [])
    await sceneManager.fromJSON(data.scene ?? {})

    this.name     = data.projectName ?? 'Untitled Project'
    this.settings = { ...this.settings, ...(data.settings ?? {}) }
    this.isDirty  = false

    syncScene()
    this._notifyDirty()
    this._pushRecentFile(this.name)

    log('info', `[Project] Loaded "${this.name}" — ${data.scene?.objects?.length ?? 0} objects`)
  }

  // ─── Dirty tracking ───────────────────────────────────────────────────────

  /** Call this whenever the scene or assets change */
  markDirty() {
    if (this.isDirty) return
    this.isDirty = true
    this._notifyDirty()
  }

  // ─── Internal ─────────────────────────────────────────────────────────────

  _serialize() {
    return {
      version:     1,
      projectName: this.name,
      savedAt:     new Date().toISOString(),
      settings:    this.settings,
      assets:      assetRegistry.toJSON(),
      scene:       sceneManager.toJSON(),
    }
  }

  _notifyDirty() {
    // Push dirty state into Zustand so the TopBar title can show "•"
    useEditorStore.getState().setProjectMeta?.({
      name:    this.name,
      isDirty: this.isDirty,
    })
  }

  _pushRecentFile(name) {
    this.recentFiles = [name, ...this.recentFiles.filter((n) => n !== name)].slice(0, 10)
    localStorage.setItem('recentFiles', JSON.stringify(this.recentFiles))
  }
}

// Singleton
export const projectManager = new ProjectManager()
