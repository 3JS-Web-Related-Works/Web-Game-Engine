import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './UI/app'

const root = createRoot(document.getElementById('ui-root'))
root.render(<App />)
