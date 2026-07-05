/**
 * importGLTF.js
 * Loads a GLTF/GLB File object, registers it in the AssetRegistry,
 * adds it to the SceneManager, and syncs the Zustand store.
 */

import { GLTFLoader }                from 'three/examples/jsm/loaders/GLTFLoader.js'
import { assetRegistry, AssetType }  from './AssetRegistry.js'
import { sceneManager }              from '../SceneManager.js'
import { syncScene }                 from '../sceneSync.js'
import { log }                       from '../EngineLogger.js'

const loader = new GLTFLoader()

/**
 * @param {File} file
 * @returns {Promise<{ assetId: string, sceneId: string, name: string }>}
 */
export async function importGLTF(file) {
  const objectURL = URL.createObjectURL(file)
  log('info', `[Import] Loading "${file.name}" (${(file.size / 1024).toFixed(1)} KB)…`)

  try {
    const gltf = await new Promise((resolve, reject) => {
      loader.load(objectURL, resolve, undefined, reject)
    })

    const name    = file.name.replace(/\.(gltf|glb)$/i, '')
    const assetId = assetRegistry.register({
      name,
      type: AssetType.MESH,
      path: objectURL,
      tags: ['imported'],
    })

    const root = gltf.scene
    root.name              = name
    root.userData._type    = 'mesh'
    root.userData._assetId = assetId

    const sceneId = sceneManager.addObject(root)
    syncScene()

    log('info', `[Import] "${name}" added to scene (assetId: ${assetId}, sceneId: ${sceneId})`)
    return { assetId, sceneId, name }

  } catch (err) {
    log('error', `[Import] Failed to load "${file.name}": ${err.message}`)
    throw err
  }
}
