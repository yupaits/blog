<template>
  <section class="home-block">
    <h2 class="home-title">
      <span>站点概览</span>
      <small>Just do &amp; record · 点击栏目可筛选下方时间轴</small>
    </h2>
    <div class="overview">
      <div class="overview-stats home-card">
        <div v-for="item in items" :key="item.label" class="stat-item" :class="{'stat-item-date': item.isDate}">
          <span class="stat-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"
                 stroke-linecap="round" stroke-linejoin="round">
              <path v-for="d in item.icon" :key="d" :d="d"/>
            </svg>
          </span>
          <span class="stat-label">{{ item.label }}</span>
          <strong class="stat-value">
            {{ item.value }}<span v-if="item.unit" class="stat-unit">{{ item.unit }}</span>
          </strong>
        </div>
      </div>
      <div class="overview-cats home-card">
        <div class="cats-head">
          <span class="cats-title">栏目分布</span>
          <span class="cats-hint">共 {{ totalPosts }} 篇</span>
        </div>
        <div class="cat-pills">
          <button v-for="cat in categories" :key="cat.name" type="button" class="cat-pill"
                  :class="{active: activeCategory === cat.name}"
                  :aria-pressed="activeCategory === cat.name"
                  :title="`筛选「${cat.name}」的文章`"
                  @click="$emit('filter', cat.name)">
            <span class="cat-name">{{ cat.name }}</span>
            <span class="cat-count">{{ cat.count }}</span>
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import {computed} from 'vue'
import {formatCnDate} from '../utils/date.mjs'

const {stats, categories = [], activeCategory = ''} = defineProps(['stats', 'categories', 'activeCategory'])
defineEmits(['filter'])

const totalPosts = computed(() => categories.reduce((sum, cat) => sum + cat.count, 0) || stats.posts)

const items = computed(() => [
    {
        value: stats.posts,
        unit: '篇',
        label: '文章总数',
        icon: ['M6 3h8l4 4v14H6z', 'M14 3v4h4', 'M9 12h6', 'M9 16h6']
    },
    {
        value: (stats.words / 10000).toFixed(1),
        unit: '万字',
        label: '累计字数',
        icon: ['M4 6h16', 'M4 12h10', 'M4 18h7', 'M17 13l3 3-4 4-3 1 1-3z']
    },
    {
        value: stats.years,
        unit: '年',
        label: '写作年份',
        icon: ['M4 6h16v14H4z', 'M8 3v4', 'M16 3v4', 'M4 10h16', 'M8 14h2', 'M14 14h2']
    },
    {
        value: formatCnDate(stats.updated) || '—',
        label: '最近更新',
        isDate: true,
        icon: ['M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16', 'M12 8v4l3 2']
    }
])
</script>

<style scoped>
.overview {
  display: grid;
  grid-template-columns: var(--home-split-columns, repeat(2, minmax(0, 1fr)));
  gap: var(--home-split-gap, var(--blog-space-3, 12px));
  align-items: stretch;
}

.overview-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  padding: 0;
}

.stat-item {
  position: relative;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  grid-template-areas:
    "icon label"
    "value value";
  align-content: center;
  align-items: center;
  column-gap: 6px;
  row-gap: 4px;
  min-height: 72px;
  padding: var(--blog-space-3, 12px) var(--blog-space-3, 12px);
}

.stat-icon {
  grid-area: icon;
  display: inline-flex;
  align-items: center;
  color: var(--vp-c-text-3);
}

.stat-icon svg {
  width: 14px;
  height: 14px;
}

.stat-value {
  grid-area: value;
  display: flex;
  align-items: baseline;
  gap: 3px;
  font-size: var(--blog-fs-3xl);
  font-weight: var(--blog-fw-bold);
  line-height: var(--blog-lh-tight);
  letter-spacing: var(--blog-ls-tight);
  font-variant-numeric: tabular-nums;
  color: var(--vp-c-text-1);
}

