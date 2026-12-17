<template>
  <Layout>
    <template #layout-top>
      <div v-if="showWatermark" class="blog-watermark" aria-hidden="true" :style="{ backgroundImage: watermarkImage }"/>
    </template>

    <template #aside-outline-before>
      <PageMetadata v-if="showMeta" class="page-meta-aside"/>
    </template>

    <template #doc-before>
      <DraftAnnounce v-if="isDraft" :preview="previewDraft"/>
      <PageMetadata v-if="showMeta" class="page-meta-inline"/>
    </template>

    <template #doc-after>
      <CommentRule v-if="hasComment"/>
      <GiscusComment v-if="hasComment && isArticle && commentReady"/>
    </template>

    <template #doc-footer-before>
      <PageCopyRight v-if="hasComment"/>
      <PageShare v-if="hasComment"/>
      <BackToTop/>
    </template>

    <template #layout-bottom>
      <SiteBeian/>
    </template>
  </Layout>
  <Transition name="copy-notice">
    <div v-if="copyNotice" class="copy-notice" role="status">已附加原文链接</div>
  </Transition>
</template>

<script setup>
import {useData, useRoute} from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import {computed, defineAsyncComponent, nextTick, onMounted, provide, ref, watch} from 'vue'
import BackToTop from './components/BackToTop.vue'
import CommentRule from './components/CommentRule.vue'
import DraftAnnounce from './components/DraftAnnounce.vue'
import {fitTablesSoon, initTableFit} from './table-fit.js'
import PageCopyRight from './components/PageCopyright.vue'
import PageMetadata from './components/PageMetadata.vue'
import PageShare from './components/PageShare.vue'
import SiteBeian from './components/SiteBeian.vue'

const GiscusComment = defineAsyncComponent(() => import('./components/GiscusComment.vue'))

const {Layout} = DefaultTheme
const {frontmatter, isDark, site} = useData()
const route = useRoute()

const isArticle = computed(() => {
  const path = route.path
  return frontmatter.value.layout !== 'home' && path !== '/' && !/^\/[^/]+\/$/.test(path)
})

const showWatermark = computed(() => {
  const fm = frontmatter.value
  return isArticle.value && fm.watermark !== 'hidden' && fm.draft !== true
})

const showMeta = computed(() => showWatermark.value)

const isDraft = computed(() => frontmatter.value.draft === true)
const previewDraft = computed(() => frontmatter.value.draftPreview === true)
const hasComment = computed(() => frontmatter.value.comment !== false)
const commentReady = ref(false)

