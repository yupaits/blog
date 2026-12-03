const WORD_PATTERN = /[a-zA-Z0-9_\u0392-\u03c9\u00c0-\u00ff\u0600-\u06ff\u0400-\u04ff]+|[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff\u3040-\u309f\uac00-\ud7af]+/g

export const countWords = (content) => {
    const matches = content?.match(WORD_PATTERN)
    if (!matches) return 0
    let words = 0
    for (const match of matches) {
        words += match.charCodeAt(0) >= 19968 ? match.length : 1
    }
    return words
}

export const formatWordCount = (count) => count >= 1000
    ? Math.round((count / 1000) * 10) / 10 + 'k'
    : count
