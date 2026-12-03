<template>
  <section class="page-meta" aria-label="文章信息">
    <a v-if="category" class="page-meta-category" :href="categoryLink">{{ category }}</a>
    <span v-if="updated" class="page-meta-item">
      更新于 <time :datetime="updated">{{ updated }}</time>
    </span>
    <span v-if="wordcount" class="page-meta-item">{{ wordcount }} 字</span>
    <span v-if="readTime" class="page-meta-item">阅读 {{ readTime }} 分钟</span>
  </section>
</template>

<script setup>
import {computed} from 'vue'
import {useData, useRoute} from 'vitepress'
import {formatTimestamp} from '../utils/date.mjs'
import {categoryToLink, pathToCategory} from '../utils/category.mjs'

const {page} = useData()
const route = useRoute()

// 栏目取路径第一段，例如 /技术博客/xxx → 技术博客
const category = computed(() => pathToCategory(route.path))
const categoryLink = computed(() => categoryToLink(category.value))
const updated = computed(() => formatTimestamp(page.value.lastUpdated))

const readingTime = computed(() => page.value.readingTime || {wordLabel: 0, minutes: 0})
const wordcount = computed(() => readingTime.value.wordLabel)
const readTime = computed(() => readingTime.value.minutes)
</script>

<style>
.page-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  margin: var(--blog-space-3, 12px) 0 14px;
  font-size: 12.5px;
  line-height: 1.6;
  font-variant-numeric: tabular-nums;
  color: var(--vp-c-text-2);
}

.page-meta-category {
  display: inline-flex;
  align-items: center;
  height: 24px;
  padding: 0 10px;
  border-radius: var(--blog-radius-pill, 999px);
  background-color: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.2px;
  text-decoration: none;
  transition: background-color var(--blog-duration-fast, 150ms) var(--blog-ease, ease),
    color var(--blog-duration-fast, 150ms) var(--blog-ease, ease);
}

/* .vp-doc a:hover 的特异性高于单类名，这里用嵌套选择器覆盖 */
.vp-doc .page-meta .page-meta-category {
  color: var(--vp-c-brand-1);
  font-weight: 600;
  text-decoration: none;
}

.page-meta-category:hover {
  background-color: var(--vp-c-brand-1);
}

.vp-doc .page-meta .page-meta-category:hover {
  color: var(--vp-c-white);
  text-decoration: none;
}

.page-meta-item {
  display: inline-flex;
  align-items: center;
  white-space: nowrap;
}

.page-meta-item + .page-meta-item::before {
  content: "";
  width: 3px;
  height: 3px;
  margin-right: 6px;
  border-radius: 50%;
  background-color: currentColor;
  opacity: 0.45;
}

.page-meta time {
  margin-left: 2px;
}

@media (max-width: 639px) {
  .page-meta {
    font-size: 12px;
    gap: 6px 8px;
    margin-bottom: 12px;
  }
}
</style>
