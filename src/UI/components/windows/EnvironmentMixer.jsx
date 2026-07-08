import React, { useState, useEffect, useRef } from 'react'
import useEditorStore from '../../store/useEditorStore'
import { Icon }        from '../IconSprite'
import {
  getLights, addLight, addSkybox,
  getSkyParams, setSkyParam, getFog, setFog,
} from '../../engineBridge.js'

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

// Classes offered by "+ Add Light"
const LIGHT_CLASSES = [
  { className: 'DirectionalLight', label: 'Directional Light' },
  { className: 'PointLight',       label: 'Point Light' },
  { className: 'SpotLight',        label: 'Spot Light' },
  { className: 'AmbientLight',     label: 'Ambient Light' },
  { className: 'HemisphereLight',  label: 'Hemisphere Light' },
]

// ─── Small controls ─────────────────────────────────────────────────────────

function SectionHeader({ children }) {
  return (
    <p className="text-[10px] text-white/30 uppercase tracking-wider px-1 pt-1">{children}</p>
  )
}

function ParamSlider({ label, value, min, max, step, onChange, digits = 2 }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[11px] text-white/40 w-16 shrink-0">{label}</span>
      <input
        type="range" min={min} max={max} step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="flex-1 cursor-pointer"
      />
      <span className="text-[11px] font-mono tabular text-white/70 w-11 text-right">
        {value.toFixed(digits)}
      </span>
    </div>
  )
}

function ParamColor({ label, value, onChange }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[11px] text-white/40 w-16 shrink-0">{label}</span>
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="flex-1 h-6 rounded cursor-pointer bg-transparent border border-white/10"
      />
      <span className="text-[11px] font-mono text-white/40 w-14 text-right uppercase">{value}</span>
    </div>
  )
}