const watermarkImage = computed(() => {
    const title = site.value.title || 'yupaits notes'
    const color = isDark.value ? '#ffffff' : '#000000'
    const opacity = isDark.value ? 0.06 : 0.05
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="280" height="190"><text x="140" y="100" fill="${color}" fill-opacity="${opacity}" font-family="system-ui, sans-serif" font-size="13" text-anchor="middle" transform="rotate(-22 140 100)">${title}</text></svg>`
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
})

let themeTimer = 0

provide('toggle-appearance', () => {
    const root = document.documentElement

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        isDark.value = !isDark.value
        return
    }

    root.classList.add('theme-transitioning')
    // 强制样式计算，确保新增过渡规则在换色前生效
    void getComputedStyle(root).backgroundColor
    isDark.value = !isDark.value

    window.clearTimeout(themeTimer)
    themeTimer = window.setTimeout(() => {
        root.classList.remove('theme-transitioning')
    }, 320)
})

const initConfetti = async () => {
    if (frontmatter.value.layout !== 'home') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (localStorage.getItem('blog-confetti') === 'off') return
    const key = 'blog-confetti-date'
    const today = new Date().toISOString().slice(0, 10)
    if (localStorage.getItem(key) === today) return
    const {default: confetti} = await import('canvas-confetti')
    confetti({particleCount: 100, spread: 170, origin: {y: 0.6}})
    localStorage.setItem(key, today)
}

const initLazyVideos = () => {
    document.querySelectorAll('.vp-doc iframe[data-src]').forEach(iframe => {
        if (iframe.dataset.lazyBound) return
        iframe.dataset.lazyBound = 'true'
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'video-play'
        button.textContent = '点击加载视频'
        button.addEventListener('click', () => {
            iframe.src = iframe.dataset.src
            button.remove()
        }, {once: true})
        iframe.parentElement?.appendChild(button)
    })
}

let fancyboxTask = null
const loadFancybox = () => {
    if (window.Fancybox?.bind) return Promise.resolve(window.Fancybox)
    if (fancyboxTask) return fancyboxTask
    fancyboxTask = new Promise((resolve, reject) => {
        if (!document.querySelector('link[data-fancybox-css]')) {
            const css = document.createElement('link')
            css.rel = 'stylesheet'
            css.href = 'https://cdnjs.cloudflare.com/ajax/libs/fancyapps-ui/4.0.31/fancybox.min.css'
            css.dataset.fancyboxCss = ''
            document.head.appendChild(css)
        }
        const script = document.createElement('script')
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/fancyapps-ui/4.0.31/fancybox.umd.js'
        script.async = true
        script.onload = () => window.Fancybox?.bind
            ? resolve(window.Fancybox)
            : reject(new Error('Fancybox 未就绪'))
        script.onerror = () => reject(new Error('Fancybox 加载失败'))
        document.head.appendChild(script)
    }).catch(() => {
        fancyboxTask = null
        return null
    })
    return fancyboxTask
}

const bindFancybox = async () => {
    if (!document.querySelector('.vp-doc [data-fancybox]')) return
    const Fancybox = await loadFancybox()
    if (!Fancybox?.bind) return
    try {
        Fancybox.unbind('[data-fancybox]')
        Fancybox.bind('[data-fancybox]')
    } catch {
    }
}

const scheduleBindFancybox = () => {
    const run = () => bindFancybox()
    if (window.requestIdleCallback) {
        window.requestIdleCallback(run, {timeout: 2500})
    } else {
        setTimeout(run, 800)
    }
}

const handleDoc = () => {
    const hidden = frontmatter.value.draft === true && frontmatter.value.draftPreview !== true
    document.querySelector('main .vp-doc')?.classList.toggle('draft-hidden', hidden)
    let meta = document.querySelector('meta[name="robots"]')
    if (hidden) {
        if (!meta) {
            meta = document.createElement('meta')
            meta.name = 'robots'
            meta.content = 'noindex, nofollow'
            document.head.appendChild(meta)
        }
    } else if (meta) {
        meta.remove()
    }
}

const refreshDoc = async ({initial = false} = {}) => {
    await nextTick()
    handleDoc()
    initLazyVideos()
    if (initial) initTableFit()
    else fitTablesSoon()
    scheduleBindFancybox()
}

watch(() => route.path, () => refreshDoc())

onMounted(() => {
    initConfetti()
    refreshDoc({initial: true})
    const schedule = window.requestIdleCallback
        ? cb => window.requestIdleCallback(cb, {timeout: 2000})
        : cb => setTimeout(cb, 1200)
    schedule(() => {
        commentReady.value = true
    })
})

const copyright = `------\n著作权归 yupaits notes(yupaits.top) 所有\n采用CC BY-NC-SA 4.0许可协议\n原文链接: `
const copyNotice = ref(false)
let copyNoticeTimer = 0
if (!import.meta.env.SSR) {
    document.addEventListener('copy', event => {
        const clipboardData = event?.clipboardData || window?.clipboardData
        if (!clipboardData) return
        const selection = window.getSelection()
        const text = selection?.toString()
        if (!text || text.length < 100) return
        const anchor = selection?.anchorNode
        const element = anchor?.nodeType === 3 ? anchor.parentElement : anchor
        // 代码块与输入框保持浏览器默认复制行为
        if (element?.closest('pre, code, .vp-code-group, input, textarea, [contenteditable="true"]')) return
        event.preventDefault()
        clipboardData.setData('text/plain', `${text}\n${copyright}${decodeURI(window.location.origin + window.location.pathname)}`)
        copyNotice.value = true
        clearTimeout(copyNoticeTimer)
        copyNoticeTimer = setTimeout(() => {
            copyNotice.value = false
        }, 1600)
    })
}
</script>

<style>
main .vp-doc.draft-hidden {
  display: none;
}

html {
  background-color: var(--vp-c-bg);
}

html.theme-transitioning,
html.theme-transitioning body,
html.theme-transitioning .VPNavBar,
html.theme-transitioning .VPSidebar,
html.theme-transitioning .VPLocalNav,
html.theme-transitioning .VPContent,
html.theme-transitioning .VPDoc,
html.theme-transitioning .VPFooter {
  transition: background-color 240ms ease !important;
}

@keyframes theme-content-fade {
  from {
    opacity: 0.55;
  }
  to {
    opacity: 1;
  }
}

html.theme-transitioning #app {
  animation: theme-content-fade 240ms ease both;
}

.VPSwitchAppearance {
  width: 22px !important;
}

.VPSwitchAppearance .check {
  transform: none !important;
}

.copy-notice {
  position: fixed;
  z-index: 100;
  right: var(--blog-backtop-right);
  bottom: calc(var(--blog-backtop-bottom) + var(--blog-backtop-size) + var(--blog-backtop-gap));
  padding: 8px 14px;
  border: 1px solid var(--blog-color-accent-border);
  border-radius: var(--blog-radius-pill, 999px);
  background-color: var(--vp-c-bg);
  color: var(--blog-color-link);
  font-size: var(--blog-fs-sm);
  box-shadow: var(--blog-shadow-card, none);
}

.copy-notice-enter-active,
.copy-notice-leave-active {
  transition: opacity var(--blog-duration-fast, 150ms) var(--blog-ease, ease),
    transform var(--blog-duration-fast, 150ms) var(--blog-ease, ease);
}

.copy-notice-enter-from,
.copy-notice-leave-to {
  opacity: 0;
  transform: translateY(6px);
}
</style>
