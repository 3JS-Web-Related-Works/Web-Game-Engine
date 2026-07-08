import React, { useState, useRef } from 'react'
import useEditorStore from '../../store/useEditorStore'
import { Icon } from '../IconSprite'
import { importAssetFile, openLevel } from '../../engineBridge.js'

const ASSET_DRAG_TYPE = 'application/x-asset-id'

const TYPE_ICON = {
  mesh:     { icon: 'box',       color: 'text-blue-400',   bg: 'bg-blue-500/10'   },
  texture:  { icon: 'image',     color: 'text-green-400',  bg: 'bg-green-500/10'  },
  material: { icon: 'palette',   color: 'text-purple-400', bg: 'bg-purple-500/10' },
  hdri:     { icon: 'cloud-sun', color: 'text-yellow-400', bg: 'bg-yellow-500/10' },
  audio:    { icon: 'music',     color: 'text-pink-400',   bg: 'bg-pink-500/10'   },
  level:    { icon: 'map',       color: 'text-cyan-400',   bg: 'bg-cyan-500/10'   },
}

const FILTERS = ['All', 'Level', 'Mesh', 'Texture', 'Material', 'HDRI', 'Audio']

export default function ContentBrowser() {
  const importedAssets = useEditorStore((s) => s.importedAssets)
  const currentLevel   = useEditorStore((s) => s.currentLevel)
  const setMeshDetailsAssetId = useEditorStore((s) => s.setMeshDetailsAssetId)

  const [filter,    setFilter]    = useState('All')
  const [search,    setSearch]    = useState('')
  const [selected,  setSelected]  = useState(null)
  const [importing, setImporting] = useState(false)
  const [error,     setError]     = useState(null)

  const fileInputRef = useRef(null)

  // Every listed asset is real: presets registered at boot + imports + levels
  const allAssets = importedAssets

  const filtered = allAssets.filter((a) => {
    const matchType   = filter === 'All' || a.type === filter.toLowerCase()
    const matchSearch = a.name.toLowerCase().includes(search.toLowerCase())
    return matchType && matchSearch
  })

  // ─── Import handler ──────────────────────────────────────────────────
  const handleFileChange = async (e) => {
    const files = Array.from(e.target.files)
    if (!files.length) return

    setImporting(true)
    setError(null)

    for (const file of files) {
      try {
        await importAssetFile(file)
        // The bridge adds the asset to the store via 'asset:imported'
      } catch (err) {
        setError(`Failed to import "${file.name}"`)
      }
    }

    setImporting(false)
    // Reset so the same file can be re-imported
    e.target.value = ''
  }

  return (
    <div className="flex flex-col h-full">

      {/* Toolbar */}
      <div className="flex items-center gap-2 px-3 py-1.5 border-b border-white/10 shrink-0">

        {/* Import button */}
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={importing}
          className={`h-6 px-3 text-[11px] rounded border transition-colors cursor-pointer
            flex items-center gap-1.5 shrink-0
            ${importing
              ? 'border-white/10 text-white/20 cursor-not-allowed'
              : 'border-accent/40 text-accent hover:bg-accent/10'
            }`}
        >
          {importing ? (
            <>
              <Icon name="loader" size={11} className="animate-spin" />
              Importing…
            </>
          ) : (
            <>
              <Icon name="upload" size={11} />
              Import
            </>
          )}
        </button>

        {/* Hidden file input — accepts gltf and glb, supports multi-select */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".gltf,.glb"
          multiple
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Search */}
        <div className="relative flex-1 max-w-48">
          <Icon
            name="search" size={11}
            className="absolute left-2 top-1/2 -translate-y-1/2 text-white/25 pointer-events-none"
          />
          <input
            type="text"
            placeholder="Search assets…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-6 w-full bg-surface-2 border border-white/8 rounded pl-6.5 pr-2
                       text-[11px] text-white/70 placeholder-white/20 outline-none
                       focus:border-accent/50 transition-colors"
          />
        </div>

        {/* Type filters */}
        <div className="flex items-center gap-0.5">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`h-6 px-2.5 text-[11px] rounded transition-colors cursor-pointer
                ${filter === f
                  ? 'bg-white/10 text-white'
                  : 'text-white/30 hover:bg-white/5 hover:text-white/60'
                }`}
            >
              {f}
            </button>
          ))}
        </div>

        {/* Count */}
        <span className="ml-auto text-[10px] text-white/20 font-mono shrink-0">
          {filtered.length} assets
        </span>
      </div>

      {/* Error banner */}
      {error && (
        <div className="px-3 py-1.5 bg-red-500/10 border-b border-red-500/20 text-[11px] text-red-400 flex justify-between items-center">
          <span>{error}</span>
          <button
            onClick={() => setError(null)}
            className="text-red-400/60 hover:text-red-400 cursor-pointer"
          >
            <Icon name="x" size={11} />
          </button>
        </div>
      )}

      {/* Asset grid */}
      <div className="flex-1 overflow-auto p-2">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-2 text-white/20">
            <Icon name="box" size={28} className="text-white/15" />
            <p className="text-[11px] italic">
              {allAssets.length === 0
                ? 'No assets yet — click Import to add a GLTF/GLB'
                : 'No assets match the filter'
              }
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(72px,1fr))] gap-1.5">
            {filtered.map((asset) => {
              const { icon, color, bg } = TYPE_ICON[asset.type] ?? { icon: 'box', color: 'text-white/30', bg: 'bg-white/5' }
              const isSelected = selected === asset.id
              // Only real registered mesh assets can be dragged into the viewport
              const isDraggable = asset.type === 'mesh' && !!asset.assetId
              const isLevel     = asset.type === 'level' && !!asset.assetId
              return (
                <div
                  key={asset.id}
                  onClick={() => setSelected(isSelected ? null : asset.id)}
                  draggable={isDraggable}
                  onDragStart={isDraggable ? (e) => {
                    e.dataTransfer.setData(ASSET_DRAG_TYPE, asset.assetId)
                    e.dataTransfer.effectAllowed = 'copy'
                  } : undefined}
                  onDoubleClick={
                    isLevel ? () => {
                      if (currentLevel.isDirty &&
                          !window.confirm('The current level has unsaved changes. Open this level anyway?')) return
                      openLevel(asset.assetId)
                    }
                    : isDraggable ? () => setMeshDetailsAssetId(asset.assetId)
                    : undefined
                  }
                  title={
                    isDraggable ? 'Drag to place · double-click for details'
                    : isLevel   ? 'Double-click to open level'
                    : undefined
                  }
                  className={`flex flex-col items-center gap-1 p-1.5 rounded cursor-pointer
                    select-none transition-colors
                    ${isSelected
                      ? 'bg-accent/15 ring-1 ring-accent/40'
                      : 'hover:bg-white/5'
                    }`}
                >
                  {/* Icon tile */}
                  <div className={`w-10 h-10 rounded flex items-center justify-center ${bg}`}>
                    <Icon name={icon} size={18} className={color} />
                  </div>
                  {/* Name */}
                  <span className="text-[10px] text-white/50 truncate w-full text-center leading-tight">
                    {asset.name}
                  </span>
                  {/* Ext badge */}
                  <span className="text-[9px] text-white/20 font-mono uppercase">
                    {asset.ext}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </div>

    </div>
  )
}
