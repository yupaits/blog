const pad2 = (value) => String(value).padStart(2, '0')

// 入参按东八区秒级时间戳处理，内部用 UTC 取值避免环境时区差异
export const formatCnDate = (seconds, pattern = 'YYYY.MM.DD') => {
    if (!seconds) return ''
    const date = new Date((seconds + 8 * 3600) * 1000)
    const parts = {
        YYYY: String(date.getUTCFullYear()),
        MM: pad2(date.getUTCMonth() + 1),
        DD: pad2(date.getUTCDate()),
        M: String(date.getUTCMonth() + 1),
        D: String(date.getUTCDate())
    }
    return pattern.replace(/YYYY|MM|DD|M|D/g, token => parts[token])
}

export const formatTimestamp = (timestamp, pattern = 'YYYY-MM-DD') => {
  if (!timestamp) return ''
  return formatCnDate(Math.floor(timestamp / 1000), pattern)
}

const MS_PER_DAY = 86400000

// 日期 key 已是东八区日历日，按 UTC 天序做运算可避免运行环境时区偏移
export const dateKeyToDayNumber = (key) => {
  const [year, month, day] = key.split('-').map(Number)
  return Math.floor(Date.UTC(year, month - 1, day) / MS_PER_DAY)
}

export const dayNumberToDateKey = (dayNumber) => {
  const date = new Date(dayNumber * MS_PER_DAY)
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`
}

export const startOfWeek = (dayNumber) => {
  const weekday = (new Date(dayNumber * MS_PER_DAY).getUTCDay() + 6) % 7
  return dayNumber - weekday
}

export const endOfWeek = (dayNumber) => startOfWeek(dayNumber) + 6
