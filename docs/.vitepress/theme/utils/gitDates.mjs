import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

const utilsDir = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(utilsDir, '../../../..')
const defaultSrcDir = path.join(repoRoot, 'docs')
const gitOptions = {
    cwd: repoRoot,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024
}

const parseLog = (text) => {
    const first = new Map()
    const last = new Map()
    let timestamp = 0

    for (const line of text.split('\n')) {
        if (line.startsWith('@@@')) {
            timestamp = Number(line.slice(3))
            continue
        }

        const file = line.trim().replace(/^"|"$/g, '')
        if (!file.startsWith('docs/') || !file.endsWith('.md')) continue
        if (!Number.isFinite(timestamp) || timestamp <= 0) continue

        const time = timestamp * 1000
        if (!last.has(file)) last.set(file, time)
        first.set(file, time)
    }

    return {first, last}
}

const gitLog = (...args) => execFileSync('git', ['-c', 'core.quotepath=false', 'log', ...args], gitOptions)

let cachedMaps = null

export const readGitDateMaps = () => {
    if (cachedMaps) return cachedMaps

    try {
        cachedMaps = parseLog(gitLog('--pretty=format:@@@%ct', '--name-only', '--', 'docs'))
    } catch {
        cachedMaps = {first: new Map(), last: new Map()}
    }

    return cachedMaps
}

const parseDate = (value) => {
    if (!value) return 0
    const time = new Date(value).getTime()
    return Number.isFinite(time) ? time : 0
}

const normalizeRelative = (value) => String(value || '')
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')

const fileMtime = (relative, srcDir) => {
    try {
        return Math.floor(fs.statSync(path.join(srcDir, relative)).mtimeMs)
    } catch {
        return 0
    }
}

export const resolvePageDates = ({relativePath, frontmatterDate, srcDir = defaultSrcDir}, gitDates = readGitDateMaps()) => {
    const relative = normalizeRelative(relativePath)
    const key = `docs/${relative}`
    const frontmatter = parseDate(frontmatterDate)
    const first = gitDates?.first?.get(key) || 0
    const last = gitDates?.last?.get(key) || 0
    const fallback = fileMtime(relative, srcDir)

    const publishedAt = frontmatter || first || fallback
    const lastUpdated = last || publishedAt
    return {publishedAt, lastUpdated}
}
