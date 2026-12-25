import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import HouseholdGate from './components/HouseholdGate/HouseholdGate'
import AuthGate from './components/AuthGate/AuthGate'
import { startVersionCheck } from './utils/version'
import { startSafeReload } from './utils/safeReload'
import './styles/tokens.css'
import './styles/global.css'
import './styles/presentation.css'

startVersionCheck()
startSafeReload()

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthGate>
      <HouseholdGate>
        <App />
      </HouseholdGate>
    </AuthGate>
  </React.StrictMode>
)
