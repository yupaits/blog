<template>
  <section id="home-timeline" class="home-block">
    <h2 class="home-title">
      <span>写作时间轴 <small>按发表时间聚合 · 共 {{ allTotal }} 篇</small></span>
      <button type="button" class="toggle-all" @click="toggleAll">
        {{ allExpanded ? '全部收起' : '全部展开' }}
      </button>
    </h2>
    <div v-if="activeCategory" class="timeline-filter">
      <span>正在查看栏目 <strong>{{ activeCategory }}</strong> 的文章</span>
      <button type="button" @click="$emit('clear')">清除筛选</button>
    </div>
    <div class="heatmap-layout">
      <div v-if="heatmapWeeks.length" class="heatmap home-card">
        <div class="heatmap-head">
          <div class="heatmap-title">
            写作热力图
            <small>{{ heatmapRangeLabel }} · {{ heatmapTotal }} 篇</small>
          </div>
          <div class="heatmap-legend" aria-hidden="true">
            <span>少</span>
            <i v-for="level in 5" :key="level" class="heatmap-cell" :class="`heatmap-cell--${level - 1}`"/>
            <span>多</span>
          </div>
        </div>
        <div class="heatmap-scroll">
          <div class="heatmap-grid" :style="{'--heatmap-weeks': heatmapWeeks.length}">
            <div class="heatmap-months" aria-hidden="true">
              <span v-for="month in heatmapMonths" :key="month.key" class="heatmap-month" :style="monthStyle(month)">{{ month.label }}</span>
            </div>
            <div class="heatmap-weekdays" aria-hidden="true">
              <span v-for="label in weekdayLabels" :key="label">{{ label }}</span>
            </div>
            <div class="heatmap-days" role="group" aria-label="写作热力图">
              <button
                v-for="day in heatmapDays"
                :key="day.key"
                type="button"
                class="heatmap-cell"
                :class="[`heatmap-cell--${day.level}`, {'is-selected': dayFilter === day.key, 'is-outside': day.outside, 'is-empty': !day.count}]"
                :title="day.title"
                :aria-label="day.title"
                :aria-disabled="day.outside || !day.count"
                :aria-pressed="dayFilter === day.key"
                :tabindex="day.outside || !day.count ? -1 : 0"
                @click="toggleDay(day)"
              />
            </div>
          </div>
        </div>
        <button v-if="dayFilter" type="button" class="heatmap-clear" @click="dayFilter = ''">
          清除日期筛选：{{ dayFilter }}
        </button>
      </div>
      <div class="heatmap-side">
        <label class="timeline-search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5"/>
            <path d="M16 16l4 4"/>
          </svg>
          <input v-model="keyword" type="search" placeholder="搜索文章标题" aria-label="搜索文章标题"/>
          <button v-if="keyword" type="button" class="search-clear" aria-label="清空搜索" @click="keyword = ''">×</button>
        </label>
        <div class="year-filter home-card">
          <div class="year-filter-title">年份筛选</div>
          <div class="year-chips" role="group" aria-label="按年份筛选">
            <button type="button" class="chip" :class="{active: !yearFilter}" @click="yearFilter = ''">全部</button>
            <button v-for="group in years" :key="group.year" type="button" class="chip"
                    :class="{active: yearFilter === String(group.year)}"
                    :aria-label="`${group.year} 年，${group.posts.length} 篇文章`"
                    @click="yearFilter = yearFilter === String(group.year) ? '' : String(group.year)">
              <span class="chip-year">{{ group.year }}</span>
              <span class="chip-count">{{ group.posts.length }}<span class="chip-unit">篇</span></span>
            </button>
          </div>
        </div>
      </div>
    </div>
    <p class="timeline-summary home-muted">
      <template v-if="isFiltering">
        筛选出 {{ total }} 篇
        <template v-if="total !== allTotal"> / 共 {{ allTotal }} 篇</template>
        <template v-if="dayFilter"> · {{ dayFilter }}</template>
      </template>
      <template v-else>按年份聚合，最近发表的排在前面</template>
    </p>
    <div v-if="displayYears.length" class="timeline">
      <div v-for="group in displayYears" :key="group.year" class="year-group home-card">
        <button type="button" class="year-head" :aria-expanded="expanded.has(group.year)"
                :aria-controls="`year-body-${group.year}`" @click="toggle(group.year)">
          <svg class="year-chevron" :class="{open: expanded.has(group.year)}" viewBox="0 0 24 24" fill="none"
               stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M9 6l6 6-6 6"/>
          </svg>
          <span class="year-label">{{ group.year }}</span>
          <span class="home-count year-count">{{ group.posts.length }}<span class="home-count-unit">篇</span></span>
        </button>
        <Transition name="year-body">
          <div v-if="expanded.has(group.year)" :id="`year-body-${group.year}`" class="year-body">
            <ul class="post-list">
              <li v-for="post in group.posts" :key="post[1]" class="post-row">
                <span class="post-date">{{ formatDay(post[2]) }}</span>
                <a class="home-link post-title" :href="post[1]" :title="titleOf(post)">
                  <span v-for="(part, index) in highlight(titleOf(post))" :key="index"
                        :class="{'post-hit': part.hit}">{{ part.text }}</span>
                </a>
                <span v-if="categoryName(post[3])" class="post-cat">{{ categoryName(post[3]) }}</span>
              </li>
            </ul>
          </div>
        </Transition>
      </div>
    </div>
    <p v-else class="timeline-empty">没有匹配的文章，试试换个关键词或清除筛选条件。</p>
  </section>
