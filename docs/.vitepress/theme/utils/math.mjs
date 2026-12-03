export const clamp = (value, min, max) => {
    const upper = Math.max(min, max)
    return Math.min(upper, Math.max(min, value))
}
