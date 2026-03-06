import { useState, useEffect, useRef } from 'react'
import { getCharacter, getShop, buyItem, triggerEvent, useItem } from '../lib/api'

const ITEM_EMOJI = {
  суп: '🥫',
  вода: '💧',
  аптечка: '🩹',
  фонарик: '🔦',
  противогаз: '😷',
  ловушка: '🐭',
  ремкомплект: '🛠',
}

const USABLE_ITEMS = ['суп', 'вода', 'аптечка']
const ITEM_ID_BY_NAME = { суп: 'soup', вода: 'water', аптечка: 'medkit' }

export default function Character() {
  const [character, setCharacter] = useState(null)
  const [shop, setShop] = useState([])
  const [loading, setLoading] = useState(true)
  const [showShop, setShowShop] = useState(false)
  const [showInventoryFull, setShowInventoryFull] = useState(false)
  const [eventResult, setEventResult] = useState(null)
  const [eventLoading, setEventLoading] = useState(false)
  const [buyLoading, setBuyLoading] = useState(null)
  const [useLoading, setUseLoading] = useState(null)
  const lastBackPressRef = useRef(0)

  useEffect(() => {
    load()
  }, [])

  async function load() {
    setLoading(true)
    try {
      const [char, shopRes] = await Promise.all([getCharacter(), getShop()])
      setCharacter(char)
      setShop(shopRes.items || [])
    } catch {
      setCharacter(null)
      setShop([])
    } finally {
      setLoading(false)
    }
  }

  async function handleBuy(itemId) {
    setBuyLoading(itemId)
    try {
      await buyItem(itemId)
      load()
    } catch (e) {
      alert(e.message)
    } finally {
      setBuyLoading(null)
    }
  }

  async function handleUse(itemId) {
    setUseLoading(itemId)
    try {
      const res = await useItem(itemId)
      if (res.character) setCharacter(res.character)
    } catch (e) {
      alert(e.message)
    } finally {
      setUseLoading(null)
    }
  }

  async function handleEvent() {
    setEventLoading(true)
    setEventResult(null)
    try {
      const res = await triggerEvent()
      setEventResult(res)
      if (res.character) setCharacter(res.character)
      else if (res.died) load()
    } catch (e) {
      alert(e.message)
    } finally {
      setEventLoading(false)
    }
  }

  useEffect(() => {
    const tg = typeof window !== 'undefined' ? window.Telegram?.WebApp : null
    if (!tg?.BackButton) return
    tg.BackButton.show()
    const handleBack = () => {
      if (showShop) setShowShop(false)
      else if (showInventoryFull) setShowInventoryFull(false)
      else if (eventResult) setEventResult(null)
      else {
        const now = Date.now()
        if (now - lastBackPressRef.current < 2500) {
          if (typeof tg.close === 'function') tg.close()
        } else {
          lastBackPressRef.current = now
          if (typeof tg.showPopup === 'function') tg.showPopup({ title: '', message: 'Нажмите дважды для выхода' })
          else tg.showAlert('Нажмите дважды для выхода')
        }
      }
    }
    tg.BackButton.onClick(handleBack)
    return () => {
      if (tg.BackButton.offClick) tg.BackButton.offClick(handleBack)
      tg.BackButton.hide()
    }
  }, [showShop, showInventoryFull, eventResult])

  const inventory = character?.inventory || []
  const inventoryCount = inventory.reduce((s, it) => s + (it.quantity || 0), 0)

  return (
    <>
      <header className="character-header">
        <span style={{ fontSize: 18 }}>Персонаж</span>
      </header>

      <div className="card island character-stats-island">
        <div className="character-stats-grid">
          <div><span className="character-stat-label">❤ Здоровье</span><div className="character-stat-value">{loading ? '—' : (character?.health ?? 0)}/10</div></div>
          <div><span className="character-stat-label">💰 Монеты</span><div className="character-stat-value">{loading ? '—' : (character?.coins ?? 0)}</div></div>
          <div><span className="character-stat-label">🍽 Голод</span><div className="character-stat-value">{loading ? '—' : (character?.hunger ?? 0)}/10</div></div>
          <div><span className="character-stat-label">💧 Жажда</span><div className="character-stat-value">{loading ? '—' : (character?.thirst ?? 0)}/10</div></div>
        </div>
      </div>

      <div
        className="card island character-inventory-island"
        onClick={() => setShowInventoryFull(true)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && setShowInventoryFull(true)}
      >
        <div className="character-inventory-row">
          <span className="character-inventory-label">Инвентарь</span>
          <span className="character-inventory-count">
            {inventoryCount === 0 ? 'Пусто' : `${inventoryCount} предм.`}
          </span>
        </div>
      </div>

      <div className="character-actions">
        <button type="button" className="character-btn island" onClick={() => setShowShop(true)}>🛒 Магазин</button>
        <button type="button" className="character-btn island" onClick={handleEvent} disabled={eventLoading}>{eventLoading ? '…' : '🎲 Событие'}</button>
      </div>

      {eventResult && (
        <div className={`card island character-event-result ${eventResult.died ? 'character-event-died' : ''}`}>
          <h4 className="character-event-title">
            {eventResult.event?.name}
            {eventResult.died && ' — Смерть и воскрешение'}
          </h4>
          <p className="character-event-text">{eventResult.text}</p>
          <button type="button" className="character-btn character-btn-secondary" onClick={() => setEventResult(null)}>Закрыть</button>
        </div>
      )}

      {showInventoryFull && (
        <div className="character-inventory-fullscreen" onClick={() => setShowInventoryFull(false)}>
          <div className="card island character-inventory-full-content" onClick={(e) => e.stopPropagation()}>
            <div className="character-inventory-full-header">
              <h3 style={{ margin: 0 }}>Инвентарь</h3>
              <button type="button" className="character-inventory-close" onClick={() => setShowInventoryFull(false)} aria-label="Закрыть">✕</button>
            </div>
            {inventory.length === 0 ? (
              <p className="text-muted">Пусто</p>
            ) : (
              <ul className="character-inventory-full-list">
                {inventory.map((it) => {
                  const emoji = ITEM_EMOJI[it.item_name] || '📦'
                  const itemId = ITEM_ID_BY_NAME[it.item_name]
                  const canUse = itemId && USABLE_ITEMS.includes(it.item_name)
                  return (
                    <li key={it.item_name} className="character-inventory-full-item">
                      <span>{emoji} {it.item_name} × {it.quantity}</span>
                      {canUse && (
                        <button
                          type="button"
                          className="character-use-btn"
                          disabled={useLoading === itemId || (it.quantity || 0) < 1}
                          onClick={() => handleUse(itemId)}
                        >
                          {useLoading === itemId ? '…' : 'Использовать'}
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      {showShop && (
        <div className="character-shop-overlay" onClick={() => setShowShop(false)}>
          <div className="card island character-shop-content" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>Магазин</h3>
            <p className="character-shop-coins">Монет: {character?.coins ?? 0}</p>
            <ul className="character-shop-list">
              {shop.map((it) => (
                <li key={it.id} className="character-shop-item">
                  <span>{it.emoji} {it.name} — {it.price}м</span>
                  <button
                    type="button"
                    className="character-use-btn"
                    disabled={buyLoading === it.id || (character?.coins ?? 0) < it.price}
                    onClick={() => handleBuy(it.id)}
                  >
                    {buyLoading === it.id ? '…' : 'Купить'}
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" className="character-btn character-btn-secondary" onClick={() => setShowShop(false)}>Закрыть</button>
          </div>
        </div>
      )}
    </>
  )
}
