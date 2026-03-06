/**
 * Комната-бункер: объекты рисуются готовыми текстурами из public/room/.
 * backgroundTexture — URL текстуры фона (стены + пол); для будущих скинов бункера (продажа за звёзды).
 * characterSkin — URL спрайта персонажа; для будущих скинов персонажа (продажа за звёзды).
 *
 * Ожидаемые имена файлов в public/room/ (строго в нижнем регистре, .png):
 * bed, panel, gasmask, table, flashlight, toolkit, mousetrap, cabinet, firstaid, can, bottle,
 * background_standart.png (фон по умолчанию), character_standart.png (персонаж по умолчанию).
 */
import { useMemo, useState, useEffect } from 'react'

/** Имена файлов текстур без расширения — должны лежать в public/room/ как имя.png */
const ROOM_TEXTURE_NAMES = [
  'bed',
  'panel',
  'gasmask',
  'table',
  'flashlight',
  'toolkit',
  'mousetrap',
  'cabinet',
  'firstaid',
  'can',
  'bottle',
]

const ROOM_BASE = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || ''
const ROOM_TEXTURES = Object.fromEntries(
  ROOM_TEXTURE_NAMES.map((name) => [name, `${ROOM_BASE}room/${name}.png`])
)

/** Стандартные текстуры по умолчанию (если с API не пришёл свой скин) */
const DEFAULT_BACKGROUND_URL = `${ROOM_BASE}room/background_standart.png`
const DEFAULT_CHARACTER_URL = `${ROOM_BASE}room/character_standart.png`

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

function RoomImage({ href, x, y, width, height, fallback }) {
  const [failed, setFailed] = useState(false)
  const onError = () => setFailed(true)
  if (failed && fallback) return fallback
  return (
    <image
      href={href}
      x={x}
      y={y}
      width={width}
      height={height}
      preserveAspectRatio="xMidYMid meet"
      onError={onError}
    />
  )
}

const CHARACTER_SIZE = { w: 24, h: 32 }

/** Включить координатную сетку поверх сцены (для настройки масштаба и позиций) */
const SHOW_COORD_GRID = true

