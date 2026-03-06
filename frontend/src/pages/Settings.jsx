import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { getProfile, updateProfile, getOverdueTasks } from '../lib/api'
import { showHomeScreenHint } from '../lib/telegram'

export default function Settings() {
  const [profile, setProfile] = useState(null)
  const [overdue, setOverdue] = useState([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(null)
  const [editName, setEditName] = useState('')
  const [editTimezone, setEditTimezone] = useState('')
  const [editEmail, setEditEmail] = useState('')

  useEffect(() => {
    load()
  }, [])

  async function load() {
    setLoading(true)
    try {
      const [p, o] = await Promise.all([getProfile(), getOverdueTasks()])
      setProfile(p || {})
      setOverdue(o.tasks || [])
      setEditName(p?.profile_name ?? p?.username ?? '')
      setEditTimezone(p?.timezone ?? 'Europe/Moscow')
      setEditEmail(p?.email ?? '')
    } catch {
      setProfile({})
      setOverdue([])
    } finally {
      setLoading(false)
    }
  }

  async function saveProfile() {
    try {
      await updateProfile({ profile_name: editName, timezone: editTimezone, email: editEmail })
      setProfile((prev) => ({ ...prev, profile_name: editName, timezone: editTimezone, email: editEmail }))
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
        <h3 style={{ marginTop: 0 }}>Профиль</h3>
        {editing === 'profile' ? (
          <div>
            <label style={{ display: 'block', marginBottom: 8 }}>
              Имя:{' '}
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                style={{ width: '100%', marginTop: 4, boxSizing: 'border-box' }}
              />
            </label>
            <label style={{ display: 'block', marginBottom: 8 }}>
              Часовой пояс:{' '}
              <input
                type="text"
                value={editTimezone}
                onChange={(e) => setEditTimezone(e.target.value)}
                placeholder="Europe/Moscow"
                style={{ width: '100%', marginTop: 4, boxSizing: 'border-box' }}
              />
            </label>
            <label style={{ display: 'block', marginBottom: 8 }}>
              Email:{' '}
              <input
                type="email"
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                style={{ width: '100%', marginTop: 4, boxSizing: 'border-box' }}
              />
            </label>
            <button type="button" onClick={saveProfile} style={{ marginRight: 8 }}>Сохранить</button>
            <button type="button" onClick={() => setEditing(null)}>Отмена</button>
          </div>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            <li style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
              <span>Имя</span>
              <span>{profile?.profile_name || profile?.username || 'Не указано'}</span>
              <button type="button" onClick={() => setEditing('profile')} aria-label="Изменить">✎</button>
            </li>
            <li style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
              <span>Часовой пояс</span>
              <span>{profile?.timezone || 'Europe/Moscow'}</span>
            </li>
            <li style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
              <span>Email</span>
              <span>{profile?.email || 'Не указан'}</span>
            </li>
            <li style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0' }}>
              <span>Дата регистрации</span>
              <span>{formatCreatedAt(profile?.created_at)}</span>
            </li>
          </ul>
        )}
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Другое</h3>
        <button
          type="button"
          onClick={showHomeScreenHint}
          style={{ display: 'block', width: '100%', padding: 12, textAlign: 'left', background: 'transparent', color: 'inherit' }}
        >
          📌 Добавить ярлык на главный экран
        </button>
      </div>

      <div className="card">
        <Link to="/settings/overdue" style={{ color: 'inherit', textDecoration: 'none' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>Просроченные задачи</span>
            {overdue.length > 0 && <span style={{ color: 'var(--tg-theme-button-color)' }}>{overdue.length}</span>}
          </div>
        </Link>
      </div>
    </>
  )
}
