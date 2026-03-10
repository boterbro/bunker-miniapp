import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getProfile, updateProfile, getOverdueTasks, getAdminStatus } from '../lib/api'
import { TIMEZONE_OPTIONS } from '../lib/timezone'

export default function Settings() {
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null)
  const [overdue, setOverdue] = useState([])
  const [isAdmin, setIsAdmin] = useState(false)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(null)
  const [editTimezone, setEditTimezone] = useState('Europe/Moscow')

  useEffect(() => {
    load()
  }, [])

  async function load() {
    setLoading(true)
    try {
      const [p, o, adminRes] = await Promise.all([
        getProfile(),
        getOverdueTasks(),
        getAdminStatus().then(() => true).catch(() => false),
      ])
      setProfile(p || {})
      setOverdue(o.tasks || [])
      setIsAdmin(adminRes === true)
      setEditTimezone(p?.timezone ?? 'Europe/Moscow')
    } catch {
      setProfile({})
      setOverdue([])
      setIsAdmin(false)
    } finally {
      setLoading(false)
    }
  }

  async function saveTimezone() {
    try {
      await updateProfile({ timezone: editTimezone })
      setProfile((prev) => ({ ...prev, timezone: editTimezone }))
      setEditing(null)
    } catch (e) {
      alert(e.message)
    }
  }

  function formatCreatedAt(created_at) {
    if (!created_at) return '—'
    try {
      const d = new Date(created_at)
      return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
    } catch {
      return created_at
    }
  }

  useEffect(() => {
    const tg = typeof window !== 'undefined' ? window.Telegram?.WebApp : null
    if (!tg?.BackButton) return
    tg.BackButton.show()
    const handleBack = () => navigate('/tasks')
    tg.BackButton.onClick(handleBack)
    return () => {
      if (tg.BackButton.offClick) tg.BackButton.offClick(handleBack)
      tg.BackButton.hide()
    }
  }, [navigate])

  if (loading) {
    return <div className="card">Загрузка...</div>
  }

  return (
    <>
      <header style={{ padding: '12px 16px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
        <Link to="/tasks" style={{ color: 'inherit', textDecoration: 'none', marginRight: 12 }}>‹ Назад</Link>
        <span style={{ fontSize: 18 }}>Настройки</span>
      </header>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Настройки</h3>
        {editing === 'timezone' ? (
          <div>
            <label style={{ display: 'block', marginBottom: 8 }}>
              Часовой пояс (смещение от Москвы):
              <select
                value={editTimezone}
                onChange={(e) => setEditTimezone(e.target.value)}
                style={{ width: '100%', marginTop: 8, padding: 10, boxSizing: 'border-box', borderRadius: 8, border: '1px solid rgba(255,255,255,0.2)', background: 'var(--bg-elevated)', color: 'inherit' }}
              >
                {TIMEZONE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </label>
            <button type="button" onClick={saveTimezone} style={{ marginRight: 8 }}>Сохранить</button>
            <button type="button" onClick={() => setEditing(null)}>Отмена</button>
          </div>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            <li style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
              <span>Часовой пояс</span>
              <span>{(TIMEZONE_OPTIONS.find((o) => o.value === (profile?.timezone || 'Europe/Moscow'))?.label) || profile?.timezone || 'Москва (МСК 0)'}</span>
              <button type="button" onClick={() => setEditing('timezone')} aria-label="Изменить">✎</button>
            </li>
            <li style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0' }}>
              <span>Дата регистрации</span>
              <span>{formatCreatedAt(profile?.created_at)}</span>
            </li>
          </ul>
        )}
      </div>

      <div className="card">
        <Link to="/settings/overdue" style={{ color: 'inherit', textDecoration: 'none' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>Просроченные задачи</span>
            {overdue.length > 0 && <span style={{ color: 'var(--tg-theme-button-color)' }}>{overdue.length}</span>}
          </div>
        </Link>
      </div>

      {(() => {
        const tg = typeof window !== 'undefined' ? window.Telegram?.WebApp : null
        const supportsHomeScreen = tg?.isVersionAtLeast?.('8.0')
        if (!supportsHomeScreen) return null
        return (
          <div className="card">
            <button
              type="button"
              onClick={() => {
                const tg = window.Telegram?.WebApp
                if (tg?.addToHomeScreen) tg.addToHomeScreen()
                else if (tg?.showPopup) tg.showPopup({ title: 'Ярлык', message: 'Нажмите ⋮ в правом верхнем углу и выберите «Добавить на главный экран»' })
              }}
              style={{ width: '100%', textAlign: 'left', padding: 0, border: 'none', background: 'none', color: 'inherit', cursor: 'pointer', font: 'inherit' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Добавить на главный экран</span>
                <span style={{ color: 'var(--text-muted)', fontSize: 14 }}>ярлык приложения</span>
              </div>
            </button>
          </div>
        )
      })()}

      {isAdmin && (
      <div className="card">
        <Link to="/settings/room-editor" style={{ color: 'inherit', textDecoration: 'none' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>Редактор комнаты</span>
            <span style={{ color: 'var(--text-muted)' }}>расстановка и масштаб объектов</span>
          </div>
        </Link>
      </div>
      )}
    </>
  )
}
