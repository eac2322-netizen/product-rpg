import Dexie from 'dexie'

export const db = new Dexie('ProductRPG')

db.version(1).stores({
  products: '++id, category, name, partNumber',
  cardProgress: 'productId, dueDate, category',
  playerProfile: '++id',
})

export async function getOrCreateProfile() {
  let profile = await db.playerProfile.toCollection().first()
  if (!profile) {
    const id = await db.playerProfile.add({
      level: 1,
      xp: 0,
      hp: 100,
      maxHp: 100,
      streak: 0,
      unlockedZones: [],
      lastSessionDate: null,
    })
    profile = await db.playerProfile.get(id)
  }
  return profile
}

export async function updateProfile(changes) {
  const profile = await getOrCreateProfile()
  await db.playerProfile.update(profile.id, changes)
}

export async function getCategories() {
  const products = await db.products.toArray()
  const cats = [...new Set(products.map(p => p.category))].filter(Boolean)
  return cats.sort()
}

export async function getDueCards(category, limit = 20) {
  const now = Date.now()
  let query = db.cardProgress.where('dueDate').belowOrEqual(now)
  if (category) {
    query = db.cardProgress
      .where('category')
      .equals(category)
      .filter(c => c.dueDate <= now)
  }
  const due = await query.toArray()
  // Shuffle and limit
  for (let i = due.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [due[i], due[j]] = [due[j], due[i]]
  }
  return due.slice(0, limit)
}

export async function getZoneStats(category) {
  const products = await db.products.where('category').equals(category).toArray()
  const now = Date.now()
  let mastered = 0
  let due = 0
  for (const p of products) {
    const progress = await db.cardProgress.get(p.id)
    if (!progress) { due++; continue }
    if (progress.interval >= 21) mastered++
    if (progress.dueDate <= now) due++
  }
  return { total: products.length, mastered, due }
}

export async function exportData() {
  const products = await db.products.toArray()
  const cardProgress = await db.cardProgress.toArray()
  const playerProfile = await db.playerProfile.toArray()
  return JSON.stringify({ products, cardProgress, playerProfile }, null, 2)
}

export async function importData(jsonString) {
  const data = JSON.parse(jsonString)
  await db.transaction('rw', db.products, db.cardProgress, db.playerProfile, async () => {
    await db.products.clear()
    await db.cardProgress.clear()
    await db.playerProfile.clear()
    if (data.products?.length) await db.products.bulkAdd(data.products)
    if (data.cardProgress?.length) await db.cardProgress.bulkAdd(data.cardProgress)
    if (data.playerProfile?.length) await db.playerProfile.bulkAdd(data.playerProfile)
  })
}
