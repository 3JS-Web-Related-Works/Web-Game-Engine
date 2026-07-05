import React, { useState, useEffect, useRef } from 'react'
import useEditorStore from '../../store/useEditorStore'
import { Icon }        from '../IconSprite'
import { getLights }  from '../../engineBridge.js'

/**
 * EnvironmentMixer — floating window (UE: Env. Light Mixer).
 * Lists every light actor in the world with Intensity + Color.
 * Edits write straight to the live THREE lights — viewport updates
 * on the next frame, no store round-trip needed.
 */

const CLASS_ICON = {
  AmbientLight:     'cloud-sun',
  DirectionalLight: 'sun',
  PointLight:       'lightbulb',
  SpotLight:        'lightbulb',
  HemisphereLight:  'cloud-sun',
}

export default function EnvironmentMixer() {
  const open    = useEditorStore((s) => s.environmentMixerOpen)
  const setOpen = useEditorStore((s) => s.setEnvironmentMixerOpen)

  const [lights, setLights] = useState([])
  const [pos, setPos] = useState({ x: 120, y: 80 })
  const dragRef = useRef(null)

  // Snapshot the world's lights every time the window opens
  useEffect(() => {
    if (open) setLights(getLights())
  }, [open])

  if (!open) return null

  // ─── Live mutators ─────────────────────────────────────────────────────

  const setIntensity = (idx, value) => {
    lights[idx].ref.intensity = value
    setLights((ls) => ls.map((l, i) => (i === idx ? { ...l, intensity: value } : l)))
  }

  const setColor = (idx, hex) => {
    lights[idx].ref.color.set(hex)
    setLights((ls) => ls.map((l, i) => (i === idx ? { ...l, color: hex } : l)))
  }

  // ─── Title-bar dragging ────────────────────────────────────────────────

  const onDragStart = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y }
  }
  const onDragMove = (e) => {
    if (!dragRef.current) return
    setPos({ x: e.clientX - dragRef.current.dx, y: e.clientY - dragRef.current.dy })
  }
  const onDragEnd = () => { dragRef.current = null }

  return (
    <div
      className="fixed w-80 bg-surface-2 border border-white/10 rounded-lg shadow-2xl shadow-black/60
                 pointer-events-auto select-none z-50 overflow-hidden"
      style={{ left: pos.x, top: pos.y }}
    >

      {/* Title bar — drag handle */}
      <div
        onPointerDown={onDragStart}
        onPointerMove={onDragMove}
        onPointerUp={onDragEnd}
        className="h-8 flex items-center justify-between px-3 bg-surface-3
                   border-b border-white/8 cursor-move"
      >
        <span className="text-xs font-medium text-white/70">Environment Mixer</span>
        <button
          onClick={() => setOpen(false)}
          onPointerDown={(e) => e.stopPropagation()}
          className="w-5 h-5 flex items-center justify-center rounded text-white/40
                     hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <Icon name="x" size={12} />
        </button>
      </div>

      {/* Light sections */}
      <div className="max-h-96 overflow-auto p-2 flex flex-col gap-2">
        {lights.length === 0 ? (
          <p className="text-[11px] text-white/20 italic px-1 py-2">
            No lights in the world
          </p>
        ) : (
          lights.map((light, idx) => (
            <div key={light.actorId} className="rounded bg-white/5 p-2.5">

              {/* Light header */}
              <div className="flex items-center gap-2 mb-2">
                <Icon
                  name={CLASS_ICON[light.className] ?? 'lightbulb'}
                  size={13}
                  className="text-accent/80 shrink-0"
                />
                <span className="text-xs text-white/80 font-medium">{light.name}</span>
                <span className="ml-auto text-[10px] text-white/25 font-mono">
                  {light.className}
                </span>
              </div>

              {/* Intensity */}
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-[11px] text-white/40 w-14 shrink-0">Intensity</span>
                <input
                  type="range" min="0" max="10" step="0.05"
                  value={light.intensity}
                  onChange={(e) => setIntensity(idx, parseFloat(e.target.value))}
                  className="flex-1 cursor-pointer"
                />
                <span className="text-[11px] font-mono tabular text-white/70 w-9 text-right">
                  {light.intensity.toFixed(2)}
                </span>
              </div>

              {/* Color */}
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-white/40 w-14 shrink-0">Light Color</span>
                <input
                  type="color"
                  value={light.color}
                  onChange={(e) => setColor(idx, e.target.value)}
                  className="flex-1 h-6 rounded cursor-pointer bg-transparent border border-white/10"
                />
                <span className="text-[11px] font-mono text-white/40 w-14 text-right uppercase">
                  {light.color}
                </span>
              </div>

            </div>
          ))
        )}
      </div>

    </div>
  )
}
