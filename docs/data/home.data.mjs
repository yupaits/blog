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
import {readGitDateMaps, resolvePageDates} from '../.vitepress/theme/utils/gitDates.mjs'

const srcDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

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

const gitDates = readGitDateMaps()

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

const getDates = (page, relativePath) => {
    const dates = resolvePageDates({
        relativePath,
        frontmatterDate: page.frontmatter.date,
        srcDir
    }, gitDates)
    return {
        publishedAt: Math.floor(dates.publishedAt / 1000),
        lastUpdated: Math.floor(dates.lastUpdated / 1000)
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
            const dates = getDates(page, relativePath)
            const lastSegment = safeDecode(pathSegments(url).pop() ?? '') || '未命名'
            const weightRaw = page.frontmatter[FEATURED_CONFIG.frontmatter.weightField]
            posts.push({
                title: meta.title || lastSegment,
                lastSegment,
                url,
                category,
                date: dates.publishedAt,
                lastUpdated: dates.lastUpdated,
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
                updated: posts.reduce((latest, post) => Math.max(latest, post.lastUpdated), 0)
            },
            categories,
            years,
            featured: selectFeatured(posts)
        }
    }
})
