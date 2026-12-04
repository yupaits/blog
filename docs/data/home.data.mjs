import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {createContentLoader} from 'vitepress'
import {CATEGORY_NAMES} from '../.vitepress/config/nav.js'
import {safeDecode} from '../.vitepress/theme/utils/safeDecode.mjs'
import {countWords} from '../.vitepress/theme/utils/wordCount.mjs'
import {formatCnDate} from '../.vitepress/theme/utils/date.mjs'
import {pathSegments, pathToCategory} from '../.vitepress/theme/utils/category.mjs'
import {clamp} from '../.vitepress/theme/utils/math.mjs'

const srcDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const repoRoot = path.resolve(srcDir, '..')

const categoryNames = new Set(CATEGORY_NAMES)

// 精选排序信号统一归一化后加权
const FEATURED_CONFIG = {
    minPerCategory: 3,
    maxPerCategory: 6,
    keepRatio: 0.72,
    minWords: 300,
    recency: {
        weight: 1,
        halfLifeDays: 365
    },
    length: {
        weight: 0.45,
        targetWords: 2000
    },
    inbound: {
        weight: 0.5,
        cap: 3
    },
    frontmatter: {
        weight: 0.8,
        weightField: 'weight',
        pinnedFields: ['featured', 'pinned']
    },
    excerptLength: 72
}

// 跳过批量提交，避免导入时间污染新近度
const BULK_COMMIT_THRESHOLD = 10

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

const gitLog = (...args) => execFileSync('git', ['-c', 'core.quotepath=false', 'log', ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024
})

const readGitDates = () => {
    const dates = new Map()
    const last = new Map()
    try {
        const all = parseLog(gitLog('--pretty=format:@@@%ct', '--name-only', '--', 'docs'))
        const adds = parseLog(gitLog('--diff-filter=A', '--pretty=format:@@@%ct', '--name-only', '--', 'docs'))
        for (const commit of all) {
            for (const file of commit.files) if (!last.has(file)) last.set(file, commit.ts)
        }
        for (let i = adds.length - 1; i >= 0; i--) {
            for (const file of adds[i].files) if (!dates.has(file)) dates.set(file, adds[i].ts)
        }
        const small = new Map()
        for (const commit of all) {
            if (!commit.files.length || commit.files.length > BULK_COMMIT_THRESHOLD) continue
            for (const file of commit.files) if (!small.has(file)) small.set(file, commit.ts)
        }
        for (const [file, timestamp] of small) dates.set(file, timestamp)
    } catch {
    }
    return {dates, last}
}
const {dates: gitDates, last: lastCommitDates} = readGitDates()

