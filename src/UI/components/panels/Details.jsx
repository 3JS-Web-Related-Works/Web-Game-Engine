import React, { useState, useRef, useCallback, useEffect } from 'react'
import useEditorStore from '../../store/useEditorStore'

// ─── Helpers ─────────────────────────────────────────────────────────────────

const toRad = (deg) => (parseFloat(deg) * Math.PI) / 180
const toDeg = (rad) => (rad * 180) / Math.PI
const fmt   = (n)   => Number(n).toFixed(3)
const clamp = (v, min, max) => Math.min(Math.max(v, min), max)

// ─── NumberField ─────────────────────────────────────────────────────────────
// Blender-style number input:
//   • Click to type a value, Enter or blur to confirm
//   • Drag left/right to scrub
//   • Escape to cancel

function NumberField({ value, onChange, step = 0.01, label }) {
  const [editing,   setEditing]   = useState(false)
  const [draft,     setDraft]     = useState('')
  const inputRef  = useRef(null)
  const dragRef   = useRef(null)  // { startX, startValue }

  const commit = useCallback((raw) => {
    const n = parseFloat(raw)
    if (!isNaN(n)) onChange(n)
    setEditing(false)
  }, [onChange])

  const startEdit = () => {
    setDraft(fmt(value))
    setEditing(true)
    setTimeout(() => { inputRef.current?.select() }, 0)
  }

  // Drag-to-scrub
  const onPointerDown = (e) => {
    if (editing) return
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = { startX: e.clientX, startValue: value, moved: false }
  }

  const onPointerMove = (e) => {
    if (!dragRef.current) return
    const dx = e.clientX - dragRef.current.startX
    if (Math.abs(dx) > 2) dragRef.current.moved = true
    if (!dragRef.current.moved) return
    const newVal = dragRef.current.startValue + dx * step
    onChange(newVal)
  }

  const onPointerUp = (e) => {
    if (!dragRef.current) return
    const wasDrag = dragRef.current.moved
    dragRef.current = null
    if (!wasDrag) startEdit()
  }

  if (editing) {
    return (
      <input
        ref={inputRef}
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => commit(draft)}
        onKeyDown={(e) => {
          if (e.key === 'Enter')  commit(draft)
          if (e.key === 'Escape') setEditing(false)
        }}
        className="w-full bg-surface-3 border border-accent/60 rounded px-1.5
                   text-[11px] font-mono tabular text-white outline-none h-5 text-right"
      />
    )
  }

  return (
    <div
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      className="flex-1 h-5 bg-surface-2 hover:bg-surface-3 rounded px-1.5 flex items-center
                 justify-end cursor-ew-resize select-none text-[11px] font-mono tabular text-white/80
                 transition-colors"
      title={`${label}: drag to scrub, click to type`}
    >
      {fmt(value)}
    </div>
  )
}

// ─── TransformRow ─────────────────────────────────────────────────────────────

// Axis chips — same colors as the gizmo handles
const AXIS_CHIP = {
  X: 'bg-axis-x',
  Y: 'bg-axis-y',
  Z: 'bg-axis-z',
}

function TransformRow({ label, value, onChange, step }) {
  return (
    <div className="flex items-center gap-2 py-0.5">
      <span
        className={`w-4 h-4 rounded-[3px] flex items-center justify-center shrink-0
                    text-[9px] font-semibold text-black/70 ${AXIS_CHIP[label] ?? 'bg-white/20'}`}
      >
        {label}
      </span>
      <NumberField value={value} onChange={onChange} step={step} label={label} />
    </div>
  )
}

// ─── Section ──────────────────────────────────────────────────────────────────

function Section({ title, children }) {
  return (
    <div className="mb-3">
      <p className="text-[10px] text-white/30 uppercase tracking-wider mb-1.5">{title}</p>
      <div className="flex flex-col gap-0.5">{children}</div>
    </div>
  )
}

// ─── Details ─────────────────────────────────────────────────────────────────

