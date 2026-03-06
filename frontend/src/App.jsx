import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom'
import { initTelegram } from './lib/telegram'
import { IconTasks, IconCharacter, IconAnalytics } from './components/NavIcons'
import Tasks from './pages/Tasks'
import Settings from './pages/Settings'
import Analytics from './pages/Analytics'
import Character from './pages/Character'
import Overdue from './pages/Overdue'
import RoomEditor from './pages/RoomEditor'

export default function App() {
  useEffect(() => {
    initTelegram()
  }, [])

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
    </BrowserRouter>
  )
}
