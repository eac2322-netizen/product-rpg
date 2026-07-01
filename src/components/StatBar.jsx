export function HPBar({ hp, maxHp }) {
  const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100))
  const color = pct > 50 ? 'var(--color-hp)' : pct > 25 ? 'var(--color-ember)' : 'var(--color-hp)'
  const pulse = pct <= 25

  return (
    <div className="flex items-center gap-2">
      <span className="text-[var(--color-hp)] font-rpg text-[8px]">HP</span>
      <div className="flex-1 h-3 bg-[var(--color-stone)] rounded-full overflow-hidden border border-[var(--color-hp-dim)]">
        <div
          className={`h-full rounded-full transition-all duration-500 ${pulse ? 'animate-hp-pulse' : ''}`}
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
      <span className="text-[var(--color-parchment-dim)] text-xs w-16 text-right">{hp}/{maxHp}</span>
    </div>
  )
}

export function XPBar({ xp, nextLevel }) {
  const pct = Math.min(100, (xp / nextLevel) * 100)

  return (
    <div className="flex items-center gap-2">
      <span className="text-[var(--color-xp)] font-rpg text-[8px]">XP</span>
      <div className="flex-1 h-3 bg-[var(--color-stone)] rounded-full overflow-hidden border border-[var(--color-xp-dim)]">
        <div
          className="h-full rounded-full bg-[var(--color-xp)] transition-all duration-700"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-[var(--color-parchment-dim)] text-xs w-16 text-right">{xp}/{nextLevel}</span>
    </div>
  )
}