export default function CharacterRoom({
  inventory = [],
  textureBase = '',
  backgroundTexture = '',
  characterSkin = '',
  className = '',
}) {
  const inv = useMemo(() => getInventoryMap(inventory), [inventory])
  const [slot, setSlot] = useState(() => getTimeOfDaySlot())
  const [bgFailed, setBgFailed] = useState(false)
  const [skinFailed, setSkinFailed] = useState(false)
  useEffect(() => {
    const t = setInterval(() => setSlot(getTimeOfDaySlot()), 60 * 1000)
    return () => clearInterval(t)
  }, [])
  useEffect(() => setBgFailed(false), [backgroundTexture])
  useEffect(() => setSkinFailed(false), [characterSkin])
  const pos = POSITIONS[slot]
  const base = textureBase || ''
  const effectiveBg = backgroundTexture || DEFAULT_BACKGROUND_URL
  const effectiveSkin = characterSkin || DEFAULT_CHARACTER_URL
  const useBgTexture = effectiveBg && !bgFailed
  const useCharacterSkin = effectiveSkin && !skinFailed

  const soup = Math.min(inv['суп'] || 0, 6)
  const water = Math.min(inv['вода'] || 0, 8)
  const hasFlashlight = (inv['фонарик'] || 0) > 0
  const hasGasmask = (inv['противогаз'] || 0) > 0
  const hasTrap = (inv['ловушка'] || 0) > 0
  const hasToolkit = (inv['ремкомплект'] || 0) > 0
  const hasMedkit = (inv['аптечка'] || 0) > 0

  const url = (fileName) => {
    const name = fileName.replace(/\.png$/i, '').toLowerCase()
    const path = `${ROOM_BASE}room/${name}.png`
    return base ? `${base.replace(/\/$/, '')}/${name}.png` : path
  }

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
          </pattern>
        </defs>

        {/* Фон: текстура бункера (стены + пол) или SVG-fallback */}
        {useBgTexture ? (
          <image
            href={effectiveBg}
            x={0}
            y={0}
            width={360}
            height={200}
            preserveAspectRatio="xMidYMid slice"
            onError={() => setBgFailed(true)}
          />
        ) : (
          <>
            <rect x="0" y="0" width="360" height="16" fill="#1c1a18" />
            <rect x="0" y="16" width="360" height="82" fill="url(#room-wall-top)" />
            <rect x="0" y="16" width="360" height="82" fill="url(#wall-brick)" opacity="0.12" />
            <rect x="0" y="98" width="360" height="54" fill="url(#room-wall-bottom)" />
            <rect x="0" y="98" width="360" height="54" fill="url(#wall-brick)" opacity="0.18" />
            <rect x="0" y="150" width="360" height="4" fill="#252218" />
            <rect x="0" y="154" width="360" height="46" fill="url(#floor-concrete)" />
          </>
        )}

        {/* Кровать — текстура: увеличена в 3× (55×50 → 165×150), соотношение сторон сохранено */}
        <RoomImage
          href={url('bed.png')}
          x={6}
          y={50}
          width={165}
          height={150}
          fallback={
            <g>
              <rect x="6" y="50" width="165" height="150" rx="2" fill="#3a3530" stroke="#4a4540" strokeWidth="0.8" />
              <rect x="10" y="54" width="157" height="142" fill="#5a4d3a" />
              <line x1="20" y1="198" x2="20" y2="200" stroke="#454540" strokeWidth="2" />
              <line x1="156" y1="198" x2="156" y2="200" stroke="#454540" strokeWidth="2" />
            </g>
          }
        />

        {/* Щиток — текстура */}
        <RoomImage
          href={url('panel.png')}
          x={118}
          y={48}
          width={48}
          height={58}
          fallback={
            <g>
              <rect x="118" y="48" width="48" height="58" fill="#353530" stroke="#454540" strokeWidth="0.8" />
              <rect x="120" y="50" width="44" height="54" fill="#2a2825" />
            </g>
          }
        />

        {/* Противогаз — текстура, почти на уровне персонажа */}
        {hasGasmask && (
          <RoomImage
            href={url('gasmask.png')}
            x={88}
            y={154}
            width={24}
            height={24}
            fallback={
              <g transform="translate(88, 154)">
                <ellipse cx="12" cy="12" rx="12" ry="9" fill="#3a3835" stroke="#4a4845" strokeWidth="0.8" />
                <ellipse cx="12" cy="13" rx="7" ry="4" fill="#252320" />
              </g>
            }
          />
        )}

        {/* Стол — текстура */}
        <RoomImage
          href={url('table.png')}
          x={128}
          y={152}
          width={72}
          height={24}
          fallback={
            <g>
              {/* Ножки сзади стола */}
              <line x1="130" y1="174" x2="130" y2="188" stroke="#353028" strokeWidth="2" />
              <line x1="154" y1="174" x2="154" y2="188" stroke="#353028" strokeWidth="2" />
              <line x1="178" y1="174" x2="178" y2="188" stroke="#353028" strokeWidth="2" />
              <line x1="202" y1="174" x2="202" y2="188" stroke="#353028" strokeWidth="2" />
              <rect x="128" y="152" width="72" height="24" rx="0.5" fill="#4a4035" stroke="#5a5045" strokeWidth="0.5" />
            </g>
          }
        />

        {/* Фонарик на столе */}
        {hasFlashlight && (
          <RoomImage
            href={url('flashlight.png')}
            x={142}
            y={156}
            width={28}
            height={12}
            fallback={
              <g transform="translate(142, 156)">
                <rect x="0" y="4" width="28" height="10" rx="0.5" fill="#252520" />
                <ellipse cx="26" cy="9" rx="6" ry="3" fill="#f4e8c0" opacity="0.95" />
              </g>
            }
          />
        )}

        {/* Ремкомплект на столе */}
        {hasToolkit && (
          <RoomImage
            href={url('toolkit.png')}
            x={188}
            y={158}
            width={22}
            height={12}
            fallback={
              <rect x="188" y="158" width="22" height="12" rx="0.5" fill="#353a35" stroke="#454a45" strokeWidth="0.5" />
            }
          />
        )}

        {/* Мышеловка — ниже и правее стола */}
        {hasTrap && (
          <RoomImage
            href={url('mousetrap.png')}
            x={218}
            y={172}
            width={16}
            height={10}
            fallback={
              <rect x="218" y="172" width="16" height="10" rx="0.5" fill="#3d3828" stroke="#4a4535" strokeWidth="0.5" />
            }
          />
        )}

        {/* Стеллаж — одна текстура целиком */}
        <RoomImage
          href={url('cabinet.png')}
          x={228}
          y={44}
          width={92}
          height={108}
          fallback={
            <g>
              <rect x="228" y="44" width="92" height="108" fill="#2a2218" stroke="#3a3228" strokeWidth="0.8" />
              <line x1="228" y1="68" x2="320" y2="68" stroke="#3a3228" strokeWidth="0.8" />
              <line x1="228" y1="92" x2="320" y2="92" stroke="#3a3228" strokeWidth="0.8" />
              <line x1="228" y1="116" x2="320" y2="116" stroke="#3a3228" strokeWidth="0.8" />
            </g>
          }
        />

        {/* Банки на полке (повтор текстуры can.png) */}
        {soup > 0 &&
          [...Array(soup)].map((_, i) => (
            <RoomImage
              key={`can-${i}`}
              href={url('can.png')}
              x={236 + (i % 3) * 12}
              y={50 + Math.floor(i / 3) * 16}
              width={10}
              height={12}
              fallback={
                <rect
                  x={236 + (i % 3) * 12}
                  y={50 + Math.floor(i / 3) * 16}
                  width="10"
                  height="12"
                  rx="0.5"
                  fill="#a52a2a"
                  stroke="#5a3010"
                  strokeWidth="0.4"
                />
              }
            />
          ))}

        {/* Бутылки на полке */}
        {water > 0 &&
          [...Array(water)].map((_, i) => (
            <RoomImage
              key={`bottle-${i}`}
              href={url('bottle.png')}
              x={236 + (i % 4) * 10}
              y={76 + Math.floor(i / 4) * 18}
              width={6}
              height={16}
              fallback={
                <g transform={`translate(${236 + (i % 4) * 10}, ${76 + Math.floor(i / 4) * 18})`}>
                  <rect x="0" y="4" width="6" height="12" fill="#3a5268" />
                  <rect x="0" y="0" width="6" height="4" fill="#5a7a94" />
                </g>
              }
            />
          ))}

        {/* Аптечка на полке (низ на линии полки) */}
        {hasMedkit && (
          <RoomImage
            href={url('firstaid.png')}
            x={298}
            y={72}
            width={16}
            height={20}
            fallback={
              <g transform="translate(298, 72)">
                <rect x="0" y="0" width="16" height="20" rx="0.5" fill="#5c3a3a" />
                <rect x="5" y="6" width="6" height="10" fill="#2d5a2d" />
                <line x1="8" y1="8" x2="8" y2="14" stroke="#3a7040" strokeWidth="0.6" />
                <line x1="6" y1="11" x2="10" y2="11" stroke="#3a7040" strokeWidth="0.6" />
              </g>
            }
          />
        )}

        {/* Персонаж: скин (текстура) или SVG по времени суток; для скинов за звёзды */}
        {useCharacterSkin ? (
          <image
            href={effectiveSkin}
            x={pos.x - (CHARACTER_SIZE.w * pos.scale) / 2}
            y={pos.y - CHARACTER_SIZE.h * pos.scale}
            width={CHARACTER_SIZE.w * pos.scale}
            height={CHARACTER_SIZE.h * pos.scale}
            preserveAspectRatio="xMidYMax meet"
            onError={() => setSkinFailed(true)}
          />
        ) : (
          <g transform={`translate(${pos.x}, ${pos.y}) scale(${pos.scale})`}>
            <circle cx="0" cy="-10" r="6" fill="#737373" stroke="#525252" strokeWidth="0.8" />
            <rect x="-4" y="-1" width="8" height="14" rx="0.5" fill="#606060" stroke="#525252" strokeWidth="0.4" />
            {slot === 0 && <rect x="-8" y="4" width="10" height="4" rx="0.5" fill="#404040" />}
            {slot === 1 && <line x1="0" y1="6" x2="0" y2="16" stroke="#505050" strokeWidth="1.5" />}
            {slot === 2 && null}
            {slot === 3 && <circle cx="0" cy="-14" r="2" fill="#555" opacity="0.8" />}
          </g>
        )}

        {/* Координатная сетка поверх всего (viewBox 0 0 360 200) */}
        {SHOW_COORD_GRID && (
          <g className="character-room-grid" aria-hidden>
            {/* Вертикальные линии (шаг 30) */}
            {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330, 360].map((x) => (
              <line key={`v-${x}`} x1={x} y1={0} x2={x} y2={200} stroke="rgba(0,200,255,0.4)" strokeWidth="0.3" />
            ))}
            {/* Горизонтальные линии (шаг 25) */}
            {[0, 25, 50, 75, 100, 125, 150, 175, 200].map((y) => (
              <line key={`h-${y}`} x1={0} y1={y} x2={360} y2={y} stroke="rgba(0,200,255,0.4)" strokeWidth="0.3" />
            ))}
            {/* Подписи по X (снизу) */}
            {[0, 60, 120, 180, 240, 300, 360].map((x) => (
              <text key={`tx-${x}`} x={x} y={197} textAnchor="middle" fill="rgba(0,220,255,0.9)" fontSize="5" fontFamily="sans-serif">{x}</text>
            ))}
            {/* Подписи по Y (слева) */}
            {[0, 50, 100, 150, 200].map((y) => (
              <text key={`ty-${y}`} x={4} y={y + 3} textAnchor="start" fill="rgba(0,220,255,0.9)" fontSize="5" fontFamily="sans-serif">{y}</text>
            ))}
          </g>
        )}
      </svg>
    </div>
  )
}
