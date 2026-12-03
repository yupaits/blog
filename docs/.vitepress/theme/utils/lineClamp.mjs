// 根据可用高度和行高计算「能完整放下」的行数，供行截断场景复用
export const measureFittingLines = (el, availableHeight, {minLines = 1, tolerance = 0.5} = {}) => {
    if (!el || !availableHeight || availableHeight <= 0) return null
    const computed = getComputedStyle(el)
    const lineHeight = parseFloat(computed.lineHeight)
    if (!lineHeight) return null
    const lines = Math.floor((availableHeight + tolerance) / lineHeight)
    return {
        lineHeight,
        lines: Math.max(minLines, lines),
        fits: lines >= minLines
    }
}
