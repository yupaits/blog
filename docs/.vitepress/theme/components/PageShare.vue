<template>
  <div class="share-box">
    <button type="button" class="share-btn" :class="{success: isSuccess}" @click="share">
      <svg v-if="isSuccess" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M20 6L9 17l-5-5"/>
      </svg>
      <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/>
        <path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>
      </svg>
      <span aria-live="polite">{{ label }}</span>
    </button>
  </div>
</template>

<script setup>
import {useData} from 'vitepress'
import {ref} from 'vue'
import {usePageUrl} from '../utils/pageUrl.mjs'

const {page} = useData()
const pageUrl = usePageUrl()
const label = ref('分享此页')
const isSuccess = ref(false)
let timer

const setLabel = (text) => {
  label.value = text
  isSuccess.value = text === '链接已复制'
  clearTimeout(timer)
  timer = setTimeout(() => {
    label.value = '分享此页'
    isSuccess.value = false
  }, 2000)
}

const share = async () => {
  if (navigator.share) {
    try {
      await navigator.share({
        title: document.title,
        text: page.value?.title,
        url: pageUrl.value
      })
      return
    } catch (error) {
      if (error?.name === 'AbortError') return
    }
  }
  try {
    await navigator.clipboard.writeText(pageUrl.value)
    setLabel('链接已复制')
  } catch {
    setLabel('请复制地址栏链接')
  }
}
</script>

<style>
.share-box {
  display: flex;
  justify-content: center;
  align-items: center;
  margin-bottom: var(--blog-space-5, 20px);
}

.share-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 104px;
  height: 32px;
  padding: 0 var(--blog-space-4, 16px);
  border: 1px solid var(--vp-c-divider);
  border-radius: var(--blog-radius-pill, 999px);
  background-color: var(--vp-c-bg);
  color: var(--vp-c-text-2);
  font-size: var(--blog-fs-md);
  line-height: 1;
  cursor: pointer;
  transition: border-color var(--blog-duration-fast, 150ms) var(--blog-ease, ease),
    background-color var(--blog-duration-fast, 150ms) var(--blog-ease, ease),
    color var(--blog-duration-fast, 150ms) var(--blog-ease, ease),
    transform var(--blog-duration-fast, 150ms) var(--blog-ease, ease);
}

.share-btn svg {
  width: 14px;
  height: 14px;
}

.share-btn:hover {
  border-color: var(--blog-color-accent-strong);
  background-color: var(--blog-color-accent-soft);
  color: var(--blog-color-link);
}

.share-btn:active {
  transform: scale(0.97);
}

.share-btn.success {
  border-color: var(--blog-color-link);
  color: var(--blog-color-link);
}
</style>
