/**
 * main.js — boot only.
 * Reads the renderer preference, creates the EditorEngine,
 * connects the UI bridge, loads test content, starts the loop.
 */

import { EditorEngine }     from './Editor/EditorEngine.js'
import { initEngineBridge } from './UI/engineBridge.js'
import { buildTestLevel }   from './Editor/TestLevel.js'

async function main() {
  const saved  = localStorage.getItem('rendererType') ?? 'auto'
  const prefer = saved === 'auto' ? undefined : saved

  const editor = await EditorEngine.create({ prefer })

  initEngineBridge(editor)
  buildTestLevel(editor)

  editor.start()
}

main()
