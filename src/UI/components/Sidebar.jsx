import React from 'react'
import useEditorStore from '../store/useEditorStore'
import { Icon }      from './IconSprite'
import Outliner      from './panels/Outliner'
import Details       from './panels/Details'
import WorldSettings from './panels/WorldSettings'

const PANELS = {
  outliner: Outliner,
  details:  Details,
  world:    WorldSettings,
}

const LABELS = {
  outliner: 'Outliner',
  details:  'Details',
  world:    'World Settings',
}

const ICONS = {
  outliner: 'list',
  details:  'details',
  world:    'globe',
}

export default function Sidebar() {
  const { activePanel, setActivePanel } = useEditorStore()
  const PanelComponent = activePanel ? PANELS[activePanel] : null

  return (
    <div className="flex flex-row h-full pointer-events-auto shrink-0">

      {/* Expanded panel */}
      {PanelComponent && (
        <div className="w-52 bg-surface-1 border-l border-white/8 flex flex-col overflow-hidden">
          <PanelComponent />
        </div>
      )}

      {/* Collapsed strip */}
      <div className="w-8 bg-surface-0 border-l border-white/8 flex flex-col items-center py-2 gap-1">
        {Object.keys(PANELS).map((key) => {
          const isActive = activePanel === key
          return (
            <div key={key} className="relative w-full flex justify-center">
              {/* Active indicator on the strip edge */}
              {isActive && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-4 rounded-r bg-accent" />
              )}
              <button
                onClick={() => setActivePanel(key)}
                title={LABELS[key]}
                className={`w-6 h-6 flex items-center justify-center rounded cursor-pointer transition-colors
                  ${isActive
                    ? 'bg-accent/15 text-accent'
                    : 'text-white/30 hover:bg-white/10 hover:text-white/70'
                  }`}
              >
                <Icon name={ICONS[key]} />
              </button>
            </div>
          )
        })}
      </div>

    </div>
  )
}
