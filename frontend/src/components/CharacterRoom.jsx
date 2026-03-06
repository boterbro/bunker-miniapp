/**
 * Комната-бункер по референсам: щиток (дверца, ручка, вентиляция, трубы),
 * стеллаж (дерево, банки пирамидкой, бутылки с ребрами), кровать (рама, ножки, постель),
 * стол (дерево, тёмные ножки), фонарик (тёмный корпус, светлый луч), аптечка (красная с зелёным крестом).
 * Предметы ближе друг к другу; противогаз почти на уровне персонажа; персонаж и стол ниже;
 * мышеловка ниже и правее; аптечка опущена на полку.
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
  { x: 26, y: 158, scale: 0.85 },
  { x: 152, y: 162, scale: 1 },
  { x: 242, y: 160, scale: 0.95 },
  { x: 100, y: 160, scale: 0.95 },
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
        viewBox="0 0 360 200"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden
      >
        <defs>
          <linearGradient id="room-wall-top" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#524d45" />
            <stop offset="100%" stopColor="#454038" />
          </linearGradient>
          <linearGradient id="room-wall-bottom" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#3a3228" />
            <stop offset="100%" stopColor="#2e2820" />
          </linearGradient>
          <pattern id="wall-brick" patternUnits="userSpaceOnUse" width="14" height="10">
            <rect width="14" height="10" fill="none" stroke="#3a3528" strokeWidth="0.8" />
          </pattern>
          <pattern id="floor-concrete" patternUnits="userSpaceOnUse" width="20" height="20">
            <rect width="20" height="20" fill="#2a2825" />
            <circle cx="10" cy="10" r="2" fill="#322e2a" opacity="0.5" />
            <circle cx="4" cy="16" r="1" fill="#322e2a" opacity="0.4" />
            <circle cx="16" cy="6" r="1.5" fill="#302c28" opacity="0.4" />
          </pattern>
          <pattern id="table-wood" patternUnits="userSpaceOnUse" width="6" height="6">
            <line x1="0" y1="0" x2="6" y2="6" stroke="#4a4035" strokeWidth="0.5" />
            <line x1="3" y1="0" x2="6" y2="3" stroke="#40382e" strokeWidth="0.4" />
          </pattern>
          <pattern id="mattress-pixel" patternUnits="userSpaceOnUse" width="6" height="4">
            <rect width="6" height="4" fill="#5a4d3a" />
            <line x1="0" y1="2" x2="6" y2="2" stroke="#4a4030" strokeWidth="0.4" />
          </pattern>
          <pattern id="cabinet-wood" patternUnits="userSpaceOnUse" width="8" height="4">
            <rect width="8" height="4" fill="#2a2218" />
            <line x1="0" y1="1" x2="8" y2="1" stroke="#352d22" strokeWidth="0.4" />
            <line x1="0" y1="3" x2="8" y2="3" stroke="#302a1e" strokeWidth="0.3" />
          </pattern>
        </defs>

        {/* Потолок */}
        <rect x="0" y="0" width="360" height="16" fill="#1c1a18" />
        <rect x="0" y="6" width="360" height="6" fill="#151412" stroke="#252220" strokeWidth="0.5" />

        {/* Стена: верх светлее */}
        <rect x="0" y="16" width="360" height="82" fill="url(#room-wall-top)" />
        <rect x="0" y="16" width="360" height="82" fill="url(#wall-brick)" opacity="0.12" />
        {/* Пятна/освещение */}
        <ellipse cx="90" cy="40" rx="35" ry="18" fill="#4a453d" opacity="0.25" />
        <ellipse cx="260" cy="50" rx="40" ry="20" fill="#48433b" opacity="0.2" />
        {/* Нижняя часть стены темнее (вайнскот) */}
        <rect x="0" y="98" width="360" height="54" fill="url(#room-wall-bottom)" />
        <rect x="0" y="98" width="360" height="54" fill="url(#wall-brick)" opacity="0.18" />
        <rect x="0" y="150" width="360" height="4" fill="#252218" />

        {/* Пол: бетон с кругами */}
        <rect x="0" y="154" width="360" height="46" fill="url(#floor-concrete)" />
        <path d="M80 170 q 4 2 6 -1 M170 178 q -2 3 1 4 M280 172 q 3 1 2 4" stroke="#252220" strokeWidth="0.5" fill="none" opacity="0.6" />

        {/* === Кровать: рама, ножки, матрас, подушка === */}
        <rect x="6" y="118" width="42" height="38" rx="1" fill="#3a3530" stroke="#4a4540" strokeWidth="0.8" />
        <rect x="8" y="120" width="38" height="34" fill="url(#mattress-pixel)" rx="0.5" />
        <rect x="8" y="120" width="38" height="10" fill="#6b5d48" />
        <rect x="8" y="142" width="38" height="10" fill="#4a4035" />
        <line x1="12" y1="152" x2="12" y2="168" stroke="#454540" strokeWidth="1.5" />
        <line x1="44" y1="152" x2="44" y2="168" stroke="#454540" strokeWidth="1.5" />
        <line x1="12" y1="122" x2="12" y2="126" stroke="#505050" strokeWidth="1" />
        <line x1="44" y1="122" x2="44" y2="126" stroke="#505050" strokeWidth="1" />

        {/* === Щиток: дверца, вентиляция, ручка, заклёпки, трубы === */}
        <rect x="118" y="48" width="48" height="58" fill="#353530" stroke="#454540" strokeWidth="0.8" />
        <rect x="120" y="50" width="44" height="54" fill="#2a2825" stroke="#3a3835" strokeWidth="0.5" />
        <line x1="122" y1="56" x2="162" y2="56" stroke="#252520" strokeWidth="0.8" />
        <line x1="122" y1="62" x2="162" y2="62" stroke="#252520" strokeWidth="0.8" />
        <line x1="122" y1="68" x2="162" y2="68" stroke="#252520" strokeWidth="0.8" />
        <rect x="158" y="72" width="4" height="12" fill="#1a1816" />
        <circle cx="120" cy="50" r="1.5" fill="#252220" />
        <circle cx="164" cy="50" r="1.5" fill="#252220" />
        <circle cx="120" cy="104" r="1.5" fill="#252220" />
        <circle cx="164" cy="104" r="1.5" fill="#252220" />
        <rect x="132" y="38" width="3" height="14" fill="#151412" />
        <rect x="148" y="38" width="3" height="14" fill="#151412" />
        <rect x="156" y="38" width="3" height="14" fill="#151412" />
        <rect x="138" y="104" width="4" height="12" fill="#151412" />

        {/* Противогаз — почти на уровне персонажа */}
        {hasGasmask && (
          <g transform="translate(88, 154)">
            <ellipse cx="0" cy="0" rx="12" ry="9" fill="#3a3835" stroke="#4a4845" strokeWidth="0.8" />
            <ellipse cx="0" cy="1" rx="7" ry="4" fill="#252320" />
            <circle cx="0" cy="0" r="3" fill="#1a1816" />
            <path d="M-5 -12 L5 -12" stroke="#4a4845" strokeWidth="1.5" strokeLinecap="round" />
          </g>
        )}

        {/* Стол: светлое дерево, тёмные ножки */}
        <rect x="128" y="152" width="72" height="24" rx="0.5" fill="#4a4035" stroke="#5a5045" strokeWidth="0.5" />
        <rect x="130" y="154" width="68" height="20" fill="url(#table-wood)" />
        <line x1="138" y1="174" x2="138" y2="188" stroke="#353028" strokeWidth="2" />
        <line x1="162" y1="174" x2="162" y2="188" stroke="#353028" strokeWidth="2" />
        <line x1="186" y1="174" x2="186" y2="188" stroke="#353028" strokeWidth="2" />
        <line x1="210" y1="174" x2="210" y2="188" stroke="#353028" strokeWidth="2" />

        {/* Фонарик на столе: тёмный корпус, светлая голова/луч */}
        {hasFlashlight && (
          <g transform="translate(142, 156)">
            <rect x="0" y="4" width="28" height="10" rx="0.5" fill="#252520" stroke="#353530" strokeWidth="0.5" />
            <rect x="2" y="6" width="2" height="6" fill="#1a1a1a" />
            <circle cx="14" cy="3" r="4" fill="#333230" />
            <ellipse cx="26" cy="9" rx="6" ry="3" fill="#f4e8c0" opacity="0.95" />
          </g>
        )}

        {/* Ремкомплект на столе */}
        {hasToolkit && (
          <g transform="translate(188, 158)">
            <rect x="0" y="0" width="22" height="12" rx="0.5" fill="#353a35" stroke="#454a45" strokeWidth="0.5" />
            <rect x="2" y="2" width="4" height="8" fill="#2a2a28" />
            <rect x="8" y="2" width="4" height="8" fill="#2a2a28" />
            <rect x="14" y="2" width="4" height="8" fill="#2a2a28" />
          </g>
        )}

        {/* Мышеловка — ниже и правее стола */}
        {hasTrap && (
          <g transform="translate(218, 172)">
            <rect x="0" y="0" width="16" height="10" rx="0.5" fill="#3d3828" stroke="#4a4535" strokeWidth="0.5" />
            <rect x="2" y="2" width="4" height="6" fill="#2a2520" />
            <line x1="8" y1="5" x2="14" y2="5" stroke="#5a5240" strokeWidth="0.6" />
          </g>
        )}

        {/* === Стеллаж: дерево, полки, банки, бутылки, аптечка на полке, дверцы === */}
        <rect x="228" y="44" width="92" height="108" fill="#2a2218" stroke="#3a3228" strokeWidth="0.8" />
        <rect x="228" y="44" width="92" height="108" fill="url(#cabinet-wood)" opacity="0.6" />
        <line x1="228" y1="68" x2="320" y2="68" stroke="#3a3228" strokeWidth="0.8" />
        <line x1="228" y1="92" x2="320" y2="92" stroke="#3a3228" strokeWidth="0.8" />
        <line x1="228" y1="116" x2="320" y2="116" stroke="#3a3228" strokeWidth="0.8" />

        {/* Банки пирамидкой */}
        {soup > 0 && (
          <g transform="translate(236, 50)">
            {[0, 1, 2, 3, 4, 5].slice(0, soup).map((i) => (
              <rect key={i} x={i * 12} y={14 - Math.min(i, 2) * 4} width="10" height="12" rx="0.5" fill={i % 2 ? "#8b4513" : "#a52a2a"} stroke="#5a3010" strokeWidth="0.4" />
            ))}
          </g>
        )}

        {/* Бутылки: сине-серый корпус с рёбрами, светлая крышка */}
        {water > 0 && (
          <g transform="translate(236, 76)">
            {[0, 1, 2, 3, 4, 5, 6, 7].slice(0, water).map((i) => (
              <g key={i} transform={`translate(${i * 10}, 0)`}>
                <rect x="0" y="4" width="6" height="12" fill="#3a5268" stroke="#2a4055" strokeWidth="0.4" />
                <line x1="1" y1="6" x2="5" y2="6" stroke="#2a4055" strokeWidth="0.3" />
                <line x1="1" y1="9" x2="5" y2="9" stroke="#2a4055" strokeWidth="0.3" />
                <line x1="1" y1="12" x2="5" y2="12" stroke="#2a4055" strokeWidth="0.3" />
                <rect x="0" y="0" width="6" height="4" fill="#5a7a94" />
              </g>
            ))}
          </g>
        )}

        {/* Аптечка: красновато-коричневая, зелёный крест; низ на линии полки y=92 */}
        {hasMedkit && (
          <g transform="translate(298, 72)">
            <rect x="0" y="0" width="16" height="20" rx="0.5" fill="#5c3a3a" stroke="#4a3028" strokeWidth="0.5" />
            <rect x="0" y="0" width="16" height="3" fill="#6b5240" />
            <rect x="0" y="17" width="16" height="3" fill="#5a4838" />
            <rect x="5" y="6" width="6" height="10" fill="#2d5a2d" stroke="#3a7040" strokeWidth="0.4" />
            <line x1="8" y1="8" x2="8" y2="14" stroke="#3a7040" strokeWidth="0.6" />
            <line x1="6" y1="11" x2="10" y2="11" stroke="#3a7040" strokeWidth="0.6" />
          </g>
        )}

        {/* Дверцы шкафчика */}
        <rect x="234" y="120" width="38" height="28" rx="0.5" fill="#3d3528" stroke="#4a4235" strokeWidth="0.5" />
        <rect x="234" y="122" width="38" height="4" fill="#352d22" />
        <rect x="278" y="120" width="38" height="28" rx="0.5" fill="#3d3528" stroke="#4a4235" strokeWidth="0.5" />
        <rect x="278" y="122" width="38" height="4" fill="#352d22" />
        <line x1="252" y1="120" x2="252" y2="148" stroke="#302a20" strokeWidth="0.4" />
        <rect x="246" y="132" width="4" height="4" rx="0.5" fill="#252218" />
        <rect x="290" y="132" width="4" height="4" rx="0.5" fill="#252218" />

        {/* Персонаж — ниже */}
        <g transform={`translate(${pos.x}, ${pos.y}) scale(${pos.scale})`}>
          <circle cx="0" cy="-10" r="6" fill="#737373" stroke="#525252" strokeWidth="0.8" />
          <rect x="-4" y="-1" width="8" height="14" rx="0.5" fill="#606060" stroke="#525252" strokeWidth="0.4" />
          {slot === 0 && <rect x="-8" y="4" width="10" height="4" rx="0.5" fill="#404040" />}
          {slot === 1 && <line x1="0" y1="6" x2="0" y2="16" stroke="#505050" strokeWidth="1.5" />}
          {slot === 2 && null}
          {slot === 3 && <circle cx="0" cy="-14" r="2" fill="#555" opacity="0.8" />}
        </g>
      </svg>
    </div>
  )
}