export default function Details() {
  const selected          = useEditorStore((s) => s.selectedObject)
  const setSelectedObject  = useEditorStore((s) => s.setSelectedObject)
  const updateSceneObjectName = useEditorStore((s) => s.updateSceneObjectName)

  // Local mirror of transform so the UI stays snappy.
  // The source of truth is selected.ref (the Three.js object).
  const [name,     setNameLocal]     = useState('')
  const [position, setPositionLocal] = useState([0, 0, 0])
  const [rotation, setRotationLocal] = useState([0, 0, 0])   // degrees
  const [scale,    setScaleLocal]    = useState([1, 1, 1])

  // Sync local state when selection changes
  useEffect(() => {
    if (!selected) return
    setNameLocal(selected.name)
    setPositionLocal([...selected.position])
    setRotationLocal(selected.rotation.map(toDeg))
    setScaleLocal([...selected.scale])
  }, [selected?.sceneId])

  // Follow live transform edits from the viewport gizmo. The bridge replaces
  // these arrays on every 'actor:transformed', so the fields track the drag.
  // (NumberField shows its own draft while editing, so typing isn't clobbered.)
  useEffect(() => {
    if (!selected) return
    setPositionLocal([...selected.position])
    setRotationLocal(selected.rotation.map(toDeg))
    setScaleLocal([...selected.scale])
  }, [selected?.position, selected?.rotation, selected?.scale])

  if (!selected) {
    return (
      <div className="flex flex-col h-full">
        <Header />
        <p className="text-[11px] text-white/20 italic px-3 py-3">No object selected</p>
      </div>
    )
  }

  const obj = selected.ref  // live Three.js Object3D

  // ─── Mutators — write to Three.js object immediately ───────────────────

  const applyName = (val) => {
    setNameLocal(val)
    if (obj) obj.name = val
    setSelectedObject({ ...selected, name: val })
    updateSceneObjectName(selected.sceneId, val)
  }

  const applyPosition = (axis, val) => {
    const next = [...position]
    next[axis] = val
    setPositionLocal(next)
    if (obj) obj.position.setComponent(axis, val)
  }

  const applyRotation = (axis, deg) => {
    const next = [...rotation]
    next[axis] = deg
    setRotationLocal(next)
    if (obj) {
      const rad = toRad(deg)
      if (axis === 0) obj.rotation.x = rad
      if (axis === 1) obj.rotation.y = rad
      if (axis === 2) obj.rotation.z = rad
    }
  }

  const applyScale = (axis, val) => {
    const next = [...scale]
    next[axis] = val
    setScaleLocal(next)
    if (obj) obj.scale.setComponent(axis, val)
  }

  return (
    <div className="flex flex-col h-full">
      <Header />

      <div className="flex-1 overflow-auto px-3 py-2">

        {/* ── Object info ──────────────────────────────── */}
        <Section title="Object">
          {/* Editable name */}
          <div className="flex items-center gap-2 py-0.5">
            <span className="text-[11px] text-white/40 w-10 shrink-0">Name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => applyName(e.target.value)}
              className="flex-1 h-5 bg-surface-2 hover:bg-surface-3 focus:bg-surface-3
                         border border-transparent focus:border-accent/60 rounded
                         px-1.5 text-[11px] text-white/80 outline-none transition-colors"
            />
          </div>

          {/* Read-only fields */}
          <div className="flex items-center gap-2 py-0.5">
            <span className="text-[11px] text-white/40 w-10 shrink-0">Type</span>
            <span className="text-[11px] font-mono text-white/40">{selected.type}</span>
          </div>
          <div className="flex items-center gap-2 py-0.5">
            <span className="text-[11px] text-white/40 w-10 shrink-0">ID</span>
            <span className="text-[11px] font-mono text-white/30 truncate">{selected.sceneId ?? '—'}</span>
          </div>
        </Section>

        {/* ── Position ─────────────────────────────────── */}
        <Section title="Position">
          {['X', 'Y', 'Z'].map((axis, i) => (
            <TransformRow
              key={axis} label={axis} value={position[i]}
              onChange={(v) => applyPosition(i, v)} step={0.01}
            />
          ))}
        </Section>

        {/* ── Rotation (degrees) ───────────────────────── */}
        <Section title="Rotation">
          {['X', 'Y', 'Z'].map((axis, i) => (
            <TransformRow
              key={axis} label={axis} value={rotation[i]}
              onChange={(v) => applyRotation(i, v)} step={0.5}
            />
          ))}
        </Section>

        {/* ── Scale ────────────────────────────────────── */}
        <Section title="Scale">
          {['X', 'Y', 'Z'].map((axis, i) => (
            <TransformRow
              key={axis} label={axis} value={scale[i]}
              onChange={(v) => applyScale(i, v)} step={0.01}
            />
          ))}
        </Section>

      </div>
    </div>
  )
}

function Header() {
  return (
    <div className="h-8 flex items-center px-3 border-b border-white/10 text-xs font-medium text-white/50 shrink-0">
      Details
    </div>
  )
}
