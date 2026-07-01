import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { db, getOrCreateProfile, getCategories, getZoneStats } from '../lib/db'
import { HPBar, XPBar } from '../components/StatBar'
import { xpToNextLevel } from '../lib/sm2'

const ZONE_ICONS = ['🏰', '⚗️', '🔮', '🌋', '🗡️', '🛡️', '💎', '👁️', '🐉', '⚡']

export default function MapScreen() {
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null)
  const [zones, setZones] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    load()
  }, [])

  async function load() {
    const p = await getOrCreateProfile()
    setProfile(p)
    const cats = await getCategories()
    const zoneData = await Promise.all(
      cats.map(async (cat, i) => {
        const stats = await getZoneStats(cat)
        const isFirst = i === 0
        const prevCat = i > 0 ? cats[i - 1] : null
        let locked = false
        if (!isFirst && prevCat) {
          const prevStats = await getZoneStats(prevCat)
          const prevPct = prevStats.total > 0 ? prevStats.mastered / prevStats.total : 0
          locked = !p.unlockedZones.includes(cat) && prevPct < 0.8
        }
        const pct = stats.total > 0 ? Math.round((stats.mastered / stats.total) * 100) : 0
        return { name: cat, ...stats, pct, locked, icon: ZONE_ICONS[i % ZONE_ICONS.length] }
      })
    )
    setZones(zoneData)
    setLoading(false)
  }

  if (loading) return <LoadingScreen />

  const noProducts = zones.length === 0

  return (
    <div className="min-h-dvh bg-[var(--color-void)] p-4">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-1">
          <h1 className="font-rpg text-[10px] text-[var(--color-gold)]">REALM MAP</h1>
          <span className="font-rpg text-[8px] text-[var(--color-parchment-dim)]">LVL {profile?.level}</span>
        </div>
        <div className="space-y-2">
          <HPBar hp={profile?.hp ?? 100} maxHp={profile?.maxHp ?? 100} />
          <XPBar xp={profile?.xp ?? 0} nextLevel={xpToNextLevel(profile?.level ?? 1)} />
        </div>
      </div>

      {noProducts ? (
        <EmptyState navigate={navigate} />
      ) : (
        <div className="space-y-3">
          {zones.map((zone, i) => (
            <ZoneCard key={zone.name} zone={zone} index={i} navigate={navigate} />
          ))}
        </div>
      )}
    </div>
  )
}

function ZoneCard({ zone, index, navigate }) {
  const canBoss = zone.pct >= 80 && !zone.locked
  const due = zone.due > 0

  return (
    <div
      className={`rounded-xl border p-4 transition-all ${
        zone.locked
          ? 'border-[var(--color-stone)] bg-[var(--color-dungeon)] opacity-60'
          : due
          ? 'border-[var(--color-gold)] bg-[var(--color-dungeon)] cursor-pointer hover:bg-[var(--color-stone)]'
          : 'border-[var(--color-stone)] bg-[var(--color-dungeon)] cursor-pointer hover:bg-[var(--color-stone)]'
      }`}
      onClick={() => !zone.locked && navigate(`/battle/${encodeURIComponent(zone.name)}`)}
    >
      <div className="flex items-center gap-3">
        <div className="text-3xl">{zone.locked ? '🔒' : zone.icon}</div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <span className="font-rpg text-[9px] text-[var(--color-parchment)] truncate">{zone.name.toUpperCase()}</span>
            {!zone.locked && due && (
              <span className="text-[var(--color-gold)] font-rpg text-[7px] ml-2 shrink-0">{zone.due} DUE</span>
            )}
          </div>
          <div className="mt-2">
            <div className="flex items-center justify-between text-[10px] text-[var(--color-parchment-dim)] mb-1">
              <span>{zone.mastered}/{zone.total} mastered</span>
              <span>{zone.pct}%</span>
            </div>
            <div className="h-2 bg-[var(--color-stone)] rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--color-gold)] transition-all"
                style={{ width: `${zone.pct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {canBoss && (
        <button
          className="mt-3 w-full py-2 rounded-lg bg-[var(--color-gold)] text-[var(--color-void)] font-rpg text-[7px] hover:brightness-110 transition-all animate-pulse-gold"
          onClick={e => { e.stopPropagation(); navigate(`/boss/${encodeURIComponent(zone.name)}`) }}
        >
          ⚔ BOSS BATTLE AVAILABLE ⚔
        </button>
      )}
    </div>
  )
}

function EmptyState({ navigate }) {
  return (
    <div className="flex flex-col items-center justify-center h-64 text-center space-y-4">
      <div className="text-6xl">📜</div>
      <p className="font-rpg text-[8px] text-[var(--color-gold)]">THE REALM AWAITS</p>
      <p className="text-[var(--color-parchment-dim)] text-sm">No products yet. Add them in the Admin panel to begin your quest.</p>
      <button
        className="mt-2 px-6 py-3 bg-[var(--color-gold)] text-[var(--color-void)] font-rpg text-[8px] rounded-lg hover:brightness-110"
        onClick={() => navigate('/admin')}
      >
        ADD PRODUCTS
      </button>
    </div>
  )
}

function LoadingScreen() {
  return (
    <div className="flex items-center justify-center h-dvh">
      <p className="font-rpg text-[10px] text-[var(--color-gold)] animate-pulse">LOADING...</p>
    </div>
  )
}
