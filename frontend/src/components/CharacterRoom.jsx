/**
 * Комната-бункер (2D, пиксельный минимализм): без окна.
 * Слева: карта, кровать вдоль стены на полу. Центр: щиток, противогаз слева от щитка;
 * стол — фонарик на столе, ремкомплект на столе (не на полу); под столом мышеловка.
 * Справа: стеллаж. Всё с простыми пиксельными текстурами.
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

function getTimeOfDaySlot() {
  const h = new Date().getHours()
  if (h >= 0 && h < 6) return 0
  if (h >= 6 && h < 12) return 1
  if (h >= 12 && h < 18) return 2
  return 3
}

const POSITIONS = [
  { x: 38, y: 142, scale: 0.85 },
  { x: 188, y: 148, scale: 1 },
  { x: 268, y: 144, scale: 0.95 },
  { x: 118, y: 146, scale: 0.95 },
]

export default function CharacterRoom({ inventory = [], className = '' }) {
  const inv = useMemo(() => getInventoryMap(inventory), [inventory])
  const [slot, setSlot] = useState(() => getTimeOfDaySlot())
  useEffect(() => {
    const t = setInterval(() => setSlot(getTimeOfDaySlot()), 60 * 1000)
    return () => clearInterval(t)
  }, [])
  const pos = POSITIONS[slot]

  const soup = Math.min(inv['суп'] || 0, 6)
  const water = Math.min(inv['вода'] || 0, 8)
  const hasFlashlight = (inv['фонарик'] || 0) > 0
  const hasGasmask = (inv['противогаз'] || 0) > 0
  const hasTrap = (inv['ловушка'] || 0) > 0
  const hasToolkit = (inv['ремкомплект'] || 0) > 0
  const hasMedkit = (inv['аптечка'] || 0) > 0

  return (
    <div className={`character-room ${className}`}>
      <svg
        className="character-room-svg"
        viewBox="0 0 380 200"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden
      >
        <defs>
          <linearGradient id="room-wall-top" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#4a4540" />
            <stop offset="100%" stopColor="#423d38" />
          </linearGradient>
          <linearGradient id="room-wall-bottom" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#3d3528" />
            <stop offset="100%" stopColor="#352d22" />
          </linearGradient>
          {/* Пиксельная текстура стены — кирпичики */}
          <pattern id="wall-brick" patternUnits="userSpaceOnUse" width="8" height="6">
            <rect width="8" height="6" fill="none" stroke="#3a3528" strokeWidth="0.5" />
          </pattern>
          {/* Пол — плитки */}
          <pattern id="floor-pixel" patternUnits="userSpaceOnUse" width="8" height="8">
            <rect width="8" height="8" fill="#2a2825" />
            <rect x="0" y="0" width="8" height="8" fill="none" stroke="#252220" strokeWidth="0.4" />
          </pattern>
          {/* Стол — дерево */}
          <pattern id="table-wood" patternUnits="userSpaceOnUse" width="4" height="4">
            <line x1="0" y1="0" x2="4" y2="4" stroke="#2a2822" strokeWidth="0.4" />
            <line x1="2" y1="0" x2="4" y2="2" stroke="#322e28" strokeWidth="0.3" />
          </pattern>
          {/* Матрас — полоски */}
          <pattern id="mattress-stripe" patternUnits="userSpaceOnUse" width="4" height="2">
            <rect width="4" height="2" fill="#5c4a3a" />
            <line x1="0" y1="1" x2="4" y2="1" stroke="#4a3d30" strokeWidth="0.3" />
          </pattern>
          {/* Стеллаж — доски */}
          <pattern id="shelf-board" patternUnits="userSpaceOnUse" width="6" height="2">
            <rect width="6" height="2" fill="#2a2520" />
            <line x1="0" y1="1" x2="6" y2="1" stroke="#352d22" strokeWidth="0.3" />
          </pattern>
          {/* Карта — сетка */}
          <pattern id="map-grid" patternUnits="userSpaceOnUse" width="8" height="8">
            <rect width="8" height="8" fill="#2a3540" />
            <line x1="0" y1="0" x2="0" y2="8" stroke="#3a4550" strokeWidth="0.4" />
            <line x1="0" y1="0" x2="8" y2="0" stroke="#3a4550" strokeWidth="0.4" />
          </pattern>
          {/* Щиток — вентиляция */}
          <pattern id="panel-vent" patternUnits="userSpaceOnUse" width="4" height="2">
            <line x1="0" y1="1" x2="4" y2="1" stroke="#252520" strokeWidth="0.5" />
          </pattern>
        </defs>

        {/* Потолок — пиксельная текстура */}
        <rect x="0" y="0" width="380" height="18" fill="#1a1816" />
        <rect x="0" y="2" width="380" height="2" fill="#252220" />
        <rect x="0" y="6" width="380" height="2" fill="#252220" />
        <rect x="0" y="10" width="380" height="2" fill="#252220" />
        <rect x="0" y="14" width="380" height="4" fill="#0d0c0a" />
        <rect x="0" y="8" width="380" height="8" fill="#151412" stroke="#252220" strokeWidth="1" />

        {/* Стена верх */}
        <rect x="0" y="20" width="380" height="75" fill="url(#room-wall-top)" />
        <rect x="0" y="20" width="380" height="75" fill="url(#wall-brick)" opacity="0.15" />
        {/* Стена низ */}
        <rect x="0" y="95" width="380" height="55" fill="url(#room-wall-bottom)" />
        <rect x="0" y="95" width="380" height="55" fill="url(#wall-brick)" opacity="0.2" />
        <rect x="0" y="148" width="380" height="4" fill="#2a2520" />

        {/* Пол */}
        <rect x="0" y="152" width="380" height="48" fill="url(#floor-pixel)" />

        {/* === ЛЕВАЯ ЧАСТЬ: карта, кровать вдоль стены на полу (вертикально) === */}
        <rect x="12" y="24" width="72" height="48" fill="url(#map-grid)" stroke="#3a4550" strokeWidth="1" />
        <rect x="14" y="26" width="4" height="4" fill="#3a5560" />
        <rect x="38" y="30" width="6" height="6" fill="#354a50" />
        <rect x="62" y="40" width="5" height="5" fill="#3a5058" />

        {/* Кровать вертикально у стены, на полу */}
        <rect x="18" y="78" width="22" height="72" rx="1" fill="#3a3530" stroke="#4a4540" strokeWidth="1" />
        <rect x="20" y="80" width="18" height="68" fill="url(#mattress-stripe)" rx="1" />
        <rect x="20" y="80" width="18" height="12" fill="#6b5845" rx="0.5" />
        <rect x="20" y="134" width="18" height="12" fill="#524535" rx="0.5" />

        {/* === ЦЕНТР: щиток, противогаз слева от щитка === */}
        <rect x="168" y="36" width="44" height="52" fill="#353530" stroke="#454540" strokeWidth="1" />
        <rect x="170" y="38" width="40" height="48" fill="url(#panel-vent)" opacity="0.8" />
        <line x1="172" y1="44" x2="208" y2="44" stroke="#252520" strokeWidth="1" />
        <line x1="172" y1="52" x2="208" y2="52" stroke="#252520" strokeWidth="1" />
        <line x1="172" y1="60" x2="208" y2="60" stroke="#252520" strokeWidth="1" />
        <line x1="188" y1="36" x2="188" y2="88" stroke="#454540" strokeWidth="2" />
        <line x1="192" y1="36" x2="192" y2="88" stroke="#454540" strokeWidth="2" />
        <rect x="176" y="26" width="4" height="12" fill="#252220" />
        <rect x="200" y="26" width="4" height="12" fill="#252220" />
        <rect x="188" y="88" width="4" height="10" fill="#252220" />

        {hasGasmask && (
          <g transform="translate(128, 58)">
            <ellipse cx="0" cy="0" rx="14" ry="10" fill="#3a3835" stroke="#4a4845" strokeWidth="1" />
            <ellipse cx="0" cy="2" rx="8" ry="5" fill="#252320" />
            <circle cx="0" cy="0" r="4" fill="#1a1816" />
            <path d="M-6 -14 L6 -14" stroke="#4a4845" strokeWidth="2" strokeLinecap="round" />
          </g>
        )}

        {/* Стол с текстурой */}
        <rect x="158" y="128" width="64" height="28" rx="1" fill="#3a3835" stroke="#4a4845" strokeWidth="1" />
        <rect x="160" y="130" width="60" height="24" fill="url(#table-wood)" />
        <rect x="160" y="130" width="60" height="4" fill="#32302c" />
        <line x1="168" y1="156" x2="168" y2="172" stroke="#454540" strokeWidth="2" />
        <line x1="212" y1="156" x2="212" y2="172" stroke="#454540" strokeWidth="2" />

        {/* Фонарик на столе */}
        {hasFlashlight && (
          <g transform="translate(172, 132)">
            <rect x="0" y="6" width="22" height="8" rx="1" fill="#252520" stroke="#353530" strokeWidth="0.5" />
            <rect x="2" y="8" width="2" height="4" fill="#1a1a1a" />
            <circle cx="11" cy="4" r="3" fill="#333230" />
            <ellipse cx="20" cy="10" rx="5" ry="2.5" fill="#4a4530" opacity="0.9" />
          </g>
        )}

        {/* Ремкомплект на столе (слева, не на полу) */}
        {hasToolkit && (
          <g transform="translate(218, 134)">
            <rect x="0" y="0" width="24" height="12" rx="1" fill="#353a35" stroke="#454a45" strokeWidth="0.5" />
            <rect x="2" y="2" width="4" height="8" fill="#2a2a28" />
            <rect x="8" y="2" width="4" height="8" fill="#2a2a28" />
            <rect x="14" y="2" width="4" height="8" fill="#2a2a28" />
          </g>
        )}

        {/* Мышеловка под столом (там где был фонарик — левее) */}
        {hasTrap && (
          <g transform="translate(168, 158)">
            <rect x="0" y="0" width="18" height="10" rx="1" fill="#3d3828" stroke="#4a4535" strokeWidth="0.5" />
            <rect x="2" y="2" width="4" height="6" fill="#2a2520" />
            <line x1="9" y1="5" x2="16" y2="5" stroke="#5a5240" strokeWidth="0.8" />
            <rect x="3" y="3" width="2" height="2" fill="#4a4030" />
          </g>
        )}

        {/* === ПРАВАЯ ЧАСТЬ: стеллаж с текстурами === */}
        <rect x="268" y="32" width="100" height="118" fill="#2a2520" stroke="#3a3530" strokeWidth="1" />
        <rect x="268" y="32" width="100" height="118" fill="url(#shelf-board)" opacity="0.5" />
        <line x1="268" y1="58" x2="368" y2="58" stroke="#3a3530" strokeWidth="1" />
        <line x1="268" y1="88" x2="368" y2="88" stroke="#3a3530" strokeWidth="1" />
        <line x1="268" y1="118" x2="368" y2="118" stroke="#3a3530" strokeWidth="1" />

        {soup > 0 && (
          <g transform="translate(278, 38)">
            {[0, 1, 2, 3, 4, 5].slice(0, soup).map((i) => (
              <g key={i} transform={`translate(${i * 14}, 0)`}>
                <rect x="0" y="0" width="10" height="14" rx="1" fill={i % 2 ? "#8b4513" : "#a52a2a"} stroke="#5a3010" strokeWidth="0.5" />
                <rect x="2" y="2" width="2" height="2" fill="#6b3010" opacity="0.6" />
              </g>
            ))}
          </g>
        )}

        {water > 0 && (
          <g transform="translate(278, 68)">
            {[0, 1, 2, 3, 4, 5, 6, 7].slice(0, water).map((i) => (
              <g key={i} transform={`translate(${i * 11}, 0)`}>
                <ellipse cx="5" cy="8" rx="4" ry="10" fill="#2a4a6a" stroke="#1a3a5a" strokeWidth="0.5" />
                <rect x="3" y="4" width="2" height="2" fill="#3a5a7a" />
              </g>
            ))}
          </g>
        )}

        {hasMedkit && (
          <g transform="translate(318, 92)">
            <rect x="0" y="0" width="22" height="14" rx="1" fill="#4a2a2a" stroke="#5a3a3a" strokeWidth="0.5" />
            <rect x="4" y="3" width="4" height="4" fill="#3a2020" />
            <rect x="14" y="3" width="4" height="4" fill="#3a2020" />
          </g>
        )}

        <rect x="274" y="124" width="42" height="22" rx="1" fill="#3d3528" stroke="#4a4235" strokeWidth="0.5" />
        <rect x="274" y="126" width="42" height="4" fill="#352d22" />
        <rect x="322" y="124" width="42" height="22" rx="1" fill="#3d3528" stroke="#4a4235" strokeWidth="0.5" />
        <rect x="322" y="126" width="42" height="4" fill="#352d22" />
        <line x1="294" y1="124" x2="294" y2="146" stroke="#352d22" strokeWidth="0.5" />
        <rect x="286" y="132" width="4" height="4" rx="0.5" fill="#2a2520" />
        <rect x="334" y="132" width="4" height="4" rx="0.5" fill="#2a2520" />

        {/* Персонаж; без окна (бункер) — днём просто стоит */}
        <g transform={`translate(${pos.x}, ${pos.y}) scale(${pos.scale})`}>
          <circle cx="0" cy="-12" r="7" fill="#737373" stroke="#525252" strokeWidth="1" />
          <rect x="-5" y="-2" width="10" height="16" rx="1" fill="#606060" stroke="#525252" strokeWidth="0.5" />
          {slot === 0 && <rect x="-10" y="4" width="12" height="5" rx="1" fill="#404040" />}
          {slot === 1 && <line x1="0" y1="6" x2="0" y2="18" stroke="#505050" strokeWidth="2" />}
          {slot === 2 && null}
          {slot === 3 && <circle cx="0" cy="-16" r="2.5" fill="#555" opacity="0.8" />}
        </g>
      </svg>
    </div>
  )
}