</template>

<script setup>
import {computed, onMounted, ref, watch} from 'vue'
import {
  dateKeyToDayNumber,
  dayNumberToDateKey,
  endOfWeek,
  formatCnDate,
  formatTimestamp,
  startOfWeek
} from '../utils/date.mjs'
import {pathSegments} from '../utils/category.mjs'
import {safeDecode} from '../utils/safeDecode.mjs'

const props = defineProps({
    years: {type: Array, required: true},
    categories: {type: Array, default: () => []},
    activeCategory: {type: String, default: ''}
})
defineEmits(['clear'])

const keyword = ref('')
const yearFilter = ref('')
const dayFilter = ref('')
const expanded = ref(new Set(props.years.slice(0, 2).map(group => group.year)))
const weekdayLabels = ['日', '一', '二', '三', '四', '五', '六']
const todayKey = ref('')

onMounted(() => {
  todayKey.value = formatTimestamp(Date.now(), 'YYYY-MM-DD')
})

const categoryName = (index) => props.categories[index]?.name ?? ''

const titleOf = (post) => post[0] || safeDecode(pathSegments(post[1]).pop() ?? '')

const query = computed(() => keyword.value.trim().toLowerCase())

const baseYears = computed(() => {
    const q = query.value
    return props.years
        .map(group => ({
            year: group.year,
            posts: group.posts.filter(post => {
                if (props.activeCategory && categoryName(post[3]) !== props.activeCategory) return false
                return !q || titleOf(post).toLowerCase().includes(q)
            })
        }))
        .filter(group => group.posts.length)
})

const scopedYears = computed(() => yearFilter.value
    ? baseYears.value.filter(group => String(group.year) === yearFilter.value)
    : baseYears.value)

const displayYears = computed(() => {
    if (!dayFilter.value) return scopedYears.value
    return scopedYears.value
        .map(group => ({
            year: group.year,
            posts: group.posts.filter(post => formatCnDate(post[2], 'YYYY-MM-DD') === dayFilter.value)
        }))
        .filter(group => group.posts.length)
})

const allTotal = computed(() => props.years.reduce((sum, group) => sum + group.posts.length, 0))
const total = computed(() => displayYears.value.reduce((sum, group) => sum + group.posts.length, 0))
const isFiltering = computed(() => Boolean(query.value) || Boolean(props.activeCategory)
    || Boolean(yearFilter.value) || Boolean(dayFilter.value))

const heatmapLevel = (count) => {
    if (!count) return 0
    if (count === 1) return 1
    if (count <= 3) return 2
    if (count <= 6) return 3
    return 4
}

