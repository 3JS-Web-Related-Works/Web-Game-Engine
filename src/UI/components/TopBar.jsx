import React, { useState, useRef } from 'react'
import useEditorStore from '../store/useEditorStore'
import {
  saveProject, loadProject, newProject,
  newLevel, saveLevel,
} from '../engineBridge.js'

const MENUS = {
  File: [
    { label: 'New Level' },
    { label: 'Save Level' },
    { label: 'Save Level As…' },
    null,
    { label: 'New Project',   shortcut: 'Ctrl N' },
    { label: 'Open Project',  shortcut: 'Ctrl O' },
    null,
    { label: 'Save',          shortcut: 'Ctrl S' },
    { label: 'Save As…',      shortcut: 'Ctrl Shift S' },
    null,
    { label: 'Exit' },
  ],
  Edit: [
    { label: 'Undo',          shortcut: 'Ctrl Z' },
    { label: 'Redo',          shortcut: 'Ctrl Y' },
    null,
    { label: 'Cut',           shortcut: 'Ctrl X' },
    { label: 'Copy',          shortcut: 'Ctrl C' },
    { label: 'Paste',         shortcut: 'Ctrl V' },
    null,
    { label: 'Preferences' },
  ],
  Window: [
    { label: 'Environment Mixer' },
    { label: 'Place Actors' },
    null,
    { label: 'Outliner' },
    { label: 'Details Panel' },
    { label: 'Output Log' },
    null,
    { label: 'Reset Layout' },
  ],
  Tools: [
    { label: 'Plugin Manager' },
    { label: 'Generate Assets' },
    null,
    { label: 'Debug Tools' },
    { label: 'Profiler' },
  ],
  Build: [
    { label: 'Run',           shortcut: 'F5' },
    { label: 'Stop',          shortcut: 'Shift F5' },
    null,
    { label: 'Build Project', shortcut: 'Ctrl B' },
    { label: 'Rebuild All' },
    null,
    { label: 'Package Project' },
  ],
}

export default function TopBar() {
  const [openMenu, setOpenMenu] = useState(null)
  const projectMeta  = useEditorStore((s) => s.projectMeta)
  const currentLevel = useEditorStore((s) => s.currentLevel)
  const setEnvironmentMixerOpen = useEditorStore((s) => s.setEnvironmentMixerOpen)
  const setPlaceActorsOpen      = useEditorStore((s) => s.setPlaceActorsOpen)
  const fileInputRef = useRef(null)

  const toggle = (name) => setOpenMenu((prev) => (prev === name ? null : name))

  const promptLevelName = (initial) => {
    const name = window.prompt('Level name:', initial)?.trim()
    return name || null
  }

  const handleMenuAction = (label) => {
    setOpenMenu(null)
    switch (label) {
      case 'New Level':
        if (currentLevel.isDirty) {
          if (!window.confirm('The current level has unsaved changes. Start a new level anyway?')) return
        }
        newLevel()
        break

      case 'Save Level': {
        // Untitled level needs a name first (creates the browser asset)
        if (!currentLevel.assetId) {
          const name = promptLevelName(currentLevel.name)
          if (!name) return
          saveLevel(name)
        } else {
          saveLevel()
        }
        break
      }

      case 'Save Level As…': {
        const name = promptLevelName(currentLevel.name)
        if (!name) return
        saveLevel(name)
        break
      }

      case 'New Project':
        if (projectMeta.isDirty) {
          if (!window.confirm('You have unsaved changes. Start a new project anyway?')) return
        }
        newProject()
        break

      case 'Open Project':
        fileInputRef.current?.click()
        break

      case 'Save':
      case 'Save As…':
        saveProject()
        break

      case 'Environment Mixer':
        setEnvironmentMixerOpen(true)
        break

      case 'Place Actors':
        setPlaceActorsOpen(true)
        break

      default:
        break
    }
  }

  const handleFileOpen = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    await loadProject(file)
    e.target.value = ''
  }

  return (
    <div
      className="relative h-9 shrink-0 flex items-center px-1.5
                 bg-surface-0 border-b border-white/8 pointer-events-auto"
      onMouseLeave={() => setOpenMenu(null)}
    >
      {/* Hidden file input for Open Project */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        onChange={handleFileOpen}
        className="hidden"
      />

      {/* Menu buttons */}
      <div className="flex items-center gap-0.5">
        {Object.entries(MENUS).map(([name, items]) => (
          <div key={name} className="relative">
            <button
              onClick={() => toggle(name)}
              onMouseEnter={() => openMenu && setOpenMenu(name)}
              className={`h-7 px-3 text-xs rounded flex items-center gap-1.5 transition-colors cursor-pointer
                ${openMenu === name
                  ? 'bg-white/10 text-white'
                  : 'text-white/50 hover:bg-white/5 hover:text-white/80'
                }`}
            >
              {name}
            </button>

            {openMenu === name && (
              <div className="absolute top-full left-0 mt-0.5 min-w-44 bg-surface-2 border border-white/8
                              rounded-md shadow-xl shadow-black/50 z-50 py-1">
                {items.map((item, i) =>
                  item === null ? (
                    <div key={i} className="my-1 border-t border-white/10" />
                  ) : (
                    <button
                      key={item.label}
                      onClick={() => handleMenuAction(item.label)}
                      className="w-full flex justify-between items-center px-3 py-1.5 text-xs
                                 text-white/60 hover:bg-white/5 hover:text-white cursor-pointer"
                    >
                      <span>{item.label}</span>
                      {item.shortcut && (
                        <span className="ml-6 font-mono text-[10px] text-white/30">{item.shortcut}</span>
                      )}
                    </button>
                  )
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Project + level name + dirty indicator — centered */}
      <div className="absolute left-1/2 -translate-x-1/2 flex items-center gap-1.5">
        {projectMeta.isDirty && (
          <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0" />
        )}
        <span className="text-xs text-white/40 font-medium">
          {projectMeta.name}
          <span className="text-white/25"> — {currentLevel.name}</span>
        </span>
      </div>

    </div>
  )
}
