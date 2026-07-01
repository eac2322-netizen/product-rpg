import { useState, useEffect } from 'react'
import { db, getOrCreateProfile, getCategories, getZoneStats } from '../lib/db'
import { HPBar, XPBar } from '../components/StatBar'
import { xpToNextLevel } from '../lib/sm2'

export default function StatsScreen() {
  const [profile, setProfile] = useState(null)
  const [zones, setZones] = useState([])
  const [totalProducts, setTotalProducts] = useState(0)
  const [totalMastered, setTotalMastered] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    load()
  }, [])

  async function load() {
    const p = await getOrCreateProfile()
    setProfile(p)
    const cats = await getCategories()
    let mastered = 0
    let total = 0
    const zoneData = await Promise.all(cats.map(async cat => {
      const stats = await getZoneStats(cat)
      mastered += stats.mastered
      total += stats.total
      return { name: cat, ...stats, pct: stats.total > 0 ? Math.round((stats.mastered / stats.total) * 100) : 0 }
    }))
    setZones(zoneData)
    setTotalProducts(total)
    setTotalMastered(mastered)
    setLoading(false)
  }

  if (loading) {
    return <div className="flex items-center justify-center h-dvh"><p className="font-rpg text-[10px] text-[var(--color-gold)] animate-pulse">LOADING...</p></div>
  }

  const overallPct = totalProducts > 0 ? Math.round((totalMastered / totalProducts) * 100) : 0

  return (
    <div className="min-h-dvh bg-[var(--color-void)] p-4 space-y-6">
      <h1 className="font-rpg text-[10px] text-[var(--color-gold)]">CHARACTER STATS</h1>

      {/* Player card */}
      <div className="bg-[var(--color-dungeon)] border border-[var(--color-stone)] rounded-xl p-4 space-y-3">
        <div className="flex items-center gap-4">
          <div className="text-5xl">⚔️</div>
          <div className="flex-1">
            <p className="font-rpg text-[8px] text-[var(--color-parchment-dim)]">LEVEL</p>
            <p className="font-rpg text-2xl text-[var(--color-gold)]">{profile?.level}</p>
          </div>
          <div className="text-right">
            <p className="font-rpg text-[7px] text-[var(--color-ember)]">🔥 STREAK</p>
            <p className="font-rpg text-xl text-[var(--color-ember)]">{profile?.streak}</p>
          </div>
        </div>
        <HPBar hp={profile?.hp ?? 100} maxHp={profile?.maxHp ?? 100} />
        <XPBar xp={profile?.xp ?? 0} nextLevel={xpToNextLevel(profile?.level ?? 1)} />
      </div>

      {/* Overall progress */}
      <div className="bg-[var(--color-dungeon)] border border-[var(--color-stone)] rounded-xl p-4">
        <div className="flex justify-between items-center mb-3">
          <span className="font-rpg text-[8px] text-[var(--color-parchment-dim)]">TOTAL MASTERY</span>
          <span className="font-rpg text-[10px] text-[var(--color-gold)]">{overallPct}%</span>
        </div>
        <div className="h-4 bg-[var(--color-stone)] rounded-full overflow-hidden">
          <div className="h-full bg-[var(--color-gold)] rounded-full transition-all" style={{ width: `${overallPct}%` }} />
        </div>
        <p className="text-xs text-[var(--color-parchment-dim)] mt-2">{totalMastered}/{totalProducts} products mastered</p>
      </div>

      {/* Zone breakdown */}
      <div className="space-y-2">
        <p className="font-rpg text-[8px] text-[var(--color-parchment-dim)]">ZONE PROGRESS</p>
        {zones.length === 0 ? (
          <p className="text-[var(--color-parchment-dim)] text-sm">No zones yet — add products in Admin.</p>
        ) : (
          zones.map(zone => (
            <div key={zone.name} className="bg-[var(--color-dungeon)] border border-[var(--color-stone)] rounded-lg p-3">
              <div className="flex justify-between text-sm mb-1">
                <span className="text-[var(--color-parchment)]">{zone.name}</span>
                <span className="text-[var(--color-parchment-dim)]">{zone.mastered}/{zone.total}</span>
              </div>
              <div className="h-2 bg-[var(--color-stone)] rounded-full overflow-hidden">
                <div className="h-full rounded-full bg-[var(--color-gold)] transition-all" style={{ width: `${zone.pct}%` }} />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
