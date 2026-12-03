const pad2 = (value) => String(value).padStart(2, '0')

// 站点内容统一按东八区展示；seconds 为 Unix 秒，timestamp 为毫秒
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
