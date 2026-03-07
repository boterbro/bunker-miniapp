import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  getTasks,
  getTasksStats,
  createTask,
  completeTask,
  updateTask,
  deleteTask,
  getSubtasks,
  addSubtask,
  patchSubtask,
} from '../lib/api'

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const MONTHS = 'янв фев мар апр май июн июл авг сен окт ноя дек'.split(' ')

function formatDateKey(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
}

function formatDisplayDate(d, isToday) {
  const day = d.getDate()
  const month = MONTHS[d.getMonth()]
  const weekday = WEEKDAYS[d.getDay() === 0 ? 6 : d.getDay() - 1]
  return isToday ? `Сегодня ${weekday}, ${day} ${month}.` : `${day} ${month}. ${weekday}`
}

function formatDeadline(deadline) {
  if (!deadline) return ''
  const d = new Date(deadline + 'T12:00:00')
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`
}

const todayKey = () => formatDateKey(new Date())

function TaskDetailModal({ task, onClose, onComplete, onDelete, onRefresh }) {
  const [subtasks, setSubtasks] = useState([])
  const [newTitle, setNewTitle] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!task) return
    getSubtasks(task.id).then((r) => { setSubtasks(r.subtasks || []); setLoading(false) }).catch(() => setLoading(false))
  }, [task?.id])

  async function handleAddSubtask(e) {
    e.preventDefault()
    if (!newTitle.trim()) return
    try {
      await addSubtask(task.id, newTitle.trim())
      const r = await getSubtasks(task.id)
      setSubtasks(r.subtasks || [])
      setNewTitle('')
    } catch (err) {
      alert(err.message)
    }
  }

  async function toggleSubtask(sub) {
    try {
      await patchSubtask(task.id, sub.id, { completed: !sub.completed })
      setSubtasks((prev) => prev.map((s) => (s.id === sub.id ? { ...s, completed: !s.completed } : s)))
    } catch (err) {
      alert(err.message)
    }
  }

  if (!task) return null
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="card island modal-content task-detail-modal task-detail-modal-mini" onClick={(e) => e.stopPropagation()}>
        <div className="task-detail-modal-head">
          <h3 className="modal-title">{task.title}</h3>
          <button type="button" className="task-detail-close" onClick={onClose} aria-label="Закрыть">✕</button>
        </div>
        <p className="task-detail-deadline">Срок: {formatDeadline(task.deadline)}</p>
        {loading ? <p className="text-muted task-detail-loading">Загрузка...</p> : (
          <ul className="subtask-list subtask-list-mini">
            {subtasks.map((s) => (
              <li key={s.id} className="subtask-item subtask-item-mini">
                <button
                  type="button"
                  className={`task-circle task-circle-sm ${s.completed ? 'filled' : ''}`}
                  onClick={() => toggleSubtask(s)}
                  aria-label={s.completed ? 'Не выполнено' : 'Выполнено'}
                >
                  {s.completed && <svg viewBox="0 0 12 12" aria-hidden><path d="M2 6l3 3 5-6" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"/></svg>}
                </button>
                <span className={`subtask-title ${s.completed ? 'done' : ''}`}>{s.title}</span>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={handleAddSubtask} className="add-subtask-row add-subtask-row-mini">
          <input
            type="text"
            className="add-subtask-input input-strip"
            placeholder="Добавить подпункт"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
          />
        </form>
        <div className="task-detail-actions">
          {task.status === 'active' && (
            <button type="button" className="modal-submit" onClick={() => { onComplete(task.id); onClose(); }}>
              Выполнена
            </button>
          )}
          <button type="button" className="modal-cancel" onClick={() => { if (confirm('Удалить задачу?')) { onDelete(task.id); onClose(); onRefresh(); } }}>
            Удалить
          </button>
        </div>
      </div>
    </div>
  )
}

export default function Tasks() {
  const [selectedDate, setSelectedDate] = useState(todayKey())
  const [monthOffset, setMonthOffset] = useState(0)
  const [tasks, setTasks] = useState([])
  const [stats, setStats] = useState({})
  const [monthTasks, setMonthTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [showAddModal, setShowAddModal] = useState(false)
  const [newTaskDate, setNewTaskDate] = useState(selectedDate)
  const [showAddTaskDatePicker, setShowAddTaskDatePicker] = useState(false)
  const [pickerMonthOffset, setPickerMonthOffset] = useState(0)
  const [pickerDragX, setPickerDragX] = useState(0)
  const [pickerSnapTarget, setPickerSnapTarget] = useState(null)
  const [pickerPageWidth, setPickerPageWidth] = useState(280)
  const pickerTouchStart = useRef(null)
  const pickerDragStarted = useRef(false)
  const pickerViewportRef = useRef(null)
  const pickerSnapDirectionRef = useRef(null)
  const [newTitle, setNewTitle] = useState('')
  const [newCategory, setNewCategory] = useState('')
  const [newSubtasks, setNewSubtasks] = useState([''])
  const [addError, setAddError] = useState('')
  const [reminderEnabled, setReminderEnabled] = useState(false)
  const [reminderHour, setReminderHour] = useState(9)
  const [reminderMinute, setReminderMinute] = useState(0)
  const [showReminderTimePicker, setShowReminderTimePicker] = useState(false)
  const [recurringEnabled, setRecurringEnabled] = useState(false)
  const [showRecurringPicker, setShowRecurringPicker] = useState(false)
  const [recurringMode, setRecurringMode] = useState('single')
  const [recurringWeekday, setRecurringWeekday] = useState(null)
  const [recurringWeekdays, setRecurringWeekdays] = useState([])
  const [recurringMonthOffset, setRecurringMonthOffset] = useState(0)
  const [recurringDates, setRecurringDates] = useState([])
  const [recurringManualDates, setRecurringManualDates] = useState([])
  const recurringCalendarViewRef = useRef(null)
  const [recurringCalendarDragX, setRecurringCalendarDragX] = useState(0)
  const recurringTouchStartRef = useRef(null)
  const recurringDragStartedRef = useRef(false)
  const [recurringPickerPageWidth, setRecurringPickerPageWidth] = useState(280)
  const categoryInputRef = useRef(null)
  const [detailTask, setDetailTask] = useState(null)
  const [taskToDeleteForConfirm, setTaskToDeleteForConfirm] = useState(null)
  const [showMatrix, setShowMatrix] = useState(false)
  const [allTasks, setAllTasks] = useState([])
  const [swipeDir, setSwipeDir] = useState(null)
  const [showCoinsCelebration, setShowCoinsCelebration] = useState(false)
  const [dailyBonusAwarded, setDailyBonusAwarded] = useState(false)
  const [calendarDragX, setCalendarDragX] = useState(0)
  const [dataFromCache, setDataFromCache] = useState(false)
  const calendarTouchStart = useRef({ x: 0, y: 0 })
  const calendarDragStarted = useRef(false)

  const selectedDateObj = new Date(selectedDate + 'T12:00:00')
  const isToday = selectedDate === todayKey()

  useEffect(() => { loadTasks() }, [selectedDate])
  useEffect(() => {
    loadStats()
    loadMonthTasks()
  }, [monthOffset])

  function refresh() {
    loadTasks()
    loadStats()
    loadMonthTasks()
    if (showMatrix) loadAllTasks()
  }

  async function loadTasks() {
    setLoading(true)
    try {
      const res = await getTasks({ deadline: selectedDate })
      setTasks(res.tasks || [])
      setDataFromCache(!!res.fromCache)
    } catch {
      setTasks([])
      setDataFromCache(false)
    } finally {
      setLoading(false)
    }
  }

  async function loadStats() {
    const d = new Date()
    d.setMonth(d.getMonth() + monthOffset)
    const y = d.getFullYear()
    const m = d.getMonth()
    const first = new Date(y, m, 1)
    const last = new Date(y, m + 1, 0)
    const from = formatDateKey(first)
    const to = formatDateKey(last)
    try {
      const res = await getTasksStats(from, to)
      setStats(res.stats || {})
    } catch {
      setStats({})
    }
  }

  async function loadMonthTasks() {
    const d = new Date()
    d.setMonth(d.getMonth() + monthOffset)
    const y = d.getFullYear()
    const m = d.getMonth()
    const first = new Date(y, m, 1)
    const last = new Date(y, m + 1, 0)
    const from = formatDateKey(first)
    const to = formatDateKey(last)
    try {
      const res = await getTasks({ date_from: from, date_to: to })
      setMonthTasks(res.tasks || [])
    } catch {
      setMonthTasks([])
    }
  }

  async function loadAllTasks() {
    try {
      const res = await getTasks()
      setAllTasks(res.tasks || [])
    } catch {
      setAllTasks([])
    }
  }

  useEffect(() => {
    loadAllTasks()
  }, [])

  useEffect(() => {
    if (showMatrix) loadAllTasks()
  }, [showMatrix])

  function getOverdueByDate() {
    const today = todayKey()
    const byDate = {}
    monthTasks.forEach((t) => {
      if (t.deadline >= today || t.status !== 'active') return
      byDate[t.deadline] = (byDate[t.deadline] || 0) + 1
    })
    return byDate
  }

  const overdueByDate = getOverdueByDate()
  const today = todayKey()
  const todayPlus2 = (() => {
    const d = new Date()
    d.setDate(d.getDate() + 2)
    return formatDateKey(d)
  })()

  const matrix = (() => {
    const urgent = []
    const notUrgent = []
    const overdue = []
    const completed = []
    allTasks.forEach((t) => {
      if (t.status === 'completed') {
        completed.push(t)
        return
      }
      if (t.deadline < today) {
        overdue.push(t)
        return
      }
      if (t.deadline <= todayPlus2) urgent.push(t)
      else notUrgent.push(t)
    })
    return { urgent, notUrgent, overdue, completed }
  })()

  function triggerDayCelebration(res) {
    if (res?.day_completed) {
      setDailyBonusAwarded(!!res.daily_bonus_awarded)
      setShowCoinsCelebration(true)
      setTimeout(() => setShowCoinsCelebration(false), 2800)
    }
  }

  async function handleToggleComplete(t) {
    try {
      if (t.status === 'completed') {
        await updateTask(t.id, { status: 'active' })
        refresh()
      } else {
        const res = await completeTask(t.id)
        refresh()
        triggerDayCelebration(res)
      }
    } catch (e) {
      alert(e.message)
    }
  }

  function handleMarkCompleteAndClose(id) {
    completeTask(id)
      .then((res) => {
        setDetailTask(null)
        refresh()
        triggerDayCelebration(res)
      })
      .catch((e) => alert(e.message))
  }

  async function handleDelete(taskId) {
    try {
      await deleteTask(taskId)
      refresh()
    } catch (e) {
      alert(e.message)
    }
  }

  const lastSubtaskInputRef = useRef(null)

  function addNewSubtaskField() {
    setNewSubtasks((prev) => [...prev, ''])
    setTimeout(() => lastSubtaskInputRef.current?.focus(), 50)
  }

  function handleSubtaskChange(i, value) {
    setNewSubtasks((prev) => {
      const n = [...prev]
      n[i] = value
      if (i === prev.length - 1 && value.trim() !== '') n.push('')
      return n
    })
  }

  function setSubtaskAt(i, val) {
    setNewSubtasks((prev) => { const n = [...prev]; n[i] = val; return n })
  }

  async function handleAddTask(e) {
    e.preventDefault()
    setAddError('')
    if (!newTitle.trim()) {
      setAddError('Введите название задачи')
      return
    }
    const subtasks = newSubtasks.map((s) => s.trim()).filter(Boolean)
    const deadlines = recurringDates.length > 0 ? recurringDates : [newTaskDate || selectedDate || todayKey()]
    try {
      for (const deadline of deadlines) {
        let remind_at = null
        if (reminderEnabled) {
          const [y, m, d] = deadline.split('-').map(Number)
          const dt = new Date(y, m - 1, d, reminderHour, reminderMinute, 0)
          remind_at = dt.toISOString().slice(0, 19)
        }
        await createTask({
          title: newTitle.trim(),
          category: newCategory.trim(),
          deadline,
          subtasks,
          remind_at,
        })
      }
      setShowAddModal(false)
      setNewTitle('')
      setNewCategory('')
      setNewSubtasks([''])
      setReminderEnabled(false)
      setReminderHour(9)
      setReminderMinute(0)
      setRecurringEnabled(false)
      setRecurringDates([])
      setRecurringWeekday(null)
      setRecurringWeekdays([])
      refresh()
    } catch (e) {
      const msg = (e && e.message) ? String(e.message) : ''
      console.error('[Tasks] create task failed', e)
      setAddError(msg || 'Ошибка при сохранении. Откройте консоль разработчика (F12) для деталей.')
    }
  }

  const dayStats = stats[selectedDate] || { total: 0, completed: 0 }
  const progressPct = dayStats.total ? Math.round((dayStats.completed / dayStats.total) * 100) : 0

  const allForCategories = [...tasks, ...monthTasks, ...allTasks]
  const categorySuggestions = Array.from(
    new Set(allForCategories.map((t) => t.category).filter(Boolean)),
  ).slice(0, 8)

  function buildCalendarDays(offset) {
    const start = (() => {
      const d = new Date()
      d.setMonth(d.getMonth() + offset)
      d.setDate(1)
      const day = d.getDay() === 0 ? 6 : d.getDay() - 1
      d.setDate(d.getDate() - day)
      return d
    })()
    const days = []
    for (let i = 0; i < 42; i++) {
      const d = new Date(start)
      d.setDate(d.getDate() + i)
      days.push(d)
    }
    return days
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
  const RU_WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
  function getRuWeekday(date) {
    const jsDay = date.getDay()
    return jsDay === 0 ? 6 : jsDay - 1
  }
  function getRecurringDatesInMonth(monthOffset) {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const y = today.getFullYear()
    const m = today.getMonth() + monthOffset
    const first = new Date(y, m, 1)
    const last = new Date(y, m + 1, 0)
    const dates = []
    for (let d = new Date(first); d <= last; d.setDate(d.getDate() + 1)) {
      const key = formatDateKey(d)
      const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate())
      if (dayStart >= today) dates.push(key)
    }
    return dates
  }
  function getRecurringDatesFiltered() {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const monthDates = getRecurringDatesInMonth(recurringMonthOffset)
    if (recurringMode === 'single') {
      if (recurringWeekday === null) return []
      return monthDates.filter((key) => {
        const d = new Date(key + 'T12:00:00')
        return getRuWeekday(d) === recurringWeekday
      })
    }
    if (recurringWeekdays.length === 0) return []
    return monthDates.filter((key) => {
      const d = new Date(key + 'T12:00:00')
      return recurringWeekdays.includes(getRuWeekday(d))
    })
  }
  const recurringFilteredDates = getRecurringDatesFiltered()
  const calendarDaysPrev = buildCalendarDays(monthOffset - 1)
  const calendarDays = buildCalendarDays(monthOffset)
  const calendarDaysNext = buildCalendarDays(monthOffset + 1)
  const prevMonth = (() => {
    const d = new Date()
    d.setMonth(d.getMonth() + monthOffset - 1)
    return d
  })()
  const currentMonth = (() => {
    const d = new Date()
    d.setMonth(d.getMonth() + monthOffset)
    return d
  })()
  const nextMonth = (() => {
    const d = new Date()
    d.setMonth(d.getMonth() + monthOffset + 1)
    return d
  })()
  const calendarViewportRef = useRef(null)
  const [calendarPageWidth, setCalendarPageWidth] = useState(320)
  const [calendarSnapTarget, setCalendarSnapTarget] = useState(null)
  const snapDirectionRef = useRef(null)

  useEffect(() => {
    const el = calendarViewportRef.current
    if (!el) return
    const update = () => setCalendarPageWidth(el.offsetWidth || 320)
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (calendarSnapTarget === null) return
    const t = setTimeout(() => {
      if (snapDirectionRef.current === 'next') setMonthOffset((o) => o + 1)
      if (snapDirectionRef.current === 'prev') setMonthOffset((o) => o - 1)
      setCalendarSnapTarget(null)
      snapDirectionRef.current = null
    }, 260)
    return () => clearTimeout(t)
  }, [calendarSnapTarget])

  useEffect(() => {
    if (!showAddTaskDatePicker) return
    const el = pickerViewportRef.current
    if (!el) return
    const update = () => setPickerPageWidth(el.offsetWidth || 280)
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [showAddTaskDatePicker])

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

  const tgUser = typeof window !== 'undefined' ? window.Telegram?.WebApp?.initDataUnsafe?.user : null
  const avatarPhoto = tgUser?.photo_url
  const avatarLetter = (tgUser?.first_name || tgUser?.username || '?')[0].toUpperCase()

  const backButtonActionRef = useRef({ showAddTaskDatePicker, showAddModal, detailTask, showMatrix, taskToDeleteForConfirm })
  backButtonActionRef.current = { showAddTaskDatePicker, showAddModal, detailTask, showMatrix, taskToDeleteForConfirm }
  useEffect(() => {
    const tg = typeof window !== 'undefined' ? window.Telegram?.WebApp : null
    if (!tg?.BackButton) return
    tg.BackButton.show()
    const handleBack = () => {
      const a = backButtonActionRef.current
      if (a.showAddTaskDatePicker) setShowAddTaskDatePicker(false)
      else if (a.showAddModal) setShowAddModal(false)
      else if (a.detailTask) setDetailTask(null)
      else if (a.taskToDeleteForConfirm) setTaskToDeleteForConfirm(null)
      else if (a.showMatrix) setShowMatrix(false)
      else if (typeof tg.close === 'function') tg.close()
    }
    tg.BackButton.onClick(handleBack)
    return () => {
      if (tg.BackButton.offClick) tg.BackButton.offClick(handleBack)
      tg.BackButton.hide()
    }
  }, [showAddModal, !!detailTask, showMatrix, showAddTaskDatePicker, taskToDeleteForConfirm])

  return (
    <>
      <header className="tasks-header">
        <Link to="/settings" className="header-avatar" aria-label="Настройки">
          {avatarPhoto ? (
            <img src={avatarPhoto} alt="" />
          ) : (
            <span className="header-avatar-icon">{avatarLetter}</span>
          )}
        </Link>
        <button type="button" onClick={() => setMonthOffset((o) => o - 1)} className="header-month-btn" aria-label="Предыдущий месяц">
          &lt;
        </button>
        <div className="card island header-date-island">
          <span className="header-date">{formatDisplayDate(selectedDateObj, isToday)}</span>
        </div>
        <button type="button" onClick={() => setMonthOffset((o) => o + 1)} className="header-month-btn" aria-label="Следующий месяц">
          &gt;
        </button>
      </header>

      <div className="tasks-content">
      <div
        className="card island calendar-island calendar-swipe"
        onTouchStart={(e) => {
          const t = e.changedTouches[0]
          if (t) {
            calendarTouchStart.current = { x: t.clientX, y: t.clientY }
            calendarDragStarted.current = false
            setCalendarDragX(0)
          }
        }}
        onTouchMove={(e) => {
          const t = e.changedTouches[0]
          if (!t || !calendarTouchStart.current) return
          const dx = t.clientX - calendarTouchStart.current.x
          const dy = t.clientY - calendarTouchStart.current.y
          if (!calendarDragStarted.current) {
            if (Math.abs(dx) > 8 || Math.abs(dy) > 8) calendarDragStarted.current = Math.abs(dx) > Math.abs(dy)
          }
          if (calendarDragStarted.current) {
            const w = calendarViewportRef.current?.offsetWidth ?? 320
            setCalendarDragX(Math.max(-w, Math.min(w, dx)))
          }
        }}
        onTouchEnd={(e) => {
          const t = e.changedTouches[0]
          if (!t || !calendarTouchStart.current) return
          const dx = t.clientX - calendarTouchStart.current.x
          const minSwipe = 50
          const baseX = -calendarPageWidth
          if (calendarDragStarted.current && dx < -minSwipe) {
            snapDirectionRef.current = 'next'
            setCalendarSnapTarget(-2 * calendarPageWidth)
            setSwipeDir('left')
            setTimeout(() => setSwipeDir(null), 260)
          } else if (calendarDragStarted.current && dx > minSwipe) {
            snapDirectionRef.current = 'prev'
            setCalendarSnapTarget(0)
            setSwipeDir('right')
            setTimeout(() => setSwipeDir(null), 260)
          } else {
            setCalendarSnapTarget(baseX)
          }
          setCalendarDragX(0)
          calendarTouchStart.current = null
        }}
      >
        <div className="calendar-month-row">
          <span className="calendar-month-label">
            {currentMonth.getFullYear()}г. {MONTHS[currentMonth.getMonth()]}
          </span>
        </div>
        <div className="calendar-viewport" ref={calendarViewportRef}>
          <div
            className={`calendar-strip calendar-strip-three${calendarSnapTarget !== null ? ' calendar-strip-snap' : ''}`}
            style={{
              transform: `translateX(${calendarSnapTarget !== null ? calendarSnapTarget : -calendarPageWidth + calendarDragX}px)`,
            }}
          >
            <div className="calendar-page">
              <div className="calendar-grid">
                {WEEKDAYS.map((w) => (
                  <div key={`p-${w}`} className="calendar-weekday">{w}</div>
                ))}
                {calendarDaysPrev.map((d) => {
                  const key = formatDateKey(d)
                  const s = stats[key] || { total: 0, completed: 0 }
                  const overdue = overdueByDate[key] || 0
                  const isSelected = key === selectedDate
                  const isPrevMonth = d.getMonth() === prevMonth.getMonth()
                  const isTodayCell = key === today
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedDate(key)}
                      className={`calendar-day ${isSelected ? 'calendar-day-selected' : ''} ${!isPrevMonth ? 'calendar-day-other' : ''} ${isTodayCell ? 'calendar-day-today' : ''}`}
                    >
                      <span className="calendar-day-num">{d.getDate()}</span>
                      {overdue > 0 ? (
                        <span className="calendar-day-overdue">{overdue}</span>
                      ) : s.total > 0 ? (
                        <span className="calendar-day-count">{s.total}</span>
                      ) : null}
                    </button>
                  )
                })}
              </div>
            </div>
            <div className="calendar-page">
              <div className={`calendar-grid${swipeDir === 'left' ? ' calendar-swipe-left' : ''}${swipeDir === 'right' ? ' calendar-swipe-right' : ''}`}>
                {WEEKDAYS.map((w) => (
                  <div key={w} className="calendar-weekday">{w}</div>
                ))}
                {calendarDays.map((d) => {
                  const key = formatDateKey(d)
                  const s = stats[key] || { total: 0, completed: 0 }
                  const overdue = overdueByDate[key] || 0
                  const isSelected = key === selectedDate
                  const isCurrentMonth = d.getMonth() === currentMonth.getMonth()
                  const isTodayCell = key === today
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedDate(key)}
                      className={`calendar-day ${isSelected ? 'calendar-day-selected' : ''} ${!isCurrentMonth ? 'calendar-day-other' : ''} ${isTodayCell ? 'calendar-day-today' : ''}`}
                    >
                      <span className="calendar-day-num">{d.getDate()}</span>
                      {overdue > 0 ? (
                        <span className="calendar-day-overdue">{overdue}</span>
                      ) : s.total > 0 ? (
                        <span className="calendar-day-count">{s.total}</span>
                      ) : null}
                    </button>
                  )
                })}
              </div>
            </div>
            <div className="calendar-page">
              <div className="calendar-grid">
                {WEEKDAYS.map((w) => (
                  <div key={`n-${w}`} className="calendar-weekday">{w}</div>
                ))}
                {calendarDaysNext.map((d) => {
                  const key = formatDateKey(d)
                  const s = stats[key] || { total: 0, completed: 0 }
                  const overdue = overdueByDate[key] || 0
                  const isSelected = key === selectedDate
                  const isCurrentMonthNext = d.getMonth() === nextMonth.getMonth()
                  const isTodayCell = key === today
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedDate(key)}
                      className={`calendar-day ${isSelected ? 'calendar-day-selected' : ''} ${!isCurrentMonthNext ? 'calendar-day-other' : ''} ${isTodayCell ? 'calendar-day-today' : ''}`}
                    >
                      <span className="calendar-day-num">{d.getDate()}</span>
                      {overdue > 0 ? (
                        <span className="calendar-day-overdue">{overdue}</span>
                      ) : s.total > 0 ? (
                        <span className="calendar-day-count">{s.total}</span>
                      ) : null}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {dataFromCache && (
        <p className="cache-hint" role="status">
          Данные из кэша (нет связи). При появлении сети обновятся.
        </p>
      )}

      <div className="progress-island-wrap">
        <div
          className="card island progress-island"
          style={{ '--progress-pct': `${progressPct}%` }}
        >
          <div className="progress-island-fill" />
          <div className="progress-island-content">
            <div className="progress-row">
              <span className="progress-label">Выполнено задач</span>
              <strong className="progress-value">{dayStats.completed} из {dayStats.total}</strong>
            </div>
          </div>
        </div>
        {showCoinsCelebration && (
          <div className="coins-celebration" aria-hidden>
            {Array.from({ length: 24 }, (_, i) => (
              <span
                key={i}
                className="coin-particle"
                style={{
                  left: `${5 + (i * 4) % 90}%`,
                  animationDelay: `${(i * 0.06) + 0.1}s`,
                  opacity: 0.9 - (i % 3) * 0.2,
                }}
              />
            ))}
            {dailyBonusAwarded && (
              <span className="coins-celebration-bonus">+5</span>
            )}
          </div>
        )}
      </div>

      <div className="card island">
        {tasks.length === 0 ? (
          <>
            <div className="empty-icon">☠️</div>
            <div className="text-muted empty-text">На сегодня задач нет</div>
          </>
        ) : (
          <ul className="task-list">
            {tasks.map((t, i) => (
              <li
                key={t.id}
                className="task-item"
                onClick={() => setDetailTask(t)}
              >
                <div
                  className="task-circle-hit"
                  onClick={(e) => { e.stopPropagation(); handleToggleComplete(t); }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); handleToggleComplete(t); } }}
                  aria-label={t.status === 'completed' ? 'Вернуть в активные' : 'Отметить выполненной'}
                >
                  <button
                    type="button"
                    className={`task-circle ${t.status === 'completed' ? 'filled' : ''}`}
                    tabIndex={-1}
                    aria-hidden
                  >
                    {t.status === 'completed' && (
                      <svg viewBox="0 0 12 12" aria-hidden><path d="M2 6l3 3 5-6" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"/></svg>
                    )}
                  </button>
                </div>
                <div className="task-content">
                  <span className={t.status === 'completed' ? 'task-title-done' : 'task-title'}>{t.title}</span>
                  <span className="task-deadline">
                    {formatDeadline(t.deadline)}
                    {(t.subtasks_total ?? 0) > 0 && (
                      <span className="task-subtask-count" title="Подзадачи"> ({t.subtasks_completed ?? 0}/{t.subtasks_total})</span>
                    )}
                  </span>
                </div>
                <div className="task-item-right">
                  {t.remind_at && (
                    <span className="task-remind-icon" title="Напоминание установлено" aria-hidden>
                      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></svg>
                    </span>
                  )}
                  <button
                    type="button"
                    className="task-delete-btn"
                    onClick={(e) => { e.stopPropagation(); setTaskToDeleteForConfirm(t) }}
                    aria-label="Удалить"
                  >
                    <svg className="task-delete-icon" viewBox="0 0 14 14" aria-hidden><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none"/></svg>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="add-task-wrap">
        <button type="button" className="add-task-btn island" onClick={() => {
          setShowAddModal(true);
          setAddError('');
          setNewTaskDate(selectedDate);
          setShowAddTaskDatePicker(false);
          setPickerMonthOffset(0);
          setNewTitle('');
          setNewCategory('');
          setNewSubtasks(['']);
          setReminderEnabled(false);
          setReminderHour(9);
          setReminderMinute(0);
          setRecurringEnabled(false);
          setRecurringDates([]);
          setRecurringWeekday(null);
          setRecurringWeekdays([]);
          setRecurringManualDates([]);
        }}>
          + Добавить задачу
        </button>
        <button type="button" className="add-task-btn island" onClick={() => setShowMatrix(true)}>
          Матрица задач
        </button>
      </div>
      </div>

      {taskToDeleteForConfirm && (
        <div className="delete-confirm-overlay" onClick={() => setTaskToDeleteForConfirm(null)}>
          <div className="card island delete-confirm-modal" onClick={(e) => e.stopPropagation()}>
            <p className="delete-confirm-text">Точно удалить задачу?</p>
            <div className="delete-confirm-actions">
              <button type="button" className="delete-confirm-cancel" onClick={() => setTaskToDeleteForConfirm(null)}>Отмена</button>
              <button type="button" className="delete-confirm-ok" onClick={() => { handleDelete(taskToDeleteForConfirm.id); setTaskToDeleteForConfirm(null); }}>Удалить</button>
            </div>
          </div>
        </div>
      )}

      {showAddModal && (
        <div className="add-task-fullscreen">
          <header className="add-task-fullscreen-header">
            <button type="button" className="add-task-back" onClick={() => { setShowAddModal(false); setShowRecurringPicker(false); }} aria-label="Назад">‹</button>
            <h1 className="add-task-fullscreen-title">Добавить задачу</h1>
          </header>
          <form onSubmit={handleAddTask} className="add-task-fullscreen-form">
            <input
              type="text"
              placeholder="Введите задачу"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="add-task-input-main"
              autoFocus
            />
            <div className="add-task-row add-task-row-tappable" onClick={() => setShowAddTaskDatePicker((v) => { if (!v) { setPickerSnapTarget(null); setPickerDragX(0); } return !v; })} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setShowAddTaskDatePicker((v) => !v)}>
              <span className="add-task-row-label">Дата</span>
              <span className="add-task-row-value">
                {(() => {
                  const d = new Date((newTaskDate || selectedDate) + 'T12:00:00')
                  return `${d.getDate()} ${MONTHS[d.getMonth()]}. ${d.getFullYear()}г.`
                })()}
              </span>
            </div>
            {showAddTaskDatePicker && (() => {
              const base = new Date((newTaskDate || selectedDate) + 'T12:00:00')
              const by = base.getFullYear()
              const bm = base.getMonth()
              const pickerPrevDays = buildCalendarForYearMonth(by, bm + pickerMonthOffset - 1)
              const pickerCurDays = buildCalendarForYearMonth(by, bm + pickerMonthOffset)
              const pickerNextDays = buildCalendarForYearMonth(by, bm + pickerMonthOffset + 1)
              const pickerBaseX = -pickerPageWidth
              const pickerTransform = pickerSnapTarget !== null ? pickerSnapTarget : pickerBaseX + pickerDragX
              const renderPickerDays = (days) =>
                days.map((x) => {
                  const key = formatDateKey(x)
                  const isSelected = key === (newTaskDate || selectedDate)
                  return (
                    <button
                      key={key}
                      type="button"
                      className={`add-task-date-picker-day ${isSelected ? 'selected' : ''}`}
                      onClick={(e) => { e.stopPropagation(); setNewTaskDate(key); setShowAddTaskDatePicker(false); }}
                    >
                      {x.getDate()}
                    </button>
                  )
                })
              return (
                <div className="add-task-date-picker-island card island">
                  <div className="add-task-date-picker-header">
                    <button type="button" className="add-task-date-picker-arrow" onClick={(e) => { e.stopPropagation(); setPickerMonthOffset((o) => o - 1); }}>‹</button>
                    <span className="add-task-date-picker-month">
                      {(() => {
                        const d = new Date(by, bm + pickerMonthOffset, 1)
                        return `${d.getFullYear()}г. ${MONTHS[d.getMonth()]}`
                      })()}
                    </span>
                    <button type="button" className="add-task-date-picker-arrow" onClick={(e) => { e.stopPropagation(); setPickerMonthOffset((o) => o + 1); }}>›</button>
                  </div>
                  <div
                    className="add-task-date-picker-viewport"
                    ref={pickerViewportRef}
                    onTouchStart={(e) => {
                      const t = e.changedTouches[0]
                      if (t) { pickerTouchStart.current = { x: t.clientX, y: t.clientY }; pickerDragStarted.current = false; setPickerDragX(0) }
                    }}
                    onTouchMove={(e) => {
                      const t = e.changedTouches[0]
                      if (!t || !pickerTouchStart.current) return
                      const dx = t.clientX - pickerTouchStart.current.x
                      const dy = t.clientY - pickerTouchStart.current.y
                      if (!pickerDragStarted.current && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) pickerDragStarted.current = Math.abs(dx) > Math.abs(dy)
                      if (pickerDragStarted.current) setPickerDragX(Math.max(-pickerPageWidth, Math.min(pickerPageWidth, dx)))
                    }}
                    onTouchEnd={(e) => {
                      const t = e.changedTouches[0]
                      if (!t || !pickerTouchStart.current) return
                      const dx = t.clientX - pickerTouchStart.current.x
                      const minSwipe = 50
                      if (pickerDragStarted.current && dx < -minSwipe) {
                        pickerSnapDirectionRef.current = 'next'
                        setPickerSnapTarget(-2 * pickerPageWidth)
                      } else if (pickerDragStarted.current && dx > minSwipe) {
                        pickerSnapDirectionRef.current = 'prev'
                        setPickerSnapTarget(0)
                      } else {
                        setPickerSnapTarget(pickerBaseX)
                      }
                      setPickerDragX(0)
                      pickerTouchStart.current = null
                    }}
                  >
                    <div
                      className={`add-task-date-picker-strip${pickerSnapTarget !== null ? ' add-task-date-picker-strip-snap' : ''}`}
                      style={{ transform: `translateX(${pickerTransform}px)` }}
                    >
                      <div className="add-task-date-picker-page">
                        <div className="add-task-date-picker-grid">
                          {WEEKDAYS.map((w) => <div key={`p-${w}`} className="add-task-date-picker-weekday">{w}</div>)}
                          {renderPickerDays(pickerPrevDays)}
                        </div>
                      </div>
                      <div className="add-task-date-picker-page">
                        <div className="add-task-date-picker-grid">
                          {WEEKDAYS.map((w) => <div key={w} className="add-task-date-picker-weekday">{w}</div>)}
                          {renderPickerDays(pickerCurDays)}
                        </div>
                      </div>
                      <div className="add-task-date-picker-page">
                        <div className="add-task-date-picker-grid">
                          {WEEKDAYS.map((w) => <div key={`n-${w}`} className="add-task-date-picker-weekday">{w}</div>)}
                          {renderPickerDays(pickerNextDays)}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })()}
            <div className="add-task-row add-task-reminder-row">
              <span className="add-task-row-label">Уведомление</span>
              <label className="add-task-reminder-toggle">
                <input
                  type="checkbox"
                  checked={reminderEnabled}
                  onChange={(e) => setReminderEnabled(e.target.checked)}
                />
                <span className="add-task-reminder-slider" />
              </label>
              {reminderEnabled && (
                <button
                  type="button"
                  className="add-task-reminder-time-btn"
                  onClick={() => setShowReminderTimePicker(true)}
                >
                  Задать время {String(reminderHour).padStart(2, '0')}:{String(reminderMinute).padStart(2, '0')}
                </button>
              )}
            </div>
            <div className="add-task-row add-task-recurring-row">
              <span className="add-task-row-label">Периодичность</span>
              <label className="add-task-reminder-toggle">
                <input
                  type="checkbox"
                  checked={recurringEnabled}
                  onChange={(e) => { setRecurringEnabled(e.target.checked); if (!e.target.checked) setRecurringDates([]); }}
                />
                <span className="add-task-reminder-slider" />
              </label>
              {recurringEnabled && (
                <div className="add-task-recurring-island card island">
                  <button type="button" className="add-task-reminder-time-btn" onClick={() => { setShowRecurringPicker(true); setRecurringMonthOffset(0); setRecurringWeekday(null); setRecurringWeekdays([]); setRecurringManualDates([...recurringDates]); }}>
                    {recurringDates.length > 0 ? `Добавить на ${recurringDates.length} дн.` : 'Выбрать период'}
                  </button>
                </div>
              )}
            </div>
            {showRecurringPicker && (
              <div className="add-task-reminder-picker-overlay add-task-recurring-overlay" onClick={() => setShowRecurringPicker(false)}>
                <div className="add-task-recurring-picker card island" onClick={(e) => e.stopPropagation()}>
                  <div className="add-task-recurring-mode-btns">
                    <button type="button" className={recurringMode === 'single' ? 'active' : ''} onClick={() => { setRecurringMode('single'); setRecurringWeekdays([]); setRecurringWeekday(null); }}>Раз в неделю</button>
                    <button type="button" className={recurringMode === 'multi' ? 'active' : ''} onClick={() => { setRecurringMode('multi'); setRecurringWeekday(null); setRecurringWeekdays([]); }}>Выбрать день</button>
                    <button type="button" className={recurringMode === 'calendar' ? 'active' : ''} onClick={() => setRecurringMode('calendar')}>Выбрать в календаре</button>
                  </div>
                  {recurringMode === 'single' && (
                    <div className="add-task-recurring-weekdays">
                      {RU_WEEKDAYS.map((_, i) => (
                        <button key={i} type="button" className={recurringWeekday === i ? 'selected' : ''} onClick={() => setRecurringWeekday(i)}>{RU_WEEKDAYS[i]}</button>
                      ))}
                    </div>
                  )}
                  {recurringMode === 'multi' && (
                    <div className="add-task-recurring-weekdays">
                      {RU_WEEKDAYS.map((_, i) => (
                        <button
                          key={i}
                          type="button"
                          className={recurringWeekdays.includes(i) ? 'selected' : ''}
                          onClick={() => setRecurringWeekdays((prev) => prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i])}
                        >
                          {RU_WEEKDAYS[i]}
                        </button>
                      ))}
                    </div>
                  )}
                  {recurringMode === 'calendar' && (
                    <p className="add-task-recurring-calendar-hint">Нажмите на нужные дни в календаре</p>
                  )}
                  <div className="add-task-recurring-calendar-header">
                    <button type="button" className="add-task-date-picker-arrow" onClick={() => setRecurringMonthOffset((o) => o - 1)}>‹</button>
                    <span className="add-task-date-picker-month">
                      {(() => {
                        const d = new Date()
                        d.setMonth(d.getMonth() + recurringMonthOffset)
                        return `${d.getFullYear()}г. ${MONTHS[d.getMonth()]}`
                      })()}
                    </span>
                    <button type="button" className="add-task-date-picker-arrow" onClick={() => setRecurringMonthOffset((o) => o + 1)}>›</button>
                  </div>
                  <div
                    className="add-task-recurring-calendar-viewport"
                    ref={recurringCalendarViewRef}
                    onTouchStart={(e) => { const t = e.changedTouches[0]; if (t) { recurringTouchStartRef.current = { x: t.clientX }; recurringDragStartedRef.current = false; setRecurringCalendarDragX(0); } }}
                    onTouchMove={(e) => {
                      const t = e.changedTouches[0]
                      if (!t || !recurringTouchStartRef.current) return
                      const dx = t.clientX - recurringTouchStartRef.current.x
                      if (!recurringDragStartedRef.current && Math.abs(dx) > 10) recurringDragStartedRef.current = true
                      if (recurringDragStartedRef.current) setRecurringCalendarDragX(dx)
                    }}
                    onTouchEnd={() => { recurringTouchStartRef.current = null; recurringDragStartedRef.current = false; setRecurringCalendarDragX(0); }}
                  >
                    <div className="add-task-recurring-calendar-grid">
                      {WEEKDAYS.map((w) => (
                        <div key={w} className="add-task-date-picker-weekday">{w}</div>
                      ))}
                      {(() => {
                        const d = new Date()
                        d.setMonth(d.getMonth() + recurringMonthOffset)
                        const by = d.getFullYear()
                        const bm = d.getMonth()
                        const days = buildCalendarForYearMonth(by, bm)
                        const todayKeyStr = todayKey()
                        const isCalendarMode = recurringMode === 'calendar'
                        return days.map((x) => {
                          const key = formatDateKey(x)
                          const inMonth = x.getMonth() === bm
                          const isPast = key < todayKeyStr
                          const isSelected = isCalendarMode ? recurringManualDates.includes(key) : recurringFilteredDates.includes(key)
                          const canClick = isCalendarMode ? (inMonth && !isPast) : false
                          return (
                            <button
                              key={key}
                              type="button"
                              className={`add-task-date-picker-day ${!inMonth ? 'other-month' : ''} ${isPast ? 'past' : ''} ${isSelected ? 'selected' : ''}`}
                              disabled={!isCalendarMode && (isPast || !inMonth)}
                              onClick={canClick ? () => setRecurringManualDates((prev) => prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]) : undefined}
                            >
                              {x.getDate()}
                            </button>
                          )
                        })
                      })()}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="add-task-reminder-picker-ok"
                    disabled={(recurringMode === 'calendar' ? recurringManualDates.length : recurringFilteredDates.length) === 0}
                    onClick={() => {
                      setRecurringDates(recurringMode === 'calendar' ? [...recurringManualDates].sort() : recurringFilteredDates);
                      setShowRecurringPicker(false);
                    }}
                  >
                    Добавить на {recurringMode === 'calendar' ? recurringManualDates.length : recurringFilteredDates.length} дн.
                  </button>
                </div>
              </div>
            )}
            {showReminderTimePicker && (
              <div className="add-task-reminder-picker-overlay" onClick={() => setShowReminderTimePicker(false)}>
                <div className="add-task-reminder-picker card island" onClick={(e) => e.stopPropagation()}>
                  <p className="add-task-reminder-picker-title">Время уведомления</p>
                  <div className="add-task-reminder-picker-columns">
                    <div className="add-task-reminder-column">
                      <span className="add-task-reminder-column-label">Час</span>
                      <div className="add-task-reminder-column-scroll">
                        {Array.from({ length: 24 }, (_, i) => (
                          <button
                            key={i}
                            type="button"
                            className={`add-task-reminder-option ${reminderHour === i ? 'selected' : ''}`}
                            onClick={() => setReminderHour(i)}
                          >
                            {String(i).padStart(2, '0')}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="add-task-reminder-column">
                      <span className="add-task-reminder-column-label">Мин</span>
                      <div className="add-task-reminder-column-scroll">
                        {Array.from({ length: 60 }, (_, i) => (
                          <button
                            key={i}
                            type="button"
                            className={`add-task-reminder-option ${reminderMinute === i ? 'selected' : ''}`}
                            onClick={() => setReminderMinute(i)}
                          >
                            {String(i).padStart(2, '0')}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <button type="button" className="add-task-reminder-picker-ok" onClick={() => setShowReminderTimePicker(false)}>Готово</button>
                </div>
              </div>
            )}
            <div className="add-task-row add-task-row-category" onClick={() => categoryInputRef.current?.focus()} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && categoryInputRef.current?.focus()}>
              <span className="add-task-row-label">Категория</span>
              <input
                ref={categoryInputRef}
                type="text"
                placeholder="Необязательно"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="add-task-row-input add-task-row-input-full"
                onClick={(e) => e.stopPropagation()}
              />
            </div>
            {categorySuggestions.length > 0 && (
              <div className="category-suggestions add-task-chips">
                {categorySuggestions.map((cat) => (
                  <button key={cat} type="button" className="category-chip" onClick={() => setNewCategory(cat)}>{cat}</button>
                ))}
              </div>
            )}
            <div className="add-task-subtasks-label">Подпункты</div>
            {newSubtasks.map((val, i) => (
              <div key={i} className="add-task-row add-task-row-subtask">
                <input
                  ref={i === newSubtasks.length - 1 ? lastSubtaskInputRef : null}
                  type="text"
                  placeholder={i === newSubtasks.length - 1 ? 'Добавить подпункт' : 'Подпункт'}
                  value={val}
                  onChange={(e) => handleSubtaskChange(i, e.target.value)}
                  className="add-task-subtask-input"
                />
              </div>
            ))}
            {addError && <p className="modal-error add-task-error">{addError}</p>}
            <div className="add-task-fullscreen-actions">
              <button type="button" onClick={() => { setShowAddModal(false); setShowRecurringPicker(false); }} className="add-task-btn-secondary">Отмена</button>
              <button type="submit" className="add-task-btn-primary">Сохранить</button>
            </div>
          </form>
        </div>
      )}

      {detailTask && (
        <TaskDetailModal
          task={detailTask}
          onClose={() => setDetailTask(null)}
          onComplete={handleMarkCompleteAndClose}
          onDelete={handleDelete}
          onRefresh={refresh}
        />
      )}

      {showMatrix && (
        <div className="modal-overlay matrix-modal-overlay" onClick={() => setShowMatrix(false)}>
          <div className="card island matrix-modal-content" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <h3 className="modal-title" style={{ margin: 0 }}>Матрица задач</h3>
              <button type="button" className="modal-cancel" onClick={() => setShowMatrix(false)}>Закрыть</button>
            </div>
            <div className="matrix-grid">
              <div className="matrix-quadrant">
                <div className="matrix-quadrant-title">Срочно и важно</div>
                <ul className="matrix-quadrant-list">
                  {matrix.urgent.map((t) => (
                    <li key={t.id} className="matrix-quadrant-item" onClick={() => { setShowMatrix(false); setDetailTask(t); }}>
                      <button type="button" className={`task-circle task-circle-matrix ${t.status === 'completed' ? 'filled' : ''}`} onClick={(e) => { e.stopPropagation(); handleToggleComplete(t); }} aria-label={t.status === 'completed' ? 'Вернуть' : 'Выполнена'}>
                        {t.status === 'completed' && <svg viewBox="0 0 12 12" aria-hidden><path d="M2 6l3 3 5-6" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"/></svg>}
                      </button>
                      <div>
                        <div className="task-name">{t.title}</div>
                        <div className="task-date">{formatDeadline(t.deadline)}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="matrix-quadrant">
                <div className="matrix-quadrant-title">Не срочно, но важно</div>
                <ul className="matrix-quadrant-list">
                  {matrix.notUrgent.map((t) => (
                    <li key={t.id} className="matrix-quadrant-item" onClick={() => { setShowMatrix(false); setDetailTask(t); }}>
                      <button type="button" className={`task-circle task-circle-matrix ${t.status === 'completed' ? 'filled' : ''}`} onClick={(e) => { e.stopPropagation(); handleToggleComplete(t); }} aria-label={t.status === 'completed' ? 'Вернуть' : 'Выполнена'}>
                        {t.status === 'completed' && <svg viewBox="0 0 12 12" aria-hidden><path d="M2 6l3 3 5-6" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"/></svg>}
                      </button>
                      <div>
                        <div className="task-name">{t.title}</div>
                        <div className="task-date">{formatDeadline(t.deadline)}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="matrix-quadrant">
                <div className="matrix-quadrant-title">Просрочено</div>
                <ul className="matrix-quadrant-list">
                  {matrix.overdue.map((t) => (
                    <li key={t.id} className="matrix-quadrant-item" onClick={() => { setShowMatrix(false); setDetailTask(t); }}>
                      <button type="button" className={`task-circle task-circle-matrix ${t.status === 'completed' ? 'filled' : ''}`} onClick={(e) => { e.stopPropagation(); handleToggleComplete(t); }} aria-label={t.status === 'completed' ? 'Вернуть' : 'Выполнена'}>
                        {t.status === 'completed' && <svg viewBox="0 0 12 12" aria-hidden><path d="M2 6l3 3 5-6" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"/></svg>}
                      </button>
                      <div>
                        <div className="task-name">{t.title}</div>
                        <div className="task-date">{formatDeadline(t.deadline)}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="matrix-quadrant">
                <div className="matrix-quadrant-title">Выполнено</div>
                <ul className="matrix-quadrant-list">
                  {matrix.completed.map((t) => (
                    <li key={t.id} className="matrix-quadrant-item" onClick={() => { setShowMatrix(false); setDetailTask(t); }}>
                      <button type="button" className="task-circle task-circle-matrix filled" onClick={(e) => { e.stopPropagation(); handleToggleComplete(t); }} aria-label="Вернуть в активные">
                        <svg viewBox="0 0 12 12" aria-hidden><path d="M2 6l3 3 5-6" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"/></svg>
                      </button>
                      <div>
                        <div className="task-name" style={{ textDecoration: 'line-through', opacity: 0.8 }}>{t.title}</div>
                        <div className="task-date">{formatDeadline(t.deadline)}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