export default function EnvironmentMixer() {
  const open    = useEditorStore((s) => s.environmentMixerOpen)
  const setOpen = useEditorStore((s) => s.setEnvironmentMixerOpen)
  const sceneObjects = useEditorStore((s) => s.sceneObjects)

  const [lights, setLights] = useState([])
  const [sky, setSky]       = useState(null)     // skybox params or null
  const [fog, setFogLocal]  = useState({ enabled: false, color: '#aab6c2', density: 0.012 })
  const [addOpen, setAddOpen] = useState(false)
  const [pos, setPos] = useState({ x: 120, y: 80 })
  const dragRef = useRef(null)

  // Snapshot lights + sky + fog when the window opens AND whenever the
  // world changes (add/delete elsewhere, level loads, …).
  useEffect(() => {
    if (!open) return
    setLights(getLights())
    setSky(getSkyParams())
    setFogLocal(getFog())
  }, [open, sceneObjects])

  if (!open) return null

  const handleAddLight = (className) => {
    setAddOpen(false)
    addLight(className)
    setLights(getLights())   // refresh the list with the new light
  }

  const handleAddSkybox = async () => {
    setAddOpen(false)
    await addSkybox()        // async — lazy-loads the renderer's sky shader
    setSky(getSkyParams())
  }

  // Write-through mutators — engine first, then the local mirror
  const applySky = (key, value) => {
    setSkyParam(key, value)
    setSky((s) => ({ ...s, [key]: value }))
  }
  const applyFog = (patch) => {
    setFog(patch)
    setFogLocal((f) => ({ ...f, ...patch }))
  }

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
      className="fixed w-96 bg-surface-2 border border-white/10 rounded-lg shadow-2xl shadow-black/60
                 pointer-events-auto select-none z-50"
      style={{ left: pos.x, top: pos.y }}
    >

      {/* Title bar — drag handle */}
      <div
        onPointerDown={onDragStart}
        onPointerMove={onDragMove}
        onPointerUp={onDragEnd}
        className="h-8 flex items-center justify-between px-3 bg-surface-3 rounded-t-lg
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

      {/* Add light */}
      <div className="relative px-2 pt-2">
        <button
          onClick={() => setAddOpen((v) => !v)}
          className="w-full h-7 flex items-center justify-center gap-1.5 rounded
                     border border-accent/40 text-accent text-[11px] font-medium
                     hover:bg-accent/10 cursor-pointer transition-colors"
        >
          <Icon name="lightbulb" size={12} />
          Add Light
          <Icon name="chevron-down" size={10} className="opacity-60" />
        </button>

        {addOpen && (
          <div className="absolute left-2 right-2 top-full mt-0.5 bg-surface-3 border border-white/10
                          rounded-md shadow-xl shadow-black/50 z-20 py-1">
            {LIGHT_CLASSES.map(({ className, label }) => (
              <button
                key={className}
                onClick={() => handleAddLight(className)}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-white/60
                           hover:bg-white/5 hover:text-white cursor-pointer"
              >
                <Icon name={CLASS_ICON[className]} size={12} className="text-accent/70" />
                {label}
              </button>
            ))}

            {/* Environment content */}
            <div className="my-1 border-t border-white/10" />
            <button
              onClick={handleAddSkybox}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-white/60
                         hover:bg-white/5 hover:text-white cursor-pointer"
            >
              <Icon name="cloud-sun" size={12} className="text-cyan-400/80" />
              Skybox (Sky + Clouds)
            </button>
          </div>
        )}
      </div>

      {/* Sections: Lights / Sky Sphere / Height Fog */}
      <div className="min-h-56 max-h-[32rem] overflow-auto p-2 flex flex-col gap-2 rounded-b-lg">

        <SectionHeader>Lights</SectionHeader>
        {lights.length === 0 ? (
          <p className="text-[11px] text-white/20 italic px-1 py-2">
            No lights in the world — click "Add Light" above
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

        {/* ── Sky Sphere ─────────────────────────────── */}
        <SectionHeader>Sky Sphere</SectionHeader>
        {!sky ? (
          <p className="text-[11px] text-white/20 italic px-1 py-1">
            No skybox — add one via "Add Light" → Skybox
          </p>
        ) : (
          <div className="rounded bg-white/5 p-2.5 flex flex-col gap-1.5">
            <ParamSlider label="Coverage" value={sky.coverage} min={0} max={1} step={0.01}
              onChange={(v) => applySky('coverage', v)} />
            <ParamSlider label="Scale" value={sky.scale} min={0.1} max={2} step={0.05}
              onChange={(v) => applySky('scale', v)} />
            <ParamSlider label="Wind" value={sky.speed} min={0} max={0.05} step={0.001} digits={3}
              onChange={(v) => applySky('speed', v)} />
            <ParamColor label="Zenith" value={sky.zenith}
              onChange={(v) => applySky('zenith', v)} />
            <ParamColor label="Horizon" value={sky.horizon}
              onChange={(v) => applySky('horizon', v)} />
            <ParamColor label="Clouds" value={sky.cloudColor}
              onChange={(v) => applySky('cloudColor', v)} />
          </div>
        )}

        {/* ── Height Fog ─────────────────────────────── */}
        <SectionHeader>Height Fog</SectionHeader>
        <div className="rounded bg-white/5 p-2.5 flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-white/40 w-16 shrink-0">Enabled</span>
            <input
              type="checkbox"
              checked={fog.enabled}
              onChange={(e) => applyFog({ enabled: e.target.checked })}
              className="accent-[#ff7a1a] cursor-pointer"
            />
          </div>
          <div className={fog.enabled ? '' : 'opacity-40 pointer-events-none'}>
            <div className="flex flex-col gap-1.5">
              <ParamColor label="Color" value={fog.color}
                onChange={(v) => applyFog({ color: v })} />
              <ParamSlider label="Density" value={fog.density} min={0} max={0.05} step={0.001} digits={3}
                onChange={(v) => applyFog({ density: v })} />
            </div>
          </div>
        </div>
      </div>

    </div>
  )
}
