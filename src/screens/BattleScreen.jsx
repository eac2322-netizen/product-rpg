import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { db, getDueCards, getOrCreateProfile, updateProfile } from '../lib/db'
import { sm2, XP_TABLE, HP_TABLE, xpToNextLevel, applyXP } from '../lib/sm2'
import { HPBar, XPBar } from '../components/StatBar'

const MONSTER_SPRITES = ['👾', '🐙', '🦂', '🐲', '👹', '🦇', '🕷️', '🐍', '💀', '🔮']

export default function BattleScreen() {
  const { zoneId } = useParams()
  const navigate = useNavigate()
  const zone = decodeURIComponent(zoneId)

  const [phase, setPhase] = useState('loading') // loading | battle | reveal | done
  const [cards, setCards] = useState([])
  const [cardIndex, setCardIndex] = useState(0)
  const [product, setProduct] = useState(null)
  const [partInput, setPartInput] = useState('')
  const [partCorrect, setPartCorrect] = useState(null)
  const [selfRating, setSelfRating] = useState(null)
  const [profile, setProfile] = useState(null)
  const [sessionXP, setSessionXP] = useState(0)
  const [floatText, setFloatText] = useState(null)
  const [monsterShake, setMonsterShake] = useState(false)
  const [playerShake, setPlayerShake] = useState(false)
  const [monsterHp, setMonsterHp] = useState(100)
  const partRef = useRef(null)

  useEffect(() => {
    load()
  }, [zone])

  async function load() {
    const p = await getOrCreateProfile()
    setProfile(p)
    const due = await getDueCards(zone, 15)

    if (due.length === 0) {
      setPhase('done')
      setCards([])
      return
    }

    // Load products for due cards
    const enriched = await Promise.all(
      due.map(async (card) => {
        const product = await db.products.get(card.productId)
        return { ...card, product }
      })
    )
    setCards(enriched.filter(c => c.product))
    setCardIndex(0)
    setPhase('battle')
    loadCard(enriched[0])
  }

  function loadCard(card) {
    setProduct(card.product)
    setPartInput('')
    setPartCorrect(null)
    setSelfRating(null)
    setMonsterHp(100)
    setTimeout(() => partRef.current?.focus(), 100)
  }

  function checkPartNumber() {
    if (!product) return
    const correct = partInput.trim().toLowerCase() === product.partNumber.trim().toLowerCase()
    setPartCorrect(correct)
    if (!correct) {
      setMonsterShake(false)
      setPlayerShake(true)
      setTimeout(() => setPlayerShake(false), 500)
    } else {
      setMonsterHp(50)
    }
  }

  async function submitRating(rating) {
    setSelfRating(rating)
    const card = cards[cardIndex]

    // Combine part-number result with self-rating for use case
    // If part was wrong, cap at Hard (1)
    const effectiveRating = partCorrect === false ? Math.min(rating, 1) : rating

    // Update SM-2
    const newProgress = sm2(card, effectiveRating)
    await db.cardProgress.put({
      productId: card.productId,
      category: card.category || zone,
      ...newProgress,
    })

    // Update player stats
    const xpGain = XP_TABLE[effectiveRating]
    const hpLoss = HP_TABLE[effectiveRating]

    const leveled = applyXP(profile, xpGain)
    const newHp = Math.max(0, profile.hp - hpLoss)

    let newStreak = effectiveRating >= 2 ? profile.streak + 1 : 0
    const critHit = newStreak > 0 && newStreak % 3 === 0

    await updateProfile({ ...leveled, hp: newHp, streak: newStreak })
    setProfile(prev => ({ ...prev, ...leveled, hp: newHp, streak: newStreak }))
    setSessionXP(prev => prev + xpGain)

    // Animations
    if (effectiveRating >= 2) {
      setMonsterHp(0)
      showFloat(critHit ? `💥 CRIT! +${xpGain * 2}XP` : `+${xpGain}XP`, 'gold')
    } else {
      showFloat(`-${hpLoss}HP`, 'hp')
      setPlayerShake(true)
      setTimeout(() => setPlayerShake(false), 500)
    }

    setPhase('reveal')
  }

  function showFloat(text, type) {
    setFloatText({ text, type })
    setTimeout(() => setFloatText(null), 1000)
  }

  function nextCard() {
    const next = cardIndex + 1
    if (next >= cards.length) {
      setPhase('done')
    } else {
      setCardIndex(next)
      setPhase('battle')
      loadCard(cards[next])
    }
  }

  if (phase === 'loading') {
    return <LoadingView />
  }

  if (phase === 'done') {
    return <DoneView zone={zone} sessionXP={sessionXP} cards={cards} navigate={navigate} />
  }

  return (
    <div className="min-h-dvh bg-[var(--color-void)] flex flex-col p-4">
      {/* Top bar */}
      <div className="mb-4 space-y-2">
        <div className="flex items-center justify-between">
          <button
            className="text-[var(--color-parchment-dim)] text-sm hover:text-[var(--color-parchment)]"
            onClick={() => navigate('/map')}
          >
            ← Retreat
          </button>
          <span className="font-rpg text-[8px] text-[var(--color-parchment-dim)]">
            {cardIndex + 1}/{cards.length}
          </span>
          {profile?.streak >= 2 && (
            <span className="font-rpg text-[7px] text-[var(--color-ember)]">🔥 x{profile.streak}</span>
          )}
        </div>
        <HPBar hp={profile?.hp ?? 100} maxHp={profile?.maxHp ?? 100} />
      </div>

      {/* Zone label */}
      <div className="text-center mb-2">
        <span className="font-rpg text-[7px] text-[var(--color-mist)]">{zone.toUpperCase()}</span>
      </div>

      {/* Monster area */}
      <div className="relative flex flex-col items-center justify-center py-6">
        <div className={`text-6xl mb-2 transition-all duration-300 ${monsterShake ? 'animate-shake' : ''}`}
          style={{ opacity: monsterHp > 0 ? 1 : 0.3, filter: monsterHp === 0 ? 'grayscale(1)' : 'none' }}>
          {MONSTER_SPRITES[cardIndex % MONSTER_SPRITES.length]}
        </div>
        {/* Monster HP */}
        <div className="w-32 h-2 bg-[var(--color-stone)] rounded-full overflow-hidden border border-[var(--color-hp-dim)]">
          <div className="h-full bg-[var(--color-hp)] transition-all duration-500"
            style={{ width: `${monsterHp}%` }} />
        </div>

        {/* Float text */}
        {floatText && (
          <div className={`absolute top-0 font-rpg text-[10px] animate-float-up pointer-events-none ${
            floatText.type === 'gold' ? 'text-[var(--color-gold)]' : 'text-[var(--color-hp)]'
          }`}>
            {floatText.text}
          </div>
        )}
      </div>

      {/* Product card */}
      <div className={`flex-1 rounded-xl border border-[var(--color-stone)] bg-[var(--color-dungeon)] p-4 space-y-4 ${playerShake ? 'animate-shake' : ''}`}>
        {/* Product name — always shown */}
        <div className="text-center">
          <p className="font-rpg text-[8px] text-[var(--color-parchment-dim)] mb-1">IDENTIFY THIS PRODUCT</p>
          <h2 className="text-xl font-bold text-[var(--color-gold)]">{product?.name}</h2>
          <p className="text-xs text-[var(--color-parchment-dim)] mt-1">{product?.category}</p>
        </div>

        {phase === 'battle' && (
          <>
            <div>
              <label className="font-rpg text-[7px] text-[var(--color-parchment-dim)] block mb-2">
                ENTER PART NUMBER:
              </label>
              <div className="flex gap-2">
                <input
                  ref={partRef}
                  type="text"
                  value={partInput}
                  onChange={e => setPartInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && !partCorrect && checkPartNumber()}
                  placeholder="e.g. AB-1234-X"
                  className={`flex-1 bg-[var(--color-stone)] border rounded-lg px-3 py-2 text-[var(--color-parchment)] font-mono text-sm outline-none focus:ring-2 ${
                    partCorrect === true ? 'border-[var(--color-xp)] ring-[var(--color-xp)]' :
                    partCorrect === false ? 'border-[var(--color-hp)] ring-[var(--color-hp)]' :
                    'border-[var(--color-shadow)] focus:ring-[var(--color-gold)]'
                  }`}
                  disabled={partCorrect !== null}
                />
                {partCorrect === null && (
                  <button
                    className="px-4 py-2 bg-[var(--color-gold)] text-[var(--color-void)] font-rpg text-[7px] rounded-lg hover:brightness-110"
                    onClick={checkPartNumber}
                  >
                    CHECK
                  </button>
                )}
              </div>
              {partCorrect !== null && (
                <p className={`mt-1 text-xs font-mono ${partCorrect ? 'text-[var(--color-xp)]' : 'text-[var(--color-hp)]'}`}>
                  {partCorrect ? '✓ Correct!' : `✗ Answer: ${product?.partNumber}`}
                </p>
              )}
            </div>

            {partCorrect !== null && (
              <div className="animate-slide-in">
                <p className="font-rpg text-[7px] text-[var(--color-parchment-dim)] mb-2">HOW WELL DID YOU RECALL THE USE CASE?</p>
                <p className="text-sm text-[var(--color-parchment)] mb-3 italic">"{product?.useCase}"</p>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { rating: 0, label: 'AGAIN', color: 'bg-[var(--color-hp)]' },
                    { rating: 1, label: 'HARD', color: 'bg-[var(--color-ember)]' },
                    { rating: 2, label: 'GOOD', color: 'bg-[var(--color-mist)]' },
                    { rating: 3, label: 'EASY', color: 'bg-[var(--color-xp)]' },
                  ].map(({ rating, label, color }) => (
                    <button
                      key={rating}
                      className={`py-2 rounded-lg ${color} text-white font-rpg text-[6px] hover:brightness-110 transition-all`}
                      onClick={() => submitRating(rating)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {phase === 'reveal' && (
          <div className="animate-slide-in space-y-3">
            <div className="border border-[var(--color-stone)] rounded-lg p-3 space-y-2">
              <div>
                <span className="font-rpg text-[7px] text-[var(--color-parchment-dim)]">PART NUMBER</span>
                <p className="font-mono text-[var(--color-gold)] text-sm mt-0.5">{product?.partNumber}</p>
              </div>
              <div>
                <span className="font-rpg text-[7px] text-[var(--color-parchment-dim)]">DESCRIPTION</span>
                <p className="text-[var(--color-parchment)] text-sm mt-0.5">{product?.description}</p>
              </div>
              <div>
                <span className="font-rpg text-[7px] text-[var(--color-parchment-dim)]">USE CASE</span>
                <p className="text-[var(--color-parchment)] text-sm mt-0.5">{product?.useCase}</p>
              </div>
              {product?.notes && (
                <div>
                  <span className="font-rpg text-[7px] text-[var(--color-parchment-dim)]">NOTES</span>
                  <p className="text-[var(--color-parchment-dim)] text-xs mt-0.5 italic">{product?.notes}</p>
                </div>
              )}
            </div>
            <button
              className="w-full py-3 bg-[var(--color-gold)] text-[var(--color-void)] font-rpg text-[8px] rounded-lg hover:brightness-110"
              onClick={nextCard}
            >
              NEXT ENEMY →
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function DoneView({ zone, sessionXP, cards, navigate }) {
  return (
    <div className="min-h-dvh bg-[var(--color-void)] flex flex-col items-center justify-center p-6 text-center space-y-6">
      <div className="text-6xl">🏆</div>
      <div>
        <h2 className="font-rpg text-[10px] text-[var(--color-gold)] mb-2">SESSION COMPLETE</h2>
        <p className="text-[var(--color-parchment-dim)]">{zone}</p>
      </div>
      {cards.length > 0 ? (
        <div className="bg-[var(--color-dungeon)] border border-[var(--color-stone)] rounded-xl p-4 w-full max-w-xs space-y-2">
          <p className="font-rpg text-[7px] text-[var(--color-parchment-dim)]">SESSION RESULTS</p>
          <p className="font-rpg text-[12px] text-[var(--color-xp)]">+{sessionXP} XP</p>
          <p className="text-sm text-[var(--color-parchment-dim)]">{cards.length} battles fought</p>
        </div>
      ) : (
        <p className="text-[var(--color-parchment-dim)]">No cards due — come back later!</p>
      )}
      <div className="flex flex-col gap-3 w-full max-w-xs">
        <button
          className="py-3 bg-[var(--color-gold)] text-[var(--color-void)] font-rpg text-[8px] rounded-lg hover:brightness-110"
          onClick={() => navigate('/map')}
        >
          RETURN TO MAP
        </button>
      </div>
    </div>
  )
}

function LoadingView() {
  return (
    <div className="flex items-center justify-center h-dvh">
      <p className="font-rpg text-[10px] text-[var(--color-gold)] animate-pulse">ENTERING DUNGEON...</p>
    </div>
  )
}
