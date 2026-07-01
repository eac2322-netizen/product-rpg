import { useState, useEffect } from 'react'
import { db, exportData, importData, getCategories } from '../lib/db'

const EMPTY_FORM = { name: '', partNumber: '', category: '', newCategory: '', description: '', useCase: '', notes: '' }

export default function AdminScreen() {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [form, setForm] = useState(EMPTY_FORM)
  const [editId, setEditId] = useState(null)
  const [view, setView] = useState('list') // list | form
  const [deleteConfirm, setDeleteConfirm] = useState(null)
  const [message, setMessage] = useState('')

  useEffect(() => { load() }, [])

  async function load() {
    const prods = await db.products.orderBy('category').toArray()
    setProducts(prods)
    const cats = await getCategories()
    setCategories(cats)
  }

  function startAdd() {
    setForm(EMPTY_FORM)
    setEditId(null)
    setView('form')
  }

  function startEdit(p) {
    setForm({ ...p, newCategory: '' })
    setEditId(p.id)
    setView('form')
  }

  async function saveProduct() {
    const category = form.newCategory.trim() || form.category.trim()
    if (!form.name.trim() || !form.partNumber.trim() || !category) {
      flash('Name, Part #, and Category are required.')
      return
    }
    const record = {
      name: form.name.trim(),
      partNumber: form.partNumber.trim(),
      category,
      description: form.description.trim(),
      useCase: form.useCase.trim(),
      notes: form.notes.trim(),
    }

    if (editId) {
      await db.products.update(editId, record)
      // Update category in cardProgress too
      await db.cardProgress.where('productId').equals(editId).modify({ category })
    } else {
      const id = await db.products.add({ ...record, addedAt: Date.now() })
      await db.cardProgress.add({
        productId: id,
        category,
        easeFactor: 2.5,
        interval: 0,
        repetitions: 0,
        dueDate: Date.now(),
        lastReviewDate: null,
        lastRating: null,
      })
    }

    await load()
    setView('list')
    flash(editId ? 'Product updated!' : 'Product added!')
  }

  async function deleteProduct(id) {
    await db.products.delete(id)
    await db.cardProgress.delete(id)
    setDeleteConfirm(null)
    await load()
    flash('Deleted.')
  }

  async function handleExport() {
    const json = await exportData()
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `product-rpg-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function handleImport(e) {
    const file = e.target.files[0]
    if (!file) return
    const text = await file.text()
    await importData(text)
    await load()
    flash('Data imported!')
  }

  function flash(msg) {
    setMessage(msg)
    setTimeout(() => setMessage(''), 3000)
  }

  function f(key) {
    return e => setForm(prev => ({ ...prev, [key]: e.target.value }))
  }

  const inputClass = "w-full bg-[var(--color-stone)] border border-[var(--color-shadow)] rounded-lg px-3 py-2 text-[var(--color-parchment)] text-sm outline-none focus:ring-2 focus:ring-[var(--color-gold)]"
  const labelClass = "font-rpg text-[6px] text-[var(--color-parchment-dim)] block mb-1"

  if (view === 'form') {
    return (
      <div className="min-h-dvh bg-[var(--color-void)] p-4">
        <div className="flex items-center justify-between mb-4">
          <h1 className="font-rpg text-[9px] text-[var(--color-gold)]">{editId ? 'EDIT PRODUCT' : 'ADD PRODUCT'}</h1>
          <button className="text-[var(--color-parchment-dim)] text-sm" onClick={() => setView('list')}>✕ Cancel</button>
        </div>

        <div className="space-y-3">
          <div>
            <label className={labelClass}>PRODUCT NAME *</label>
            <input type="text" value={form.name} onChange={f('name')} className={inputClass} placeholder="HydroSeal Pro" />
          </div>
          <div>
            <label className={labelClass}>PART NUMBER *</label>
            <input type="text" value={form.partNumber} onChange={f('partNumber')} className={inputClass} placeholder="HS-4420-A" />
          </div>
          <div>
            <label className={labelClass}>CATEGORY *</label>
            {categories.length > 0 && (
              <select value={form.category} onChange={f('category')} className={`${inputClass} mb-2`}>
                <option value="">— Select existing —</option>
                {categories.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            )}
            <input type="text" value={form.newCategory} onChange={f('newCategory')} className={inputClass} placeholder="Or type a new category..." />
          </div>
          <div>
            <label className={labelClass}>DESCRIPTION</label>
            <input type="text" value={form.description} onChange={f('description')} className={inputClass} placeholder="What is this product?" />
          </div>
          <div>
            <label className={labelClass}>USE CASE *</label>
            <textarea value={form.useCase} onChange={f('useCase')} className={`${inputClass} resize-none`} rows={3} placeholder="When/where would you use this?" />
          </div>
          <div>
            <label className={labelClass}>NOTES (optional)</label>
            <input type="text" value={form.notes} onChange={f('notes')} className={inputClass} placeholder="Sizes, ratings, gotchas..." />
          </div>
        </div>

        <button
          className="w-full mt-6 py-3 bg-[var(--color-gold)] text-[var(--color-void)] font-rpg text-[8px] rounded-lg hover:brightness-110"
          onClick={saveProduct}
        >
          {editId ? 'SAVE CHANGES' : 'ADD TO TOME'}
        </button>
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-[var(--color-void)] p-4">
      <h1 className="font-rpg text-[9px] text-[var(--color-gold)] mb-4">ADMIN PANEL</h1>

      {message && (
        <div className="mb-3 px-3 py-2 bg-[var(--color-xp-dim)] border border-[var(--color-xp)] rounded-lg text-sm text-[var(--color-parchment)] animate-slide-in">
          {message}
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-2 mb-4">
        <button
          className="flex-1 py-2 bg-[var(--color-gold)] text-[var(--color-void)] font-rpg text-[7px] rounded-lg hover:brightness-110"
          onClick={startAdd}
        >
          + ADD PRODUCT
        </button>
        <button
          className="px-3 py-2 border border-[var(--color-stone)] text-[var(--color-parchment-dim)] text-xs rounded-lg hover:border-[var(--color-gold)]"
          onClick={handleExport}
          title="Export backup"
        >
          ⬇ Export
        </button>
        <label className="px-3 py-2 border border-[var(--color-stone)] text-[var(--color-parchment-dim)] text-xs rounded-lg hover:border-[var(--color-gold)] cursor-pointer" title="Import backup">
          ⬆ Import
          <input type="file" accept=".json" className="hidden" onChange={handleImport} />
        </label>
      </div>

      {products.length === 0 ? (
        <div className="text-center py-12 space-y-3">
          <div className="text-5xl">📦</div>
          <p className="font-rpg text-[8px] text-[var(--color-parchment-dim)]">NO PRODUCTS YET</p>
          <p className="text-sm text-[var(--color-parchment-dim)]">Add your first product to begin building your quest.</p>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-xs text-[var(--color-parchment-dim)] mb-2">{products.length} product{products.length !== 1 ? 's' : ''}</p>
          {products.map(p => (
            <div key={p.id} className="bg-[var(--color-dungeon)] border border-[var(--color-stone)] rounded-lg p-3 flex items-center gap-2">
              <div className="flex-1 min-w-0">
                <p className="font-rpg text-[7px] text-[var(--color-parchment)] truncate">{p.name}</p>
                <p className="font-mono text-[10px] text-[var(--color-gold)]">{p.partNumber}</p>
                <p className="text-[9px] text-[var(--color-mist)]">{p.category}</p>
              </div>
              <button
                className="shrink-0 px-2 py-1 text-xs text-[var(--color-parchment-dim)] hover:text-[var(--color-parchment)] border border-[var(--color-stone)] rounded"
                onClick={() => startEdit(p)}
              >
                Edit
              </button>
              {deleteConfirm === p.id ? (
                <div className="flex gap-1 shrink-0">
                  <button className="px-2 py-1 text-xs bg-[var(--color-hp)] text-white rounded" onClick={() => deleteProduct(p.id)}>Yes</button>
                  <button className="px-2 py-1 text-xs border border-[var(--color-stone)] text-[var(--color-parchment-dim)] rounded" onClick={() => setDeleteConfirm(null)}>No</button>
                </div>
              ) : (
                <button
                  className="shrink-0 px-2 py-1 text-xs text-[var(--color-hp)] border border-[var(--color-hp-dim)] rounded hover:bg-[var(--color-hp-dim)]"
                  onClick={() => setDeleteConfirm(p.id)}
                >
                  Del
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
