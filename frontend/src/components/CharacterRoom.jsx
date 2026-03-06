/**
 * Динамическая комната персонажа: предметы из инвентаря отображаются в сценах,
 * позиция персонажа зависит от времени суток (локальное время).
 */
import { useMemo, useState, useEffect } from 'react'

function getInventoryMap(inventory) {
  const map = {}
  if (!Array.isArray(inventory)) return map
  for (const it of inventory) {
    const name = (it?.item_name || '').trim()
    if (name) map[name] = Math.max(0, parseInt(it.quantity, 10) || 0)
  }
  return map
}

/** 0–5 ночь, 6–11 утро, 12–17 день, 18–23 вечер */
function getTimeOfDaySlot() {
  const h = new Date().getHours()
  if (h >= 0 && h < 6) return 0
  if (h >= 6 && h < 12) return 1
  if (h >= 12 && h < 18) return 2
  return 3
}

const POSITIONS = [
  { x: 48, y: 88, scale: 0.9 },
  { x: 95, y: 92, scale: 1 },
  { x: 160, y: 90, scale: 1 },
  { x: 230, y: 92, scale: 0.95 },
]

export default function CharacterRoom({ inventory = [], className = '' }) {
  const inv = useMemo(() => getInventoryMap(inventory), [inventory])
  const [slot, setSlot] = useState(() => getTimeOfDaySlot())
  useEffect(() => {
    const t = setInterval(() => setSlot(getTimeOfDaySlot()), 60 * 1000)
    return () => clearInterval(t)
  }, [])
  const pos = POSITIONS[slot]

  const soup = Math.min(inv['суп'] || 0, 5)
  const water = Math.min(inv['вода'] || 0, 5)
  const hasFlashlight = (inv['фонарик'] || 0) > 0
  const hasGasmask = (inv['противогаз'] || 0) > 0
  const hasTrap = (inv['ловушка'] || 0) > 0
  const hasToolkit = (inv['ремкомплект'] || 0) > 0
  const hasMedkit = (inv['аптечка'] || 0) > 0

  return (
    <div className={`character-room ${className}`}>
      <svg
        className="character-room-svg"
        viewBox="0 0 320 140"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden
      >
        <defs>
          <linearGradient id="room-wall" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#1a1a1a" />
            <stop offset="100%" stopColor="#0d0d0d" />
          </linearGradient>
          <linearGradient id="room-floor" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#252525" />
            <stop offset="100%" stopColor="#151515" />
          </linearGradient>
        </defs>

        {/* Пол */}
        <rect x="0" y="100" width="320" height="40" fill="url(#room-floor)" />
        {/* Стена */}
        <rect x="0" y="0" width="320" height="100" fill="url(#room-wall)" />
        {/* Плинтус */}
        <rect x="0" y="98" width="320" height="4" fill="#2a2a2a" />

        {/* Стол (слева) */}
        <rect x="20" y="82" width="70" height="18" rx="2" fill="#2a2a2a" stroke="#3a3a3a" strokeWidth="1" />
        {/* Фонарик на столе */}
        {hasFlashlight && (
          <g transform="translate(42, 86)">
            <rect x="0" y="4" width="12" height="6" rx="1" fill="#4a4a4a" />
            <circle cx="6" cy="2" r="3" fill="#666" />
          </g>
        )}
        {/* Банки супа на столе */}
        {soup > 0 && (
          <g transform="translate(58, 88)">
            {[0, 1, 2, 3, 4].slice(0, soup).map((i) => (
              <rect key={i} x={i * 8} y={0} width="6" height="10" rx="1" fill="#8B6914" stroke="#6b5010" strokeWidth="0.5" />
            ))}
          </g>
        )}

        {/* Полка справа */}
        <line x1="240" y1="72" x2="300" y2="72" stroke="#3a3a3a" strokeWidth="3" strokeLinecap="round" />
        <line x1="240" y1="76" x2="300" y2="76" stroke="#2a2a2a" strokeWidth="1" />
        {/* Вода на полке */}
        {water > 0 && (
          <g transform="translate(248, 66)">
            {[0, 1, 2, 3, 4].slice(0, water).map((i) => (
              <ellipse key={i} cx={i * 10} cy="4" rx="3" ry="5" fill="#3a5a8a" stroke="#2a4a6a" strokeWidth="0.5" />
            ))}
          </g>
        )}
        {/* Аптечка на полке */}
        {hasMedkit && (
          <rect x="268" y="68" width="16" height="10" rx="1" fill="#4a2a2a" stroke="#6a3a3a" strokeWidth="0.5" />
        )}

        {/* Противогаз на стене */}
        {hasGasmask && (
          <g transform="translate(155, 28)">
            <circle cx="0" cy="0" r="12" fill="#3a3a3a" stroke="#4a4a4a" strokeWidth="1" />
            <circle cx="0" cy="0" r="6" fill="#2a2a2a" />
            <ellipse cx="0" cy="4" rx="4" ry="2" fill="#1a1a1a" />
          </g>
        )}

        {/* Ловушка под столом */}
        {hasTrap && (
          <rect x="35" y="98" width="14" height="8" rx="1" fill="#3a352a" stroke="#4a453a" strokeWidth="0.5" />
        )}
        {/* Ремкомплект на полу */}
        {hasToolkit && (
          <g transform="translate(200, 94)">
            <rect x="0" y="0" width="20" height="10" rx="1" fill="#353a35" stroke="#454a45" strokeWidth="0.5" />
          </g>
        )}

        {/* Персонаж (упрощённая фигурка) — позиция по времени суток */}
        <g transform={`translate(${pos.x}, ${pos.y}) scale(${pos.scale})`}>
          <circle cx="0" cy="-14" r="8" fill="#737373" stroke="#525252" strokeWidth="1" />
          <rect x="-6" y="-4" width="12" height="18" rx="2" fill="#606060" stroke="#525252" strokeWidth="0.5" />
          {slot === 0 && <rect x="-12" y="2" width="14" height="6" rx="1" fill="#404040" />}
          {slot === 1 && <line x1="0" y1="4" x2="0" y2="20" stroke="#505050" strokeWidth="2" />}
          {slot === 2 && <ellipse cx="4" cy="-2" rx="6" ry="4" fill="#2a2a2a" />}
          {slot === 3 && <circle cx="0" cy="-18" r="3" fill="#555" opacity="0.8" />}
        </g>
      </svg>
    </div>
  )
}
