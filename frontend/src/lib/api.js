/**
 * API-клиент для Mini App. Все запросы отправляют initData в заголовке.
 * Задачи и статы персонажа дублируются в локальное/облачное хранилище (TG Cloud или localStorage);
 * при ошибке сети данные подгружаются из кэша и затем синхронизируются с сервером при следующем успешном запросе.
 */

import * as storage from './storage'

const RAW_API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000'
// Без https:// браузер считает URL относительным — запрос уходит на Vercel и даёт 404
const API_BASE = (() => {
  const s = (RAW_API_BASE || '').trim().replace(/\/+$/, '')
  if (!s) return 'http://localhost:8000'
  if (/^https?:\/\//i.test(s)) return s
  return `https://${s}`
})()
// В прод-сборке с Vercel: если видишь localhost — VITE_API_URL не задан при сборке
if (import.meta.env.PROD && API_BASE.startsWith('http://localhost')) {
  console.warn('[API] Сборка использует localhost. Задайте VITE_API_URL в Vercel и сделайте Redeploy.')
}

function getInitData() {
  if (typeof window === 'undefined') return ''
  return window.Telegram?.WebApp?.initData ? window.Telegram.WebApp.initData : ''
}

let initDataCache = null
let initDataWaitPromise = null

async function ensureInitData() {
  if (initDataCache) return initDataCache
  const direct = getInitData()
  if (direct) {
    initDataCache = direct
    return direct
  }
  if (initDataWaitPromise) return initDataWaitPromise

  initDataWaitPromise = new Promise((resolve) => {
    const startedAt = Date.now()
    const tick = () => {
      const v = getInitData()
      if (v) {
        initDataCache = v
        initDataWaitPromise = null
        resolve(v)
        return
      }
      if (Date.now() - startedAt > 3000) {
        initDataWaitPromise = null
        resolve('')
        return
      }
      setTimeout(tick, 100)
    }
    tick()
  })

  const v = await initDataWaitPromise
  if (!v) {
    throw new Error('Нет данных Telegram initData. Откройте Mini App именно из Telegram (не из обычного браузера) и подождите загрузку. Если проблема повторяется — попробуйте перезапустить Mini App.')
  }
  return v
}

export async function api(path, options = {}) {
  const initData = await ensureInitData()
  let res
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'X-Telegram-Init-Data': initData,
        ...options.headers,
      },
    })
  } catch (e) {
    const raw = e.message || ''
    const isNetwork = /failed to fetch|network|load failed/i.test(raw) || e.name === 'TypeError'
    const hint = `Запросы идут на: ${API_BASE}. Если тут localhost — в Vercel задайте VITE_API_URL=https://ваш-бэкенд.railway.app (без слэша) и сделайте Redeploy.`
    const netMsg = isNetwork
      ? `Не удалось подключиться к серверу. ${hint} И открывайте мини-апп из Telegram.`
      : (raw || 'Сеть недоступна')
    console.error('[API] fetch failed:', e)
    throw new Error(netMsg)
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    let msg = err.detail
    if (typeof msg === 'object' && msg !== null && msg.code === 'cooldown' && typeof msg.cooldown_remaining_sec === 'number') {
      const sec = msg.cooldown_remaining_sec
      const h = Math.floor(sec / 3600)
      const m = Math.floor((sec % 3600) / 60)
      const e = new Error(`Время ещё не прошло. Осталось: ${h} ч ${m} мин`)
      e.cooldownRemainingSec = sec
      throw e
    }
    if (res.status === 403 && typeof msg === 'object' && msg !== null && msg.code === 'not_admin') {
      const uid = msg.your_user_id
      const e = new Error(uid != null ? `Админ: добавьте в .env свой ID: ADMIN_USER_IDS=${uid}` : msg.hint || 'Нет доступа')
      e.yourUserId = uid
      throw e
    }
    if (Array.isArray(msg)) msg = msg.map((d) => d.msg || d.loc?.join('.') || JSON.stringify(d)).join('; ')
    if (typeof msg !== 'string' || !msg) {
      if (res.status === 401) msg = 'Не авторизован. Откройте приложение из Telegram и проверьте BOT_TOKEN на сервере.'
      else if (res.status === 404) {
        const fullUrl = `${API_BASE}${path}`
        msg = `404 — маршрут не найден. Запрос ушёл на: ${fullUrl}. Если тут localhost — задайте VITE_API_URL в Vercel и сделайте новый деплой.`
      }
      else msg = msg || res.statusText || `Ошибка ${res.status}`
    }
    console.error('[API]', res.status, `${API_BASE}${path}`, err)
    throw new Error(msg)
  }
  return res.json()
}

