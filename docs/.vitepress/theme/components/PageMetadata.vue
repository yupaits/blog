<template>
  <section class="page-meta"
           :class="{
             'page-meta-no-category': !category,
             'page-meta-no-dates': !published && !updated,
             'page-meta-published-only': published && !updated
           }"
           aria-label="文章信息">
    <a v-if="category" class="page-meta-category" :href="categoryLink">{{ category }}</a>
    <div v-if="published || updated" class="page-meta-dates">
      <span v-if="published" class="page-meta-item">
        发表于 <time :datetime="published">{{ published }}</time>
      </span>
      <span v-if="updated" class="page-meta-item">
        更新于 <time :datetime="updated">{{ updated }}</time>
      </span>
    </div>
    <div v-if="wordcount || readTime" class="page-meta-reading">
      <span v-if="wordcount" class="page-meta-item">{{ wordcount }} 字</span>
      <span v-if="readTime" class="page-meta-item">阅读 {{ readTime }} 分钟</span>
    </div>
  </section>
</template>

<script setup>
import {computed} from 'vue'
import {useData, useRoute} from 'vitepress'
import {formatTimestamp} from '../utils/date.mjs'
import {categoryToLink, pathToCategory} from '../utils/category.mjs'

const {page} = useData()
const route = useRoute()

const category = computed(() => pathToCategory(route.path))
const categoryLink = computed(() => categoryToLink(category.value))
const published = computed(() => {
  const raw = page.value.publishedAt || (page.value.frontmatter?.date ? new Date(page.value.frontmatter.date).getTime() : 0)
  return formatTimestamp(raw)
})
const updated = computed(() => {
  const value = formatTimestamp(page.value.lastUpdated)
  return value && value !== published.value ? value : ''
})

const readingTime = computed(() => page.value.readingTime || {wordLabel: 0, minutes: 0})
const wordcount = computed(() => readingTime.value.wordLabel)
const readTime = computed(() => readingTime.value.minutes)
</script>

<style>
.page-meta {
  display: grid;
  grid-template-columns: minmax(0, max-content) minmax(0, 1fr);
  grid-template-areas:
    "category reading"
    "dates dates";
  align-items: center;
  column-gap: 10px;
  row-gap: 4px;
  margin: 0 0 14px;
  font-size: var(--blog-fs-md);
  line-height: var(--blog-lh-base);
  font-variant-numeric: tabular-nums;
  color: var(--vp-c-text-2);
}

.page-meta-no-category {
  grid-template-columns: minmax(0, 1fr);
  grid-template-areas:
    "reading"
    "dates";
}

.page-meta-no-dates {
  grid-template-areas: "category reading";
}

.page-meta-no-category.page-meta-no-dates {
  grid-template-areas: "reading";
}

.page-meta-dates,
.page-meta-reading {
  display: flex;
  min-width: 0;
}

.page-meta-dates {
  grid-area: dates;
  flex-direction: column;
  align-items: flex-start;
  row-gap: 4px;
}

.page-meta-reading {
  grid-area: reading;
  flex-wrap: wrap;
  align-items: center;
  row-gap: 6px;
  column-gap: 0;
}

.page-meta-dates .page-meta-item + .page-meta-item::before {
  display: none;
}

.page-meta-category {
  grid-area: category;
  display: inline-flex;
  align-items: center;
  min-width: 0;
  height: 24px;
  padding: 0 10px;
  border-radius: var(--blog-radius-pill, 999px);
  background-color: var(--blog-color-accent-soft);
  font-size: var(--blog-fs-sm);
  letter-spacing: var(--blog-ls-wide);
  transition: background-color var(--blog-duration-fast, 150ms) var(--blog-ease, ease),
    color var(--blog-duration-fast, 150ms) var(--blog-ease, ease);
}

.page-meta .page-meta-category {
  color: var(--blog-color-link);
  font-weight: var(--blog-fw-semibold);
  text-decoration: none;
}

