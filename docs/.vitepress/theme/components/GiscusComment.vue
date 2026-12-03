<template>
  <div class="comment-shell">
    <div v-if="status === 'loading'" class="comment-placeholder" role="status">
      <span class="comment-spinner" aria-hidden="true"></span>
      评论加载中…
    </div>
    <div v-if="status === 'error'" class="comment-error" role="alert">
      <span>评论加载失败，请检查网络后重试。</span>
      <button type="button" class="comment-retry" @click="load">重试</button>
    </div>
    <div ref="mount" class="giscus-comment" :class="{'is-loading': status === 'loading'}"/>
  </div>
</template>

<script setup>
import {onBeforeUnmount, onMounted, ref, watch} from 'vue'
import {useData, useRoute} from 'vitepress'

const {isDark} = useData()
const route = useRoute()
const mount = ref(null)
const status = ref('loading')
let loadTimer

const SCRIPT_SRC = 'https://giscus.app/client.js'
const themeFor = (dark) => (dark ? 'transparent_dark' : 'light')

// giscus 自带脚本会读取当前 pathname 作为 discussion term，
// 每次路由变化重建一次，保证切页后评论与当前文章一致
const load = () => {
    const el = mount.value
    if (!el) return
    clearTimeout(loadTimer)
    status.value = 'loading'
    el.innerHTML = ''
    const script = document.createElement('script')
    script.src = SCRIPT_SRC
    script.async = true
    script.crossOrigin = 'anonymous'
    script.onload = () => {
        clearTimeout(loadTimer)
        status.value = 'ready'
    }
    script.onerror = () => {
        clearTimeout(loadTimer)
        status.value = 'error'
    }
    const attrs = {
        'data-repo': 'yupaits/giscus',
        'data-repo-id': 'R_kgDOOciJmA',
        'data-category': 'General',
        'data-category-id': 'DIC_kwDOOciJmM4CpRt2',
        'data-mapping': 'pathname',
        'data-strict': '1',
        'data-reactions-enabled': '1',
        'data-emit-metadata': '0',
        'data-input-position': 'bottom',
        'data-theme': themeFor(isDark.value),
        'data-lang': 'zh-CN',
        'data-loading': 'lazy'
    }
    Object.entries(attrs).forEach(([key, value]) => script.setAttribute(key, value))
    el.appendChild(script)
    loadTimer = setTimeout(() => {
        if (status.value === 'loading') status.value = 'error'
    }, 10000)
}

onMounted(load)

watch(() => route.path, load)

// 主题切换不重新加载 iframe，直接让 giscus 换配色
watch(isDark, (dark) => {
    mount.value
        ?.querySelector('iframe.giscus-frame')
        ?.contentWindow?.postMessage(
            {giscus: {setConfig: {theme: themeFor(dark)}}},
            'https://giscus.app'
        )
})

onBeforeUnmount(() => {
    clearTimeout(loadTimer)
    if (mount.value) mount.value.innerHTML = ''
})
</script>

<style scoped>
.comment-shell {
  min-height: 160px;
}

.comment-placeholder,
.comment-error {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 88px;
  margin-top: 40px;
  padding: 20px;
  border-top: 1px solid var(--vp-c-divider);
  color: var(--vp-c-text-3);
  font-size: var(--blog-fs-md);
}

.comment-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid var(--vp-c-divider);
  border-top-color: var(--vp-c-brand-1);
  border-radius: 50%;
  animation: comment-spin 0.8s linear infinite;
}

.comment-error {
  color: var(--vp-c-text-2);
}

.comment-retry {
  padding: 3px 10px;
  border: 1px solid var(--vp-c-divider);
  border-radius: var(--blog-radius-pill, 999px);
  background-color: var(--vp-c-bg);
  color: var(--vp-c-brand-1);
  font-size: var(--blog-fs-sm);
  cursor: pointer;
}

.comment-retry:hover {
  border-color: var(--vp-c-brand-2);
}

.giscus-comment {
  margin-top: 40px;
  border-top: 1px solid var(--vp-c-divider);
  padding-top: 20px;
  width: calc(100% - 8px);
}

.giscus-comment.is-loading {
  min-height: 72px;
}

@keyframes comment-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
