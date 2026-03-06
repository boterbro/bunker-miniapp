import { useState, useEffect } from 'react'
import { getAnalyticsWeek, getAnalyticsDay, getTasksStats } from '../lib/api'

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

function formatDateKey(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
}

export default function Analytics() {
  const [period, setPeriod] = useState('week') // 'week' | 'month'
  const [weekStats, setWeekStats] = useState({})
  const [monthStats, setMonthStats] = useState({})
  const [loading, setLoading] = useState(true)
  const [loadedOnce, setLoadedOnce] = useState(false)
  const [selectedDay, setSelectedDay] = useState(null)
  const [dayDetail, setDayDetail] = useState(null)

  useEffect(() => {
    loadData()
  }, [period])

  async function loadData() {
    setLoading(true)
    try {
      if (period === 'week') {
        const res = await getAnalyticsWeek()
        setWeekStats(res.stats || {})
      } else {
        const now = new Date()
        const first = new Date(now.getFullYear(), now.getMonth(), 1)
        const last = new Date(now.getFullYear(), now.getMonth() + 1, 0)
        const from = formatDateKey(first)
        const to = formatDateKey(last)
        const res = await getTasksStats(from, to)
        setMonthStats(res.stats || {})
      }
    } catch {
      if (period === 'week') setWeekStats({})
      else setMonthStats({})
    } finally {
      setLoadedOnce(true)
      setLoading(false)
    }
  }

  async function openDay(day) {
    setSelectedDay(day)
    try {
      const res = await getAnalyticsDay(day)
      setDayDetail(res)
    } catch {
      setDayDetail({ day, tasks: [] })
    }
  }

  const stats = period === 'week' ? weekStats : monthStats
  const entries = Object.entries(stats).sort(([a], [b]) => a.localeCompare(b))
  const total = entries.reduce((s, [, v]) => s + (v.total || 0), 0)
  const completed = entries.reduce((s, [, v]) => s + (v.completed || 0), 0)
  const incomplete = total - completed
  const donutDeg = total ? (completed / total) * 360 : 0

  return (
    <>
      <header className="analytics-header">
        <div className="analytics-period-island">
          <button
            type="button"
            className={`analytics-period-btn ${period === 'week' ? 'active' : ''}`}
            onClick={() => setPeriod('week')}
          >
            Неделя
          </button>
          <button
            type="button"
            className={`analytics-period-btn ${period === 'month' ? 'active' : ''}`}
            onClick={() => setPeriod('month')}
          >
            Месяц
          </button>
        </div>
      </header>

      <div className="card island analytics-summary-island">
        <div className="analytics-donut-wrap">
          <div
            className="analytics-donut"
            style={{ '--donut-deg': `${donutDeg}deg` }}
          />
          <div className="analytics-donut-inner" />
          <div className="analytics-donut-center">
            {total ? Math.round((completed / total) * 100) : 0}%
          </div>
        </div>
        <div className="analytics-summary-text">
          <div><strong>Всего задач:</strong> {total}</div>
          <div><strong>Выполнено:</strong> {completed}</div>
          <div><strong>Невыполнено:</strong> {incomplete}</div>
        </div>
      </div>

      {!loading && entries.length > 0 && (
        <div className="card island">
          <h3 className="analytics-days-title">{period === 'week' ? 'По дням' : 'По дням месяца'}</h3>
          <ul className="analytics-days-list">
            {entries.map(([day, s]) => {
              const d = new Date(day + 'T12:00:00')
              const weekday = WEEKDAYS[d.getDay() === 0 ? 6 : d.getDay() - 1]
              const pct = s.total ? Math.round((s.completed / s.total) * 100) : 0
              return (
                <li
                  key={day}
                  className="analytics-day-row"
                  onClick={() => openDay(day)}
                >
                  <span>{day} ({weekday})</span>
                  <span>{s.completed}/{s.total} ({pct}%)</span>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {loading && !loadedOnce && (
        <div className="card island">
          <div className="text-muted">Загрузка...</div>
        </div>
      )}

      {selectedDay && dayDetail && (
        <div className="modal-overlay" onClick={() => setSelectedDay(null)}>
          <div
            className="card island modal-content"
            style={{ maxWidth: 400, maxHeight: '80vh', overflow: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="modal-title">День {dayDetail.day}</h3>
            {dayDetail.tasks?.length === 0 ? (
              <p className="text-muted">Нет задач на этот день</p>
            ) : (
              <ul className="analytics-detail-list">
                {dayDetail.tasks?.map((t) => (
                  <li
                    key={t.id}
                    className={t.status === 'completed' ? 'analytics-detail-done' : ''}
                  >
                    {t.status === 'completed' ? '✓' : '○'} {t.title}
                    {t.category && <span className="task-category"> {t.category}</span>}
                  </li>
                ))}
              </ul>
            )}
            <button type="button" className="modal-cancel" style={{ marginTop: 16 }} onClick={() => setSelectedDay(null)}>
              Закрыть
            </button>
          </div>
        </div>
      )}
    </>
  )
}
