import { useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout'
import MapScreen from './screens/MapScreen'
import BattleScreen from './screens/BattleScreen'
import BossScreen from './screens/BossScreen'
import BestiaryScreen from './screens/BestiaryScreen'
import StatsScreen from './screens/StatsScreen'
import AdminScreen from './screens/AdminScreen'
import { seedIfEmpty } from './lib/seed'

export default function App() {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    seedIfEmpty().then(() => setReady(true))
  }, [])

  if (!ready) {
    return (
      <div className="flex items-center justify-center min-h-dvh bg-[var(--color-void)]">
        <p className="font-rpg text-[10px] text-[var(--color-gold)] animate-pulse">LOADING REALM...</p>
      </div>
    )
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/map" replace />} />
        <Route path="/battle/:zoneId" element={<BattleScreen />} />
        <Route path="/boss/:zoneId" element={<BossScreen />} />
        <Route element={<Layout />}>
          <Route path="/map" element={<MapScreen />} />
          <Route path="/bestiary" element={<BestiaryScreen />} />
          <Route path="/stats" element={<StatsScreen />} />
          <Route path="/admin" element={<AdminScreen />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