const dayLabel = (key, count, titles) => {
    const [year, month, day] = key.split('-').map(Number)
    const readable = `${year}年${month}月${day}日`
    if (!count) return `${readable}：没有文章`
    const preview = titles.slice(0, 3).join('、')
    const more = titles.length > 3 ? ' 等' : ''
    return `${readable}：${count} 篇文章（${preview}${more}）`
}

const heatmapDays = computed(() => {
    if (!todayKey.value) return []

    const counts = new Map()
    const titlesByDay = new Map()
    for (const group of scopedYears.value) {
        for (const post of group.posts) {
            const key = formatCnDate(post[2], 'YYYY-MM-DD')
            if (!key) continue
            counts.set(key, (counts.get(key) ?? 0) + 1)
            const titles = titlesByDay.get(key) ?? []
            titles.push(titleOf(post))
            titlesByDay.set(key, titles)
        }
    }

    const dayNumbers = [...counts.keys()].map(dateKeyToDayNumber)
    if (!dayNumbers.length) return []

    const endDay = yearFilter.value
        ? dateKeyToDayNumber(`${yearFilter.value}-12-31`)
        : dateKeyToDayNumber(todayKey.value)
    const startDay = yearFilter.value
        ? dateKeyToDayNumber(`${yearFilter.value}-01-01`)
        : endDay - 364
    const firstDay = startOfWeek(startDay)
    const lastDay = endOfWeek(endDay)
    const days = []

    for (let dayNumber = firstDay; dayNumber <= lastDay; dayNumber += 1) {
        const key = dayNumberToDateKey(dayNumber)
        const outside = dayNumber < startDay || dayNumber > endDay
        const count = outside ? 0 : (counts.get(key) ?? 0)
        const titles = outside ? [] : (titlesByDay.get(key) ?? [])
        days.push({
            key,
            count,
            level: heatmapLevel(count),
            outside,
            title: dayLabel(key, count, titles)
        })
    }
    return days
})

const heatmapWeeks = computed(() => {
    const weeks = []
    for (let index = 0; index < heatmapDays.value.length; index += 7) {
        weeks.push(heatmapDays.value.slice(index, index + 7))
    }
    return weeks
})

const heatmapMonths = computed(() => {
    const months = []
    let lastMonth = ''
    heatmapWeeks.value.forEach((week, index) => {
        const month = Number(week[3].key.slice(5, 7))
        if (month === lastMonth) return
        months.push({key: week[3].key.slice(0, 7), label: `${month}月`, startWeek: index})
        lastMonth = month
    })
    return months.map((month, index) => ({
        ...month,
        span: index + 1 < months.length
            ? months[index + 1].startWeek - month.startWeek
            : heatmapWeeks.value.length - month.startWeek
    }))
})

const heatmapTotal = computed(() => heatmapDays.value.reduce((sum, day) => sum + day.count, 0))

const heatmapRangeLabel = computed(() => {
    const inRange = heatmapDays.value.filter(day => !day.outside)
    if (!inRange.length) return ''
    const first = inRange[0].key.split('-').join('.')
    const last = inRange[inRange.length - 1].key.split('-').join('.')
    return `${first} - ${last}`
})

const monthStyle = (month) => ({gridColumn: `${month.startWeek + 1} / span ${month.span}`})

const toggleDay = (day) => {
    if (day.outside || !day.count) return
    dayFilter.value = dayFilter.value === day.key ? '' : day.key
}
const allExpanded = computed(() => displayYears.value.length > 0
    && displayYears.value.every(group => expanded.value.has(group.year)))

let expandedBeforeFilter = null
watch([query, () => props.activeCategory, yearFilter], () => {
    dayFilter.value = ''
    if (!isFiltering.value) {
        if (expandedBeforeFilter) {
            expanded.value = expandedBeforeFilter
            expandedBeforeFilter = null
        }
        return
    }
    if (!expandedBeforeFilter) expandedBeforeFilter = new Set(expanded.value)
    const next = new Set(expanded.value)
    displayYears.value.forEach(group => next.add(group.year))
    expanded.value = next
})

watch(dayFilter, () => {
    if (!dayFilter.value) return
    const next = new Set(expanded.value)
    displayYears.value.forEach(group => next.add(group.year))
    expanded.value = next
})

