import React from 'react'
import useEditorStore from '../../store/useEditorStore'
import { Icon } from '../IconSprite'
import { selectActor, clearSelection, deleteActor } from '../../engineBridge.js'

// Sprite icon per object type
const TYPE_ICON = {
  mesh:   'box',
  group:  'box',
  light:  'lightbulb',
  camera: 'video',
  helper: 'axes',
  object: 'box',
  skybox: 'cloud-sun',
}

const TYPE_COLOR = {
  mesh:   'text-blue-400',
  group:  'text-yellow-400',
  light:  'text-orange-400',
  camera: 'text-purple-400',
  helper: 'text-white/20',
  object: 'text-white/30',
  skybox: 'text-cyan-400',
}

export default function Outliner() {
  const sceneObjects   = useEditorStore((s) => s.sceneObjects)
  const selectedObject = useEditorStore((s) => s.selectedObject)

  const selectedId = selectedObject?.sceneId ?? null

  return (
    <div className="flex flex-col h-full">

      {/* Header */}
      <div className="h-8 flex items-center justify-between px-3 border-b border-white/10 shrink-0">
        <span className="text-xs font-medium text-white/50">Outliner</span>
        <span className="text-[10px] text-white/20">{sceneObjects.length}</span>
      </div>

      {/* Object list */}
      <div className="flex-1 overflow-auto py-1">
        {sceneObjects.length === 0 ? (
          <p className="px-3 py-3 text-[11px] text-white/20 italic">Scene is empty</p>
        ) : (
          sceneObjects.map((obj) => {
            const isSelected = obj.sceneId === selectedId
            return (
              <div
                key={obj.sceneId}
                onClick={() => {
                  if (isSelected) clearSelection()
                  else selectActor(obj.sceneId)
                }}
                className={`group relative flex items-center gap-2 px-3 py-1.5 text-xs cursor-pointer select-none
                  transition-colors
                  ${isSelected
                    ? 'bg-accent/15 text-white'
                    : 'text-white/60 hover:bg-white/5 hover:text-white'
                  }`}
              >
                {/* Selection accent bar */}
                <span
                  className={`absolute left-0 w-0.5 h-5 rounded-r
                    ${isSelected ? 'bg-accent' : 'bg-transparent'}`}
                />

                {/* Type icon */}
                <Icon
                  name={TYPE_ICON[obj.type] ?? 'box'}
                  size={13}
                  className={`shrink-0 ${TYPE_COLOR[obj.type] ?? 'text-white/30'}`}
                />

                {/* Name */}
                <span className="flex-1 truncate">{obj.name}</span>

                {/* Visibility */}
                <Icon
                  name={obj.visible ? 'eye' : 'eye-off'}
                  size={11}
                  className={`shrink-0 ${obj.visible ? 'text-white/25' : 'text-white/10'}`}
                />

                {/* Delete — shows on row hover */}
                <button
                  title="Delete (Del)"
                  onClick={(e) => {
                    e.stopPropagation()          // don't toggle selection
                    deleteActor(obj.sceneId)
                  }}
                  className="shrink-0 w-4 h-4 flex items-center justify-center rounded
                             opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer
                             text-white/30 hover:text-red-400 hover:bg-red-500/10"
                >
                  <Icon name="x" size={10} />
                </button>
              </div>
            )
          })
        )}
      </div>

    </div>
  )
}
