import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { getOverdueTasks, completeTask, updateTask } from '../lib/api'

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const MONTHS = 'янв фев мар апр май июн июл авг сен окт ноя дек'.split(' ')

function formatDateKey(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
}

function buildCalendarForYearMonth(year, month) {
  const d = new Date(year, month, 1)
  const day = d.getDay() === 0 ? 6 : d.getDay() - 1
  d.setDate(d.getDate() - day)
  const days = []
  for (let i = 0; i < 42; i++) {
    const x = new Date(d)
    x.setDate(d.getDate() + i)
    days.push(x)
  }
  return days
}

const todayKey = () => formatDateKey(new Date())

export default function Overdue() {
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [rescheduleTask, setRescheduleTask] = useState(null)
  const [pickerDate, setPickerDate] = useState('')
  const [pickerMonthOffset, setPickerMonthOffset] = useState(0)
  const [pickerPageWidth, setPickerPageWidth] = useState(280)
  const [pickerSnapTarget, setPickerSnapTarget] = useState(null)
  const [pickerDragX, setPickerDragX] = useState(0)
  const [swipeDir, setSwipeDir] = useState(null)
  const pickerViewportRef = useRef(null)
  const pickerTouchStart = useRef(null)
  const pickerDragStarted = useRef(false)
  const pickerSnapDirectionRef = useRef(null)

  useEffect(() => {
    load()
  }, [])

  useEffect(() => {
    if (rescheduleTask) {
      setPickerDate(rescheduleTask.deadline || todayKey())
      const base = new Date((rescheduleTask.deadline || todayKey()) + 'T12:00:00')
      setPickerMonthOffset(0)
      setPickerSnapTarget(null)
      setPickerDragX(0)
    }
  }, [rescheduleTask])

  useEffect(() => {
    const el = pickerViewportRef.current
    if (!el || !rescheduleTask) return
    const update = () => setPickerPageWidth(el.offsetWidth || 280)
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [rescheduleTask])

  useEffect(() => {
    if (pickerSnapTarget === null) return
    const t = setTimeout(() => {
      if (pickerSnapDirectionRef.current === 'next') setPickerMonthOffset((o) => o + 1)
      if (pickerSnapDirectionRef.current === 'prev') setPickerMonthOffset((o) => o - 1)
      setPickerSnapTarget(null)
      pickerSnapDirectionRef.current = null
    }, 260)
    return () => clearTimeout(t)
  }, [pickerSnapTarget])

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

  function openReschedule(t) {
    setRescheduleTask(t)
  }

  function closeReschedule() {
    setRescheduleTask(null)
  }

  async function handleReschedule() {
    if (!rescheduleTask || !pickerDate) return
    try {
      await updateTask(rescheduleTask.id, { deadline: pickerDate })
      closeReschedule()
      load()
    } catch (e) {
      alert(e.message)
    }
  }

  const today = todayKey()
  const base = new Date((pickerDate || today) + 'T12:00:00')
  const by = base.getFullYear()
  const bm = base.getMonth()
  const pickerPrevDays = buildCalendarForYearMonth(by, bm + pickerMonthOffset - 1)
  const pickerCurDays = buildCalendarForYearMonth(by, bm + pickerMonthOffset)
  const pickerNextDays = buildCalendarForYearMonth(by, bm + pickerMonthOffset + 1)
  const pickerBaseX = -pickerPageWidth
  const pickerTransform = pickerSnapTarget !== null ? pickerSnapTarget : pickerBaseX + pickerDragX

  const centerMonth = new Date(by, bm + pickerMonthOffset, 1)
  const renderPage = (days) =>
    days.map((x) => {
      const key = formatDateKey(x)
      const isSelected = key === (pickerDate || today)
      const isCurrentMonth = x.getMonth() === centerMonth.getMonth() && x.getFullYear() === centerMonth.getFullYear()
      const isTodayCell = key === today
      return (
        <button
          key={key}
          type="button"
          className={`calendar-day ${isSelected ? 'calendar-day-selected' : ''} ${!isCurrentMonth ? 'calendar-day-other' : ''} ${isTodayCell ? 'calendar-day-today' : ''}`}
          onClick={() => setPickerDate(key)}
        >
          <span className="calendar-day-num">{x.getDate()}</span>
        </button>
      )
    })

  return (
    <>
      <header className="overdue-header">
        <Link to="/settings" className="overdue-back">‹ Назад</Link>
        <span className="overdue-title">Просроченные задачи</span>
      </header>

      <div className="card overdue-card">
        {loading ? (
          <div className="overdue-loading">Загрузка...</div>
        ) : tasks.length === 0 ? (
          <p className="overdue-empty">Нет просроченных задач</p>
        ) : (
          <ul className="overdue-list">
            {tasks.map((t) => (
              <li key={t.id} className="overdue-item">
                <div className="overdue-item-title">{t.title}</div>
                <div className="overdue-item-meta">
                  {t.deadline} {t.category && `· ${t.category}`}
                </div>
                <div className="overdue-item-actions">
                  <button type="button" className="overdue-btn overdue-btn-primary" onClick={() => handleComplete(t.id)}>
                    Выполнено
                  </button>
                  <button type="button" className="overdue-btn overdue-btn-secondary" onClick={() => openReschedule(t)}>
                    Перенести дату
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {rescheduleTask && (
        <div
          className="overdue-picker-overlay"
          onClick={closeReschedule}
        >
          <div
            className="card island overdue-picker-island"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="calendar-island calendar-swipe overdue-picker-calendar"
              onTouchStart={(e) => {
                const t = e.changedTouches[0]
                if (t) {
                  pickerTouchStart.current = { x: t.clientX, y: t.clientY }
                  pickerDragStarted.current = false
                  setPickerDragX(0)
                }
              }}
              onTouchMove={(e) => {
                const t = e.changedTouches[0]
                if (!t || !pickerTouchStart.current) return
                const dx = t.clientX - pickerTouchStart.current.x
                const dy = t.clientY - pickerTouchStart.current.y
                if (!pickerDragStarted.current && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
                  pickerDragStarted.current = Math.abs(dx) > Math.abs(dy)
                }
                if (pickerDragStarted.current) {
                  setPickerDragX(Math.max(-pickerPageWidth, Math.min(pickerPageWidth, dx)))
                }
              }}
              onTouchEnd={(e) => {
                const t = e.changedTouches[0]
                if (!t || !pickerTouchStart.current) return
                const dx = t.clientX - pickerTouchStart.current.x
                const minSwipe = 50
                if (pickerDragStarted.current && dx < -minSwipe) {
                  pickerSnapDirectionRef.current = 'next'
                  setPickerSnapTarget(-2 * pickerPageWidth)
                  setSwipeDir('left')
                  setTimeout(() => setSwipeDir(null), 260)
                } else if (pickerDragStarted.current && dx > minSwipe) {
                  pickerSnapDirectionRef.current = 'prev'
                  setPickerSnapTarget(0)
                  setSwipeDir('right')
                  setTimeout(() => setSwipeDir(null), 260)
                } else {
                  setPickerSnapTarget(pickerBaseX)
                }
                setPickerDragX(0)
                pickerTouchStart.current = null
              }}
            >
              <div className="calendar-month-row">
                <span className="calendar-month-label">
                  {(() => {
                    const d = new Date(by, bm + pickerMonthOffset, 1)
                    return `${d.getFullYear()}г. ${MONTHS[d.getMonth()]}`
                  })()}
                </span>
              </div>
              <div className="calendar-viewport" ref={pickerViewportRef}>
                <div
                  className={`calendar-strip calendar-strip-three${pickerSnapTarget !== null ? ' calendar-strip-snap' : ''}`}
                  style={{ transform: `translateX(${pickerTransform}px)` }}
                >
                  <div className="calendar-page">
                    <div className="calendar-grid">
                      {WEEKDAYS.map((w) => (
                        <div key={`p-${w}`} className="calendar-weekday">{w}</div>
                      ))}
                      {renderPage(pickerPrevDays)}
                    </div>
                  </div>
                  <div className="calendar-page">
                    <div className={`calendar-grid${swipeDir === 'left' ? ' calendar-swipe-left' : ''}${swipeDir === 'right' ? ' calendar-swipe-right' : ''}`}>
                      {WEEKDAYS.map((w) => (
                        <div key={w} className="calendar-weekday">{w}</div>
                      ))}
                      {renderPage(pickerCurDays)}
                    </div>
                  </div>
                  <div className="calendar-page">
                    <div className="calendar-grid">
                      {WEEKDAYS.map((w) => (
                        <div key={`n-${w}`} className="calendar-weekday">{w}</div>
                      ))}
                      {renderPage(pickerNextDays)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="overdue-picker-actions">
              <button type="button" className="overdue-picker-btn overdue-picker-cancel" onClick={closeReschedule}>
                Отмена
              </button>
              <button type="button" className="overdue-picker-btn overdue-picker-submit" onClick={handleReschedule}>
                Перенести
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