const toggle = (year) => {
    const next = new Set(expanded.value)
    if (next.has(year)) next.delete(year)
    else next.add(year)
    expanded.value = next
}

const toggleAll = () => {
    if (allExpanded.value) {
        expanded.value = new Set()
        return
    }
    expanded.value = new Set(displayYears.value.map(group => group.year))
}

const highlight = (title) => {
    const q = keyword.value.trim()
    if (!q) return [{text: title}]
    const lowerTitle = title.toLowerCase()
    const lowerQuery = q.toLowerCase()
    const parts = []
    let index = 0
    while (index < title.length) {
        const hit = lowerTitle.indexOf(lowerQuery, index)
        if (hit < 0) break
        if (hit > index) parts.push({text: title.slice(index, hit)})
        parts.push({text: title.slice(hit, hit + q.length), hit: true})
        index = hit + q.length
    }
    if (!parts.length) return [{text: title}]
    if (index < title.length) parts.push({text: title.slice(index)})
    return parts
}

const formatDay = (seconds) => formatCnDate(seconds, 'M/DD')
</script>

<style scoped>
.toggle-all {
  min-height: 28px;
  padding: 0 12px;
  border: 1px solid var(--vp-c-divider);
  border-radius: var(--blog-radius-pill, 999px);
  background-color: var(--vp-c-bg-soft);
  font-size: var(--blog-fs-sm);
  font-weight: var(--blog-fw-regular);
  letter-spacing: var(--blog-ls-normal);
  color: var(--vp-c-text-2);
  cursor: pointer;
  transition: border-color var(--blog-duration-fast, 150ms) var(--blog-ease, ease),
    color var(--blog-duration-fast, 150ms) var(--blog-ease, ease),
    background-color var(--blog-duration-fast, 150ms) var(--blog-ease, ease);
}

.toggle-all:hover {
  border-color: var(--blog-color-link);
  background-color: var(--blog-color-accent-soft);
  color: var(--blog-color-link);
}

.timeline-search {
  display: flex;
  align-items: center;
  gap: var(--blog-space-2, 8px);
  flex: 0 1 240px;
  height: 34px;
  padding: 0 12px;
  border: 1px solid var(--vp-c-divider);
  border-radius: var(--blog-radius-pill, 999px);
  background-color: var(--vp-c-bg-soft);
  color: var(--vp-c-text-3);
  transition: border-color var(--blog-duration-fast, 150ms) var(--blog-ease, ease);
}

.timeline-search svg {
  flex: none;
  width: 15px;
  height: 15px;
}

.timeline-search input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  font-size: var(--blog-fs-md);
  line-height: var(--blog-lh-snug);
  color: var(--vp-c-text-1);
}

.timeline-search input::placeholder {
  color: var(--vp-c-text-3);
}

.timeline-search input::-webkit-search-cancel-button {
  display: none;
}

.search-clear {
  flex: none;
  width: 20px;
  height: 20px;
  border: none;
  border-radius: 50%;
  background-color: var(--vp-c-bg-elv);
  color: var(--vp-c-text-2);
  font-size: var(--blog-fs-md);
  line-height: 1;
  cursor: pointer;
  transition: color var(--blog-duration-fast, 150ms) var(--blog-ease, ease),
    background-color var(--blog-duration-fast, 150ms) var(--blog-ease, ease);
}

.search-clear:hover {
  background-color: var(--blog-color-accent-soft);
  color: var(--blog-color-link);
}

.year-chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--blog-space-2, 8px);
}

.timeline-filter {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--blog-space-2, 8px);
  margin-bottom: var(--blog-space-3, 12px);
  padding: 10px 14px;
  border-left: 3px solid var(--blog-color-accent-border);
  border-radius: var(--blog-radius, 8px);
  background-color: var(--blog-color-accent-soft);
  font-size: var(--blog-fs-md);
  line-height: var(--blog-lh-base);
  color: var(--vp-c-text-2);
}

.timeline-filter strong {
  color: var(--blog-color-link);
}

.timeline-filter button {
  border: none;
  background: transparent;
  font-size: var(--blog-fs-sm);
  color: var(--blog-color-link);
  text-decoration: underline;
  cursor: pointer;
}

