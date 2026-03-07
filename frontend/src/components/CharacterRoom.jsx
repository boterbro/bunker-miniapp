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
import roomLayout from '../config/roomLayout'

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

/** Час (0–23) в часовом поясе пользователя. Утро 6:01–11:00, день 11:01–16:00, вечер 16:01–21:00, ночь 21:01–6:00. */
function getHourInTimezone(timezone) {
  if (!timezone || typeof timezone !== 'string') return new Date().getHours()
  try {
    const s = new Date().toLocaleString('en-GB', { timeZone: timezone.trim(), hour: '2-digit', hour12: false })
    const h = parseInt(s, 10)
    return Number.isFinite(h) ? h : new Date().getHours()
  } catch {
    return new Date().getHours()
  }
}

function getTimeOfDaySlot(timezone) {
  const h = getHourInTimezone(timezone)
  if (h >= 21 || h < 6) return 0   // ночь
  if (h < 11) return 1             // утро 6:01–11:00
  if (h < 16) return 2              // день 11:01–16:00
  return 3                          // вечер 16:01–21:00
}

/** Персонаж спит: ночь 21:01–6:00 — не показываем */
function getIsSleeping(timezone) {
  const h = getHourInTimezone(timezone)
  return h >= 21 || h < 6
}

const DEFAULT_POSITIONS = [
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

export const CHARACTER_SIZE = { w: 24, h: 32 }

export default function CharacterRoom({
  inventory = [],
  textureBase = '',
  backgroundTexture = '',
  characterSkin = '',
  layout: layoutProp,
  showCoordGrid = false,
  className = '',
  editorMode = false,
  editorTimeSlot = 0,
  timezone = '',
  previewNightOverlay = false,
}) {
  const layout = layoutProp || roomLayout
  const inv = useMemo(() => getInventoryMap(inventory), [inventory])
  const [slot, setSlot] = useState(() => getTimeOfDaySlot(timezone))
  const [bgFailed, setBgFailed] = useState(false)
  const [skinFailed, setSkinFailed] = useState(false)
  useEffect(() => {
    if (editorMode) return
    setSlot(getTimeOfDaySlot(timezone))
    const t = setInterval(() => setSlot(getTimeOfDaySlot(timezone)), 60 * 1000)
    return () => clearInterval(t)
  }, [editorMode, timezone])
  useEffect(() => setBgFailed(false), [backgroundTexture])
  useEffect(() => setSkinFailed(false), [characterSkin])
  const isSleeping = editorMode ? false : getIsSleeping(timezone)
  const showNightOverlay = isSleeping || previewNightOverlay
  const effectiveSlot = editorMode ? editorTimeSlot : slot
  const pos = (layout.character && layout.character[effectiveSlot]) ? layout.character[effectiveSlot] : DEFAULT_POSITIONS[effectiveSlot]
  const base = textureBase || ''
  const effectiveBg = backgroundTexture || DEFAULT_BACKGROUND_URL
  const effectiveSkin = characterSkin || DEFAULT_CHARACTER_URL
  const useBgTexture = effectiveBg && !bgFailed
  const useCharacterSkin = effectiveSkin && !skinFailed
  const b = layout.bed
  const p = layout.panel
  const g = layout.gasmask
  const t = layout.table
  const fl = layout.flashlight
  const tk = layout.toolkit
  const mt = layout.mousetrap
  const c = layout.cabinet
  const fa = layout.firstaid
  const canSlots = Array.isArray(layout.can) ? layout.can : [1, 2, 3, 4].map((i) => ({
    x: layout.can.xStart + ((i - 1) % (layout.can.cols || 3)) * (layout.can.stepX || 12),
    y: layout.can.yStart + Math.floor((i - 1) / (layout.can.cols || 3)) * (layout.can.stepY || 16),
    width: layout.can.width || 10,
    height: layout.can.height || 12,
  }))
  const bottleSlots = Array.isArray(layout.bottle) ? layout.bottle : [1, 2, 3, 4].map((i) => ({
    x: layout.bottle.xStart + ((i - 1) % (layout.bottle.cols || 4)) * (layout.bottle.stepX || 10),
    y: layout.bottle.yStart + Math.floor((i - 1) / (layout.bottle.cols || 4)) * (layout.bottle.stepY || 18),
    width: layout.bottle.width || 6,
    height: layout.bottle.height || 16,
  }))

  const soup = Math.min(inv['суп'] || 0, 4)
  const water = Math.min(inv['вода'] || 0, 4)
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

        {/* Кровать: днём bed.png, с 21:00 до 6:00 — bed_sleeping.png; позиция и размер всегда одни — layout.bed */}
        <RoomImage
          href={url(isSleeping ? 'bed_sleeping.png' : 'bed.png')}
          x={b.x}
          y={b.y}
          width={b.width}
          height={b.height}
          fallback={
            <g>
              <rect x={b.x} y={b.y} width={b.width} height={b.height} rx="2" fill="#3a3530" stroke="#4a4540" strokeWidth="0.8" />
              <rect x={b.x + 4} y={b.y + 4} width={b.width - 8} height={b.height - 8} fill="#5a4d3a" />
              <line x1={b.x + 14} y1={b.y + b.height - 2} x2={b.x + 14} y2={200} stroke="#454540" strokeWidth="2" />
              <line x1={b.x + b.width - 9} y1={b.y + b.height - 2} x2={b.x + b.width - 9} y2={200} stroke="#454540" strokeWidth="2" />
            </g>
          }
        />

        {/* Щиток */}
        <RoomImage
          href={url('panel.png')}
          x={p.x}
          y={p.y}
          width={p.width}
          height={p.height}
          fallback={
            <g>
              <rect x={p.x} y={p.y} width={p.width} height={p.height} fill="#353530" stroke="#454540" strokeWidth="0.8" />
              <rect x={p.x + 2} y={p.y + 2} width={p.width - 4} height={p.height - 4} fill="#2a2825" />
            </g>
          }
        />

        {/* Противогаз */}
        {hasGasmask && (
          <RoomImage
            href={url('gasmask.png')}
            x={g.x}
            y={g.y}
            width={g.width}
            height={g.height}
            fallback={
              <g transform={`translate(${g.x}, ${g.y})`}>
                <ellipse cx={g.width / 2} cy={g.height / 2} rx={g.width / 2} ry={g.height * 0.4} fill="#3a3835" stroke="#4a4845" strokeWidth="0.8" />
                <ellipse cx={g.width / 2} cy={g.height / 2 + 1} rx={g.width * 0.3} ry={g.height * 0.17} fill="#252320" />
              </g>
            }
          />
        )}

        {/* Стол */}
        <RoomImage
          href={url('table.png')}
          x={t.x}
          y={t.y}
          width={t.width}
          height={t.height}
          fallback={
            <g>
              <line x1={t.x + 2} y1={t.y + t.height} x2={t.x + 2} y2={200} stroke="#353028" strokeWidth="2" />
              <line x1={t.x + t.width / 3} y1={t.y + t.height} x2={t.x + t.width / 3} y2={200} stroke="#353028" strokeWidth="2" />
              <line x1={t.x + (2 * t.width) / 3} y1={t.y + t.height} x2={t.x + (2 * t.width) / 3} y2={200} stroke="#353028" strokeWidth="2" />
              <line x1={t.x + t.width - 2} y1={t.y + t.height} x2={t.x + t.width - 2} y2={200} stroke="#353028" strokeWidth="2" />
              <rect x={t.x} y={t.y} width={t.width} height={t.height} rx="0.5" fill="#4a4035" stroke="#5a5045" strokeWidth="0.5" />
            </g>
          }
        />

        {/* Фонарик на столе */}
        {hasFlashlight && (
          <RoomImage
            href={url('flashlight.png')}
            x={fl.x}
            y={fl.y}
            width={fl.width}
            height={fl.height}
            fallback={
              <g transform={`translate(${fl.x}, ${fl.y})`}>
                <rect x="0" y="4" width={fl.width} height={fl.height - 2} rx="0.5" fill="#252520" />
                <ellipse cx={fl.width - 2} cy={fl.height / 2} rx="6" ry="3" fill="#f4e8c0" opacity="0.95" />
              </g>
            }
          />
        )}

        {/* Мышеловка */}
        {hasTrap && (
          <RoomImage
            href={url('mousetrap.png')}
            x={mt.x}
            y={mt.y}
            width={mt.width}
            height={mt.height}
            fallback={
              <rect x={mt.x} y={mt.y} width={mt.width} height={mt.height} rx="0.5" fill="#3d3828" stroke="#4a4535" strokeWidth="0.5" />
            }
          />
        )}

        {/* Стеллаж */}
        <RoomImage
          href={url('cabinet.png')}
          x={c.x}
          y={c.y}
          width={c.width}
          height={c.height}
          fallback={
            <g>
              <rect x={c.x} y={c.y} width={c.width} height={c.height} fill="#2a2218" stroke="#3a3228" strokeWidth="0.8" />
              <line x1={c.x} y1={c.y + 24} x2={c.x + c.width} y2={c.y + 24} stroke="#3a3228" strokeWidth="0.8" />
              <line x1={c.x} y1={c.y + 48} x2={c.x + c.width} y2={c.y + 48} stroke="#3a3228" strokeWidth="0.8" />
              <line x1={c.x} y1={c.y + 72} x2={c.x + c.width} y2={c.y + 72} stroke="#3a3228" strokeWidth="0.8" />
            </g>
          }
        />

        {/* Банки супа (макс. 4) */}
        {soup > 0 &&
          [...Array(soup)].map((_, i) => {
            const slot = canSlots[i] || canSlots[0]
            return (
              <RoomImage
                key={`can-${i}`}
                href={url('can.png')}
                x={slot.x}
                y={slot.y}
                width={slot.width}
                height={slot.height}
                fallback={
                  <rect x={slot.x} y={slot.y} width={slot.width} height={slot.height} rx="0.5" fill="#a52a2a" stroke="#5a3010" strokeWidth="0.4" />
                }
              />
            )
          })}

        {/* Бутылки воды (макс. 4) */}
        {water > 0 &&
          [...Array(water)].map((_, i) => {
            const slot = bottleSlots[i] || bottleSlots[0]
            return (
              <RoomImage
                key={`bottle-${i}`}
                href={url('bottle.png')}
                x={slot.x}
                y={slot.y}
                width={slot.width}
                height={slot.height}
                fallback={
                  <g transform={`translate(${slot.x}, ${slot.y})`}>
                    <rect x="0" y="4" width={slot.width} height={slot.height - 4} fill="#3a5268" />
                    <rect x="0" y="0" width={slot.width} height="4" fill="#5a7a94" />
                  </g>
                }
              />
            )
          })}

        {/* Аптечка на полке */}
        {hasMedkit && (
          <RoomImage
            href={url('firstaid.png')}
            x={fa.x}
            y={fa.y}
            width={fa.width}
            height={fa.height}
            fallback={
              <g transform={`translate(${fa.x}, ${fa.y})`}>
                <rect x="0" y="0" width={fa.width} height={fa.height} rx="0.5" fill="#5c3a3a" />
                <rect x="5" y="6" width="6" height="10" fill="#2d5a2d" />
                <line x1="8" y1="8" x2="8" y2="14" stroke="#3a7040" strokeWidth="0.6" />
                <line x1="6" y1="11" x2="10" y2="11" stroke="#3a7040" strokeWidth="0.6" />
              </g>
            }
          />
        )}

        {/* Персонаж: с 6:00 до 21:00 показываем (character_standart или скин); с 21:00 до 6:00 спит — не показываем */}
        {!isSleeping && (useCharacterSkin ? (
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
            {effectiveSlot === 0 && <rect x="-8" y="4" width="10" height="4" rx="0.5" fill="#404040" />}
            {effectiveSlot === 1 && <line x1="0" y1="6" x2="0" y2="16" stroke="#505050" strokeWidth="1.5" />}
            {effectiveSlot === 2 && null}
            {effectiveSlot === 3 && <circle cx="0" cy="-14" r="2" fill="#555" opacity="0.8" />}
          </g>
        ))}

        {/* Ящик с инструментами — на переднем слое (после персонажа) */}
        {hasToolkit && (
          <RoomImage
            href={url('toolkit.png')}
            x={tk.x}
            y={tk.y}
            width={tk.width}
            height={tk.height}
            fallback={
              <rect x={tk.x} y={tk.y} width={tk.width} height={tk.height} rx="0.5" fill="#353a35" stroke="#454a45" strokeWidth="0.5" />
            }
          />
        )}

        {/* Ночной полупрозрачный слой поверх всего (когда персонаж спит); чуть шире фона */}
        {showNightOverlay && (
          <image
            href={url('background_night.png')}
            x={-20}
            y={-12}
            width={400}
            height={224}
            preserveAspectRatio="xMidYMid slice"
          />
        )}

        {/* Координатная сетка поверх всего (viewBox 0 0 360 200) */}
        {showCoordGrid && (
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
