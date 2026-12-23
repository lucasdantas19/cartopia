import { CourierCatalog } from './domain/delivery/CourierCatalog'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js')
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CourierCatalog>
      <App />
    </CourierCatalog>
  </StrictMode>,
)