.timeline-summary {
  margin: 0 0 var(--blog-space-2, 8px);
}

.heatmap-layout {
  display: grid;
  grid-template-columns: max-content 280px;
  align-items: stretch;
  gap: var(--blog-space-3, 12px);
  margin-bottom: var(--blog-space-4, 16px);
}

.heatmap-side {
  display: flex;
  flex-direction: column;
  gap: var(--blog-space-3, 12px);
  min-width: 0;
}

.heatmap-side .timeline-search {
  flex: none;
  width: 100%;
}

.year-filter {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--blog-space-2, 8px);
  min-height: 0;
  min-width: 0;
  padding: var(--blog-space-3, 12px);
}

.year-filter-title {
  font-size: var(--blog-fs-sm);
  font-weight: var(--blog-fw-semibold);
  line-height: var(--blog-lh-snug);
  color: var(--vp-c-text-3);
}

.year-filter .year-chips {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-content: start;
  flex: 1;
  gap: 6px;
  min-height: 0;
  padding-right: 2px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--blog-scroll-thumb) transparent;
}

.year-filter .year-chips::-webkit-scrollbar {
  width: 6px;
}

.year-filter .year-chips::-webkit-scrollbar-thumb {
  border-radius: var(--blog-radius-pill, 999px);
  background-color: var(--blog-scroll-thumb);
}

.year-filter .year-chips .chip {
  box-sizing: border-box;
  justify-content: center;
  width: 100%;
  gap: 4px;
  padding: 0 6px;
}

.year-filter .chip-count {
  margin-left: 0;
  padding-left: 4px;
}

.heatmap {
  --heatmap-cell: 12px;
  --heatmap-gap: 3px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 14px;
  width: max-content;
  min-width: 856px;
  max-width: 100%;
  padding: var(--blog-space-4, 16px);
}

.heatmap-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--blog-space-2, 8px);
  padding-bottom: var(--blog-space-2, 8px);
  border-bottom: 1px solid var(--vp-c-divider);
}

.heatmap-title {
  font-size: var(--blog-fs-xl);
  font-weight: var(--blog-fw-bold);
  line-height: var(--blog-lh-snug);
  color: var(--vp-c-text-1);
}

.heatmap-title small {
  margin-left: var(--blog-space-3, 12px);
  font-size: var(--blog-fs-sm);
  font-weight: var(--blog-fw-regular);
  color: var(--vp-c-text-3);
}

.heatmap-legend {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: var(--blog-fs-sm);
  color: var(--vp-c-text-3);
}

.heatmap-legend .heatmap-cell {
  cursor: default;
}

.heatmap-scroll {
  overflow-x: auto;
  padding: 4px 0 10px;
  scrollbar-width: thin;
  scrollbar-color: var(--blog-scroll-thumb) transparent;
}

.heatmap-scroll::-webkit-scrollbar {
  height: 6px;
}

.heatmap-scroll::-webkit-scrollbar-thumb {
  border-radius: var(--blog-radius-pill, 999px);
  background-color: var(--blog-scroll-thumb);
}

.heatmap-grid {
  display: grid;
  grid-template-columns: 16px max-content;
  column-gap: 6px;
  row-gap: 5px;
  min-width: max-content;
}

.heatmap-months {
  grid-column: 2;
  grid-row: 1;
  display: grid;
  grid-template-columns: repeat(var(--heatmap-weeks), var(--heatmap-cell));
  gap: var(--heatmap-gap);
  align-items: end;
  height: 16px;
  font-size: var(--blog-fs-sm);
  line-height: 16px;
  color: var(--vp-c-text-3);
}

.heatmap-month {
  white-space: nowrap;
}

.heatmap-weekdays {
  grid-column: 1;
  grid-row: 2;
  display: grid;
  grid-template-rows: repeat(7, var(--heatmap-cell));
  gap: var(--heatmap-gap);
  font-size: var(--blog-fs-xs);
  line-height: var(--heatmap-cell);
  text-align: center;
  color: var(--vp-c-text-3);
}

