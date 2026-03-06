/**
 * Часовые пояса (русские, МСК±). Используется для автоопределения по устройству и в настройках.
 */
export const TIMEZONE_OPTIONS = [
  { value: 'Europe/Kaliningrad', label: 'Калининград (МСК−1)' },
  { value: 'Europe/Moscow', label: 'Москва (МСК 0)' },
  { value: 'Europe/Samara', label: 'Самара (МСК+1)' },
  { value: 'Asia/Yekaterinburg', label: 'Екатеринбург (МСК+2)' },
  { value: 'Asia/Omsk', label: 'Омск (МСК+3)' },
  { value: 'Asia/Krasnoyarsk', label: 'Красноярск (МСК+4)' },
  { value: 'Asia/Irkutsk', label: 'Иркутск (МСК+5)' },
  { value: 'Asia/Yakutsk', label: 'Якутск (МСК+6)' },
  { value: 'Asia/Vladivostok', label: 'Владивосток (МСК+7)' },
  { value: 'Asia/Magadan', label: 'Магадан (МСК+8)' },
  { value: 'Asia/Kamchatka', label: 'Камчатка (МСК+9)' },
]

/** Текущее смещение зоны в минутах от UTC (UTC+3 = 180). */
function getOffsetMinutesForZone(zone) {
  try {
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: zone,
      timeZoneName: 'longOffset',
    })
    const parts = formatter.formatToParts(new Date())
    const tzPart = parts.find((p) => p.type === 'timeZoneName')
    if (!tzPart?.value) return 0
    const m = tzPart.value.match(/GMT([+-])(\d+)(?::(\d+))?/)
    if (!m) return 0
    const sign = m[1] === '+' ? 1 : -1
    const hours = parseInt(m[2], 10) || 0
    const mins = parseInt(m[3], 10) || 0
    return sign * (hours * 60 + mins)
  } catch {
    return 0
  }
}

/**
 * Определить часовой пояс по устройству: IANA зона из Intl или ближайшая из списка по смещению.
 */
export function detectDeviceTimezone() {
  if (typeof Intl === 'undefined' || !Intl.DateTimeFormat) return 'Europe/Moscow'
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (resolved && TIMEZONE_OPTIONS.some((o) => o.value === resolved)) return resolved
    const deviceOffset = -new Date().getTimezoneOffset()
    let best = TIMEZONE_OPTIONS[1].value
    let bestDiff = Infinity
    for (const opt of TIMEZONE_OPTIONS) {
      const zoneOffset = getOffsetMinutesForZone(opt.value)
      const diff = Math.abs(zoneOffset - deviceOffset)
      if (diff < bestDiff) {
        bestDiff = diff
        best = opt.value
      }
    }
    return best
  } catch {
    return 'Europe/Moscow'
  }
}
