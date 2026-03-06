import { useState, useCallback, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import CharacterRoom from '../components/CharacterRoom'
import roomLayout from '../config/roomLayout'

const DEFAULT_LAYOUT = JSON.parse(JSON.stringify(roomLayout))

const SIMPLE_KEYS = ['bed', 'panel', 'gasmask', 'table', 'flashlight', 'toolkit', 'mousetrap', 'cabinet', 'firstaid']
const CAN_BOTTLE_KEYS = ['can', 'bottle']

function NumInput({ value, onChange, min, max = 360, step = 1, title }) {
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
  const [layout, setLayout] = useState(DEFAULT_LAYOUT)
  const [copied, setCopied] = useState(false)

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

  const update = useCallback((key, field, value) => {
    setLayout((prev) => ({
      ...prev,
      [key]: { ...prev[key], [field]: value },
    }))
  }, [])

  const exportToClipboard = useCallback(() => {
    const validJs = `/**
 * Расстановка объектов в комнате (viewBox 0 0 360 200).
 * Вставь в src/config/roomLayout.js (замени export default { ... }).
 */
export default ${JSON.stringify(layout, null, 2)}
`
    navigator.clipboard.writeText(validJs).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }, [layout])

  const resetLayout = useCallback(() => {
    setLayout(JSON.parse(JSON.stringify(DEFAULT_LAYOUT)))
  }, [])

  return (
    <div className="room-editor-page">
      <header className="room-editor-header">
        <Link to="/settings" className="room-editor-back">
          ← Настройки
        </Link>
        <h1 className="room-editor-title">Редактор комнаты</h1>
      </header>

      <div className="room-editor-preview">
        <CharacterRoom
          inventory={[
            { item_name: 'суп', quantity: 2 },
            { item_name: 'вода', quantity: 3 },
            { item_name: 'фонарик', quantity: 1 },
            { item_name: 'противогаз', quantity: 1 },
            { item_name: 'ловушка', quantity: 1 },
            { item_name: 'ремкомплект', quantity: 1 },
            { item_name: 'аптечка', quantity: 1 },
          ]}
          layout={layout}
          showCoordGrid
        />
      </div>

      <div className="room-editor-form-wrap">
        <p className="room-editor-hint">
          Меняй числа и смотри превью. ViewBox: 0 0 360 200 (x до 360, y до 200).
        </p>

        {SIMPLE_KEYS.map((key) => (
          <div key={key} className="room-editor-row">
            <span className="room-editor-label">{key}</span>
            <NumInput value={layout[key].x} onChange={(v) => update(key, 'x', v)} min={-400} max={360} title="x" />
            <NumInput value={layout[key].y} onChange={(v) => update(key, 'y', v)} min={-400} max={200} title="y" />
            <NumInput value={layout[key].width} onChange={(v) => update(key, 'width', v)} min={1} max={360} title="width" />
            <NumInput value={layout[key].height} onChange={(v) => update(key, 'height', v)} min={1} max={200} title="height" />
          </div>
        ))}

        {CAN_BOTTLE_KEYS.map((key) => {
          const item = layout[key]
          const hasStart = 'xStart' in item
          return (
            <div key={key} className="room-editor-row room-editor-row-wide">
              <span className="room-editor-label">{key}</span>
              {              hasStart ? (
                <>
                  <NumInput value={item.xStart} onChange={(v) => update(key, 'xStart', v)} min={-400} max={360} title="xStart" />
                  <NumInput value={item.yStart} onChange={(v) => update(key, 'yStart', v)} min={-400} max={200} title="yStart" />
                  <NumInput value={item.width} onChange={(v) => update(key, 'width', v)} min={1} max={100} title="width" />
                  <NumInput value={item.height} onChange={(v) => update(key, 'height', v)} min={1} max={100} title="height" />
                  <NumInput value={item.cols} onChange={(v) => update(key, 'cols', v)} min={1} max={10} title="cols" />
                  <NumInput value={item.stepX} onChange={(v) => update(key, 'stepX', v)} min={0} max={50} title="stepX" />
                  <NumInput value={item.stepY} onChange={(v) => update(key, 'stepY', v)} min={0} max={50} title="stepY" />
                </>
              ) : (
                <>
                  <NumInput value={item.x} onChange={(v) => update(key, 'x', v)} min={-400} max={360} title="x" />
                  <NumInput value={item.y} onChange={(v) => update(key, 'y', v)} min={-400} max={200} title="y" />
                  <NumInput value={item.width} onChange={(v) => update(key, 'width', v)} min={1} max={360} title="width" />
                  <NumInput value={item.height} onChange={(v) => update(key, 'height', v)} min={1} max={200} title="height" />
                </>
              )}
            </div>
          )
        })}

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
