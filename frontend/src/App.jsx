import { useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom'
import { initTelegram } from './lib/telegram'
import { IconTasks, IconCharacter, IconAnalytics } from './components/NavIcons'
import Tasks from './pages/Tasks'
import Settings from './pages/Settings'
import Analytics from './pages/Analytics'
import Character from './pages/Character'
import Overdue from './pages/Overdue'
import RoomEditor from './pages/RoomEditor'

const ONBOARDING_KEY = 'bunker_onboarding_seen'
const ONBOARDING_SLIDES = [
  { text: 'Персонаж выживает, когда ты выполняешь свои задачи. Монеты за дела — в магазин и на нужды бункера.' },
  { text: 'Ты играешь для себя. Можно добавить фейковые задачи и накрутить монеты — но так теряется смысл.' },
  { text: 'Реальные дела — реальный прогресс. Удачи в бункере.' },
  { text: 'Для удобства можно нажать ⋮ (три точки) и добавить ярлык приложения на рабочий стол.' },
]

export default function App() {
  const [onboardingSeen, setOnboardingSeen] = useState(null)
  const [onboardingSlide, setOnboardingSlide] = useState(0)
  const [onboardingDontShowAgain, setOnboardingDontShowAgain] = useState(false)

  useEffect(() => {
    initTelegram()
  }, [])
  useEffect(() => {
    try {
      const seen = typeof localStorage !== 'undefined' && localStorage.getItem(ONBOARDING_KEY) === '1'
      setOnboardingSeen(seen)
    } catch {
      setOnboardingSeen(true)
    }
  }, [])

  function closeOnboarding() {
    try {
      if (onboardingDontShowAgain) {
        localStorage.setItem(ONBOARDING_KEY, '1')
      }
    } catch {}
    setOnboardingSeen(true)
  }

  function nextOnboarding() {
    if (onboardingSlide >= ONBOARDING_SLIDES.length - 1) {
      closeOnboarding()
    } else {
      setOnboardingSlide((s) => s + 1)
    }
  }

  const showOnboarding = onboardingSeen === false

  return (
    <BrowserRouter>
      <div className="app">
        <Routes>
          <Route path="/" element={<Tasks />} />
          <Route path="/tasks" element={<Tasks />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/character" element={<Character />} />
          <Route path="/settings/overdue" element={<Overdue />} />
          <Route path="/settings/room-editor" element={<RoomEditor />} />
        </Routes>

        <nav className="bottom-nav">
          <NavLink to="/tasks" className={({ isActive }) => (isActive ? 'active' : '')}>
            <span className="nav-icon"><IconTasks /></span>
            <span>Задачи</span>
          </NavLink>
          <NavLink to="/character" className={({ isActive }) => (isActive ? 'active' : '')}>
            <span className="nav-icon"><IconCharacter /></span>
            <span>Персонаж</span>
          </NavLink>
          <NavLink to="/analytics" className={({ isActive }) => (isActive ? 'active' : '')}>
            <span className="nav-icon"><IconAnalytics /></span>
            <span>Аналитика</span>
          </NavLink>
        </nav>
      </div>

      {showOnboarding && (
        <div className="onboarding-overlay" role="dialog" aria-label="Вводный экран">
          <div className="onboarding-card">
            <div className="onboarding-row">
              <label className="onboarding-dont-show">
                <input
                  type="checkbox"
                  checked={onboardingDontShowAgain}
                  onChange={(e) => setOnboardingDontShowAgain(e.target.checked)}
                  aria-label="Не показывать снова"
                />
                <span>Не показывать снова</span>
              </label>
            </div>
            <p className="onboarding-text">{ONBOARDING_SLIDES[onboardingSlide].text}</p>
            <div className="onboarding-actions">
              <button type="button" className="onboarding-next" onClick={nextOnboarding}>
                {onboardingSlide >= ONBOARDING_SLIDES.length - 1 ? 'Понятно' : 'Далее'}
              </button>
            </div>
          </div>
        </div>
      )}
    </BrowserRouter>
  )
}
