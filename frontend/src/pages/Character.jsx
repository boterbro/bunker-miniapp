import { useState, useEffect } from 'react'
import { getCharacter, getShop, buyItem, triggerEvent } from '../lib/api'

export default function Character() {
  const [character, setCharacter] = useState(null)
  const [shop, setShop] = useState([])
  const [loading, setLoading] = useState(true)
  const [showShop, setShowShop] = useState(false)
  const [eventResult, setEventResult] = useState(null)
  const [eventLoading, setEventLoading] = useState(false)
  const [buyLoading, setBuyLoading] = useState(null)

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

  async function handleEvent() {
    setEventLoading(true)
    setEventResult(null)
    try {
      const res = await triggerEvent()
      setEventResult(res)
      if (res.character) {
        setCharacter(res.character)
      } else if (res.died) {
        load()
      }
    } catch (e) {
      alert(e.message)
    } finally {
      setEventLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="card">
        <div style={{ color: 'var(--tg-theme-hint-color)' }}>Загрузка...</div>
      </div>
    )
  }

  return (
    <>
      <header style={{ padding: '12px 16px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
        <span style={{ fontSize: 18 }}>Персонаж</span>
      </header>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Состояние</h3>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
          <div>
            <span style={{ color: 'var(--tg-theme-hint-color)' }}>❤ Здоровье</span>
            <div style={{ fontSize: 20 }}>{character?.health ?? 0}/10</div>
          </div>
          <div>
            <span style={{ color: 'var(--tg-theme-hint-color)' }}>💰 Монеты</span>
            <div style={{ fontSize: 20 }}>{character?.coins ?? 0}</div>
          </div>
          <div>
            <span style={{ color: 'var(--tg-theme-hint-color)' }}>🍽 Голод</span>
            <div style={{ fontSize: 20 }}>{character?.hunger ?? 0}/10</div>
          </div>
          <div>
            <span style={{ color: 'var(--tg-theme-hint-color)' }}>💧 Жажда</span>
            <div style={{ fontSize: 20 }}>{character?.thirst ?? 0}/10</div>
          </div>
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Инвентарь</h3>
        {character?.inventory?.length === 0 ? (
          <p style={{ color: 'var(--tg-theme-hint-color)' }}>Пусто</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {(character?.inventory || []).map((it) => (
              <li key={it.item_name} style={{ padding: '6px 0', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                {it.item_name} × {it.quantity}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div style={{ padding: '0 12px' }}>
        <button
          type="button"
          onClick={() => setShowShop(true)}
          style={{ width: '100%', padding: 14, fontSize: 16, marginBottom: 12 }}
        >
          🛒 Магазин
        </button>
        <button
          type="button"
          onClick={handleEvent}
          disabled={eventLoading}
          style={{ width: '100%', padding: 14, fontSize: 16 }}
        >
          {eventLoading ? '...' : '🎲 Получить событие'}
        </button>
      </div>

      {eventResult && (
        <div
          className="card"
          style={{
            marginTop: 12,
            border: eventResult.died ? '1px solid rgba(255,100,100,0.5)' : '1px solid rgba(255,255,255,0.1)',
          }}
        >
          <h4 style={{ marginTop: 0 }}>
            {eventResult.event?.name}
            {eventResult.died && ' — Смерть и воскрешение'}
          </h4>
          <p style={{ whiteSpace: 'pre-wrap' }}>{eventResult.text}</p>
          <button type="button" onClick={() => setEventResult(null)}>Закрыть</button>
        </div>
      )}

      {showShop && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 200,
            padding: 20,
          }}
          onClick={() => setShowShop(false)}
        >
          <div
            className="card"
            style={{ width: '100%', maxWidth: 400, maxHeight: '85vh', overflow: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ marginTop: 0 }}>Магазин</h3>
            <p style={{ color: 'var(--tg-theme-hint-color)', marginBottom: 12 }}>Монет: {character?.coins ?? 0}</p>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {shop.map((it) => (
                <li
                  key={it.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '10px 0',
                    borderBottom: '1px solid rgba(255,255,255,0.1)',
                  }}
                >
                  <span>{it.emoji} {it.name} — {it.price}м</span>
                  <button
                    type="button"
                    disabled={buyLoading === it.id || (character?.coins ?? 0) < it.price}
                    onClick={() => handleBuy(it.id)}
                    style={{ padding: '6px 12px' }}
                  >
                    {buyLoading === it.id ? '...' : 'Купить'}
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => setShowShop(false)} style={{ marginTop: 16 }}>
              Закрыть
            </button>
          </div>
        </div>
      )}
    </>
  )
}