function isNetworkError(e) {
  const msg = (e && e.message) || ''
  return /failed to fetch|network|load failed|Сеть недоступна|Не удалось подключиться/i.test(msg) || (e && e.name === 'TypeError')
}

export function getMe() {
  return api('/me')
}

/** Ключ кэша для getTasks по параметрам. */
function tasksCacheKey(params) {
  if (params.deadline) return `tasks_deadline_${params.deadline}`
  if (params.date_from && params.date_to) return `tasks_range_${params.date_from}_${params.date_to}`
  return 'tasks_all'
}

export function getTaskCategories() {
  return api('/api/tasks/categories')
}

export async function getTasks(params = {}) {
  const q = new URLSearchParams(params).toString()
  const path = `/api/tasks${q ? `?${q}` : ''}`
  const cacheKey = tasksCacheKey(params)
  try {
    const data = await api(path)
    const toStore = { tasks: data.tasks || [], savedAt: Date.now() }
    await storage.setItem(cacheKey, JSON.stringify(toStore))
    if (!params.deadline && !params.date_from) await storage.setItem('tasks_all', JSON.stringify(toStore))
    return data
  } catch (e) {
    if (!isNetworkError(e)) throw e
    const raw = await storage.getItem(cacheKey)
    if (raw) {
      try {
        const parsed = JSON.parse(raw)
        return { tasks: parsed.tasks || [], fromCache: true }
      } catch {}
    }
    if (params.deadline) {
      const allRaw = await storage.getItem('tasks_all')
      if (allRaw) {
        try {
          const all = JSON.parse(allRaw)
          const tasks = (all.tasks || []).filter((t) => t.deadline === params.deadline)
          return { tasks, fromCache: true }
        } catch {}
      }
    }
    if (params.date_from && params.date_to) {
      const allRaw = await storage.getItem('tasks_all')
      if (allRaw) {
        try {
          const all = JSON.parse(allRaw)
          const tasks = (all.tasks || []).filter(
            (t) => t.deadline && t.deadline >= params.date_from && t.deadline <= params.date_to
          )
          return { tasks, fromCache: true }
        } catch {}
      }
    }
    throw e
  }
}

export async function getTasksStats(dateFrom, dateTo) {
  const q = new URLSearchParams({ date_from: dateFrom, date_to: dateTo }).toString()
  const cacheKey = `tasks_stats_${dateFrom}_${dateTo}`
  try {
    const data = await api(`/api/tasks/stats?${q}`)
    await storage.setItem(cacheKey, JSON.stringify({ stats: data.stats || {}, savedAt: Date.now() }))
    return data
  } catch (e) {
    if (!isNetworkError(e)) throw e
    const raw = await storage.getItem(cacheKey)
    if (raw) {
      try {
        const parsed = JSON.parse(raw)
        return { stats: parsed.stats || {}, fromCache: true }
      } catch {}
    }
    throw e
  }
}

export async function createTask(body) {
  const data = await api('/api/tasks', { method: 'POST', body: JSON.stringify(body) })
  await refreshTasksCache()
  return data
}

