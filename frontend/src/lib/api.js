/**
 * API-клиент для Mini App. Все запросы отправляют initData в заголовке.
 */

const RAW_API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000'
// Без https:// браузер считает URL относительным — запрос уходит на Vercel и даёт 404
const API_BASE = (() => {
  const s = (RAW_API_BASE || '').trim().replace(/\/+$/, '')
  if (!s) return 'http://localhost:8000'
  if (/^https?:\/\//i.test(s)) return s
  return `https://${s}`
})()

function getInitData() {
  if (typeof window !== 'undefined' && window.Telegram?.WebApp?.initData) {
    return window.Telegram.WebApp.initData
  }
  return ''
}

export async function api(path, options = {}) {
  const initData = getInitData()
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
    const netMsg = isNetwork
      ? 'Не удалось подключиться к серверу. Проверьте: 1) Бэкенд запущен (Railway или localhost:8000), 2) В настройках сборки фронта задан VITE_API_URL на ваш API, 3) Открываете мини-апп из Telegram.'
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

export function getMe() {
  return api('/me')
}

export function getTasks(params = {}) {
  const q = new URLSearchParams(params).toString()
  return api(`/api/tasks${q ? `?${q}` : ''}`)
}

export function getTasksStats(dateFrom, dateTo) {
  const q = new URLSearchParams({ date_from: dateFrom, date_to: dateTo }).toString()
  return api(`/api/tasks/stats?${q}`)
}

export function createTask(body) {
  return api('/api/tasks', { method: 'POST', body: JSON.stringify(body) })
}

export function updateTask(id, patch) {
  return api(`/api/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(patch) })
}

export function completeTask(id) {
  return api(`/api/tasks/${id}/complete`, { method: 'POST' })
}

export function deleteTask(id) {
  return api(`/api/tasks/${id}`, { method: 'DELETE' })
}

export function reorderTasks(taskIds) {
  return api('/api/tasks/reorder', { method: 'POST', body: JSON.stringify({ task_ids: taskIds }) })
}

export function getSubtasks(taskId) {
  return api(`/api/tasks/${taskId}/subtasks`)
}

export function addSubtask(taskId, title) {
  return api(`/api/tasks/${taskId}/subtasks`, { method: 'POST', body: JSON.stringify({ title }) })
}

export function patchSubtask(taskId, subtaskId, patch) {
  return api(`/api/tasks/${taskId}/subtasks/${subtaskId}`, { method: 'PATCH', body: JSON.stringify(patch) })
}

export function getProfile() {
  return api('/api/profile')
}

export function updateProfile(patch) {
  return api('/api/profile', { method: 'PATCH', body: JSON.stringify(patch) })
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

export function getCharacter() {
  return api('/api/character')
}

export function getShop() {
  return api('/api/character/shop')
}

export function buyItem(itemId) {
  return api('/api/character/shop/buy', { method: 'POST', body: JSON.stringify({ item_id: itemId }) })
}

export function useItem(itemId) {
  return api('/api/character/use', { method: 'POST', body: JSON.stringify({ item_id: itemId }) })
}

export function triggerEvent() {
  return api('/api/character/event', { method: 'POST' })
}

export function getCharacterHistory() {
  return api('/api/character/history')
}

export function regenHp() {
  return api('/api/character/regen', { method: 'POST' })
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
