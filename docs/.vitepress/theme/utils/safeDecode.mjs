export const safeDecode = (value) => {
    if (typeof value !== 'string') return value
    try {
        return decodeURIComponent(value)
    } catch {
        return value
    }
}
