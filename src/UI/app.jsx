import React from 'react'
import TopBar          from './components/TopBar'
import ViewportToolbar from './components/ViewportToolbar'
import Sidebar         from './components/Sidebar'
import BottomBar       from './components/BottomBar'
import EnvironmentMixer  from './components/windows/EnvironmentMixer'
import PlaceActors       from './components/windows/PlaceActors'
import StaticMeshDetails from './components/windows/StaticMeshDetails'
import { IconSprite }  from './components/IconSprite'

export default function App() {
  return (
    <div className="fixed inset-0 flex flex-col pointer-events-none select-none font-sans antialiased">
      {/* Single SVG sprite sheet — every <Icon> in the app references it */}
      <IconSprite />
      <TopBar />
      <div className="flex flex-1 overflow-hidden">
        {/* Viewport area — Three.js canvas sits behind this */}
        <div className="flex-1 flex flex-col min-w-0">
          <ViewportToolbar />
          <div className="flex-1" />
        </div>
        <Sidebar />
      </div>
      <BottomBar />

      {/* Floating windows */}
      <EnvironmentMixer />
      <PlaceActors />
      <StaticMeshDetails />
    </div>
  )
}
