import {safeDecode} from './safeDecode.mjs'

export const pathSegments = (pathOrUrl) => String(pathOrUrl || '')
    .split(/[?#]/)[0]
    .split('/')
    .filter(Boolean)

export const pathToCategory = (pathOrUrl) => safeDecode(pathSegments(pathOrUrl)[0] || '')

export const categoryToLink = (category) => `/${encodeURIComponent(category)}/`
