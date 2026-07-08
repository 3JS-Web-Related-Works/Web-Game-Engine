import React, { useState, useRef, useEffect } from 'react'
import useEditorStore from '../store/useEditorStore'
import { Icon } from './IconSprite'
import {
  setGizmoMode  as engineSetMode,
  setGizmoSpace as engineSetSpace,
  setGizmoSnap  as engineSetSnap,
  deleteSelectedActor,
} from '../engineBridge.js'

// ─── Small building blocks ───────────────────────────────────────────────────

function ToolButton({ active, onClick, title, children }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`w-7 h-7 flex items-center justify-center rounded cursor-pointer transition-colors
        ${active
          ? 'bg-accent/15 text-accent'
          : 'text-white/45 hover:bg-white/10 hover:text-white/80'
        }`}
    >
      {children}
    </button>
  )
}

const Divider = () => <div className="w-px h-5 bg-white/10 mx-1 shrink-0" />

/** Non-functional control styled like the real ones (view controls, later). */
function Placeholder({ icon, label, title }) {
  return (
    <button
      title={title ?? 'Not wired up yet'}
      className="h-7 px-2 flex items-center gap-1.5 rounded text-white/35
                 hover:bg-white/5 cursor-default select-none"
    >
      <Icon name={icon} />
      {label && <span className="text-[11px]">{label}</span>}
      <Icon name="chevron-down" size={10} className="opacity-50" />
    </button>
  )
}

/** Compact click-to-edit numeric pill for a snap increment. */
function SnapField({ value, suffix = '', onChange, title }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const inputRef = useRef(null)

  const start = () => {
    setDraft(String(value))
    setEditing(true)
    setTimeout(() => inputRef.current?.select(), 0)
  }
  const commit = () => {
    const n = parseFloat(draft)
    if (!isNaN(n) && n > 0) onChange(n)
    setEditing(false)
  }

  if (editing) {
    return (
      <input
        ref={inputRef}
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit()
          if (e.key === 'Escape') setEditing(false)
        }}
        className="w-12 h-6 bg-surface-2 border border-accent/60 rounded px-1.5
                   text-[11px] font-mono tabular text-white outline-none text-right"
      />
    )
  }
  return (
    <button
      onClick={start}
      title={title}
      className="h-6 min-w-11 px-1.5 rounded bg-white/5 hover:bg-white/10 flex items-center
                 justify-end text-[11px] font-mono tabular text-white/70 transition-colors cursor-text"
    >
      {value}{suffix}
    </button>
  )
}

// ─── Toolbar ─────────────────────────────────────────────────────────────────

const TOOLS = [
  { mode: 'select',    icon: 'select', title: 'Select (Q)' },
  { mode: 'translate', icon: 'move',   title: 'Move (W)' },
  { mode: 'rotate',    icon: 'rotate', title: 'Rotate (E)' },
  { mode: 'scale',     icon: 'scale',  title: 'Scale (R)' },
]

export default function ViewportToolbar() {
  const gizmoMode      = useEditorStore((s) => s.gizmoMode)
  const setGizmoMode   = useEditorStore((s) => s.setGizmoMode)
  const gizmoSpace     = useEditorStore((s) => s.gizmoSpace)
  const setGizmoSpace  = useEditorStore((s) => s.setGizmoSpace)
  const snap           = useEditorStore((s) => s.snap)
  const setSnapEnabled = useEditorStore((s) => s.setSnapEnabled)
  const setSnapValue   = useEditorStore((s) => s.setSnapValue)

  const [spaceOpen, setSpaceOpen] = useState(false)

  // Store is the source of truth; push every change down into the engine.
  useEffect(() => { engineSetMode(gizmoMode) }, [gizmoMode])
  useEffect(() => { engineSetSpace(gizmoSpace) }, [gizmoSpace])
  useEffect(() => { engineSetSnap(snap) }, [snap])

  // Unreal/Blender-style shortcuts — ignored while typing in a field.
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const el = document.activeElement
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      if (e.key === 'Delete') { deleteSelectedActor(); return }
      const map = { q: 'select', w: 'translate', e: 'rotate', r: 'scale' }
      const mode = map[e.key.toLowerCase()]
      if (mode) setGizmoMode(mode)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setGizmoMode])

  return (
    <div
      className="h-9 shrink-0 flex items-center px-1.5 gap-0.5 pointer-events-auto
                 bg-surface-0/90 backdrop-blur-sm border-b border-white/8"
      onMouseLeave={() => setSpaceOpen(false)}
    >
      {/* Transform tools */}
      {TOOLS.map(({ mode, icon, title }) => (
        <ToolButton key={mode} active={gizmoMode === mode} onClick={() => setGizmoMode(mode)} title={title}>
          <Icon name={icon} />
        </ToolButton>
      ))}

      <Divider />

      {/* Orientation: Global / Local */}
      <div className="relative">
        <button
          onClick={() => setSpaceOpen((v) => !v)}
          className="h-7 px-2 flex items-center gap-1.5 rounded text-[11px] text-white/60
                     hover:bg-white/10 hover:text-white/90 cursor-pointer transition-colors"
          title="Transform orientation"
        >
          <Icon name="axes" />
          <span className="capitalize">{gizmoSpace === 'world' ? 'Global' : 'Local'}</span>
          <Icon name="chevron-down" size={10} className="opacity-50" />
        </button>
        {spaceOpen && (
          <div className="absolute top-full left-0 mt-0.5 min-w-28 bg-surface-2 border border-white/8
                          rounded-md shadow-xl shadow-black/50 z-50 py-1">
            {['world', 'local'].map((sp) => (
              <button
                key={sp}
                onClick={() => { setGizmoSpace(sp); setSpaceOpen(false) }}
                className={`w-full text-left px-3 py-1.5 text-[11px] capitalize cursor-pointer
                  ${gizmoSpace === sp ? 'text-accent bg-white/5' : 'text-white/60 hover:bg-white/5 hover:text-white'}`}
              >
                {sp === 'world' ? 'Global' : 'Local'}
              </button>
            ))}
          </div>
        )}
      </div>

      <Divider />

      {/* Snapping: magnet toggle + per-mode increments */}
      <ToolButton
        active={snap.enabled}
        onClick={() => setSnapEnabled(!snap.enabled)}
        title={`Snapping ${snap.enabled ? 'on' : 'off'}`}
      >
        <Icon name="magnet" />
      </ToolButton>
      <div className={`flex items-center gap-1 transition-opacity ${snap.enabled ? '' : 'opacity-40'}`}>
        <SnapField value={snap.translate} onChange={(v) => setSnapValue('translate', v)} title="Move snap (units)" />
        <SnapField value={snap.rotate} suffix="°" onChange={(v) => setSnapValue('rotate', v)} title="Rotate snap (degrees)" />
        <SnapField value={snap.scale} onChange={(v) => setSnapValue('scale', v)} title="Scale snap" />
      </div>

      {/* Right side — view controls (visual only for now) */}
      <div className="ml-auto flex items-center gap-0.5">
        <Placeholder icon="camera" label="Perspective" title="Camera projection — coming soon" />
        <Placeholder icon="sun" label="Lit" title="Viewport shading — coming soon" />
        <Divider />
        <Placeholder icon="eye" title="Overlays — coming soon" />
        <Placeholder icon="axes" title="Gizmos visibility — coming soon" />
      </div>
    </div>
  )
}
