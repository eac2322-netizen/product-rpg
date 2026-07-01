import { useState, useEffect } from 'react'
import { db } from '../lib/db'

export default function BestiaryScreen() {
  const [products, setProducts] = useState([])
  const [search, setSearch] = useState('')
  const [selectedCat, setSelectedCat] = useState('All')
  const [categories, setCategories] = useState([])
  const [progress, setProgress] = useState({})
  const [selected, setSelected] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    load()
  }, [])

  async function load() {
    const prods = await db.products.toArray()
    const cats = ['All', ...new Set(prods.map(p => p.category))].filter(Boolean)
    setCategories(cats)

    const prog = {}
    for (const p of prods) {
      const card = await db.cardProgress.get(p.id)
      prog[p.id] = card ? card.interval : 0
    }
    setProgress(prog)
    setProducts(prods)
    setLoading(false)
  }

  const filtered = products.filter(p => {
    const matchCat = selectedCat === 'All' || p.category === selectedCat
    const q = search.toLowerCase()
    const matchSearch = !q || p.name.toLowerCase().includes(q) || p.partNumber.toLowerCase().includes(q)
    return matchCat && matchSearch
  })

  const isMastered = (id) => (progress[id] || 0) >= 21

  if (loading) {
    return <div className="flex items-center justify-center h-dvh"><p className="font-rpg text-[10px] text-[var(--color-gold)] animate-pulse">LOADING...</p></div>
  }

  return (
    <div className="min-h-dvh bg-[var(--color-void)] p-4">
      <h1 className="font-rpg text-[10px] text-[var(--color-gold)] mb-4">PRODUCT TOME</h1>

      {/* Search */}
      <input
        type="text"
        value={search}
        onChange={e => setSearch(e.target.value)}
        placeholder="Search name or part #..."
        className="w-full bg-[var(--color-dungeon)] border border-[var(--color-stone)] rounded-lg px-3 py-2 text-[var(--color-parchment)] text-sm outline-none focus:ring-2 focus:ring-[var(--color-gold)] mb-3"
      />

      {/* Category filter */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-4">
        {categories.map(cat => (
          <button
            key={cat}
            onClick={() => setSelectedCat(cat)}
            className={`shrink-0 px-3 py-1 rounded-full text-xs border transition-colors ${
              selectedCat === cat
                ? 'bg-[var(--color-gold)] text-[var(--color-void)] border-[var(--color-gold)]'
                : 'border-[var(--color-stone)] text-[var(--color-parchment-dim)] hover:border-[var(--color-gold)]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Product grid */}
      {filtered.length === 0 ? (
        <p className="text-center text-[var(--color-parchment-dim)] mt-12">No products found.</p>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {filtered.map(p => {
            const mastered = isMastered(p.id)
            const interval = progress[p.id] || 0
            return (
              <button
                key={p.id}
                className={`text-left rounded-xl border p-3 transition-all hover:brightness-110 ${
                  mastered
                    ? 'border-[var(--color-gold)] bg-[var(--color-dungeon)]'
                    : 'border-[var(--color-stone)] bg-[var(--color-dungeon)]'
                }`}
                onClick={() => setSelected(p)}
              >
                <div className="text-2xl mb-1">{mastered ? '⭐' : interval > 0 ? '🔮' : '❓'}</div>
                <p className="font-rpg text-[6px] text-[var(--color-parchment)] line-clamp-2">{p.name}</p>
                <p className={`font-mono text-[10px] mt-1 ${mastered ? 'text-[var(--color-gold)]' : 'text-[var(--color-parchment-dim)]'}`}>
                  {mastered ? p.partNumber : interval > 0 ? p.partNumber : '???-????'}
                </p>
                <p className="text-[9px] text-[var(--color-mist)] mt-1">{p.category}</p>
              </button>
            )
          })}
        </div>
      )}

      {/* Product detail modal */}
      {selected && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-end" onClick={() => setSelected(null)}>
          <div
            className="w-full max-w-lg mx-auto bg-[var(--color-dungeon)] border-t border-[var(--color-stone)] rounded-t-2xl p-5 space-y-3 animate-slide-in"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-rpg text-[9px] text-[var(--color-gold)]">{selected.name}</h2>
                <p className="font-mono text-sm text-[var(--color-parchment)] mt-1">{selected.partNumber}</p>
              </div>
              <button className="text-[var(--color-parchment-dim)] text-xl" onClick={() => setSelected(null)}>✕</button>
            </div>
            <div className="inline-block px-2 py-0.5 bg-[var(--color-stone)] rounded text-xs text-[var(--color-parchment-dim)]">
              {selected.category}
            </div>
            <div>
              <p className="font-rpg text-[6px] text-[var(--color-parchment-dim)] mb-1">DESCRIPTION</p>
              <p className="text-sm text-[var(--color-parchment)]">{selected.description}</p>
            </div>
            <div>
              <p className="font-rpg text-[6px] text-[var(--color-parchment-dim)] mb-1">USE CASE</p>
              <p className="text-sm text-[var(--color-parchment)]">{selected.useCase}</p>
            </div>
            {selected.notes && (
              <div>
                <p className="font-rpg text-[6px] text-[var(--color-parchment-dim)] mb-1">NOTES</p>
                <p className="text-xs text-[var(--color-parchment-dim)] italic">{selected.notes}</p>
              </div>
            )}
            <div className="border-t border-[var(--color-stone)] pt-3">
              <p className="text-xs text-[var(--color-parchment-dim)]">
                Memory: {isMastered(selected.id) ? '⭐ Mastered' : progress[selected.id] > 0 ? `${progress[selected.id]}d interval` : 'Not studied yet'}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
