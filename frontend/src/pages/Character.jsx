import { useState, useEffect, useRef } from 'react'
import {
  getCharacter,
  getShop,
  buyItem,
  triggerEvent,
  useItem,
  getCharacterHistory,
  getAchievements,
  regenHp,
  getAdminStatus,
  updateProfile,
  spinSlots,
  getAdminEventChances,
  adminResetEventCooldown,
  getAdminPlayers,
  getAdminPlayer,
  updateAdminPlayer,
  adminResetSlotsStats,
  adminBroadcast,
} from '../lib/api'
import * as storage from '../lib/storage'
import { detectDeviceTimezone } from '../lib/timezone'
import CharacterRoom from '../components/CharacterRoom'

const ITEM_EMOJI = {
  суп: '🥫',
  вода: '💧',
  аптечка: '🩹',
  фонарик: '🔦',
  противогаз: '😷',
  ловушка: '🐭',
  ремкомплект: '🛠',
}

const SLOTS_EMOJI = { soup: '🥫', water: '💧', medkit: '🩹', flashlight: '🔦' }

const CONSEQUENCE_LABELS = {
  health: 'HP',
  hunger: 'голод',
  thirst: 'жажда',
  soup: 'суп',
  water: 'вода',
  coins: 'монет',
}

function formatConsequences(cons) {
  if (!cons || typeof cons !== 'object') return ''
  const parts = Object.entries(cons).map(([key, delta]) => {
    const label = CONSEQUENCE_LABELS[key] || key
    const n = Number(delta)
    if (!Number.isFinite(n)) return ''
    return n < 0 ? `${n} ${label}` : `+${n} ${label}`
  })
  return parts.filter(Boolean).join(', ')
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

function formatCooldown(sec) {
  if (sec <= 0) return ''
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  if (h > 0) return `${h} ч ${m} мин`
  if (m > 0) return `${m} мин`
  return 'меньше минуты'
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
  const [showAchievements, setShowAchievements] = useState(false)
  const [achievementsList, setAchievementsList] = useState([])
  const [achievementsLoading, setAchievementsLoading] = useState(false)
  const [historyShowLoadingLabel, setHistoryShowLoadingLabel] = useState(false)
  const [eventCooldownSec, setEventCooldownSec] = useState(0)
  const [showEventCooldownModal, setShowEventCooldownModal] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const [showAdmin, setShowAdmin] = useState(false)
  const [adminChances, setAdminChances] = useState([])
  const [adminPlayers, setAdminPlayers] = useState([])
  const [adminPlayerId, setAdminPlayerId] = useState('')
  const [adminPlayer, setAdminPlayer] = useState(null)
  const [adminPlayerEdit, setAdminPlayerEdit] = useState({ coins: '', health: '', hunger: '', thirst: '' })
  const [adminLoading, setAdminLoading] = useState(false)
  const [adminResetLoading, setAdminResetLoading] = useState(false)
  const [broadcastMessage, setBroadcastMessage] = useState('')
  const [broadcastLoading, setBroadcastLoading] = useState(false)
  const [dataFromCache, setDataFromCache] = useState(false)
  const [showSlots, setShowSlots] = useState(false)
  const [slotsSpinning, setSlotsSpinning] = useState(false)
  const [slotsResult, setSlotsResult] = useState(null)
  const [slotsDisplay, setSlotsDisplay] = useState(['?', '?', '?'])
  const slotsIntervalRef = useRef(null)
  const historyScrollRef = useRef(null)
  const historyLoadingDelayRef = useRef(null)
  useEffect(() => {
    load()
  }, [])
  useEffect(() => {
    checkAdmin()
  }, [])
  useEffect(() => {
    getAchievements()
      .then((r) => setAchievementsList(r.achievements || []))
      .catch(() => setAchievementsList([]))
  }, [])
  useEffect(() => {
    if (!showAchievements) return
    setAchievementsLoading(true)
    getAchievements()
      .then((r) => setAchievementsList(r.achievements || []))
      .catch(() => setAchievementsList([]))
      .finally(() => setAchievementsLoading(false))
  }, [showAchievements])

  async function checkAdmin() {
    try {
      await getAdminStatus()
      setIsAdmin(true)
    } catch (e) {
      setIsAdmin(false)
      if (e?.yourUserId != null && typeof console !== 'undefined' && console.warn) {
        console.warn('[Админ] Ваш Telegram user_id:', e.yourUserId, '— добавьте в .env: ADMIN_USER_IDS=' + e.yourUserId)
      }
    }
  }

  useEffect(() => {
    if (eventCooldownSec <= 0) return
    const t = setInterval(() => setEventCooldownSec((s) => (s <= 0 ? 0 : s - 1)), 1000)
    return () => clearInterval(t)
  }, [eventCooldownSec])

  async function load() {
    setLoading(true)
    setDataFromCache(false)
    try {
      const char = await getCharacter()
      setCharacter(char)
      setDataFromCache(!!char?.fromCache)
      setEventCooldownSec(char?.event_cooldown_remaining_sec ?? 0)
      checkAdmin()
      try {
        const shopRes = await getShop()
        setShop(shopRes.items || [])
      } catch {
        setShop([])
      }
      storage.getItem('timezone_auto_done').then((done) => {
        if (done === '1') return
        const tz = detectDeviceTimezone()
        updateProfile({ timezone: tz })
          .then(() => {
            storage.setItem('timezone_auto_done', '1')
            setCharacter((prev) => (prev ? { ...prev, timezone: tz } : null))
          })
          .catch(() => {})
      })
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
      if (showHistory) getCharacterHistory().then((r) => setHistoryItems(r?.items || []))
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
      if (showHistory) getCharacterHistory().then((r) => setHistoryItems(r?.items || []))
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
      if (showHistory) getCharacterHistory().then((r) => setHistoryItems(r?.items || []))
    } catch (e) {
      alert(e.message)
    } finally {
      setRegenLoading(false)
    }
  }

  async function handleSlotsSpin() {
    if (slotsSpinning || (character?.coins ?? 0) < 10) return
    setSlotsSpinning(true)
    setSlotsResult(null)
    const syms = Object.keys(SLOTS_EMOJI)
    const tick = () => setSlotsDisplay([syms[Math.floor(Math.random() * syms.length)], syms[Math.floor(Math.random() * syms.length)], syms[Math.floor(Math.random() * syms.length)]])
    slotsIntervalRef.current = setInterval(tick, 120)
    try {
      const res = await spinSlots()
      if (res.character) setCharacter(res.character)
      setTimeout(() => {
        if (slotsIntervalRef.current) clearInterval(slotsIntervalRef.current)
        slotsIntervalRef.current = null
        setSlotsDisplay(res.symbols)
        setSlotsResult({ symbols: res.symbols, payout: res.payout })
        setSlotsSpinning(false)
      }, 1200)
      if (showHistory) getCharacterHistory().then((r) => setHistoryItems(r?.items || []))
    } catch (e) {
      if (slotsIntervalRef.current) clearInterval(slotsIntervalRef.current)
      setSlotsSpinning(false)
      alert(e.message)
    }
  }

  async function handleEvent() {
    if (eventCooldownSec > 0) {
      setShowEventCooldownModal(true)
      return
    }
    setEventLoading(true)
    setEventResult(null)
    try {
      const res = await triggerEvent()
      setEventResult(res)
      if (res.character) setCharacter(res.character)
      else if (res.died) load()
      if (res?.character) setEventCooldownSec(6 * 3600)
      if (showHistory) getCharacterHistory().then((r) => setHistoryItems(r?.items || []))
    } catch (e) {
      alert(e.message)
      if (e.cooldownRemainingSec != null) setEventCooldownSec(e.cooldownRemainingSec)
      load()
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
      if (showAdmin) setShowAdmin(false)
      else if (showHistory) setShowHistory(false)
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
  }, [showAdmin, showHistory, showShop, inventoryExpanded, eventResult])

  async function loadAdminChances() {
    setAdminLoading(true)
    try {
      const r = await getAdminEventChances()
      setAdminChances(r.chances || [])
    } catch (e) {
      alert(e.message)
    } finally {
      setAdminLoading(false)
    }
  }
  async function loadAdminPlayers() {
    setAdminLoading(true)
    try {
      const r = await getAdminPlayers()
      setAdminPlayers(r.players || [])
    } catch (e) {
      alert(e.message)
    } finally {
      setAdminLoading(false)
    }
  }
  async function handleAdminResetCooldown() {
    setAdminResetLoading(true)
    try {
      await adminResetEventCooldown()
      setEventCooldownSec(0)
      load()
      alert('Кулдаун сброшен')
    } catch (e) {
      alert(e.message)
    } finally {
      setAdminResetLoading(false)
    }
  }
  async function loadAdminPlayer() {
    const id = adminPlayerId.trim()
    if (!id) return
    setAdminLoading(true)
    setAdminPlayer(null)
    try {
      const r = await getAdminPlayer(Number(id))
      setAdminPlayer(r)
      setAdminPlayerEdit({
        coins: String(r.coins ?? 0),
        health: String(r.health ?? 10),
        hunger: String(r.hunger ?? 10),
        thirst: String(r.thirst ?? 10),
      })
    } catch (e) {
      alert(e.message)
    } finally {
      setAdminLoading(false)
    }
  }
  async function saveAdminPlayer() {
    if (!adminPlayer) return
    const id = adminPlayer.user_id
    const patch = {}
    if (adminPlayerEdit.coins !== '') patch.coins = parseInt(adminPlayerEdit.coins, 10)
    if (adminPlayerEdit.health !== '') patch.health = parseInt(adminPlayerEdit.health, 10)
    if (adminPlayerEdit.hunger !== '') patch.hunger = parseInt(adminPlayerEdit.hunger, 10)
    if (adminPlayerEdit.thirst !== '') patch.thirst = parseInt(adminPlayerEdit.thirst, 10)
    if (Object.keys(patch).length === 0) return
    setAdminLoading(true)
    try {
      const r = await updateAdminPlayer(id, patch)
      setAdminPlayer((p) => (p ? { ...p, ...r } : null))
      load()
    } catch (e) {
      alert(e.message)
    } finally {
      setAdminLoading(false)
    }
  }
  async function resetAdminPlayerSlotsStats() {
    if (!adminPlayer) return
    const id = adminPlayer.user_id
    setAdminLoading(true)
    try {
      await adminResetSlotsStats(id)
      await loadAdminPlayer()
    } catch (e) {
      alert(e.message)
    } finally {
      setAdminLoading(false)
    }
  }

  const inventoryRaw = character?.inventory || []
  const inventoryOrder = { суп: 0, вода: 1, аптечка: 2 }
  const inventory = [...inventoryRaw].sort((a, b) => {
    const oa = inventoryOrder[a.item_name] ?? 99
    const ob = inventoryOrder[b.item_name] ?? 99
    if (oa !== ob) return oa - ob
    return (a.item_name || '').localeCompare(b.item_name || '')
  })
  const inventoryCount = inventory.reduce((s, it) => s + (it.quantity || 0), 0)

  return (
    <div className="character-page">
      <header className="character-header">
        <span className="character-header-title">Персонаж</span>
        <span className="character-header-days-island card island" title="Дней жив персонаж">
          {loading ? '—' : (character?.days_alive ?? 0)} дн.
        </span>
        <div className="character-header-buttons">
          <button
            type="button"
            className="character-header-history-btn"
            onClick={() => setShowAchievements(true)}
            aria-label="Достижения"
          >
            <svg className="character-achievements-icon" viewBox="0 0 24 24" aria-hidden>
              <path d="M12 2l2.4 7.4h7.6l-6 4.6 2.3 7-6.3-4.5L5.7 21l2.3-7-6-4.6h7.6L12 2z" fill="currentColor" />
            </svg>
          </button>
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
        </div>
      </header>

      {dataFromCache && (
        <p className="cache-hint" role="status">
          Данные из кэша (нет связи). При появлении сети обновятся.
        </p>
      )}

      <div className="character-content">
        <CharacterRoom
          inventory={character?.inventory ?? []}
          backgroundTexture={character?.background_skin_url ?? ''}
          characterSkin={character?.character_skin_url ?? ''}
          timezone={character?.timezone ?? ''}
        />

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
        <button
          type="button"
          className="character-btn island"
          onClick={() => { setShowSlots(true); setSlotsResult(null); setSlotsDisplay(['?', '?', '?']); }}
        >
          🎰 Рулетка
        </button>
        <button
          type="button"
          className="character-btn island"
          onClick={handleEvent}
          disabled={eventLoading}
        >
          {eventLoading ? '…' : '🎲 Событие'}
        </button>
        {isAdmin && (
          <button type="button" className="character-btn island character-admin-btn" onClick={() => setShowAdmin(true)}>
            Админ панель
          </button>
        )}
      </div>
      </div>

      {showEventCooldownModal && (
        <div className="character-cooldown-overlay" onClick={() => setShowEventCooldownModal(false)}>
          <div className="card island character-cooldown-modal" onClick={(e) => e.stopPropagation()}>
            <h4 className="character-event-title">Событие пока недоступно</h4>
            <p className="character-event-text">
              Следующее событие по кнопке будет доступно через <strong>{formatCooldown(eventCooldownSec)}</strong>.
            </p>
            <p className="character-cooldown-note">
              Автоматическое ночное событие происходит отдельно и не сбрасывает этот таймер.
            </p>
            <button type="button" className="character-btn character-btn-secondary" onClick={() => setShowEventCooldownModal(false)}>Закрыть</button>
          </div>
        </div>
      )}

      {eventResult && (
        <div className={`card island character-event-result ${eventResult.died ? 'character-event-died' : ''}`}>
          <h4 className="character-event-title">
            {eventResult.event?.name}
            {eventResult.died && ' — Смерть и воскрешение'}
          </h4>
          <p className="character-event-text">{eventResult.text}</p>
          {formatConsequences(eventResult.consequences) && (
            <p className="character-event-consequences">
              Последствия: {formatConsequences(eventResult.consequences)}
            </p>
          )}
          <button type="button" className="character-btn character-btn-secondary" onClick={() => setEventResult(null)}>Закрыть</button>
        </div>
      )}

      {showSlots && (
        <div className="slots-overlay" onClick={() => !slotsSpinning && setShowSlots(false)}>
          <div className="slots-content card island" onClick={(e) => e.stopPropagation()}>
            <header className="slots-header">
              <span className="slots-title">🎰 Слоты</span>
              <button type="button" className="slots-close" onClick={() => !slotsSpinning && setShowSlots(false)} aria-label="Закрыть">✕</button>
            </header>
            <p className="slots-cost">Один спин — 10 монет. Три супа = 30 монет, два супа = 15 монет.</p>
            <div className={`slots-reels ${slotsResult?.payout > 0 ? 'slots-reels-win' : ''}`}>
              {[0, 1, 2].map((i) => (
                <div key={i} className={`slots-reel ${slotsSpinning ? 'slots-reel-spin' : ''} ${slotsResult?.payout > 0 ? 'slots-reel-win' : ''}`}>
                  <span className="slots-reel-emoji">{slotsDisplay[i] ? SLOTS_EMOJI[slotsDisplay[i]] || slotsDisplay[i] : '?'}</span>
                </div>
              ))}
            </div>
            {slotsResult && (
              <p className={`slots-result ${slotsResult.payout > 0 ? 'slots-result-win slots-result-win-animate' : ''}`}>
                {slotsResult.payout > 0 ? `Выигрыш: +${slotsResult.payout} монет` : 'Ничего. Попробуй ещё!'}
              </p>
            )}
            {slotsResult?.payout > 0 && (
              <p className="slots-victory-text" aria-hidden>Победа!</p>
            )}
            <div className="slots-spin-btn-wrap">
            <button
              type="button"
              className="character-btn island slots-spin-btn"
              onClick={handleSlotsSpin}
              disabled={slotsSpinning || (character?.coins ?? 0) < 10}
            >
              {slotsSpinning ? '…' : (character?.coins ?? 0) < 10 ? 'Мало монет (10)' : 'Крутить — 10 монет'}
            </button>
            </div>
          </div>
        </div>
      )}

      {showAchievements && (
        <div className="character-history-fullscreen character-achievements-fullscreen">
          <header className="character-history-header">
            <span className="character-history-title">Достижения</span>
            <button type="button" className="character-history-close" onClick={() => setShowAchievements(false)} aria-label="Закрыть">✕</button>
          </header>
          <div className="character-achievements-scroll">
            {achievementsLoading && achievementsList.length === 0 ? (
              <p className="text-muted" style={{ padding: 16 }}>Загрузка...</p>
            ) : achievementsList.length === 0 ? (
              <p className="text-muted" style={{ padding: 16 }}>Пока нет достижений</p>
            ) : (
              <ul className="character-achievements-list">
                {achievementsList.map((a) => (
                  <li key={a.id} className="character-achievement-item">
                    <div className="character-achievement-name">{a.name}</div>
                    <div className="character-achievement-desc">{a.description}</div>
                    <div className="character-achievement-progress-wrap">
                      <div className="character-achievement-progress-bar" role="progressbar" aria-valuenow={a.current} aria-valuemin={0} aria-valuemax={a.target}>
                        <div className="character-achievement-progress-fill" style={{ width: `${Math.min(100, (a.current / a.target) * 100)}%` }} />
                      </div>
                      <span className="character-achievement-counter">{a.current}/{a.target}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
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
                {(function groupHistory(items) {
                  const grouped = []
                  for (const it of items) {
                    const last = grouped[grouped.length - 1]
                    if (last && last.kind === it.kind && last.message === it.message) {
                      last.count = (last.count || 1) + 1
                      continue
                    }
                    grouped.push({ ...it, count: 1 })
                  }
                  return grouped
                })(historyItems).map((it) => (
                  <div key={it.id} className={`character-history-bubble character-history-bubble-${(it.kind || 'event').replace(/_/g, '-')}`}>
                    {it.kind === 'night_event' && (
                      <span className="character-history-bubble-night-badge">Ночное событие</span>
                    )}
                    <span className="character-history-bubble-text">
                      {it.message}
                      {(it.count || 0) > 1 && <span className="character-history-bubble-count"> ×{it.count}</span>}
                    </span>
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

      {showAdmin && (
        <div className="character-admin-overlay" onClick={() => setShowAdmin(false)}>
          <div className="card island character-admin-panel" onClick={(e) => e.stopPropagation()}>
            <div className="character-admin-head">
              <h3 style={{ margin: 0 }}>Админ панель</h3>
              <button type="button" className="character-admin-close" onClick={() => setShowAdmin(false)} aria-label="Закрыть">✕</button>
            </div>

            <section className="character-admin-section">
              <h4 className="character-admin-section-title">Шансы событий</h4>
              <button type="button" className="character-btn character-btn-sm" onClick={loadAdminChances} disabled={adminLoading}>
                {adminLoading ? '…' : 'Обновить'}
              </button>
              {adminChances.length > 0 && (
                <div className="character-admin-table-wrap">
                  <table className="character-admin-table">
                    <thead>
                      <tr><th>Событие</th><th>Шанс %</th></tr>
                    </thead>
                    <tbody>
                      {adminChances.map((c) => (
                        <tr key={c.name}><td>{c.name}</td><td>{c.chance_percent}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="character-admin-section">
              <h4 className="character-admin-section-title">Кулдаун кнопки «Событие»</h4>
              <button type="button" className="character-btn character-btn-sm" onClick={handleAdminResetCooldown} disabled={adminResetLoading}>
                {adminResetLoading ? '…' : 'Сбросить кулдаун'}
              </button>
            </section>

            <section className="character-admin-section">
              <h4 className="character-admin-section-title">Публичное сообщение</h4>
              <p className="character-admin-hint">Отправить сообщение в чат с ботом всем пользователям.</p>
              <textarea
                className="character-admin-broadcast-input"
                placeholder="Текст сообщения..."
                value={broadcastMessage}
                onChange={(e) => setBroadcastMessage(e.target.value)}
                rows={3}
              />
              <button type="button" className="character-btn character-btn-sm" onClick={async () => { if (!broadcastMessage.trim()) return; setBroadcastLoading(true); try { const r = await adminBroadcast(broadcastMessage.trim()); alert(`Отправлено: ${r.sent} из ${r.total}`); setBroadcastMessage(''); } catch (e) { alert(e.message); } finally { setBroadcastLoading(false); } }} disabled={broadcastLoading || !broadcastMessage.trim()}>
                {broadcastLoading ? '…' : 'Отправить всем'}
              </button>
            </section>

            <section className="character-admin-section">
              <h4 className="character-admin-section-title">Игроки</h4>
              <button type="button" className="character-btn character-btn-sm" onClick={loadAdminPlayers} disabled={adminLoading}>
                {adminLoading ? '…' : 'Загрузить список'}
              </button>
              {adminPlayers.length > 0 && (
                <div className="character-admin-table-wrap">
                  <table className="character-admin-table">
                    <thead>
                      <tr><th>user_id</th><th>username</th></tr>
                    </thead>
                    <tbody>
                      {adminPlayers.map((p) => (
                        <tr key={p.user_id}><td>{p.user_id}</td><td>{p.username || '—'}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="character-admin-section">
              <h4 className="character-admin-section-title">Игрок по ID</h4>
              <div className="character-admin-player-search">
                <input
                  type="text"
                  placeholder="user_id"
                  value={adminPlayerId}
                  onChange={(e) => setAdminPlayerId(e.target.value)}
                  className="character-admin-input"
                />
                <button type="button" className="character-btn character-btn-sm" onClick={loadAdminPlayer} disabled={adminLoading}>
                  {adminLoading ? '…' : 'Загрузить'}
                </button>
              </div>
              {adminPlayer && (
                <div className="character-admin-player-detail">
                  <p><strong>{adminPlayer.username || adminPlayer.profile_name || '—'}</strong> (id: {adminPlayer.user_id})</p>
                  <p>Монеты: {adminPlayer.coins} · HP: {adminPlayer.health}/10 · Голод: {adminPlayer.hunger}/10 · Жажда: {adminPlayer.thirst}/10</p>
                  {(adminPlayer.slots_spins_count != null && adminPlayer.slots_spins_count > 0) && (
                    <p className="character-admin-slots-stats">
                      Слоты: {adminPlayer.slots_spins_count} спинов, −{adminPlayer.slots_total_spent ?? 0} потрачено, +{adminPlayer.slots_total_won ?? 0} выиграно, итого {adminPlayer.slots_net != null ? (adminPlayer.slots_net >= 0 ? '+' : '') + adminPlayer.slots_net : '—'}
                      {' '}
                      <button type="button" className="character-btn character-btn-sm" onClick={resetAdminPlayerSlotsStats} disabled={adminLoading} title="Как у нового игрока, для проверки рулетки">Сбросить стат. слотов</button>
                    </p>
                  )}
                  <div className="character-admin-edit-row">
                    <label>Монеты <input type="number" min="0" value={adminPlayerEdit.coins} onChange={(e) => setAdminPlayerEdit((x) => ({ ...x, coins: e.target.value }))} className="character-admin-input character-admin-input-num" /></label>
                    <label>HP <input type="number" min="0" max="10" value={adminPlayerEdit.health} onChange={(e) => setAdminPlayerEdit((x) => ({ ...x, health: e.target.value }))} className="character-admin-input character-admin-input-num" /></label>
                    <label>Голод <input type="number" min="0" max="10" value={adminPlayerEdit.hunger} onChange={(e) => setAdminPlayerEdit((x) => ({ ...x, hunger: e.target.value }))} className="character-admin-input character-admin-input-num" /></label>
                    <label>Жажда <input type="number" min="0" max="10" value={adminPlayerEdit.thirst} onChange={(e) => setAdminPlayerEdit((x) => ({ ...x, thirst: e.target.value }))} className="character-admin-input character-admin-input-num" /></label>
                  </div>
                  <button type="button" className="character-btn character-btn-sm" onClick={saveAdminPlayer} disabled={adminLoading}>Сохранить</button>
                  <h5 style={{ marginTop: 12, marginBottom: 6 }}>Задачи</h5>
                  <ul className="character-admin-task-list">
                    {(adminPlayer.tasks || []).length === 0 ? <li className="text-muted">Нет задач</li> : (adminPlayer.tasks || []).map((t) => (
                      <li key={t.id}><span className={t.status === 'completed' ? 'task-title-done' : ''}>{t.title}</span> — {t.deadline} ({t.status})</li>
                    ))}
                  </ul>
                  <h5 style={{ marginTop: 12, marginBottom: 6 }}>Инвентарь</h5>
                  <ul className="character-admin-task-list">
                    {(adminPlayer.inventory || []).length === 0 ? <li className="text-muted">Пусто</li> : (adminPlayer.inventory || []).map((it) => (
                      <li key={it.item_name}>{it.item_name} × {it.quantity}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  )
}
