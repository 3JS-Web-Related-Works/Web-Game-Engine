/**
 * Asset/index.js
 * Barrel export for all asset-related systems.
 *
 * Usage:
 *   import { assetRegistry, assetLoader, AssetType, importGLTF } from './Asset/index.js'
 */

export { AssetType, AssetRegistry, assetRegistry } from './AssetRegistry.js'
export { AssetLoader, assetLoader }                from './AssetLoader.js'
export { importGLTF }                              from './importGLTF.js'
