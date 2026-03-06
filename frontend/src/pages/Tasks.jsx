import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  getTasks,
  getTasksStats,
  createTask,
  completeTask,
  updateTask,
  deleteTask,
  reorderTasks,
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
  const [newTitle, setNewTitle] = useState('')
  const [newCategory, setNewCategory] = useState('')
  const [newSubtasks, setNewSubtasks] = useState([''])
  const [addError, setAddError] = useState('')
  const [detailTask, setDetailTask] = useState(null)
  const [showMatrix, setShowMatrix] = useState(false)
  const [allTasks, setAllTasks] = useState([])
  const [swipeDir, setSwipeDir] = useState(null)
  const [calendarDragX, setCalendarDragX] = useState(0)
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
    } catch {
      setTasks([])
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

  async function handleToggleComplete(t) {
    try {
      if (t.status === 'completed') await updateTask(t.id, { status: 'active' })
      else await completeTask(t.id)
      refresh()
    } catch (e) {
      alert(e.message)
    }
  }

  function handleMarkCompleteAndClose(id) {
    completeTask(id).then(() => { setDetailTask(null); refresh() }).catch((e) => alert(e.message))
  }

  async function handleDelete(taskId) {
    try {
      await deleteTask(taskId)
      refresh()
    } catch (e) {
      alert(e.message)
    }
  }

  async function handleMoveUp(i) {
    if (i <= 0) return
    const reordered = [...tasks]
    ;[reordered[i - 1], reordered[i]] = [reordered[i], reordered[i - 1]]
    setTasks(reordered)
    try {
      await reorderTasks(reordered.map((t) => t.id))
    } catch {
      loadTasks()
    }
  }

  async function handleMoveDown(i) {
    if (i >= tasks.length - 1) return
    const reordered = [...tasks]
    ;[reordered[i], reordered[i + 1]] = [reordered[i + 1], reordered[i]]
    setTasks(reordered)
    try {
      await reorderTasks(reordered.map((t) => t.id))
    } catch {
      loadTasks()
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
    const deadline = selectedDate || todayKey()
    const subtasks = newSubtasks.map((s) => s.trim()).filter(Boolean)
    try {
      await createTask({
        title: newTitle.trim(),
        category: newCategory.trim(),
        deadline,
        subtasks,
      })
      setShowAddModal(false)
      setNewTitle('')
      setNewCategory('')
      setNewSubtasks([''])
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
  const calendarDays = buildCalendarDays(monthOffset)
  const calendarDaysNext = buildCalendarDays(monthOffset + 1)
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

  const tgUser = typeof window !== 'undefined' ? window.Telegram?.WebApp?.initDataUnsafe?.user : null
  const avatarPhoto = tgUser?.photo_url
  const avatarLetter = (tgUser?.first_name || tgUser?.username || '?')[0].toUpperCase()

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
          if (calendarDragStarted.current && dx < -minSwipe) {
            setMonthOffset((o) => o + 1)
            setSwipeDir('left')
            setTimeout(() => setSwipeDir(null), 220)
          } else if (calendarDragStarted.current && dx > minSwipe) {
            setMonthOffset((o) => o - 1)
            setSwipeDir('right')
            setTimeout(() => setSwipeDir(null), 220)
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
            className="calendar-strip"
            style={{ transform: `translateX(${calendarDragX}px)` }}
          >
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

      <div className="card island">
        {tasks.length === 0 ? (
          <>
            <div className="empty-icon">🦆</div>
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
                <button
                  type="button"
                  className={`task-circle ${t.status === 'completed' ? 'filled' : ''}`}
                  onClick={(e) => { e.stopPropagation(); handleToggleComplete(t) }}
                  aria-label={t.status === 'completed' ? 'Вернуть в активные' : 'Отметить выполненной'}
                >
                  {t.status === 'completed' && (
                    <svg viewBox="0 0 12 12" aria-hidden><path d="M2 6l3 3 5-6" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  )}
                </button>
                <div className="task-content">
                  <span className={t.status === 'completed' ? 'task-title-done' : 'task-title'}>{t.title}</span>
                  <span className="task-deadline">{formatDeadline(t.deadline)}</span>
                </div>
                <div className="task-actions" onClick={(e) => e.stopPropagation()}>
                  <button type="button" onClick={() => handleMoveUp(i)} disabled={i === 0} className="task-btn" aria-label="Вверх">↑</button>
                  <button type="button" onClick={() => handleMoveDown(i)} disabled={i === tasks.length - 1} className="task-btn" aria-label="Вниз">↓</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="add-task-wrap">
        <button type="button" className="add-task-btn island" onClick={() => { setShowAddModal(true); setAddError(''); }}>
          + Добавить задачу
        </button>
        <button type="button" className="add-task-btn island" onClick={() => setShowMatrix(true)}>
          Матрица задач
        </button>
      </div>
      </div>

      {showAddModal && (
        <div className="add-task-fullscreen">
          <header className="add-task-fullscreen-header">
            <button type="button" className="add-task-back" onClick={() => setShowAddModal(false)} aria-label="Назад">‹</button>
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
            <div className="add-task-row">
              <span className="add-task-row-label">Дата</span>
              <span className="add-task-row-value">{selectedDateObj.getDate()} {MONTHS[selectedDateObj.getMonth()]}. {selectedDateObj.getFullYear()}г.</span>
            </div>
            <div className="add-task-row">
              <span className="add-task-row-label">Категория</span>
              <input
                type="text"
                placeholder="Необязательно"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="add-task-row-input"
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
              <button type="button" onClick={() => setShowAddModal(false)} className="add-task-btn-secondary">Отмена</button>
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
