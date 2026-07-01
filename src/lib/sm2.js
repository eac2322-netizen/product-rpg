// SM-2 spaced repetition algorithm
// rating: 0=Again, 1=Hard, 2=Good, 3=Easy
export function sm2(card, rating) {
  let { easeFactor = 2.5, interval = 0, repetitions = 0 } = card || {}

  if (rating < 2) {
    // Failed — reset
    repetitions = 0
    interval = 1
  } else {
    if (repetitions === 0) {
      interval = 1
    } else if (repetitions === 1) {
      interval = 6
    } else {
      interval = Math.round(interval * easeFactor)
    }
    repetitions++
  }

  // Update ease factor
  easeFactor = Math.max(1.3, easeFactor + 0.1 - (3 - rating) * (0.08 + (3 - rating) * 0.02))

  // Cap interval at 365 days
  interval = Math.min(interval, 365)

  const dueDate = Date.now() + interval * 24 * 60 * 60 * 1000

  return { easeFactor, interval, repetitions, dueDate, lastRating: rating, lastReviewDate: Date.now() }
}

// XP awarded per rating
export const XP_TABLE = { 0: 0, 1: 10, 2: 25, 3: 50 }

// HP lost per wrong rating
export const HP_TABLE = { 0: 15, 1: 5, 2: 0, 3: 0 }

export function xpToNextLevel(level) {
  return level * 100
}

export function applyXP(profile, xpGain) {
  let { level, xp } = profile
  xp += xpGain
  while (xp >= xpToNextLevel(level)) {
    xp -= xpToNextLevel(level)
    level++
  }
  return { level, xp }
}
