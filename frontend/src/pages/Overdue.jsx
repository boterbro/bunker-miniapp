import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { getOverdueTasks, completeTask, updateTask } from '../lib/api'

export default function Overdue() {
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [editingId, setEditingId] = useState(null)
  const [newDate, setNewDate] = useState('')

  useEffect(() => {
    load()
  }, [])

  async function load() {
    setLoading(true)
    try {
      const res = await getOverdueTasks()
      setTasks(res.tasks || [])
    } catch {
      setTasks([])
    } finally {
      setLoading(false)
    }
  }

  async function handleComplete(id) {
    try {
      await completeTask(id)
      load()
    } catch (e) {
      alert(e.message)
    }
  }

  async function handleReschedule(id) {
    if (!newDate) return
    try {
      await updateTask(id, { deadline: newDate })
      setEditingId(null)
      setNewDate('')
      load()
    } catch (e) {
      alert(e.message)
    }
  }

  return (
    <>
      <header style={{ padding: '12px 16px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
        <Link to="/settings" style={{ color: 'inherit', textDecoration: 'none', marginRight: 12 }}>‹ Назад</Link>
        <span style={{ fontSize: 18 }}>Просроченные задачи</span>
      </header>

      <div className="card">
        {loading ? (
          <div style={{ color: 'var(--tg-theme-hint-color)' }}>Загрузка...</div>
        ) : tasks.length === 0 ? (
          <p style={{ color: 'var(--tg-theme-hint-color)' }}>Нет просроченных задач</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {tasks.map((t) => (
              <li
                key={t.id}
                style={{
                  padding: '12px 0',
                  borderBottom: '1px solid rgba(255,255,255,0.1)',
                }}
              >
                <div style={{ marginBottom: 6 }}>{t.title}</div>
                <div style={{ fontSize: 12, color: 'var(--tg-theme-hint-color)', marginBottom: 8 }}>
                  {t.deadline} {t.category && `· ${t.category}`}
                </div>
                {editingId === t.id ? (
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <input
                      type="date"
                      value={newDate}
                      onChange={(e) => setNewDate(e.target.value)}
                    />
                    <button type="button" onClick={() => handleReschedule(t.id)}>Перенести</button>
                    <button type="button" onClick={() => setEditingId(null)}>Отмена</button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" onClick={() => handleComplete(t.id)}>Выполнено</button>
                    <button type="button" onClick={() => { setEditingId(t.id); setNewDate(t.deadline); }}>Перенести дату</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}
