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
    const commits = []
    let current = null
    for (const line of text.split('\n')) {
        if (line.startsWith('@@@')) {
            current = {ts: Number(line.slice(3)), files: []}
            commits.push(current)
            continue
        }
        const value = line.trim().replace(/^"|"$/g, '')
        if (current && value.startsWith('docs/') && value.endsWith('.md')) current.files.push(value)
    }
    return commits
}

const gitLog = (...args) => execFileSync('git', ['-c', 'core.quotepath=false', 'log', ...args], gitOptions)

let cachedMaps = null
const fallbackFirst = new Map()
const fallbackLast = new Map()

export const readGitDateMaps = () => {
    if (cachedMaps) return cachedMaps
    const first = new Map()
    const last = new Map()
    try {
        const all = parseLog(gitLog('--pretty=format:@@@%ct', '--name-only', '--', 'docs'))
        const adds = parseLog(gitLog('--diff-filter=A', '--pretty=format:@@@%ct', '--name-only', '--', 'docs'))
        for (const commit of all) {
            for (const file of commit.files) if (!last.has(file)) last.set(file, commit.ts * 1000)
        }
        for (let i = adds.length - 1; i >= 0; i--) {
            for (const file of adds[i].files) if (!first.has(file)) first.set(file, adds[i].ts * 1000)
        }
    } catch {
    }
    cachedMaps = {first, last}
    return cachedMaps
}

const gitFallback = (key, kind, cache) => {
    if (cache.has(key)) return cache.get(key)
    let timestamp = 0
    try {
        const args = kind === 'first'
            ? ['--follow', '--format=%ct', '--', key]
            : ['-1', '--follow', '--format=%ct', '--', key]
        const lines = gitLog(...args).trim().split('\n').filter(Boolean)
        const value = kind === 'first' ? lines[lines.length - 1] : lines[0]
        const seconds = Number(value)
        if (Number.isFinite(seconds)) timestamp = seconds * 1000
    } catch {
    }
    cache.set(key, timestamp)
    return timestamp
}

const parseDate = (value) => {
    if (!value) return 0
    const time = new Date(value).getTime()
    return Number.isFinite(time) ? time : 0
}

const normalizeRelative = (value) => String(value || '')
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')

export const resolvePageDates = ({relativePath, frontmatterDate, srcDir = defaultSrcDir}, gitDates = readGitDateMaps()) => {
    const relative = normalizeRelative(relativePath)
    const key = `docs/${relative}`
    const frontmatter = parseDate(frontmatterDate)
    const first = gitDates.first.get(key) || gitFallback(key, 'first', fallbackFirst)
    const last = gitDates.last.get(key) || gitFallback(key, 'last', fallbackLast)

    let fallback = 0
    try {
        fallback = Math.floor(fs.statSync(path.join(srcDir, relative)).mtimeMs)
    } catch {
        fallback = Date.now()
    }

    const publishedAt = frontmatter || first || fallback
    const lastUpdated = Math.max(last, publishedAt)
    return {publishedAt, lastUpdated}
}
