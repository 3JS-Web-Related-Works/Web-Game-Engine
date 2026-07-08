import React, { useState, useEffect } from 'react'
import { reloadWithSceneRestore } from '../../engineBridge.js'

// Renderer preference is persisted in localStorage and read at boot
// by main.js. Changing it requires a reload since the renderer is
// created once during engine initialisation.
const STORAGE_KEY = 'rendererType'

const OPTIONS = [
  { value: 'auto',   label: 'Auto',   hint: 'Prefer WebGPU, fall back to WebGL' },
  { value: 'webgl',  label: 'WebGL',  hint: 'Force WebGL renderer' },
  { value: 'webgpu', label: 'WebGPU', hint: 'Force WebGPU renderer' },
]

export default function WorldSettings() {
  const [current, setCurrent] = useState('auto')
  const [pending, setPending] = useState(null)   // value awaiting reload

  // Read saved preference on mount
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY) ?? 'auto'
    setCurrent(saved)
  }, [])

  const handleChange = (value) => {
    localStorage.setItem(STORAGE_KEY, value)
    setCurrent(value)
    setPending(value)
  }

  // Snapshot the scene first — the world survives the renderer switch.
  const reload = () => reloadWithSceneRestore()

  return (
    <div className="flex flex-col h-full">

      {/* Header */}
      <div className="h-8 flex items-center px-3 border-b border-white/10 text-xs font-medium text-white/50 shrink-0">
        World Settings
      </div>

      <div className="flex-1 overflow-auto px-3 py-3">

        {/* ── Render Type ─────────────────────────────────── */}
        <p className="text-[10px] text-white/30 uppercase tracking-wider mb-2">
          Render Type
        </p>

        <div className="flex flex-col gap-1">
          {OPTIONS.map((opt) => {
            const isActive = current === opt.value
            return (
              <button
                key={opt.value}
                onClick={() => handleChange(opt.value)}
                className={`flex flex-col items-start gap-0.5 px-2.5 py-2 rounded text-left
                  cursor-pointer transition-colors border
                  ${isActive
                    ? 'bg-accent/15 border-accent/40 text-white'
                    : 'bg-surface-2 border-transparent text-white/60 hover:bg-surface-3 hover:text-white/90'
                  }`}
              >
                <span className="text-xs font-medium flex items-center gap-1.5">
                  {isActive && <span className="w-1.5 h-1.5 rounded-full bg-accent" />}
                  {opt.label}
                </span>
                <span className="text-[10px] text-white/30">{opt.hint}</span>
              </button>
            )
          })}
        </div>

        {/* Reload prompt — renderer only changes on reload */}
        {pending && (
          <div className="mt-3 p-2.5 rounded bg-yellow-500/10 border border-yellow-500/20">
            <p className="text-[11px] text-yellow-200/80 leading-relaxed mb-2">
              Renderer changes take effect after a reload. Your scene is
              preserved (disk-imported GLTFs excluded).
            </p>
            <button
              onClick={reload}
              className="w-full h-6 rounded bg-yellow-500/20 hover:bg-yellow-500/30
                         text-yellow-300 text-[11px] font-medium cursor-pointer transition-colors"
            >
              Reload now
            </button>
          </div>
        )}

      </div>
    </div>
  )
}
