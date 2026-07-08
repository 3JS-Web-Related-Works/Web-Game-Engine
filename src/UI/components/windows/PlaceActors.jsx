import React, { useState, useRef } from 'react'
import useEditorStore from '../../store/useEditorStore'
import { Icon } from '../IconSprite'
import { placeActor } from '../../engineBridge.js'

/**
 * PlaceActors — floating window (UE: Place Actors panel).
 * Lists the built-in preset primitives. Click a tile to spawn it where
 * the camera is looking; tiles are also draggable into the viewport
 * (same drag type as the Content Browser).
 */

const ASSET_DRAG_TYPE = 'application/x-asset-id'

export default function PlaceActors() {
  const open    = useEditorStore((s) => s.placeActorsOpen)
  const setOpen = useEditorStore((s) => s.setPlaceActorsOpen)
  const importedAssets = useEditorStore((s) => s.importedAssets)

  const [pos, setPos] = useState({ x: 160, y: 120 })
  const dragRef = useRef(null)

  if (!open) return null

  // Preset primitives are mesh assets named by Presets.js registration
  const presets = importedAssets.filter((a) => a.type === 'mesh')

  // ─── Title-bar dragging (same pattern as EnvironmentMixer) ─────────────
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
      className="fixed w-72 bg-surface-2 border border-white/10 rounded-lg shadow-2xl shadow-black/60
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
        <span className="text-xs font-medium text-white/70">Place Actors</span>
        <button
          onClick={() => setOpen(false)}
          onPointerDown={(e) => e.stopPropagation()}
          className="w-5 h-5 flex items-center justify-center rounded text-white/40
                     hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <Icon name="x" size={12} />
        </button>
      </div>

      {/* Preset grid */}
      <div className="max-h-96 overflow-auto p-2">
        {presets.length === 0 ? (
          <p className="text-[11px] text-white/20 italic px-1 py-2">No placeable assets</p>
        ) : (
          <div className="grid grid-cols-3 gap-1.5">
            {presets.map((asset) => (
              <button
                key={asset.id}
                onClick={() => placeActor(asset.assetId)}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData(ASSET_DRAG_TYPE, asset.assetId)
                  e.dataTransfer.effectAllowed = 'copy'
                }}
                title="Click to place at view center, or drag into the viewport"
                className="flex flex-col items-center gap-1.5 p-2 rounded cursor-pointer
                           bg-white/5 hover:bg-accent/15 hover:text-accent text-white/60
                           transition-colors"
              >
                <Icon name="box" size={20} />
                <span className="text-[10px] truncate w-full text-center">{asset.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