.heatmap-days {
  grid-column: 2;
  grid-row: 2;
  display: grid;
  grid-auto-flow: column;
  grid-template-rows: repeat(7, var(--heatmap-cell));
  grid-auto-columns: var(--heatmap-cell);
  gap: var(--heatmap-gap);
}

.heatmap-cell {
  display: block;
  box-sizing: border-box;
  width: var(--heatmap-cell);
  height: var(--heatmap-cell);
  padding: 0;
  border: 1px solid transparent;
  border-radius: 2px;
  background-color: var(--blog-heatmap-0, var(--vp-c-bg-elv));
  cursor: pointer;
  transition: transform var(--blog-duration-fast, 150ms) var(--blog-ease, ease),
    border-color var(--blog-duration-fast, 150ms) var(--blog-ease, ease),
    box-shadow var(--blog-duration-fast, 150ms) var(--blog-ease, ease);
}

.heatmap-cell--0 { background-color: var(--blog-heatmap-0, var(--vp-c-bg-elv)); }
.heatmap-cell--1 { background-color: var(--blog-heatmap-1, var(--blog-color-accent-soft)); }
.heatmap-cell--2 { background-color: var(--blog-heatmap-2, var(--blog-color-accent-border)); }
.heatmap-cell--3 { background-color: var(--blog-heatmap-3, var(--blog-color-accent)); }
.heatmap-cell--4 { background-color: var(--blog-heatmap-4, var(--blog-color-accent-strong)); }

.heatmap-cell.is-outside {
  opacity: 0.35;
  cursor: default;
}

.heatmap-cell.is-empty {
  cursor: default;
}

.heatmap-cell:not([aria-disabled='true']):hover {
  transform: scale(1.16);
  border-color: var(--blog-color-link);
}

.heatmap-cell.is-selected {
  border-color: var(--blog-color-link);
  box-shadow: 0 0 0 2px var(--blog-color-accent-soft);
}

.heatmap-cell:focus-visible {
  outline: 2px solid var(--blog-color-focus);
  outline-offset: 1px;
}

.heatmap-clear {
  margin-top: var(--blog-space-2, 8px);
  padding: 0;
  border: none;
  background: transparent;
  font-size: var(--blog-fs-sm);
  color: var(--blog-color-link);
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}

.timeline {
  display: grid;
  grid-template-columns: var(--home-split-columns, minmax(0, 1fr));
  align-items: start;
  gap: var(--blog-space-2, 8px) var(--home-split-gap, var(--blog-space-3, 12px));
}

.year-group {
  padding: 0 var(--blog-space-3, 12px);
}

.year-head {
  display: flex;
  align-items: center;
  gap: var(--blog-space-2, 8px);
  width: 100%;
  min-height: 40px;
  padding: 9px 0;
  border: none;
  background: transparent;
  font: inherit;
  text-align: left;
  color: inherit;
  cursor: pointer;
  user-select: none;
}

.year-head:focus-visible {
  outline-offset: -2px;
}

.year-chevron {
  flex: none;
  width: 16px;
  height: 16px;
  color: var(--vp-c-text-3);
  transition: transform var(--blog-duration-fast, 150ms) var(--blog-ease, ease),
    color var(--blog-duration-fast, 150ms) var(--blog-ease, ease);
}

.year-chevron.open {
  transform: rotate(90deg);
  color: var(--blog-color-link);
}

.year-head:hover .year-chevron,
.year-head:hover .year-label {
  color: var(--blog-color-accent-strong);
}

.year-label {
  min-width: 44px;
  font-size: var(--blog-fs-xl);
  font-weight: var(--blog-fw-bold);
  line-height: var(--blog-lh-snug);
  color: var(--blog-color-link);
  font-variant-numeric: tabular-nums;
  transition: color var(--blog-duration-fast, 150ms) var(--blog-ease, ease);
}

.year-count {
  margin-left: auto;
}

.year-head:hover .home-count {
  background-color: var(--vp-c-bg);
  color: var(--vp-c-text-1);
}

.year-body {
  padding-bottom: var(--blog-space-2, 8px);
}

.year-body-enter-active,
.year-body-leave-active {
  overflow: hidden;
  transition: opacity var(--blog-duration-fast, 150ms) var(--blog-ease, ease),
    transform var(--blog-duration-fast, 150ms) var(--blog-ease, ease);
}

