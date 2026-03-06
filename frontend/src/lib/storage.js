/**
 * Локальное/облачное хранилище: Telegram Cloud Storage (если есть) или localStorage.
 * Используется для дублирования данных с сервера, чтобы при отсутствии сети показывать кэш
 * и после успешного ответа сервера сохранять данные с двух сторон.
 */

const PREFIX = 'bunker_'

function getCloudStorage() {
  if (typeof window === 'undefined') return null
  const tg = window.Telegram?.WebApp
  if (!tg?.CloudStorage) return null
  return tg.CloudStorage
}

/** Вернуть значение по ключу (Promise). */
export function getItem(key) {
  const fullKey = PREFIX + key
  const cloud = getCloudStorage()
  if (cloud) {
    return new Promise((resolve) => {
      try {
        if (typeof cloud.getItem === 'function') {
          cloud.getItem(fullKey, (value) => resolve(value != null && value !== '' ? value : null))
        } else if (typeof cloud.get === 'function') {
          cloud.get(fullKey).then((v) => resolve(v && v !== '' ? v : null)).catch(() => resolve(null))
        } else {
          resolve(null)
        }
      } catch {
        resolve(null)
      }
    })
  }
  try {
    const v = localStorage.getItem(fullKey)
    return Promise.resolve(v)
  } catch {
    return Promise.resolve(null)
  }
}

/** Записать значение (Promise). */
export function setItem(key, value) {
  const fullKey = PREFIX + key
  const cloud = getCloudStorage()
  if (cloud) {
    return new Promise((resolve, reject) => {
      try {
        if (typeof cloud.setItem === 'function') {
          cloud.setItem(fullKey, value)
          resolve()
        } else if (typeof cloud.set === 'function') {
          cloud.set(fullKey, value).then(resolve).catch(reject)
        } else {
          resolve()
        }
      } catch (e) {
        reject(e)
      }
    })
  }
  try {
    localStorage.setItem(fullKey, value)
    return Promise.resolve()
  } catch (e) {
    return Promise.reject(e)
  }
}

export function removeItem(key) {
  const fullKey = PREFIX + key
  const cloud = getCloudStorage()
  if (cloud) {
    return new Promise((resolve) => {
      try {
        if (typeof cloud.removeItem === 'function') {
          cloud.removeItem(fullKey)
        } else if (typeof cloud.delete === 'function') {
          cloud.delete(fullKey).then(resolve).catch(() => resolve())
        }
        resolve()
      } catch {
        resolve()
      }
    })
  }
  try {
    localStorage.removeItem(fullKey)
    return Promise.resolve()
  } catch {
    return Promise.resolve()
  }
}
