import React from 'react'
import useEditorStore from '../store/useEditorStore'
import ContentBrowser from './bottom/ContentBrowser'
import LogPanel       from './bottom/LogPanel'

const TABS = [
  { id: 'content', label: 'Content Browser' },
  { id: 'log',     label: 'Warnings / Errors' },
]

const PANEL_HEIGHT = 'h-56'

export default function BottomBar() {
  const { activeBottomTab, setActiveBottomTab, logEntries } = useEditorStore()

  const warnCount  = logEntries.filter((e) => e.level === 'warn').length
  const errorCount = logEntries.filter((e) => e.level === 'error').length

  return (
    <div className="flex flex-col shrink-0 pointer-events-auto">

      {/* Expanded panel */}
      {activeBottomTab && (
        <div className={`${PANEL_HEIGHT} bg-surface-1 border-t border-white/8 flex flex-col overflow-hidden`}>
          {activeBottomTab === 'content' && <ContentBrowser />}
          {activeBottomTab === 'log'     && <LogPanel />}
        </div>
      )}

      {/* Tab strip — always visible */}
      <div className="h-7 flex items-center px-2 gap-0.5 bg-surface-0 border-t border-white/8">
        {TABS.map((tab) => {
          const isActive = activeBottomTab === tab.id
          return (
            <button
              key={tab.id}
              onClick={() => setActiveBottomTab(tab.id)}
              className={`relative h-5 px-3 text-[11px] rounded transition-colors cursor-pointer flex items-center gap-1.5
                ${isActive
                  ? 'bg-white/10 text-white'
                  : 'text-white/40 hover:bg-white/5 hover:text-white/70'
                }`}
            >
              {/* Active accent underline */}
              {isActive && (
                <span className="absolute left-2 right-2 -bottom-[3px] h-[2px] rounded-full bg-accent" />
              )}
              {tab.label}

              {/* Warn / error badges on the Log tab */}
              {tab.id === 'log' && (
                <>
                  {warnCount > 0 && (
                    <span className="bg-yellow-500/20 text-yellow-400 text-[9px] px-1 rounded font-mono">
                      {warnCount}
                    </span>
                  )}
                  {errorCount > 0 && (
                    <span className="bg-red-500/20 text-red-400 text-[9px] px-1 rounded font-mono">
                      {errorCount}
                    </span>
                  )}
                </>
              )}
            </button>
          )
        })}
      </div>

    </div>
  )
}
