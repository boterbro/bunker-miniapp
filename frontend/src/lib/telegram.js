/**
 * Telegram Web App: тема, viewport, подсказка про ярлык на главный экран.
 */
export function initTelegram() {
  if (typeof window === 'undefined' || !window.Telegram?.WebApp) return
  const tg = window.Telegram.WebApp
  tg.ready()
  tg.expand()
  if (typeof tg.disableVerticalSwipes === 'function') tg.disableVerticalSwipes()
  const bgColor = '#0d0d0d'
  if (typeof tg.setHeaderColor === 'function') tg.setHeaderColor(bgColor)
  if (typeof tg.setBackgroundColor === 'function') tg.setBackgroundColor(bgColor)
  setTimeout(() => {
    if (typeof tg.setHeaderColor === 'function') tg.setHeaderColor(bgColor)
  }, 100)
  if (tg.themeParams) {
    const p = tg.themeParams
    const root = document.documentElement
    if (p.bg_color) root.style.setProperty('--tg-theme-bg-color', p.bg_color)
    if (p.text_color) root.style.setProperty('--tg-theme-text-color', p.text_color)
    if (p.hint_color) root.style.setProperty('--tg-theme-hint-color', p.hint_color)
    if (p.button_color) root.style.setProperty('--tg-theme-button-color', p.button_color)
    if (p.button_text_color) root.style.setProperty('--tg-theme-button-text-color', p.button_text_color)
    if (p.secondary_bg_color) root.style.setProperty('--tg-theme-secondary-bg-color', p.secondary_bg_color)
  }
}

/** Вызвать системный запрос «Добавить на главный экран» (Bot API 8.0+). Если метод недоступен — показываем подсказку. */
export function addToHomeScreen() {
  const tg = typeof window !== 'undefined' ? window.Telegram?.WebApp : null
  if (!tg) return
  if (typeof tg.addToHomeScreen === 'function') {
    tg.addToHomeScreen()
  } else {
    tg.showAlert?.(
      'Ваша версия Telegram не поддерживает добавление ярлыка. Обновите приложение до последней версии.'
    )
  }
}

/** Доступна ли функция добавления на главный экран (Bot API 8.0+). */
export function isAddToHomeScreenAvailable() {
  return typeof window !== 'undefined' && typeof window.Telegram?.WebApp?.addToHomeScreen === 'function'
}

export function showHomeScreenHint() {
  if (typeof window !== 'undefined' && window.Telegram?.WebApp) {
    if (typeof window.Telegram.WebApp.addToHomeScreen === 'function') {
      window.Telegram.WebApp.addToHomeScreen()
    } else {
      window.Telegram.WebApp.showAlert?.(
        'Можно добавить ярлык приложения на главный экран через меню ⋮ вверху справа → «Добавить на главный экран».'
      )
    }
  }
}

export function getInitData() {
  return typeof window !== 'undefined' && window.Telegram?.WebApp?.initData
    ? window.Telegram.WebApp.initData
    : ''
}