.stat-unit {
  font-size: var(--blog-fs-xs);
  font-weight: var(--blog-fw-medium);
  line-height: var(--blog-lh-snug);
  letter-spacing: var(--blog-ls-normal);
  color: var(--vp-c-text-3);
}

.stat-item-date .stat-value {
  font-size: var(--blog-fs-lg);
  letter-spacing: var(--blog-ls-wide);
}

.stat-label {
  grid-area: label;
  font-size: var(--blog-fs-xs);
  line-height: var(--blog-lh-snug);
  letter-spacing: var(--blog-ls-wider);
  color: var(--vp-c-text-3);
}

.stat-item:not(:first-child)::before {
  content: "";
  position: absolute;
  left: 0;
  top: var(--blog-space-3, 12px);
  bottom: var(--blog-space-3, 12px);
  width: 1px;
  background-color: var(--vp-c-divider);
}

.overview-cats {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: var(--blog-space-2, 8px);
  padding: var(--blog-space-3, 12px);
}

.cats-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--blog-space-2, 8px);
}

.cats-title {
  font-size: var(--blog-fs-sm);
  font-weight: var(--blog-fw-semibold);
  letter-spacing: var(--blog-ls-wider);
  color: var(--vp-c-text-2);
}

.cats-hint {
  font-size: var(--blog-fs-xs);
  color: var(--vp-c-text-3);
}

.cat-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.cat-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 28px;
  padding: 4px 10px;
  border: 1px solid var(--vp-c-divider);
  border-radius: var(--blog-radius-pill, 999px);
  background-color: var(--vp-c-bg);
  font-size: var(--blog-fs-sm);
  line-height: var(--blog-lh-snug);
  color: var(--vp-c-text-2);
  cursor: pointer;
  transition: background-color var(--blog-duration-fast, 150ms) var(--blog-ease, ease),
    border-color var(--blog-duration-fast, 150ms) var(--blog-ease, ease),
    color var(--blog-duration-fast, 150ms) var(--blog-ease, ease);
}

.cat-pill:hover {
  border-color: var(--blog-color-accent-strong);
  color: var(--blog-color-link);
}

.cat-pill.active {
  border-color: var(--blog-color-link);
  background-color: var(--blog-color-accent-soft);
  color: var(--blog-color-link);
  font-weight: var(--blog-fw-semibold);
}

.cat-pill:focus-visible {
  outline-offset: 1px;
}

.cat-name {
  max-width: 7.5em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cat-count {
  font-size: var(--blog-fs-xs);
  font-weight: var(--blog-fw-regular);
  font-variant-numeric: tabular-nums;
  color: var(--vp-c-text-3);
}

.cat-pill:hover .cat-count {
  color: var(--vp-c-text-2);
}

.cat-pill.active .cat-count {
  color: var(--blog-color-link);
  opacity: 0.85;
}

@media (max-width: 639px), (min-width: 861px) and (max-width: 1009px) {
  .overview-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .stat-item:nth-child(odd)::before {
    display: none;
  }

  .stat-item:nth-child(n+3)::after {
    content: "";
    position: absolute;
    top: 0;
    left: var(--blog-space-3, 12px);
    right: var(--blog-space-3, 12px);
    height: 1px;
    background-color: var(--vp-c-divider);
  }
}

@media (max-width: 639px) {
  .overview-stats {
    padding: 0;
  }

  .stat-item {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas:
      "label"
      "value";
    row-gap: 4px;
    min-height: 66px;
    padding: var(--blog-space-3, 12px);
  }

  .stat-icon {
    display: none;
  }

  .stat-value {
    font-size: var(--blog-fs-2xl);
  }

  .stat-item-date .stat-value {
    font-size: var(--blog-fs-base);
  }

  .overview-cats {
    padding: var(--blog-space-3, 12px);
  }

  .cat-pill {
    min-height: 30px;
    padding: 4px 11px;
    font-size: var(--blog-fs-md);
  }
}
</style>
