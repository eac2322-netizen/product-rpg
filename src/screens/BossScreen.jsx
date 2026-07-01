import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { db, getOrCreateProfile, updateProfile } from '../lib/db'
import { XP_TABLE, applyXP } from '../lib/sm2'
import { sm2 } from '../lib/sm2'

const PASS_THRESHOLD = 0.8
const TIME_PER_CARD = 60 // seconds

export default function BossScreen() {
  const { zoneId } = useParams()
  const navigate = useNavigate()
  const zone = decodeURIComponent(zoneId)

  const [phase, setPhase] = useState('intro') // intro | battle | reveal | result
  const [products, setProducts] = useState([])
  const [index, setIndex] = useState(0)
  const [partInput, setPartInput] = useState('')
  const [partCorrect, setPartCorrect] = useState(null)
  const [useCaseInput, setUseCaseInput] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [results, setResults] = useState([])
  const [timeLeft, setTimeLeft] = useState(TIME_PER_CARD)
  const [profile, setProfile] = useState(null)
  const timerRef = useRef(null)
  const partRef = useRef(null)

  useEffect(() => {
    load()
    return () => clearInterval(timerRef.current)
  }, [zone])

  async function load() {
    const p = await getOrCreateProfile()
    setProfile(p)
    const prods = await db.products.where('category').equals(zone).toArray()
    // Shuffle
    const shuffled = [...prods].sort(() => Math.random() - 0.5)
    setProducts(shuffled)
  }

  function startBattle() {
    setPhase('battle')
    setIndex(0)
    setResults([])
    startTimer()
    setTimeout(() => partRef.current?.focus(), 100)
  }

  function startTimer() {
    setTimeLeft(TIME_PER_CARD)
    clearInterval(timerRef.current)
    timerRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timerRef.current)
          handleTimeout()
          return 0
        }
        return prev - 1
      })
    }, 1000)
  }

  function handleTimeout() {
    const current = products[index]
    if (!current) return
    setResults(prev => [...prev, { product: current, partCorrect: false, useCaseRating: 0, timedOut: true }])
    advanceOrFinish(index)
  }

  function checkPart() {
    const current = products[index]
    const correct = partInput.trim().toLowerCase() === current.partNumber.trim().toLowerCase()
    setPartCorrect(correct)
  }

  function submitUseCase() {
    if (!useCaseInput.trim()) return
    clearInterval(timerRef.current)
    setSubmitted(true)
    setPhase('reveal')
  }

  function rateUseCase(rating) {
    const current = products[index]
    const effectiveRating = partCorrect === false ? Math.min(rating, 1) : rating
    setResults(prev => [...prev, { product: current, partCorrect, useCaseRating: rating, effectiveRating }])
    advanceOrFinish(index)
  }

  function advanceOrFinish(currentIndex) {
    const next = currentIndex + 1
    if (next >= products.length) {
      setPhase('result')
    } else {
      setIndex(next)
      setPartInput('')
      setPartCorrect(null)
      setUseCaseInput('')
      setSubmitted(false)
      setPhase('battle')
      startTimer()
      setTimeout(() => partRef.current?.focus(), 100)
    }
  }

  async function finishBoss(passed) {
    const totalXP = results.reduce((sum, r) => sum + (XP_TABLE[r.effectiveRating ?? 0] || 0), 0)

    // Update SM-2 for all cards
    for (const r of results) {
      const existing = await db.cardProgress.get(r.product.id)
      const newProgress = sm2(existing, r.effectiveRating ?? 0)
      await db.cardProgress.put({
        productId: r.product.id,
        category: zone,
        ...newProgress,
      })
    }

    if (passed) {
      const leveled = applyXP(profile, totalXP)
      const unlockedZones = [...new Set([...(profile.unlockedZones || []), zone])]
      await updateProfile({ ...leveled, unlockedZones })
    }

    navigate('/map')
  }

  const current = products[index]
  const timerPct = (timeLeft / TIME_PER_CARD) * 100
  const timerColor = timeLeft > 20 ? 'var(--color-xp)' : timeLeft > 10 ? 'var(--color-ember)' : 'var(--color-hp)'

  if (phase === 'intro') {
    return (
      <div className="min-h-dvh bg-[var(--color-void)] flex flex-col items-center justify-center p-6 text-center space-y-6">
        <div className="text-6xl animate-pulse">🐉</div>
        <div>
          <h1 className="font-rpg text-[10px] text-[var(--color-gold)] mb-2">BOSS BATTLE</h1>
          <p className="text-[var(--color-parchment-dim)] text-sm">{zone}</p>
        </div>
        <div className="bg-[var(--color-dungeon)] border border-[var(--color-stone)] rounded-xl p-4 text-left space-y-2 w-full max-w-xs">
          <p className="font-rpg text-[7px] text-[var(--color-parchment-dim)]">RULES</p>
          <ul className="text-sm text-[var(--color-parchment)] space-y-1">
            <li>• {products.length} products, {TIME_PER_CARD}s each</li>
            <li>• Type the exact part number</li>
            <li>• Describe the use case in your own words</li>
            <li>• Need {Math.ceil(products.length * PASS_THRESHOLD)}/{products.length} to pass</li>
          </ul>
        </div>
        <div className="flex flex-col gap-3 w-full max-w-xs">
          <button
            className="py-3 bg-[var(--color-gold)] text-[var(--color-void)] font-rpg text-[8px] rounded-lg hover:brightness-110 animate-pulse-gold"
            onClick={startBattle}
          >
            BEGIN BATTLE
          </button>
          <button
            className="py-2 text-[var(--color-parchment-dim)] text-sm"
            onClick={() => navigate('/map')}
          >
            Retreat
          </button>
        </div>
      </div>
    )
  }

  if (phase === 'result') {
    const correct = results.filter(r => (r.effectiveRating ?? 0) >= 2).length
    const passed = correct / products.length >= PASS_THRESHOLD
    return (
      <div className="min-h-dvh bg-[var(--color-void)] flex flex-col items-center justify-center p-6 text-center space-y-6">
        <div className="text-6xl">{passed ? '🏆' : '💀'}</div>
        <div>
          <h1 className={`font-rpg text-[10px] mb-2 ${passed ? 'text-[var(--color-gold)]' : 'text-[var(--color-hp)]'}`}>
            {passed ? 'VICTORY!' : 'DEFEATED'}
          </h1>
          <p className="text-[var(--color-parchment-dim)]">{correct}/{products.length} correct</p>
        </div>
        {passed && (
          <p className="text-[var(--color-xp)] font-rpg text-[8px]">ZONE UNLOCKED!</p>
        )}
        <div className="w-full max-w-xs space-y-2">
          {results.map((r, i) => (
            <div key={i} className="flex items-center justify-between text-sm bg-[var(--color-dungeon)] rounded-lg p-2">
              <span className="text-[var(--color-parchment)] truncate flex-1">{r.product.name}</span>
              <span className={`ml-2 font-mono text-xs ${(r.effectiveRating ?? 0) >= 2 ? 'text-[var(--color-xp)]' : 'text-[var(--color-hp)]'}`}>
                {(r.effectiveRating ?? 0) >= 2 ? '✓' : '✗'}
              </span>
            </div>
          ))}
        </div>
        <button
          className={`w-full max-w-xs py-3 font-rpg text-[8px] rounded-lg hover:brightness-110 ${
            passed ? 'bg-[var(--color-gold)] text-[var(--color-void)]' : 'bg-[var(--color-stone)] text-[var(--color-parchment)]'
          }`}
          onClick={() => finishBoss(passed)}
        >
          {passed ? 'CLAIM VICTORY' : 'TRY AGAIN LATER'}
        </button>
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-[var(--color-void)] flex flex-col p-4">
      {/* Timer */}
      <div className="mb-4">
        <div className="flex justify-between text-xs mb-1">
          <span className="font-rpg text-[7px] text-[var(--color-parchment-dim)]">BOSS: {zone.toUpperCase()}</span>
          <span className={`font-rpg text-[8px]`} style={{ color: timerColor }}>{timeLeft}s</span>
        </div>
        <div className="h-2 bg-[var(--color-stone)] rounded-full overflow-hidden">
          <div className="h-full rounded-full transition-all" style={{ width: `${timerPct}%`, backgroundColor: timerColor }} />
        </div>
        <div className="flex justify-between text-xs mt-1">
          <span className="text-[var(--color-parchment-dim)]">{index + 1}/{products.length}</span>
          <span className="text-[var(--color-xp)]">{results.filter(r => (r.effectiveRating ?? 0) >= 2).length} ✓</span>
        </div>
      </div>

      <div className="text-center mb-4">
        <div className="text-4xl mb-2">🐉</div>
        <h2 className="text-xl font-bold text-[var(--color-gold)]">{current?.name}</h2>
        <p className="text-xs text-[var(--color-parchment-dim)]">{current?.category}</p>
      </div>

      <div className="flex-1 bg-[var(--color-dungeon)] border border-[var(--color-stone)] rounded-xl p-4 space-y-4">
        {/* Part number */}
        <div>
          <label className="font-rpg text-[7px] text-[var(--color-parchment-dim)] block mb-2">PART NUMBER:</label>
          <div className="flex gap-2">
            <input
              ref={partRef}
              type="text"
              value={partInput}
              onChange={e => setPartInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && partCorrect === null && checkPart()}
              disabled={partCorrect !== null || submitted}
              className={`flex-1 bg-[var(--color-stone)] border rounded-lg px-3 py-2 font-mono text-sm text-[var(--color-parchment)] outline-none focus:ring-2 ${
                partCorrect === true ? 'border-[var(--color-xp)]' :
                partCorrect === false ? 'border-[var(--color-hp)]' :
                'border-[var(--color-shadow)] focus:ring-[var(--color-gold)]'
              }`}
            />
            {partCorrect === null && (
              <button className="px-3 py-2 bg-[var(--color-gold)] text-[var(--color-void)] font-rpg text-[6px] rounded-lg" onClick={checkPart}>
                CHECK
              </button>
            )}
          </div>
          {partCorrect !== null && (
            <p className={`mt-1 text-xs ${partCorrect ? 'text-[var(--color-xp)]' : 'text-[var(--color-hp)]'}`}>
              {partCorrect ? '✓' : `✗ Was: ${current?.partNumber}`}
            </p>
          )}
        </div>

        {/* Use case - only show after part number attempt */}
        {partCorrect !== null && phase === 'battle' && (
          <div className="animate-slide-in">
            <label className="font-rpg text-[7px] text-[var(--color-parchment-dim)] block mb-2">DESCRIBE THE USE CASE:</label>
            <textarea
              value={useCaseInput}
              onChange={e => setUseCaseInput(e.target.value)}
              placeholder="When would you use this product?"
              rows={3}
              className="w-full bg-[var(--color-stone)] border border-[var(--color-shadow)] rounded-lg px-3 py-2 text-[var(--color-parchment)] text-sm outline-none focus:ring-2 focus:ring-[var(--color-gold)] resize-none"
            />
            <button
              className="mt-2 w-full py-2 bg-[var(--color-mist)] text-white font-rpg text-[7px] rounded-lg hover:brightness-110"
              onClick={submitUseCase}
            >
              REVEAL ANSWER
            </button>
          </div>
        )}

        {/* Reveal phase */}
        {phase === 'reveal' && (
          <div className="animate-slide-in space-y-3">
            <div className="bg-[var(--color-stone)] rounded-lg p-3 space-y-2">
              <div>
                <span className="font-rpg text-[6px] text-[var(--color-parchment-dim)]">CORRECT USE CASE</span>
                <p className="text-sm text-[var(--color-parchment)] mt-1">{current?.useCase}</p>
              </div>
              {current?.description && (
                <div>
                  <span className="font-rpg text-[6px] text-[var(--color-parchment-dim)]">DESCRIPTION</span>
                  <p className="text-sm text-[var(--color-parchment)] mt-1">{current?.description}</p>
                </div>
              )}
            </div>
            <p className="font-rpg text-[7px] text-[var(--color-parchment-dim)] text-center">HOW ACCURATE WERE YOU?</p>
            <div className="grid grid-cols-4 gap-2">
              {[
                { rating: 0, label: 'MISS', color: 'bg-[var(--color-hp)]' },
                { rating: 1, label: 'CLOSE', color: 'bg-[var(--color-ember)]' },
                { rating: 2, label: 'GOOD', color: 'bg-[var(--color-mist)]' },
                { rating: 3, label: 'EXACT', color: 'bg-[var(--color-xp)]' },
              ].map(({ rating, label, color }) => (
                <button key={rating} className={`py-2 rounded-lg ${color} text-white font-rpg text-[6px] hover:brightness-110`}
                  onClick={() => rateUseCase(rating)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