.page-meta .page-meta-category:hover {
  background-color: var(--blog-color-link);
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
  margin: 0 6px;
  border-radius: 50%;
  background-color: currentColor;
  opacity: 0.45;
}

.page-meta time {
  margin-left: 4px;
}

.page-meta.page-meta-aside {
  grid-template-columns: minmax(0, 1fr);
  grid-template-areas:
    "category"
    "dates"
    "reading";
  justify-content: start;
  align-items: center;
  row-gap: 6px;
  column-gap: 10px;
  margin: 0 0 20px;
  padding: 12px 14px;
  border: 1px solid var(--vp-c-divider);
  border-radius: var(--blog-radius-card, 12px);
  background-color: var(--vp-c-bg-soft);
  font-size: var(--blog-fs-xs);
}

.page-meta.page-meta-aside.page-meta-no-category {
  grid-template-areas:
    "dates"
    "reading";
}

.page-meta.page-meta-aside.page-meta-no-dates {
  grid-template-areas:
    "category"
    "reading";
}

.page-meta.page-meta-aside.page-meta-no-category.page-meta-no-dates {
  grid-template-areas: "reading";
}

.page-meta.page-meta-aside .page-meta-category {
  justify-self: start;
  height: 22px;
  padding: 0 8px;
  font-size: var(--blog-fs-xs);
}

.page-meta.page-meta-aside .page-meta-item {
  min-width: 0;
}

.page-meta.page-meta-aside .page-meta-dates .page-meta-item {
  flex: none;
}

.page-meta.page-meta-aside .page-meta-dates time {
  margin-left: 4px;
}

.page-meta.page-meta-aside .page-meta-item + .page-meta-item::before {
  display: none;
}

.page-meta.page-meta-aside .page-meta-item:not(:first-of-type):last-of-type::before {
  content: "";
  display: inline-block;
  width: 3px;
  height: 3px;
  margin: 0 6px;
  border-radius: 50%;
  background-color: currentColor;
  opacity: 0.45;
  vertical-align: middle;
}

.page-meta.page-meta-aside .page-meta-dates .page-meta-item + .page-meta-item::before {
  display: none;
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

  .page-meta-dates {
    flex-direction: row;
    flex-wrap: nowrap;
    align-items: center;
    row-gap: 0;
  }

  .page-meta-dates .page-meta-item {
    flex: none;
  }

  .page-meta-dates .page-meta-item + .page-meta-item::before {
    display: inline-block;
    margin: 0 6px;
  }

  .page-meta-published-only {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    column-gap: 0;
    row-gap: 4px;
  }

  .page-meta-published-only .page-meta-dates {
    display: contents;
  }

  .page-meta-published-only .page-meta-category,
  .page-meta-published-only .page-meta-reading,
  .page-meta-published-only .page-meta-dates .page-meta-item {
    flex: none;
  }

  .page-meta-published-only .page-meta-dates .page-meta-item {
    order: 1;
    margin-left: 10px;
  }

  .page-meta-no-category.page-meta-published-only .page-meta-dates .page-meta-item {
    margin-left: 0;
  }

  .page-meta-published-only .page-meta-reading {
    order: 2;
  }

  .page-meta-published-only .page-meta-dates .page-meta-item::after {
    content: "";
    display: inline-block;
    width: 3px;
    height: 3px;
    margin: 0 6px;
    border-radius: 50%;
    background-color: currentColor;
    opacity: 0.45;
    vertical-align: middle;
  }
}

@media (max-width: 639px) {
  .page-meta {
    font-size: var(--blog-fs-sm);
    column-gap: 8px;
    row-gap: 3px;
    margin-bottom: 12px;
  }

  .page-meta-published-only {
    column-gap: 0;
  }

  .page-meta-dates,
  .page-meta-reading {
    column-gap: 0;
  }

  .page-meta-reading {
    flex-wrap: nowrap;
  }

  .page-meta-reading .page-meta-item {
    flex: none;
  }

}

@media (max-width: 360px) {
  .page-meta-category {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
</style>
