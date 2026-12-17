// @ts-nocheck
import fs from 'node:fs'
import path from 'node:path'
import taskList from 'markdown-it-task-checkbox'
import {defineConfig} from 'vitepress'
import nav from './config/nav'
import sidebar from './config/sidebar'
import {safeDecode} from './theme/utils/safeDecode.mjs'
import {countWords, formatWordCount} from './theme/utils/wordCount.mjs'
import {readGitDateMaps, resolvePageDates} from './theme/utils/gitDates.mjs'

const gitDates = readGitDateMaps()

// 构建期优化图片清单，缺失时按原图路径回退
let imageManifest = {}
try {
    imageManifest = JSON.parse(fs.readFileSync(new URL('../public/images-opt/image-manifest.json', import.meta.url), 'utf8'))
} catch {
}
const lookupImage = (raw) => {
    if (!raw || /^(https?:)?\/\//.test(raw) || raw.startsWith('data:')) return null
    const clean = raw.split('?')[0]
    const decoded = safeDecode(clean)
    return imageManifest[decoded] || imageManifest[clean] || null
}

const collectReadingStats = (pageData, ctx) => {
    if (!pageData.filePath) return null
    const srcDir = ctx?.siteConfig?.srcDir || path.resolve('docs')
    const file = path.join(srcDir, pageData.filePath)
    if (!fs.existsSync(file)) return null
    let source = fs.readFileSync(file, 'utf8')
    source = source.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '')
    const imageMatches = source.match(/!\[[^\]]*\]\([^)\n]+\)/g) || []
    const images = imageMatches.length
    const text = source
        .replace(/!\[[^\]]*\]\([^)\n]+\)/g, ' ')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/^```[\s\S]*?^```/gm, ' ')
        .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, ' ')
        .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, ' ')
        .replace(/`[^`\n]*`/g, ' ')
        .replace(/<[^>]+>/g, ' ')
    const words = countWords(text)
    const wordSeconds = (words / 275) * 60
    const imageSeconds = images <= 10
        ? images * 13 + (images * (images - 1)) / 2
        : 175 + (images - 10) * 3
    return {
        words,
        wordLabel: formatWordCount(words),
        minutes: Math.ceil((wordSeconds + imageSeconds) / 60)
    }
}

export default defineConfig({
    title: "yupaits notes",
    description: "yupaits notes, Just do & record",
    lang: 'zh-CN',
    head: [
        ['link', {rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg'}],
        ['link', {rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32x32.png'}],
        ['link', {rel: 'icon', type: 'image/png', sizes: '16x16', href: '/favicon-16x16.png'}],
        ['link', {rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png'}],
        ['link', {rel: 'alternate icon', href: '/favicon.ico', sizes: '32x32'}],
        [
            'script',
            {},
            `
            var _hmt = _hmt || [];
            (function() {
                var hm = document.createElement("script");
                hm.src = "https://hm.baidu.com/hm.js?323b19e5eb3d913ab6600badb878e7a3";
                hm.async = true;
                hm.defer = true;
                var s = document.getElementsByTagName("script")[0];
                s.parentNode.insertBefore(hm, s);
            })();
            `
        ],
    ],
    cleanUrls: true,
    vite: {
        resolve: {
            preserveSymlinks: true
        }
    },
    sitemap: {
        hostname: 'https://yupaits.top'
    },
    ignoreDeadLinks: [/^https?:\/\//, /%20/],
    themeConfig: {
        logo: '/favicon.svg',
        nav,
        sidebar,
        icp: '鄂ICP备2026077014号-1',

        socialLinks: [
            {icon: 'github', link: 'https://github.com/yupaits'},
            {
                icon: {
                    svg: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M18.223 3.08609C18.7112 3.57424 18.7112 4.3657 18.223 4.85385L17.08 5.99622L18.25 5.99662C20.3211 5.99662 22 7.67555 22 9.74662V17.2466C22 19.3177 20.3211 20.9966 18.25 20.9966H5.75C3.67893 20.9966 2 19.3177 2 17.2466V9.74662C2 7.67555 3.67893 5.99662 5.75 5.99662L6.91625 5.99622L5.77466 4.85481C5.28651 4.36665 5.28651 3.5752 5.77466 3.08704C6.26282 2.59889 7.05427 2.59889 7.54243 3.08704L10.1941 5.73869C10.2729 5.81753 10.339 5.90428 10.3924 5.99638L13.6046 5.99661C13.6581 5.90407 13.7244 5.81691 13.8036 5.73774L16.4553 3.08609C16.9434 2.59793 17.7349 2.59793 18.223 3.08609ZM18.25 8.50662H5.75C5.09102 8.50662 4.55115 9.01654 4.50343 9.66333L4.5 9.75662V17.2566C4.5 17.9156 5.00992 18.4555 5.65671 18.5032L5.75 18.5066H18.25C18.909 18.5066 19.4489 17.9967 19.4966 17.3499L19.5 17.2566V9.75662C19.5 9.06626 18.9404 8.50662 18.25 8.50662ZM8.25 11.0066C8.94036 11.0066 9.5 11.5663 9.5 12.2566V13.5066C9.5 14.197 8.94036 14.7566 8.25 14.7566C7.55964 14.7566 7 14.197 7 13.5066V12.2566C7 11.5663 7.55964 11.0066 8.25 11.0066ZM15.75 11.0066C16.4404 11.0066 17 11.5663 17 12.2566V13.5066C17 14.197 16.4404 14.7566 15.75 14.7566C15.0596 14.7566 14.5 14.197 14.5 13.5066V12.2566C14.5 11.5663 15.0596 11.0066 15.75 11.0066Z"></path></svg>'
                },
                link: 'https://space.bilibili.com/1070763991'
            }
        ],

        outline: {
            level: [2, 4],
            label: '页面导航',
        },

        footer: {
            message: '本博客所有文章除特别声明外，均采用 <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank">CC BY-NC-SA 4.0</a> 许可协议。转载请注明原始来源信息为 <a href="/" target="_blank">yupaits notes</a>',
            copyright: `版权所有 © 2016-${new Date().getFullYear()} <a href="mailto:ts495606653@hotmail.com">yupaits</a>`
        },

        search: {
            provider: 'local',
            options: {
                detailedView: true,
                miniSearch: {
                    options: {
                        // 中文按单字切分，英文数字按词切分，兼顾本地搜索召回
                        tokenize: (text) => {
                            const tokens = []
                            for (const match of text.toLowerCase().matchAll(/[\u3400-\u9fff]+|[a-z0-9_]+/g)) {
                                const segment = match[0]
                                if (/[\u3400-\u9fff]/.test(segment)) {
                                    tokens.push(...Array.from(segment))
                                } else {
                                    tokens.push(segment)
                                }
                            }
                            return tokens
                        },
                        processTerm: (term) => term.toLowerCase()
                    },
                    searchOptions: {prefix: true, fuzzy: 0.2, boost: {title: 4, titles: 2}}
                },
                _render: (src, env, md) => {
                    const html = md.render(src.replace(/^```[\s\S]*?^```/gm, ''), env)
                    return env.frontmatter?.search === false ? '' : html
                },
                placeholder: '搜索文档',
                translations: {
                    button: {
                        buttonText: '搜索文档',
                        buttonAriaLabel: '搜索文档'
                    },
                    modal: {
                        searchBox: {
                            resetButtonTitle: '清除查询条件',
                            resetButtonAriaLabel: '清除查询条件',
                            cancelButtonText: '取消',
                            cancelButtonAriaLabel: '取消'
                        },
                        startScreen: {
                            recentSearchesTitle: '搜索历史',
                            noRecentSearchesText: '没有搜索历史',
                            saveRecentSearchButtonTitle: '保存至搜索历史',
                            removeRecentSearchButtonTitle: '从搜索历史中移除',
                            favoriteSearchesTitle: '收藏',
                            removeFavoriteSearchButtonTitle: '从收藏中移除'
                        },
                        errorScreen: {
                            titleText: '无法获取结果',
                            helpText: '你可能需要检查你的网络连接'
                        },
                        footer: {
                            selectText: '选择',
                            navigateText: '切换',
                            closeText: '关闭',
                            searchByText: '搜索提供者'
                        },
                        noResultsScreen: {
                            noResultsText: '无法找到相关结果',
                            suggestedQueryText: '你可以尝试查询',
                            reportMissingResultsText: '你认为该查询应该有结果？',
                            reportMissingResultsLinkText: '点击反馈'
                        }
                    }
                }
            }
        },

        lastUpdated: {
            text: '最后更新于'
        },

        editLink: {
            pattern: 'https://gitea.yupaits.top/yupaits/sites/src/branch/main/docs/:path',
            text: '编辑此页'
        },

        docFooter: {
            prev: '上一页',
            next: '下一页'
        },

        langMenuLabel: '多语言',
        returnToTopLabel: '回到顶部',
        sidebarMenuLabel: '文章列表',
        darkModeSwitchLabel: '主题',
        lightModeSwitchTitle: '切换到浅色模式',
        darkModeSwitchTitle: '切换到深色模式',
        externalLinkIcon: true,

        notFound: {
            quote: '众里寻他千百度，蓦然回首，那人却在，灯火阑珊处。',
            linkText: '返回主页'
        }
    },
    transformPageData(pageData, ctx) {
        const dates = resolvePageDates({
            relativePath: pageData.relativePath,
            frontmatterDate: pageData.frontmatter.date,
            srcDir: ctx?.siteConfig?.srcDir || path.resolve('docs')
        }, gitDates)
        pageData.publishedAt = dates.publishedAt
        pageData.lastUpdated = dates.lastUpdated
        const reading = collectReadingStats(pageData, ctx)
        if (reading) pageData.readingTime = reading
    },
    transformHead({pageData, siteData, title, description}) {
        const raw = pageData.relativePath.replace(/\.md$/, '')
        const segments = raw === 'index' ? [] : raw.replace(/\/index$/, '').split('/').filter(Boolean)
        const path = '/' + segments.map(encodeURIComponent).join('/') + (raw.endsWith('/index') ? '/' : '')
        const canonical = `https://yupaits.top${path}`
        const head = [
            ['link', {rel: 'canonical', href: canonical}],
            ['meta', {property: 'og:type', content: pageData.frontmatter.layout === 'home' ? 'website' : 'article'}],
            ['meta', {property: 'og:site_name', content: siteData.title}],
            ['meta', {property: 'og:title', content: title}],
            ['meta', {property: 'og:description', content: description}],
            ['meta', {property: 'og:url', content: canonical}],
            ['meta', {name: 'twitter:card', content: 'summary'}]
        ]
        const cover = pageData.frontmatter.cover
        if (pageData.frontmatter.layout === 'home') {
            head.unshift(['link', {rel: 'preload', as: 'image', href: '/home/hero.webp', fetchpriority: 'high'}])
        }
        if (cover) {
            head.push(['meta', {
                property: 'og:image',
                content: /^https?:\/\//.test(cover) ? cover : `https://yupaits.top${cover}`
            }])
        }
        if (pageData.frontmatter.draft === true) {
            head.push(['meta', {name: 'robots', content: 'noindex, nofollow'}])
        }
        if (pageData.frontmatter.layout !== 'home' && raw !== 'index' && !raw.endsWith('/index')) {
            head.push(['script', {type: 'application/ld+json'}, JSON.stringify({
                '@context': 'https://schema.org',
                '@type': 'BlogPosting',
                headline: title,
                description,
                url: canonical,
                datePublished: pageData.frontmatter.date,
                author: {'@type': 'Person', name: 'yupaits'},
                license: 'https://creativecommons.org/licenses/by-nc-sa/4.0/'
            })])
        }
        return head
    },
    markdown: {
        theme: {light: 'slack-ochin', dark: 'monokai'},
        lineNumbers: false,
        image: {
            lazyLoading: true
        },
        config: (md) => {
            md.use(taskList)

            for (const type of ['tip', 'info', 'warning', 'danger']) {
                md.renderer.rules[`container_${type}_open`] = (tokens, idx, _options, env) => {
                    const token = tokens[idx]
                    const info = token.info.trim().slice(type.length).trim()
                    const attrs = md.renderer.renderAttrs(token)
                    const title = info ? md.renderInline(info, {references: env.references}) : ''
                    return `<div class="${type} custom-block"${attrs}>${title ? `<p class="custom-block-title">${title}</p>\n` : ''}`
                }
            }

            md.core.ruler.push('adaptive-line-numbers', state => {
                for (const token of state.tokens) {
                    if (token.type !== 'fence') continue
                    if (/:line-numbers|:no-line-numbers/.test(token.info)) continue
                    if (token.content.split('\n').length >= 15) {
                        token.info = `${token.info.trim()} :line-numbers`
                    }
                }
            })

            md.core.ruler.push('image-caption-figure', state => {
                for (let i = 0; i < state.tokens.length; i++) {
                    const token = state.tokens[i]
                    if (token.type !== 'inline') continue
                    const children = token.children || []
                    const meaningful = children.filter(child => {
                        if (child.type === 'text') return child.content.trim().length > 0
                        return child.type !== 'softbreak'
                    })
                    if (meaningful.length !== 1 || meaningful[0].type !== 'image') continue
                    const open = state.tokens[i - 1]
                    const close = state.tokens[i + 1]
                    if (open?.type !== 'paragraph_open' || close?.type !== 'paragraph_close') continue
                    const image = meaningful[0]
                    const caption = (image.content || image.attrGet('title') || '').trim()
                    if (!caption) continue
                    open.meta = {...(open.meta || {}), figureCaption: caption}
                    close.meta = {...(close.meta || {}), figureCaptionClose: true}
                    image.meta = {...(image.meta || {}), figureCaption: caption}
                }
            })

            const escapeHtml = value => String(value)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')

            // 补 W/H 防 CLS，并按文章路径分组灯箱
            const imageRule = md.renderer.rules.image
            md.renderer.rules.image = (tokens, idx, options, env, self) => {
                const token = tokens[idx]
                const src = token.attrGet('src') || ''
                const isSmallAsset = /^\/(icon|home|favicon)|\.(svg|ico)(\?|$)/i.test(src)
                const isRemote = /^(https?:)?\/\//.test(src)
                const hasSize = token.attrGet('width') || token.attrGet('height')
                const optimized = lookupImage(src)
                if (optimized) {
                    if (!hasSize) {
                        if (optimized.width) token.attrSet('width', String(optimized.width))
                        if (optimized.height) token.attrSet('height', String(optimized.height))
                    }
                    if (optimized.src !== src) {
                        token.attrSet('src', optimized.src)
                    }
                }
                if (!isSmallAsset && !isRemote && !hasSize) {
                    const group = String(env?.relativePath ?? env?.path ?? 'gallery')
                        .replace(/\.md$/, '')
                        .replace(/[^\w\u4e00-\u9fa5]+/g, '-')
                    token.attrSet('data-fancybox', group)
                    token.attrSet('decoding', 'async')
                    if (token.content) token.attrSet('data-caption', token.content)
                }
                const html = imageRule
                    ? imageRule(tokens, idx, options, env, self)
                    : self.renderToken(tokens, idx, options)
                const caption = token.meta?.figureCaption
                if (!caption) return html
                return `${html}<figcaption>${escapeHtml(caption)}</figcaption>`
            }

            const paragraphOpen = md.renderer.rules.paragraph_open
            md.renderer.rules.paragraph_open = (tokens, idx, options, env, self) => {
                if (tokens[idx].meta?.figureCaption) return '<figure class="vp-figure">'
                return paragraphOpen
                    ? paragraphOpen(tokens, idx, options, env, self)
                    : self.renderToken(tokens, idx, options)
            }
            const paragraphClose = md.renderer.rules.paragraph_close
            md.renderer.rules.paragraph_close = (tokens, idx, options, env, self) => {
                if (tokens[idx].meta?.figureCaptionClose) return '</figure>'
                return paragraphClose
                    ? paragraphClose(tokens, idx, options, env, self)
                    : self.renderToken(tokens, idx, options)
            }

            const tableOpen = md.renderer.rules.table_open
            const tableClose = md.renderer.rules.table_close
            md.renderer.rules.table_open = (...args) =>
                '<div class="vp-table-wrapper">' + (tableOpen ? tableOpen(...args) : '<table>')
            md.renderer.rules.table_close = (...args) =>
                (tableClose ? tableClose(...args) : '</table>') + '</div>'
        }
    }
})
