import { useState, useEffect, useRef } from 'react'
import { getCharacter, getShop, buyItem, triggerEvent, useItem, getCharacterHistory, regenHp } from '../lib/api'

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

function formatHistoryTime(createdAt) {
  if (!createdAt) return ''
  const d = new Date(createdAt)
  if (isNaN(d.getTime())) return ''
  const now = new Date()
  const sameDay = d.getDate() === now.getDate() && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
  if (sameDay) {
    return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
  }
  return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

export default function Character() {
  const [character, setCharacter] = useState(null)
  const [shop, setShop] = useState([])
  const [loading, setLoading] = useState(true)
  const [showShop, setShowShop] = useState(false)
  const [inventoryExpanded, setInventoryExpanded] = useState(false)
  const [eventResult, setEventResult] = useState(null)
  const [eventLoading, setEventLoading] = useState(false)
  const [buyLoading, setBuyLoading] = useState(null)
  const [useLoading, setUseLoading] = useState(null)
  const [regenLoading, setRegenLoading] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [historyItems, setHistoryItems] = useState([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyShowLoadingLabel, setHistoryShowLoadingLabel] = useState(false)
  const historyScrollRef = useRef(null)
  const historyLoadingDelayRef = useRef(null)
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

  async function handleRegen() {
    setRegenLoading(true)
    try {
      const res = await regenHp()
      if (res.character) setCharacter(res.character)
    } catch (e) {
      alert(e.message)
    } finally {
      setRegenLoading(false)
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
    if (!showHistory) return
    setHistoryLoading(true)
    setHistoryShowLoadingLabel(false)
    if (historyLoadingDelayRef.current) clearTimeout(historyLoadingDelayRef.current)
    historyLoadingDelayRef.current = setTimeout(() => setHistoryShowLoadingLabel(true), 400)
    getCharacterHistory()
      .then((res) => setHistoryItems(res.items || []))
      .catch(() => setHistoryItems([]))
      .finally(() => {
        setHistoryLoading(false)
        setHistoryShowLoadingLabel(false)
        if (historyLoadingDelayRef.current) {
          clearTimeout(historyLoadingDelayRef.current)
          historyLoadingDelayRef.current = null
        }
      })
    return () => {
      if (historyLoadingDelayRef.current) clearTimeout(historyLoadingDelayRef.current)
    }
  }, [showHistory])

  useEffect(() => {
    if (showHistory && historyItems.length > 0 && historyScrollRef.current) {
      historyScrollRef.current.scrollTop = historyScrollRef.current.scrollHeight
    }
  }, [showHistory, historyItems.length])

  useEffect(() => {
    const tg = typeof window !== 'undefined' ? window.Telegram?.WebApp : null
    if (!tg?.BackButton) return
    tg.BackButton.show()
    const handleBack = () => {
      if (showHistory) setShowHistory(false)
      else if (showShop) setShowShop(false)
      else if (inventoryExpanded) setInventoryExpanded(false)
      else if (eventResult) setEventResult(null)
      else if (typeof tg.close === 'function') tg.close()
    }
    tg.BackButton.onClick(handleBack)
    return () => {
      if (tg.BackButton.offClick) tg.BackButton.offClick(handleBack)
      tg.BackButton.hide()
    }
  }, [showHistory, showShop, inventoryExpanded, eventResult])

  const inventory = character?.inventory || []
  const inventoryCount = inventory.reduce((s, it) => s + (it.quantity || 0), 0)

  return (
    <>
      <header className="character-header">
        <span style={{ fontSize: 18 }}>Персонаж</span>
        <button
          type="button"
          className="character-header-history-btn"
          onClick={() => setShowHistory(true)}
          aria-label="История"
        >
          <svg className="character-history-icon" viewBox="0 0 24 24" aria-hidden>
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" fill="none" />
            <path d="M12 6v6l4 2" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeDasharray="4 3" />
          </svg>
        </button>
      </header>

      <div className="card island character-stats-island">
        <div className="character-stats-grid">
          <div><span className="character-stat-label">❤ Здоровье</span><div className="character-stat-value">{loading ? '—' : (character?.health ?? 0)}/10</div></div>
          <div><span className="character-stat-label">💰 Монеты</span><div className="character-stat-value">{loading ? '—' : (character?.coins ?? 0)}</div></div>
          <div><span className="character-stat-label">🍽 Голод</span><div className="character-stat-value">{loading ? '—' : (character?.hunger ?? 0)}/10</div></div>
          <div><span className="character-stat-label">💧 Жажда</span><div className="character-stat-value">{loading ? '—' : (character?.thirst ?? 0)}/10</div></div>
        </div>
        {character?.can_regen && (
          <button type="button" className="character-regen-btn" onClick={handleRegen} disabled={regenLoading}>
            {regenLoading ? '…' : 'Восстановить 1 HP (раз в сутки)'}
          </button>
        )}
      </div>

      <div
        className={`card island character-inventory-island ${inventoryExpanded ? 'character-inventory-expanded' : ''}`}
        onClick={() => setInventoryExpanded(!inventoryExpanded)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && setInventoryExpanded((v) => !v)}
      >
        <div className="character-inventory-row">
          <span className="character-inventory-label">Инвентарь</span>
          <span className="character-inventory-count">
            {inventoryCount === 0 ? 'Пусто' : `${inventoryCount} предм.`}
          </span>
          <span className="character-inventory-chevron">{inventoryExpanded ? '▼' : '▶'}</span>
        </div>
        {inventoryExpanded && (
          <div className="character-inventory-expanded-body">
            {inventory.length === 0 ? (
              <p className="text-muted" style={{ margin: '8px 0 0' }}>Пусто</p>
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
                          onClick={(e) => { e.stopPropagation(); handleUse(itemId) }}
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
        )}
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

      {showHistory && (
        <div className="character-history-fullscreen">
          <header className="character-history-header">
            <span className="character-history-title">История</span>
            <button type="button" className="character-history-close" onClick={() => setShowHistory(false)} aria-label="Закрыть">✕</button>
          </header>
          <div className="character-history-scroll" ref={historyScrollRef}>
            {historyShowLoadingLabel ? (
              <p className="text-muted" style={{ padding: 16 }}>Загрузка...</p>
            ) : historyLoading && historyItems.length === 0 ? (
              <p className="text-muted" style={{ padding: 16 }}>&nbsp;</p>
            ) : historyItems.length === 0 ? (
              <p className="text-muted" style={{ padding: 16 }}>Пока ничего нет</p>
            ) : (
              <div className="character-history-messages">
                {historyItems.map((it) => (
                  <div key={it.id} className={`character-history-bubble character-history-bubble-${it.kind}`}>
                    <span className="character-history-bubble-text">{it.message}</span>
                    {it.created_at && (
                      <span className="character-history-bubble-time">
                        {formatHistoryTime(it.created_at)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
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