.year-body-enter-from,
.year-body-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

.timeline-search:focus-within {
  border-color: var(--blog-color-accent-strong);
  box-shadow: 0 0 0 3px var(--blog-color-accent-soft);
}

.post-list {
  max-height: 236px;
  margin: 0;
  padding: 2px 0 0;
  list-style: none;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--blog-scroll-thumb) transparent;
}

.post-list::-webkit-scrollbar {
  width: 6px;
}

.post-list::-webkit-scrollbar-thumb {
  border-radius: var(--blog-radius-pill, 999px);
  background-color: var(--blog-scroll-thumb);
}

.post-row {
  display: flex;
  align-items: baseline;
  gap: var(--blog-space-2, 8px);
  min-height: 30px;
  margin: 0;
  padding: 4px var(--blog-space-2, 8px);
  border-radius: var(--blog-radius, 8px);
  font-size: var(--blog-fs-md);
  transition: background-color var(--blog-duration-fast, 150ms) var(--blog-ease, ease);
}

.post-row:hover {
  background-color: var(--vp-c-bg-elv);
}

.post-date {
  flex: none;
  width: 40px;
  font-size: var(--blog-fs-xs);
  line-height: var(--blog-lh-base);
  color: var(--vp-c-text-3);
  font-variant-numeric: tabular-nums;
  transition: color var(--blog-duration-fast, 150ms) var(--blog-ease, ease);
}

.post-row:hover .post-date {
  color: var(--vp-c-text-2);
}

.post-title {
  flex: 1 1 auto;
  min-width: 0;
  line-height: var(--blog-lh-base);
  overflow-wrap: anywhere;
}

.post-hit {
  color: var(--blog-color-link);
  font-weight: var(--blog-fw-semibold);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.post-cat {
  flex: none;
  max-width: 30%;
  margin-left: auto;
  padding: 0 8px;
  border-radius: var(--blog-radius-pill, 999px);
  background-color: var(--vp-c-bg-elv);
  font-size: var(--blog-fs-xs);
  line-height: 20px;
  color: var(--vp-c-text-3);
  overflow-wrap: anywhere;
  transition: color var(--blog-duration-fast, 150ms) var(--blog-ease, ease);
}

.post-row:hover .post-cat,
.post-row:focus-within .post-cat {
  color: var(--vp-c-text-2);
}

.timeline-empty {
  margin: 0;
  padding: var(--blog-space-6, 24px);
  border: 1px dashed var(--vp-c-divider);
  border-radius: var(--blog-radius-card, 12px);
  background-color: var(--vp-c-bg-soft);
  text-align: center;
  font-size: var(--blog-fs-md);
  color: var(--vp-c-text-2);
}

@media (max-width: 1150px) {
  .heatmap-layout {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 639px) {
  .heatmap {
    --heatmap-cell: 10px;
    --heatmap-gap: 2px;
    gap: var(--blog-space-2, 8px);
    min-width: 0;
    padding: 12px;
  }

  .heatmap-grid {
    grid-template-columns: 14px max-content;
    column-gap: 4px;
  }

  .heatmap-head {
    align-items: flex-start;
  }

  .heatmap-title {
    font-size: var(--blog-fs-lg);
  }

  .heatmap-title small {
    display: block;
    margin-left: 0;
    margin-top: 2px;
  }

  .heatmap-weekdays {
    font-size: 9px;
  }

  .heatmap-side .timeline-search {
    height: 38px;
  }

  .search-clear {
    width: 24px;
    height: 24px;
  }

  .toggle-all {
    min-height: 32px;
  }

  .year-group {
    padding: 0 var(--blog-space-3, 12px);
  }

  .year-head {
    min-height: 42px;
    padding: 8px 0;
  }

  .post-list {
    max-height: 240px;
  }

  .post-row {
    min-height: 38px;
    padding: 7px var(--blog-space-2, 8px);
    font-size: var(--blog-fs-md);
  }

  .post-date {
    width: 40px;
  }

  .post-cat {
    display: none;
  }
}
</style>
