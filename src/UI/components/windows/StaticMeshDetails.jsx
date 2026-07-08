import React, { useState, useEffect, useRef } from 'react'
import useEditorStore from '../../store/useEditorStore'
import { Icon } from '../IconSprite'
import { getMeshAssetDetails, setMeshAssetShadow } from '../../engineBridge.js'

/**
 * StaticMeshDetails — floating window (UE: the Static Mesh Editor's
 * details). Opened by double-clicking a mesh asset in the Content
 * Browser. Material edits write to the LIVE cached materials, so every
 * placed instance updates immediately — like editing the asset in UE.
 */

function Section({ title, children }) {
  return (
    <div className="mb-3">
      <p className="text-[10px] text-white/30 uppercase tracking-wider mb-1.5">{title}</p>
      <div className="flex flex-col gap-1">{children}</div>
    </div>
  )
}

function Row({ label, children }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[11px] text-white/40 w-20 shrink-0">{label}</span>
      {children}
    </div>
  )
}

function StatRow({ label, value }) {
  return (
    <Row label={label}>
      <span className="text-[11px] font-mono tabular text-white/70">{value}</span>
    </Row>
  )
}

// ─── Material card — live edits on the shared cached material ───────────────

function MaterialCard({ mat }) {
  const [, force] = useState(0)
  const rerender = () => force((n) => n + 1)

  const set = (fn) => { fn(mat.ref); rerender() }

  return (
    <div className="rounded bg-white/5 p-2.5 flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <Icon name="palette" size={12} className="text-purple-400 shrink-0" />
        <span className="text-xs text-white/80 font-medium truncate">{mat.name}</span>
        <span className="ml-auto text-[10px] text-white/25 font-mono">{mat.type}</span>
      </div>

      {mat.ref.color && (
        <Row label="Base Color">
          <input
            type="color"
            value={'#' + mat.ref.color.getHexString()}
            onChange={(e) => set((m) => m.color.set(e.target.value))}
            className="flex-1 h-6 rounded cursor-pointer bg-transparent border border-white/10"
          />
        </Row>
      )}

      {mat.ref.emissive && (
        <Row label="Emissive">
          <input
            type="color"
            value={'#' + mat.ref.emissive.getHexString()}
            onChange={(e) => set((m) => m.emissive.set(e.target.value))}
            className="flex-1 h-6 rounded cursor-pointer bg-transparent border border-white/10"
          />
        </Row>
      )}

      {typeof mat.ref.roughness === 'number' && (
        <Row label="Roughness">
          <input
            type="range" min="0" max="1" step="0.01"
            value={mat.ref.roughness}
            onChange={(e) => set((m) => { m.roughness = parseFloat(e.target.value) })}
            className="flex-1 cursor-pointer"
          />
          <span className="text-[11px] font-mono tabular text-white/70 w-9 text-right">
            {mat.ref.roughness.toFixed(2)}
          </span>
        </Row>
      )}

      {typeof mat.ref.metalness === 'number' && (
        <Row label="Metalness">
          <input
            type="range" min="0" max="1" step="0.01"
            value={mat.ref.metalness}
            onChange={(e) => set((m) => { m.metalness = parseFloat(e.target.value) })}
            className="flex-1 cursor-pointer"
          />
          <span className="text-[11px] font-mono tabular text-white/70 w-9 text-right">
            {mat.ref.metalness.toFixed(2)}
          </span>
        </Row>
      )}

      <Row label="Wireframe">
        <input
          type="checkbox"
          checked={!!mat.ref.wireframe}
          onChange={(e) => set((m) => { m.wireframe = e.target.checked })}
          className="accent-[#ff7a1a] cursor-pointer"
        />
      </Row>
    </div>
  )
}

// ─── Window ──────────────────────────────────────────────────────────────────

export default function StaticMeshDetails() {
  const assetId  = useEditorStore((s) => s.meshDetailsAssetId)
  const setAssetId = useEditorStore((s) => s.setMeshDetailsAssetId)

  const [details, setDetails] = useState(null)
  const [shadow, setShadow]   = useState({ cast: false, receive: false })
  const [pos, setPos] = useState({ x: 220, y: 100 })
  const dragRef = useRef(null)

  useEffect(() => {
    setDetails(null)
    if (!assetId) return
    let alive = true
    getMeshAssetDetails(assetId).then((d) => {
      if (!alive || !d) return
      setDetails(d)
      setShadow({ cast: d.castShadow, receive: d.receiveShadow })
    })
    return () => { alive = false }
  }, [assetId])

  if (!assetId) return null

  const toggleShadow = (key, value) => {
    const next = { ...shadow, [key]: value }
    setShadow(next)
    setMeshAssetShadow(assetId, { cast: next.cast, receive: next.receive })
  }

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
                 pointer-events-auto select-none z-50"
      style={{ left: pos.x, top: pos.y }}
    >
      {/* Title bar */}
      <div
        onPointerDown={onDragStart}
        onPointerMove={onDragMove}
        onPointerUp={onDragEnd}
        className="h-8 flex items-center justify-between px-3 bg-surface-3 rounded-t-lg
                   border-b border-white/8 cursor-move"
      >
        <span className="text-xs font-medium text-white/70 flex items-center gap-1.5">
          <Icon name="box" size={12} className="text-blue-400" />
          {details?.name ?? 'Static Mesh'}
        </span>
        <button
          onClick={() => setAssetId(null)}
          onPointerDown={(e) => e.stopPropagation()}
          className="w-5 h-5 flex items-center justify-center rounded text-white/40
                     hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <Icon name="x" size={12} />
        </button>
      </div>

      <div className="max-h-[32rem] overflow-auto px-3 py-2.5">
        {!details ? (
          <p className="text-[11px] text-white/20 italic py-2">Loading…</p>
        ) : (
          <>
            <Section title="Geometry">
              <StatRow label="Sub-meshes" value={details.stats.meshCount} />
              <StatRow label="Vertices"   value={details.stats.vertices.toLocaleString()} />
              <StatRow label="Triangles"  value={details.stats.triangles.toLocaleString()} />
              <StatRow label="Bounds"     value={details.stats.bounds.join(' × ')} />
            </Section>

            <Section title={`Materials (${details.materials.length})`}>
              {details.materials.map((mat, i) => (
                <MaterialCard key={i} mat={mat} />
              ))}
            </Section>

            <Section title="Lighting">
              <Row label="Cast Shadow">
                <input
                  type="checkbox" checked={shadow.cast}
                  onChange={(e) => toggleShadow('cast', e.target.checked)}
                  className="accent-[#ff7a1a] cursor-pointer"
                />
              </Row>
              <Row label="Receive">
                <input
                  type="checkbox" checked={shadow.receive}
                  onChange={(e) => toggleShadow('receive', e.target.checked)}
                  className="accent-[#ff7a1a] cursor-pointer"
                />
              </Row>
            </Section>
          </>
        )}
      </div>
    </div>
  )
}
