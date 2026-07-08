import { create } from 'zustand'

const useEditorStore = create((set) => ({
  // Project metadata — name and dirty flag
  projectMeta: { name: 'Untitled Project', isDirty: false },
  setProjectMeta: (meta) => set({ projectMeta: meta }),

  // Current level (assetId null = untitled, not yet in the Content Browser)
  // isDirty tracks unsaved changes to the LEVEL (projectMeta.isDirty is project-wide)
  currentLevel: { name: 'Untitled Level', assetId: null, isDirty: false },
  setCurrentLevel: (level) => set({ currentLevel: level }),

  // Sidebar panel: 'outliner' | 'details' | 'world' | null
  activePanel: null,
  setActivePanel: (panel) =>
    set((state) => ({
      activePanel: state.activePanel === panel ? null : panel,
    })),

  // Floating windows
  environmentMixerOpen: false,
  setEnvironmentMixerOpen: (open) => set({ environmentMixerOpen: open }),

  placeActorsOpen: false,
  setPlaceActorsOpen: (open) => set({ placeActorsOpen: open }),

  // Static Mesh Details window — asset id being inspected (null = closed)
  meshDetailsAssetId: null,
  setMeshDetailsAssetId: (id) => set({ meshDetailsAssetId: id }),

  // Bottom panel: null (collapsed) | 'content' | 'log'
  activeBottomTab: null,
  setActiveBottomTab: (tab) =>
    set((state) => ({
      activeBottomTab: state.activeBottomTab === tab ? null : tab,
    })),

  // Selected object snapshot (set by SelectionManager).
  selectedObject: null,
  setSelectedObject: (obj) => set({ selectedObject: obj }),

  // ─── Transform gizmo ────────────────────────────────────────────────────
  // mode: 'select' (no gizmo) | 'translate' | 'rotate' | 'scale'
  gizmoMode: 'translate',
  setGizmoMode: (mode) => set({ gizmoMode: mode }),

  // space: 'world' | 'local'
  gizmoSpace: 'world',
  setGizmoSpace: (space) => set({ gizmoSpace: space }),

  // Snapping: master toggle + per-mode increments
  snap: { enabled: false, translate: 1, rotate: 15, scale: 0.25 },
  setSnapEnabled: (enabled) =>
    set((state) => ({ snap: { ...state.snap, enabled } })),
  setSnapValue: (key, value) =>
    set((state) => ({ snap: { ...state.snap, [key]: value } })),

  // Live scene object list — synced from SceneManager
  sceneObjects: [],
  setSceneObjects: (objects) => set({ sceneObjects: objects }),

  // Imported assets shown in the Content Browser
  // Each: { id, name, type, ext, assetId, sceneId }
  importedAssets: [],
  addImportedAsset: (asset) =>
    set((state) => ({ importedAssets: [...state.importedAssets, asset] })),
  setImportedAssets: (assets) => set({ importedAssets: assets }),
  updateSceneObjectName: (sceneId, name) =>
    set((state) => ({
      sceneObjects: state.sceneObjects.map((o) =>
        o.sceneId === sceneId ? { ...o, name } : o
      ),
    })),

  // Engine log entries
  // Each: { id, level: 'info'|'warn'|'error', message, timestamp }
  logEntries: [],
  addLog: (level, message) =>
    set((state) => ({
      logEntries: [
        ...state.logEntries,
        {
          id:        `log_${Date.now()}_${Math.random()}`,
          level,
          message,
          timestamp: new Date().toLocaleTimeString(),
        },
      ],
    })),
  clearLogs: () => set({ logEntries: [] }),
}))

export default useEditorStore
