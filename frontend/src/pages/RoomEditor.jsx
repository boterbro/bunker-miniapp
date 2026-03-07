import { useState, useCallback, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import CharacterRoom, { CHARACTER_SIZE } from '../components/CharacterRoom'
import roomLayout from '../config/roomLayout'
import { getAdminStatus } from '../lib/api'

const DEFAULT_LAYOUT = JSON.parse(JSON.stringify(roomLayout))

const SIMPLE_KEYS = ['bed', 'panel', 'gasmask', 'table', 'flashlight', 'toolkit', 'mousetrap', 'cabinet', 'firstaid']
const SLOT_KEYS = ['can', 'bottle']
const SLOT_COUNT = 4
const CHARACTER_SLOT_NAMES = ['ночь', 'утро', 'день', 'вечер']

/** Базовые размеры для сохранения соотношения сторон при масштабе (width × height) */
const BASE_SIZES = {
  bed:       { width: 55,  height: 50 },
  panel:     { width: 48,  height: 58 },
  gasmask:   { width: 24,  height: 24 },
  table:     { width: 72,  height: 24 },
  flashlight:{ width: 28,  height: 12 },
  toolkit:   { width: 22,  height: 12 },
  mousetrap: { width: 16,  height: 10 },
  cabinet:   { width: 92,  height: 108 },
  firstaid:  { width: 16,  height: 20 },
  can:       { width: 10,  height: 12 },
  bottle:    { width: 6,   height: 16 },
}

function NumInput({ value, onChange, min, max, step = 1, title }) {
  return (
    <input
      type="number"
      {...(min != null && { min })}
      {...(max != null && { max })}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      title={title}
      className="room-editor-input"
    />
  )
}

export default function RoomEditor() {
  const navigate = useNavigate()
  const overlayRef = useRef(null)
  const [layout, setLayout] = useState(DEFAULT_LAYOUT)
  const [copied, setCopied] = useState(false)
  const [dragging, setDragging] = useState(null)
  const [characterSlotIndex, setCharacterSlotIndex] = useState(2)
  const [showNightOverlay, setShowNightOverlay] = useState(false)
  const [adminAllowed, setAdminAllowed] = useState(null)

  useEffect(() => {
    getAdminStatus()
      .then(() => setAdminAllowed(true))
      .catch(() => {
        setAdminAllowed(false)
        navigate('/settings', { replace: true })
      })
  }, [navigate])

  useEffect(() => {
    const tg = typeof window !== 'undefined' ? window.Telegram?.WebApp : null
    if (!tg?.BackButton) return
    tg.BackButton.show()
    const handleBack = () => navigate('/settings')
    tg.BackButton.onClick(handleBack)
    return () => {
      if (tg.BackButton.offClick) tg.BackButton.offClick(handleBack)
      tg.BackButton.hide()
    }
  }, [navigate])

  function clientToViewbox(clientX, clientY) {
    const svg = overlayRef.current
    if (!svg) return { x: 0, y: 0 }
    const pt = svg.createSVGPoint()
    pt.x = clientX
    pt.y = clientY
    const ctm = svg.getScreenCTM()
    if (!ctm) return { x: 0, y: 0 }
    const inverted = ctm.inverse()
    const vb = pt.matrixTransform(inverted)
    return { x: vb.x, y: vb.y }
  }

  const update = useCallback((key, field, value) => {
    setLayout((prev) => ({
      ...prev,
      [key]: { ...prev[key], [field]: value },
    }))
  }, [])

  const updateSlot = useCallback((key, index, field, value) => {
    setLayout((prev) => ({
      ...prev,
      [key]: prev[key].map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    }))
  }, [])

  const updateCharacter = useCallback((slotIndex, field, value) => {
    setLayout((prev) => {
      const char = Array.isArray(prev.character) ? [...prev.character] : [...DEFAULT_LAYOUT.character]
      while (char.length <= slotIndex) char.push({ x: 100, y: 160, scale: 1 })
      char[slotIndex] = { ...char[slotIndex], [field]: value }
      return { ...prev, character: char }
    })
  }, [])

  const getScale = useCallback((key, item) => {
    const base = BASE_SIZES[key] || BASE_SIZES[key === 'can' ? 'can' : 'bottle']
    if (!item || !base) return 1
    return (item.width || base.width) / base.width
  }, [])

  const setScale = useCallback((key, scale) => {
    const base = BASE_SIZES[key]
    if (!base) return
    const width = Math.round(base.width * scale)
    const height = Math.round(base.height * scale)
    setLayout((prev) => {
      if (Array.isArray(prev[key])) {
        return {
          ...prev,
          [key]: prev[key].map((item) => ({ ...item, width, height })),
        }
      }
      return {
        ...prev,
        [key]: { ...prev[key], width, height },
      }
    })
  }, [])

  const handlePointerDown = useCallback((key, index, e) => {
    e.preventDefault()
    const vb = clientToViewbox(e.clientX, e.clientY)
    const item = index != null ? layout[key][index] : layout[key]
    setDragging({
      key,
      index,
      startVb: vb,
      startX: item.x,
      startY: item.y,
    })
  }, [layout])

  const handlePointerMove = useCallback((e) => {
    if (!dragging) return
    const vb = clientToViewbox(e.clientX, e.clientY)
    const dx = vb.x - dragging.startVb.x
    const dy = vb.y - dragging.startVb.y
    const newX = Math.round(dragging.startX + dx)
    const newY = Math.round(dragging.startY + dy)
    if (dragging.key === 'character') {
      setLayout((prev) => {
        const char = Array.isArray(prev.character) ? [...prev.character] : [...(DEFAULT_LAYOUT.character || [])]
        while (char.length <= dragging.index) char.push({ x: 100, y: 160, scale: 1 })
        char[dragging.index] = { ...char[dragging.index], x: newX, y: newY }
        return { ...prev, character: char }
      })
      return
    }
    setLayout((prev) => {
      if (dragging.index != null) {
        return {
          ...prev,
          [dragging.key]: prev[dragging.key].map((item, i) =>
            i === dragging.index ? { ...item, x: newX, y: newY } : item
          ),
        }
      }
      return {
        ...prev,
        [dragging.key]: { ...prev[dragging.key], x: newX, y: newY },
      }
    })
  }, [dragging])

  const handlePointerUp = useCallback(() => {
    setDragging(null)
  }, [])

  useEffect(() => {
    if (!dragging) return
    const onMove = (e) => handlePointerMove(e)
    const onUp = () => handlePointerUp()
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  }, [dragging, handlePointerMove, handlePointerUp])

  const exportToClipboard = useCallback(() => {
    const toExport = {
      ...layout,
      character: Array.isArray(layout.character) ? layout.character : (DEFAULT_LAYOUT.character || []),
    }
    const validJs = `/**
 * Расстановка объектов в комнате (viewBox 0 0 360 200).
 * Вставь в src/config/roomLayout.js (замени export default { ... }).
 */
export default ${JSON.stringify(toExport, null, 2)}
`
    navigator.clipboard.writeText(validJs).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }, [layout])

  const resetLayout = useCallback(() => {
    setLayout(JSON.parse(JSON.stringify(DEFAULT_LAYOUT)))
  }, [])

  if (adminAllowed !== true) {
    return (
      <div className="room-editor-page">
        <header className="room-editor-header">
          <Link to="/settings" className="room-editor-back">← Настройки</Link>
          <h1 className="room-editor-title">Редактор комнаты</h1>
        </header>
        <div className="card" style={{ margin: 16, padding: 16 }}>
          {adminAllowed === false ? 'Доступ только для администратора.' : 'Проверка доступа…'}
        </div>
      </div>
    )
  }

  return (
    <div className="room-editor-page">
      <header className="room-editor-header">
        <Link to="/settings" className="room-editor-back">
          ← Настройки
        </Link>
        <h1 className="room-editor-title">Редактор комнаты</h1>
      </header>

      <div className="room-editor-preview-wrap">
        <div className="room-editor-preview">
          <CharacterRoom
            inventory={[
              { item_name: 'суп', quantity: 4 },
              { item_name: 'вода', quantity: 4 },
              { item_name: 'фонарик', quantity: 1 },
              { item_name: 'противогаз', quantity: 1 },
              { item_name: 'ловушка', quantity: 1 },
              { item_name: 'ремкомплект', quantity: 1 },
              { item_name: 'аптечка', quantity: 1 },
            ]}
            layout={layout}
            showCoordGrid
            editorMode
            editorTimeSlot={characterSlotIndex}
            previewNightOverlay={showNightOverlay}
          />
        </div>
        <svg
          ref={overlayRef}
          className="room-editor-overlay"
          viewBox="0 0 360 200"
          preserveAspectRatio="xMidYMid slice"
          onPointerLeave={handlePointerUp}
        >
          {SIMPLE_KEYS.map((key) => {
            const item = layout[key]
            if (!item) return null
            return (
              <rect
                key={key}
                x={item.x}
                y={item.y}
                width={item.width}
                height={item.height}
                fill="transparent"
                onPointerDown={(e) => handlePointerDown(key, null, e)}
                style={{ cursor: dragging ? 'grabbing' : 'grab', touchAction: 'none' }}
              />
            )
          })}
          {SLOT_KEYS.map((key) =>
            Array.isArray(layout[key])
              ? layout[key].slice(0, SLOT_COUNT).map((item, index) => (
                  <rect
                    key={`${key}-${index}`}
                    x={item.x}
                    y={item.y}
                    width={item.width}
                    height={item.height}
                    fill="transparent"
                    onPointerDown={(e) => handlePointerDown(key, index, e)}
                    style={{ cursor: dragging ? 'grabbing' : 'grab', touchAction: 'none' }}
                  />
                ))
              : null
          )}
          {(() => {
            const ch = layout.character?.[characterSlotIndex] ?? DEFAULT_LAYOUT.character?.[characterSlotIndex] ?? { x: 100, y: 160, scale: 1 }
            const w = CHARACTER_SIZE.w * ch.scale
            const h = CHARACTER_SIZE.h * ch.scale
            return (
              <rect
                key="character"
                x={ch.x - w / 2}
                y={ch.y - h}
                width={w}
                height={h}
                fill="transparent"
                onPointerDown={(e) => handlePointerDown('character', characterSlotIndex, e)}
                style={{ cursor: dragging ? 'grabbing' : 'grab', touchAction: 'none' }}
              />
            )
          })()}
        </svg>
      </div>

      <div className="room-editor-form-wrap">
        <p className="room-editor-hint">
          Перетаскивай объекты пальцем по превью. Позиция (x, y) и масштаб — в полях ниже. Соотношение сторон сохраняется.
        </p>

        <label className="room-editor-checkbox-row">
          <input
            type="checkbox"
            checked={showNightOverlay}
            onChange={(e) => setShowNightOverlay(e.target.checked)}
          />
          <span>Показать ночной слой (полупрозрачный фон)</span>
        </label>

        <p className="room-editor-hint room-editor-section-label">Персонаж (позиции по времени суток)</p>
        <p className="room-editor-hint room-editor-character-mode-hint">
          В редакторе персонаж показывается всегда. Выбери слот и перетащи его на превью или подкорректируй цифрами ниже.
        </p>
        <div className="room-editor-character-slots">
          {CHARACTER_SLOT_NAMES.map((name, index) => (
            <button
              key={`slot-${index}`}
              type="button"
              className={`room-editor-slot-btn ${characterSlotIndex === index ? 'active' : ''}`}
              onClick={() => setCharacterSlotIndex(index)}
            >
              {name}
            </button>
          ))}
        </div>
        {CHARACTER_SLOT_NAMES.map((name, index) => {
          const ch = layout.character?.[index] ?? DEFAULT_LAYOUT.character?.[index] ?? { x: 100, y: 160, scale: 1 }
          return (
            <div key={`char-${index}`} className="room-editor-row">
              <span className="room-editor-label">{name}</span>
                  <NumInput value={ch.x} onChange={(v) => updateCharacter(index, 'x', v)} title="x" />
                  <NumInput value={ch.y} onChange={(v) => updateCharacter(index, 'y', v)} title="y" />
              <NumInput
                value={ch.scale}
                onChange={(v) => { const n = Number(v); if (Number.isFinite(n) && n > 0) updateCharacter(index, 'scale', n) }}
                step={0.1}
                title="масштаб"
              />
            </div>
          )
        })}

        {SIMPLE_KEYS.map((key) => (
          <div key={key} className="room-editor-row">
            <span className="room-editor-label">{key}</span>
            <NumInput value={layout[key].x} onChange={(v) => update(key, 'x', v)} title="x" />
            <NumInput value={layout[key].y} onChange={(v) => update(key, 'y', v)} title="y" />
            <span className="room-editor-scale-label">масшт.</span>
            <NumInput
              value={getScale(key, layout[key]).toFixed(2)}
              onChange={(v) => { const n = Number(v); if (Number.isFinite(n) && n > 0) setScale(key, n) }}
              step={0.1}
              title="масштаб"
            />
          </div>
        ))}

        {Array.isArray(layout.can) && (
          <>
            <div className="room-editor-row">
              <span className="room-editor-label">can масшт.</span>
              <NumInput
                value={getScale('can', layout.can[0]).toFixed(2)}
                onChange={(v) => { const n = Number(v); if (Number.isFinite(n) && n > 0) setScale('can', n) }}
                step={0.1}
                title="масштаб банок"
              />
            </div>
            {layout.can.slice(0, SLOT_COUNT).map((item, index) => (
              <div key={`can-${index}`} className="room-editor-row">
                <span className="room-editor-label">can {index + 1}</span>
                <NumInput value={item.x} onChange={(v) => updateSlot('can', index, 'x', v)} title="x" />
                <NumInput value={item.y} onChange={(v) => updateSlot('can', index, 'y', v)} title="y" />
              </div>
            ))}
          </>
        )}

        {Array.isArray(layout.bottle) && (
          <>
            <div className="room-editor-row">
              <span className="room-editor-label">bottle масшт.</span>
              <NumInput
                value={getScale('bottle', layout.bottle[0]).toFixed(2)}
                onChange={(v) => { const n = Number(v); if (Number.isFinite(n) && n > 0) setScale('bottle', n) }}
                step={0.1}
                title="масштаб бутылок"
              />
            </div>
            {layout.bottle.slice(0, SLOT_COUNT).map((item, index) => (
              <div key={`bottle-${index}`} className="room-editor-row">
                <span className="room-editor-label">bottle {index + 1}</span>
                <NumInput value={item.x} onChange={(v) => updateSlot('bottle', index, 'x', v)} title="x" />
                <NumInput value={item.y} onChange={(v) => updateSlot('bottle', index, 'y', v)} title="y" />
              </div>
            ))}
          </>
        )}

        <div className="room-editor-actions">
          <button type="button" className="room-editor-btn room-editor-btn-export" onClick={exportToClipboard}>
            {copied ? 'Скопировано!' : 'Скопировать конфиг'}
          </button>
          <button type="button" className="room-editor-btn room-editor-btn-reset" onClick={resetLayout}>
            Сбросить
          </button>
        </div>

        <p className="room-editor-export-hint">
          Нажми «Скопировать конфиг», открой <code>src/config/roomLayout.js</code> и замени тело <code>export default</code> на скопированное.
        </p>
      </div>
    </div>
  )
}
