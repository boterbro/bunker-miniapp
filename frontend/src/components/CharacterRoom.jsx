/**
 * Комната-бункер персонажа (2D в стиле референса): стена, потолок с трубой, пол.
 * Слева: кровать, карта. Центр: стол, щиток на стене, слева от щитка — противогаз; под столом — фонарик; мышеловка.
 * Справа: стеллаж (банки, вода, шкафчики). Предметы и количество еды — по инвентарю.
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
  { x: 62, y: 142, scale: 0.85 },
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
          <pattern id="floor-dots" patternUnits="userSpaceOnUse" width="12" height="12">
            <circle cx="6" cy="6" r="0.8" fill="#252220" opacity="0.6" />
          </pattern>
        </defs>

        {/* Потолок */}
        <rect x="0" y="0" width="380" height="18" fill="#1a1816" />
        <rect x="0" y="14" width="380" height="6" fill="#0d0c0a" />
        {/* Труба по потолку */}
        <rect x="0" y="8" width="380" height="8" rx="1" fill="#151412" stroke="#252220" strokeWidth="1" />

        {/* Стена: верхняя часть (светлее) */}
        <rect x="0" y="20" width="380" height="75" fill="url(#room-wall-top)" />
        {/* Стена: нижняя часть (темнее) */}
        <rect x="0" y="95" width="380" height="55" fill="url(#room-wall-bottom)" />
        {/* Плинтус */}
        <rect x="0" y="148" width="380" height="4" fill="#2a2520" />

        {/* Пол (бетон) */}
        <rect x="0" y="152" width="380" height="48" fill="#2a2825" />
        <rect x="0" y="152" width="380" height="48" fill="url(#floor-dots)" opacity="0.4" />

        {/* === ЛЕВАЯ ЧАСТЬ: кровать, карта === */}
        {/* Карта мира на стене */}
        <rect x="12" y="24" width="72" height="48" fill="#2a3540" stroke="#3a4550" strokeWidth="1" />
        <line x1="12" y1="36" x2="84" y2="36" stroke="#3a4550" strokeWidth="0.5" />
        <line x1="12" y1="48" x2="84" y2="48" stroke="#3a4550" strokeWidth="0.5" />
        <line x1="28" y1="24" x2="28" y2="72" stroke="#3a4550" strokeWidth="0.5" />
        <line x1="48" y1="24" x2="48" y2="72" stroke="#3a4550" strokeWidth="0.5" />
        <line x1="68" y1="24" x2="68" y2="72" stroke="#3a4550" strokeWidth="0.5" />
        {/* Кровать */}
        <rect x="18" y="118" width="58" height="32" rx="2" fill="#3a3530" stroke="#4a4540" strokeWidth="1" />
        <rect x="22" y="122" width="50" height="24" rx="1" fill="#5c4a3a" />
        <rect x="22" y="122" width="18" height="24" rx="1" fill="#6b5845" />

        {/* === ЦЕНТР: щиток, противогаз слева от щитка, стол, под столом фонарик, мышеловка === */}
        {/* Электрощиток на стене */}
        <rect x="168" y="36" width="44" height="52" fill="#353530" stroke="#454540" strokeWidth="1" />
        <line x1="172" y1="44" x2="208" y2="44" stroke="#252520" strokeWidth="1" />
        <line x1="172" y1="52" x2="208" y2="52" stroke="#252520" strokeWidth="1" />
        <line x1="172" y1="60" x2="208" y2="60" stroke="#252520" strokeWidth="1" />
        <line x1="188" y1="36" x2="188" y2="88" stroke="#454540" strokeWidth="2" />
        <line x1="192" y1="36" x2="192" y2="88" stroke="#454540" strokeWidth="2" />
        <line x1="178" y1="28" x2="178" y2="36" stroke="#252220" strokeWidth="3" />
        <line x1="202" y1="28" x2="202" y2="36" stroke="#252220" strokeWidth="3" />
        <line x1="190" y1="88" x2="190" y2="98" stroke="#252220" strokeWidth="2" />

        {/* Противогаз на стене — слева от щитка */}
        {hasGasmask && (
          <g transform="translate(128, 58)">
            <ellipse cx="0" cy="0" rx="14" ry="10" fill="#3a3835" stroke="#4a4845" strokeWidth="1" />
            <ellipse cx="0" cy="2" rx="8" ry="5" fill="#252320" />
            <circle cx="0" cy="0" r="4" fill="#1a1816" />
            <path d="M-6 -14 L6 -14" stroke="#4a4845" strokeWidth="2" strokeLinecap="round" />
          </g>
        )}

        {/* Стол (квадратный, по центру) */}
        <rect x="158" y="128" width="64" height="28" rx="1" fill="#3a3835" stroke="#4a4845" strokeWidth="1" />
        <rect x="162" y="132" width="56" height="20" fill="#32302c" />
        {/* Ножки стола */}
        <line x1="168" y1="156" x2="168" y2="172" stroke="#454540" strokeWidth="2" />
        <line x1="212" y1="156" x2="212" y2="172" stroke="#454540" strokeWidth="2" />

        {/* Фонарик под столом */}
        {hasFlashlight && (
          <g transform="translate(178, 158)">
            <rect x="0" y="4" width="24" height="10" rx="1" fill="#252520" stroke="#353530" strokeWidth="0.5" />
            <circle cx="12" cy="2" r="4" fill="#333230" />
            <ellipse cx="22" cy="9" rx="6" ry="3" fill="#4a4530" opacity="0.9" />
          </g>
        )}

        {/* Мышеловка на полу у стола */}
        {hasTrap && (
          <g transform="translate(218, 162)">
            <rect x="0" y="0" width="20" height="10" rx="1" fill="#3d3828" stroke="#4a4535" strokeWidth="0.5" />
            <rect x="4" y="2" width="4" height="6" fill="#2a2520" />
            <line x1="10" y1="5" x2="18" y2="5" stroke="#5a5240" strokeWidth="0.8" />
          </g>
        )}

        {/* Ремкомплект на полу справа от стола */}
        {hasToolkit && (
          <rect x="248" y="164" width="28" height="14" rx="1" fill="#353a35" stroke="#454a45" strokeWidth="0.5" />
        )}

        {/* === ПРАВАЯ ЧАСТЬ: стеллаж (банки, вода, шкафчики) === */}
        <rect x="268" y="32" width="100" height="118" fill="#2a2520" stroke="#3a3530" strokeWidth="1" />
        <line x1="268" y1="58" x2="368" y2="58" stroke="#3a3530" strokeWidth="1" />
        <line x1="268" y1="88" x2="368" y2="88" stroke="#3a3530" strokeWidth="1" />
        <line x1="268" y1="118" x2="368" y2="118" stroke="#3a3530" strokeWidth="1" />
        {/* Верхняя полка — банки (суп), динамически по количеству */}
        {soup > 0 && (
          <g transform="translate(278, 38)">
            {[0, 1, 2, 3, 4, 5].slice(0, soup).map((i) => (
              <rect key={i} x={i * 14} y={0} width="10" height="14" rx="1" fill={i % 2 ? "#8b4513" : "#a52a2a"} stroke="#5a3010" strokeWidth="0.5" />
            ))}
          </g>
        )}
        {/* Средняя полка — вода */}
        {water > 0 && (
          <g transform="translate(278, 68)">
            {[0, 1, 2, 3, 4, 5, 6, 7].slice(0, water).map((i) => (
              <ellipse key={i} cx={i * 11 + 5} cy="8" rx="4" ry="10" fill="#2a4a6a" stroke="#1a3a5a" strokeWidth="0.5" />
            ))}
          </g>
        )}
        {/* Аптечка на средней полке */}
        {hasMedkit && (
          <rect x="318" y="92" width="22" height="14" rx="1" fill="#4a2a2a" stroke="#5a3a3a" strokeWidth="0.5" />
        )}
        {/* Нижние шкафчики (дверцы) */}
        <rect x="274" y="124" width="42" height="22" rx="1" fill="#3d3528" stroke="#4a4235" strokeWidth="0.5" />
        <rect x="322" y="124" width="42" height="22" rx="1" fill="#3d3528" stroke="#4a4235" strokeWidth="0.5" />
        <line x1="294" y1="124" x2="294" y2="146" stroke="#352d22" strokeWidth="0.5" />
        <circle cx="288" cy="135" r="1.5" fill="#2a2520" />
        <circle cx="336" cy="135" r="1.5" fill="#2a2520" />

        {/* Персонаж — позиция по времени суток */}
        <g transform={`translate(${pos.x}, ${pos.y}) scale(${pos.scale})`}>
          <circle cx="0" cy="-12" r="7" fill="#737373" stroke="#525252" strokeWidth="1" />
          <rect x="-5" y="-2" width="10" height="16" rx="1" fill="#606060" stroke="#525252" strokeWidth="0.5" />
          {slot === 0 && <rect x="-10" y="4" width="12" height="5" rx="1" fill="#404040" />}
          {slot === 1 && <line x1="0" y1="6" x2="0" y2="18" stroke="#505050" strokeWidth="2" />}
          {slot === 2 && <ellipse cx="3" cy="0" rx="5" ry="3" fill="#2a2a2a" />}
          {slot === 3 && <circle cx="0" cy="-16" r="2.5" fill="#555" opacity="0.8" />}
        </g>
      </svg>
    </div>
  )
}