const toRelativePath = (url) => {
    const clean = safeDecode(url).replace(/^\//, '')
    return clean.endsWith('/') ? `${clean}index.md` : `${clean}.md`
}

// 原文只读一次，供字数/摘要/内链统计复用
const rawCache = new Map()
const readRaw = (relativePath) => {
    if (!rawCache.has(relativePath)) {
        try {
            rawCache.set(relativePath, fs.readFileSync(path.resolve(srcDir, relativePath), 'utf8'))
        } catch {
            rawCache.set(relativePath, '')
        }
    }
    return rawCache.get(relativePath)
}

const stripInline = (text) => text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/:::+[^\n]*/g, '')
    .replace(/[*_`>#]/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim()

const readMeta = (relativePath) => {
    const raw = readRaw(relativePath)
    if (!raw) return {title: '', words: 0, excerpt: ''}
    const body = raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '')
    const title = body.match(/^#\s+(.+)$/m)?.[1]?.trim().replace(/[*_`]/g, '') ?? ''
    const words = countWords(body
        .replace(/```[\s\S]*?```/g, '')
        .replace(/!?\[[^\]]*\]\([^)]*\)/g, '')
        .replace(/<[^>]+>/g, ''))
    let excerpt = ''
    for (const line of body.split('\n')) {
        const text = line.trim()
        if (!text) continue
        if (/^(#{1,6}\s|```|:::|>|\||<|!\[|---|[-*+]\s|\d+\.\s)/.test(text)) continue
        const plain = stripInline(text)
        if (!plain) continue
        excerpt = plain.length > FEATURED_CONFIG.excerptLength
            ? `${plain.slice(0, FEATURED_CONFIG.excerptLength)}…`
            : plain
        break
    }
    return {title, words, excerpt}
}

const getDate = (page, relativePath) => {
    if (page.frontmatter.date) return Math.floor(new Date(page.frontmatter.date).getTime() / 1000)
    const key = `docs/${relativePath}`
    const git = gitDates.get(key) ?? lastCommitDates.get(key)
    if (git) return git
    try {
        return Math.floor(fs.statSync(path.resolve(srcDir, relativePath)).mtimeMs / 1000)
    } catch {
        return Math.floor(Date.now() / 1000)
    }
}

const yearOf = (seconds) => Number(formatCnDate(seconds, 'YYYY'))

const normalizeUrl = (value) => {
    let url = value.split('#')[0].split('?')[0].trim()
    if (!url) return ''
    url = safeDecode(url)
    url = url.replace(/\.(md|html)$/i, '')
    url = url.replace(/\/index$/, '/')
    if (url.length > 1 && url.endsWith('/')) url = url.slice(0, -1)
    return url.startsWith('/') ? url : `/${url}`
}

const LINK_RE = /(!?)\[[^\]]*\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g

const countInboundLinks = (pages) => {
    const counts = new Map()
    for (const page of pages) {
        if (!page.url || page.url === '/') continue
        const raw = readRaw(toRelativePath(page.url))
        if (!raw) continue
        const base = `http://site.local${page.url}`
        for (const match of raw.matchAll(LINK_RE)) {
            if (match[1] === '!') continue
            const link = match[2]
            if (/^(?:[a-z]+:|#|\/\/)/i.test(link)) continue
            if (link.startsWith('/images/')) continue
            try {
                const target = normalizeUrl(new URL(link, base).pathname)
                counts.set(target, (counts.get(target) ?? 0) + 1)
            } catch {
            }
        }
    }
    return counts
}

// 各信号归一化到 0~1 后按权重求和
const scorePost = (post, now) => {
    const ageDays = Math.max(0, (now - post.date) / 86400)
    const recency = Math.pow(0.5, ageDays / FEATURED_CONFIG.recency.halfLifeDays)
    const length = clamp(post.words / FEATURED_CONFIG.length.targetWords, 0, 1)
    const inbound = clamp(post.inbound / FEATURED_CONFIG.inbound.cap, 0, 1)
    const weightValue = Number(post.weight)
    const frontmatterBoost = Number.isFinite(weightValue)
        ? clamp(weightValue, 0, 1)
        : (post.pinned ? 1 : 0)
    return recency * FEATURED_CONFIG.recency.weight
        + length * FEATURED_CONFIG.length.weight
        + inbound * FEATURED_CONFIG.inbound.weight
        + frontmatterBoost * FEATURED_CONFIG.frontmatter.weight
}

// 每栏目按得分取头部，数量夹在 min~max 之间
const selectFeatured = (posts) => {
    const now = Math.floor(Date.now() / 1000)
    const byCategory = new Map()
    for (const post of posts) {
        if (!byCategory.has(post.category)) byCategory.set(post.category, [])
        byCategory.get(post.category).push(post)
    }

    const featured = []
    const orderedCategories = [...byCategory.entries()].sort((a, b) => b[1].length - a[1].length)
    for (const [category, list] of orderedCategories) {
        const eligible = list.filter(post => post.words >= FEATURED_CONFIG.minWords)
        const pool = eligible.length >= FEATURED_CONFIG.minPerCategory ? eligible : list
        const scored = pool
            .map(post => ({...post, score: scorePost(post, now)}))
            .sort((a, b) => b.score - a.score)
        const best = scored[0]?.score ?? 0
        const qualified = scored.filter(post => post.score >= best * FEATURED_CONFIG.keepRatio).length
        const count = clamp(qualified, FEATURED_CONFIG.minPerCategory, FEATURED_CONFIG.maxPerCategory)
        const top = scored.slice(0, Math.min(count, scored.length))
        for (const post of top) {
            featured.push({
                title: post.title,
                url: post.url,
                category: post.category,
                date: post.date,
                note: post.excerpt || post.category
            })
        }
    }
    return featured
}

export default createContentLoader('**/*.md', {
    transform(pages) {
        const inbound = countInboundLinks(pages)
        const posts = []
        for (const page of pages) {
            const url = page.url
            if (url === '/' || url.endsWith('/') || page.frontmatter.draft === true) continue
            const category = pathToCategory(url)
            if (!categoryNames.has(category)) continue
            const relativePath = toRelativePath(url)
            const meta = readMeta(relativePath)
            const lastSegment = safeDecode(pathSegments(url).pop() ?? '') || '未命名'
            const weightRaw = page.frontmatter[FEATURED_CONFIG.frontmatter.weightField]
            posts.push({
                title: meta.title || lastSegment,
                lastSegment,
                url,
                category,
                date: getDate(page, relativePath),
                words: meta.words,
                excerpt: meta.excerpt,
                weight: weightRaw === undefined ? NaN : Number(weightRaw),
                pinned: FEATURED_CONFIG.frontmatter.pinnedFields.some(field => page.frontmatter[field] === true),
                inbound: inbound.get(normalizeUrl(url)) ?? 0
            })
        }
        posts.sort((a, b) => b.date - a.date)

        const categoryCount = new Map()
        for (const post of posts) {
            categoryCount.set(post.category, (categoryCount.get(post.category) ?? 0) + 1)
        }
        const categories = [...categoryCount.entries()]
            .map(([name, count]) => ({name, count}))
            .sort((a, b) => b.count - a.count)
        const categoryIndex = new Map(categories.map((item, index) => [item.name, index]))

        const yearMap = new Map()
        for (const post of posts) {
            const year = yearOf(post.date)
            if (!yearMap.has(year)) yearMap.set(year, [])
            yearMap.get(year).push([
                post.title === post.lastSegment ? '' : post.title,
                post.url,
                post.date,
                categoryIndex.get(post.category)
            ])
        }
        const years = [...yearMap.entries()]
            .sort((a, b) => b[0] - a[0])
            .map(([year, list]) => ({year, posts: list}))

        return {
            stats: {
                posts: posts.length,
                words: posts.reduce((sum, post) => sum + post.words, 0),
                years: years.length,
                updated: posts[0]?.date ?? 0
            },
            categories,
            years,
            featured: selectFeatured(posts)
        }
    }
})
