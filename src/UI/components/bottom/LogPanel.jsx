import React, { useRef, useEffect, useState } from 'react'
import useEditorStore from '../../store/useEditorStore'
import { Icon } from '../IconSprite'

const LEVEL_STYLE = {
  info:  { dot: 'bg-white/30',    text: 'text-white/60',  label: 'text-white/30'  },
  warn:  { dot: 'bg-yellow-400',  text: 'text-yellow-200',label: 'text-yellow-400' },
  error: { dot: 'bg-red-500',     text: 'text-red-300',   label: 'text-red-500'   },
}

const FILTERS = ['All', 'Info', 'Warnings', 'Errors']

export default function LogPanel() {
  const logEntries = useEditorStore((s) => s.logEntries)
  const clearLogs  = useEditorStore((s) => s.clearLogs)
  const [filter, setFilter]       = useState('All')
  const [autoScroll, setAutoScroll] = useState(true)
  const bottomRef = useRef(null)

  // Auto-scroll to bottom on new entries
  useEffect(() => {
    if (autoScroll) bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [logEntries, autoScroll])

  const counts = {
    warn:  logEntries.filter((e) => e.level === 'warn').length,
    error: logEntries.filter((e) => e.level === 'error').length,
  }

  const filtered = logEntries.filter((e) => {
    if (filter === 'All')      return true
    if (filter === 'Info')     return e.level === 'info'
    if (filter === 'Warnings') return e.level === 'warn'
    if (filter === 'Errors')   return e.level === 'error'
    return true
  })

  return (
    <div className="flex flex-col h-full">

      {/* Toolbar */}
      <div className="flex items-center gap-2 px-3 py-1.5 border-b border-white/10 shrink-0">

        {/* Filter tabs */}
        <div className="flex items-center gap-0.5">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`h-6 px-2.5 text-[11px] rounded transition-colors cursor-pointer flex items-center gap-1
                ${filter === f
                  ? 'bg-white/10 text-white'
                  : 'text-white/30 hover:bg-white/5 hover:text-white/60'
                }`}
            >
              {f}
              {/* Badges */}
              {f === 'Warnings' && counts.warn > 0 && (
                <span className="bg-yellow-500/20 text-yellow-400 text-[9px] px-1 rounded font-mono">
                  {counts.warn}
                </span>
              )}
              {f === 'Errors' && counts.error > 0 && (
                <span className="bg-red-500/20 text-red-400 text-[9px] px-1 rounded font-mono">
                  {counts.error}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-2">
          {/* Auto-scroll toggle */}
          <button
            onClick={() => setAutoScroll((v) => !v)}
            title="Toggle auto-scroll"
            className={`h-6 px-2 text-[11px] rounded transition-colors cursor-pointer flex items-center gap-1
              ${autoScroll ? 'bg-white/10 text-white/60' : 'text-white/20 hover:bg-white/5'}`}
          >
            <Icon name="arrow-down" size={11} />
            Auto
          </button>

          {/* Clear */}
          <button
            onClick={clearLogs}
            className="h-6 px-2 text-[11px] text-white/20 hover:bg-white/5 hover:text-white/50 rounded cursor-pointer transition-colors"
          >
            Clear
          </button>
        </div>
      </div>

      {/* Log entries */}
      <div className="flex-1 overflow-auto font-mono text-[11px]">
        {filtered.length === 0 ? (
          <p className="px-3 py-3 text-white/20 italic">No log entries</p>
        ) : (
          filtered.map((entry) => {
            const s = LEVEL_STYLE[entry.level] ?? LEVEL_STYLE.info
            return (
              <div
                key={entry.id}
                className={`flex items-start gap-2 px-3 py-1 border-b border-white/5
                  hover:bg-white/5 ${s.text}`}
              >
                {/* Dot */}
                <span className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${s.dot}`} />

                {/* Timestamp */}
                <span className="text-white/20 shrink-0 w-16 tabular">{entry.timestamp}</span>

                {/* Level */}
                <span className={`uppercase shrink-0 w-10 text-[9px] font-bold ${s.label}`}>
                  {entry.level}
                </span>

                {/* Message */}
                <span className="flex-1 break-all leading-relaxed">{entry.message}</span>
              </div>
            )
          })
        )}
        <div ref={bottomRef} />
      </div>

    </div>
  )
}
