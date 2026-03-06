import { useState, useEffect, useCallback } from 'react'
import { useLocation } from 'react-router-dom'
import { getAnalyticsWeek, getAnalyticsDay, getTasksStats } from '../lib/api'

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

function formatDateKey(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
}

function formatShortDate(dayStr) {
  const d = new Date(dayStr + 'T12:00:00')
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const w = WEEKDAYS[d.getDay() === 0 ? 6 : d.getDay() - 1]
  return `${dd}.${mm} (${w})`
}

export default function Analytics() {
  const location = useLocation()
  const [period, setPeriod] = useState('week') // 'week' | 'month'
  const [weekStats, setWeekStats] = useState({})
  const [monthStats, setMonthStats] = useState({})
  const [loading, setLoading] = useState(true)
  const [loadedOnce, setLoadedOnce] = useState(false)
  const [selectedDay, setSelectedDay] = useState(null)
  const [dayDetail, setDayDetail] = useState(null)

  const loadData = useCallback(async () => {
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
  }, [period])

  useEffect(() => {
    loadData()
  }, [loadData])

  useEffect(() => {
    if (location.pathname !== '/analytics') return
    const onVisible = () => {
      if (document.visibilityState === 'visible') loadData()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [location.pathname, loadData])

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
  const avgPct = total ? Math.round((completed / total) * 100) : 0
  const fullDays = entries.filter(([, v]) => v.total > 0 && v.completed === v.total).length
  const streak = (() => {
    let s = 0
    for (let i = entries.length - 1; i >= 0; i--) {
      const v = entries[i][1]
      if (v.total > 0 && v.completed === v.total) s++
      else break
    }
    return s
  })()
  const byWeekday = {}
  WEEKDAYS.forEach((w) => { byWeekday[w] = { completed: 0, total: 0 } })
  entries.forEach(([day, v]) => {
    if (v.total <= 0) return
    const d = new Date(day + 'T12:00:00')
    const w = WEEKDAYS[d.getDay() === 0 ? 6 : d.getDay() - 1]
    byWeekday[w].completed += v.completed
    byWeekday[w].total += v.total
  })
  const weekdaysWithAvg = Object.entries(byWeekday)
    .filter(([, x]) => x.total > 0)
    .map(([name, x]) => [name, (x.completed / x.total) * 100])
    .sort((a, b) => b[1] - a[1])
  const bestDay = weekdaysWithAvg[0] ? weekdaysWithAvg[0][0] : null

  useEffect(() => {
    const tg = typeof window !== 'undefined' ? window.Telegram?.WebApp : null
    if (!tg?.BackButton) return
    tg.BackButton.show()
    const handleBack = () => {
      if (selectedDay) {
        setSelectedDay(null)
        setDayDetail(null)
      } else if (typeof tg.close === 'function') tg.close()
    }
    tg.BackButton.onClick(handleBack)
    return () => {
      if (tg.BackButton.offClick) tg.BackButton.offClick(handleBack)
      tg.BackButton.hide()
    }
  }, [selectedDay])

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
            {avgPct}%
          </div>
        </div>
        <div className="analytics-summary-text">
          <div><strong>Всего:</strong> {total} · <strong>Сделано:</strong> {completed}</div>
          <div><strong>Средний %:</strong> {avgPct}%</div>
          {fullDays > 0 && <div><strong>Дней на 100%:</strong> {fullDays}</div>}
          {streak > 0 && <div><strong>Серия:</strong> {streak} дн. подряд всё сделано</div>}
          {bestDay && <div><strong>Лучший день недели:</strong> {bestDay}</div>}
        </div>
      </div>

      {!loading && entries.length > 0 && (
        <div className="card island">
          <h3 className="analytics-days-title">{period === 'week' ? 'По дням' : 'По дням месяца'}</h3>
          <ul className="analytics-days-list">
            {entries.map(([day, s]) => {
              const pct = s.total ? Math.round((s.completed / s.total) * 100) : 0
              return (
                <li
                  key={day}
                  className="analytics-day-row"
                  onClick={() => openDay(day)}
                >
                  <span>{formatShortDate(day)}</span>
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
            <h3 className="modal-title">{formatShortDate(dayDetail.day)}</h3>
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
