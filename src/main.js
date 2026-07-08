/**
 * main.js — boot only.
 * Reads the renderer preference, creates the EditorEngine,
 * connects the UI bridge, starts the loop.
 * The editor boots into an empty untitled level — content comes from
 * the Content Browser (import + drag-drop) and the Environment Mixer.
 */

import { EditorEngine }     from './Editor/EditorEngine.js'
import { initEngineBridge } from './UI/engineBridge.js'
import { registerPresets }  from './Editor/Presets.js'

async function main() {
  const saved  = localStorage.getItem('rendererType') ?? 'auto'
  const prefer = saved === 'auto' ? undefined : saved

  const editor = await EditorEngine.create({ prefer })

  initEngineBridge(editor)

  // Renderer switches reload the page — bring the scene back if one
  // was snapshotted (see ProjectSubsystem.snapshotToSessionAndReload).
  await editor.getSubsystem('project').restoreFromSession()

  // Built-in primitive assets (Cube, Sphere, …) — idempotent, so it's
  // safe after a session restore that already carried them.
  registerPresets(editor)

  editor.start()
}

main()
