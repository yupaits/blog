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
  margin: 0 0 14px;
  font-size: var(--blog-fs-md);
  line-height: var(--blog-lh-base);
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
  font-size: var(--blog-fs-sm);
  letter-spacing: var(--blog-ls-wide);
  transition: background-color var(--blog-duration-fast, 150ms) var(--blog-ease, ease),
    color var(--blog-duration-fast, 150ms) var(--blog-ease, ease);
}

/* #doc-before 可能不在 .vp-doc 内，用 .page-meta 祖先提高特异性即可 */
.page-meta .page-meta-category {
  color: var(--vp-c-brand-1);
  font-weight: var(--blog-fw-semibold);
  text-decoration: none;
}

.page-meta .page-meta-category:hover {
  background-color: var(--vp-c-brand-1);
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

/* 宽屏放右侧大纲区顶部：紧凑卡片，正文列布局不变 */
.page-meta.page-meta-aside {
  display: grid;
  grid-template-columns: max-content max-content;
  justify-content: start;
  align-items: center;
  gap: 8px 0;
  margin: 0 0 20px;
  padding: 12px 14px;
  border: 1px solid var(--vp-c-divider);
  border-radius: var(--blog-radius-card, 12px);
  background-color: var(--vp-c-bg-soft);
  font-size: var(--blog-fs-xs);
}

.page-meta.page-meta-aside .page-meta-category {
  grid-column: 1 / -1;
  justify-self: start;
  height: 22px;
  padding: 0 8px;
  font-size: var(--blog-fs-xs);
}

.page-meta.page-meta-aside .page-meta-item {
  min-width: 0;
}

.page-meta.page-meta-aside .page-meta-item:first-of-type {
  grid-column: 1 / -1;
}

.page-meta.page-meta-aside .page-meta-item + .page-meta-item::before {
  display: none;
}

/* 字数与阅读时长挨紧，仅在这两项之间保留圆点 */
.page-meta.page-meta-aside .page-meta-item:last-of-type::before {
  content: "";
  display: inline-block;
  width: 3px;
  height: 3px;
  margin: 0 5px;
  border-radius: 50%;
  background-color: currentColor;
  opacity: 0.45;
  vertical-align: middle;
}

@media (min-width: 1280px) {
  .page-meta-inline {
    display: none;
  }
}

@media (max-width: 1279px) {
  .page-meta.page-meta-aside {
    display: none;
  }
}

@media (max-width: 639px) {
  .page-meta {
    font-size: var(--blog-fs-sm);
    gap: 6px 8px;
    margin-bottom: 12px;
  }
}
</style>