export async function updateTask(id, patch) {
  const data = await api(`/api/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(patch) })
  await refreshTasksCache()
  return data
}

export async function completeTask(id) {
  const data = await api(`/api/tasks/${id}/complete`, { method: 'POST' })
  await refreshTasksCache()
  return data
}

export async function deleteTask(id) {
  const data = await api(`/api/tasks/${id}`, { method: 'DELETE' })
  await refreshTasksCache()
  return data
}

export async function reorderTasks(taskIds) {
  const data = await api('/api/tasks/reorder', { method: 'POST', body: JSON.stringify({ task_ids: taskIds }) })
  await refreshTasksCache()
  return data
}

/** После изменений задач обновить кэш «все задачи» на устройстве/в облаке. */
async function refreshTasksCache() {
  try {
    const data = await api('/api/tasks')
    await storage.setItem('tasks_all', JSON.stringify({ tasks: data.tasks || [], savedAt: Date.now() }))
  } catch (_) {}
}

export function getSubtasks(taskId) {
  return api(`/api/tasks/${taskId}/subtasks`)
}

export async function addSubtask(taskId, title) {
  const data = await api(`/api/tasks/${taskId}/subtasks`, { method: 'POST', body: JSON.stringify({ title }) })
  await refreshTasksCache()
  return data
}

export async function patchSubtask(taskId, subtaskId, patch) {
  const data = await api(`/api/tasks/${taskId}/subtasks/${subtaskId}`, { method: 'PATCH', body: JSON.stringify(patch) })
  await refreshTasksCache()
  return data
}

export async function getProfile() {
  try {
    const data = await api('/api/profile')
    await storage.setItem('profile', JSON.stringify({ ...data, savedAt: Date.now() }))
    return data
  } catch (e) {
    if (!isNetworkError(e)) throw e
    const raw = await storage.getItem('profile')
    if (raw) {
      try {
        const parsed = JSON.parse(raw)
        const { savedAt, ...rest } = parsed
        return { ...rest, fromCache: true }
      } catch {}
    }
    throw e
  }
}

export async function updateProfile(patch) {
  const data = await api('/api/profile', { method: 'PATCH', body: JSON.stringify(patch) })
  try {
    const profile = await api('/api/profile')
    await storage.setItem('profile', JSON.stringify({ ...profile, savedAt: Date.now() }))
  } catch (_) {}
  return data
}

export function getOverdueTasks() {
  return api('/api/profile/overdue')
}

export function getAnalyticsWeek(weekStart) {
  const q = weekStart ? `?week_start=${weekStart}` : ''
  return api(`/api/analytics/week${q}`)
}

export function getAnalyticsDay(day) {
  return api(`/api/analytics/day?day=${day}`)
}

export async function getCharacter() {
  try {
    const data = await api('/api/character')
    await storage.setItem('character', JSON.stringify({ ...data, savedAt: Date.now() }))
    return data
  } catch (e) {
    if (!isNetworkError(e)) throw e
    const raw = await storage.getItem('character')
    if (raw) {
      try {
        const parsed = JSON.parse(raw)
        const { savedAt, ...rest } = parsed
        return { ...rest, fromCache: true }
      } catch {}
    }
    throw e
  }
}

export function getShop() {
  return api('/api/character/shop')
}

export async function buyItem(itemId) {
  const data = await api('/api/character/shop/buy', { method: 'POST', body: JSON.stringify({ item_id: itemId }) })
  try {
    const char = await api('/api/character')
    await storage.setItem('character', JSON.stringify({ ...char, savedAt: Date.now() }))
  } catch (_) {}
  return data
}

export async function useItem(itemId) {
  const data = await api('/api/character/use', { method: 'POST', body: JSON.stringify({ item_id: itemId }) })
  try {
    const char = await api('/api/character')
    await storage.setItem('character', JSON.stringify({ ...char, savedAt: Date.now() }))
  } catch (_) {}
  return data
}

export async function triggerEvent() {
  const data = await api('/api/character/event', { method: 'POST' })
  try {
    const char = await api('/api/character')
    await storage.setItem('character', JSON.stringify({ ...char, savedAt: Date.now() }))
  } catch (_) {}
  return data
}

export function getCharacterHistory() {
  return api('/api/character/history')
}

export function getAchievements() {
  return api('/api/character/achievements')
}

export async function spinSlots() {
  const data = await api('/api/character/slots', { method: 'POST' })
  try {
    const char = await api('/api/character')
    await storage.setItem('character', JSON.stringify({ ...char, savedAt: Date.now() }))
  } catch (_) {}
  if (data.slots_spins_count != null || data.slots_total_spent != null || data.slots_total_won != null) {
    try {
      await storage.setItem(
        'slots_stats',
        JSON.stringify({
          slots_spins_count: data.slots_spins_count ?? 0,
          slots_total_spent: data.slots_total_spent ?? 0,
          slots_total_won: data.slots_total_won ?? 0,
        })
      )
    } catch (_) {}
  }
  const { slots_spins_count: _s, slots_total_spent: _t, slots_total_won: _w, ...rest } = data
  return rest
}

export async function regenHp() {
  const data = await api('/api/character/regen', { method: 'POST' })
  try {
    const char = await api('/api/character')
    await storage.setItem('character', JSON.stringify({ ...char, savedAt: Date.now() }))
  } catch (_) {}
  return data
}

export function getAdminStatus() {
  return api('/api/admin/me')
}

export function getAdminEventChances(userId = null) {
  const q = userId != null ? `?user_id=${userId}` : ''
  return api(`/api/admin/event-chances${q}`)
}

export function adminResetEventCooldown(userId = null) {
  return api('/api/admin/reset-event-cooldown', {
    method: 'POST',
    body: JSON.stringify(userId != null ? { user_id: userId } : {}),
  })
}

export function getAdminPlayers() {
  return api('/api/admin/players')
}

export function getAdminPlayer(userId) {
  return api(`/api/admin/player/${userId}`)
}

export function updateAdminPlayer(userId, patch) {
  return api(`/api/admin/player/${userId}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })
}

export function adminResetSlotsStats(userId) {
  return api(`/api/admin/player/${userId}/reset-slots-stats`, { method: 'POST' })
}

export function adminBroadcast(message) {
  return api('/api/admin/broadcast', { method: 'POST', body: JSON.stringify({ message }) })
}
