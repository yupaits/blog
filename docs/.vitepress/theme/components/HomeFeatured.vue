<template>
  <section class="home-block">
    <h2 class="home-title">
      <span>精选文章 <small>精选共 {{ featured.length }} 篇 · 点击条目切换预览</small></span>
    </h2>
    <div class="featured-toolbar">
      <div class="featured-chips" role="group" aria-label="按栏目筛选精选文章">
        <button type="button" class="chip" :class="{active: !activeCategory}" @click="selectCategory('')">全部</button>
        <button v-for="cat in categories" :key="cat.name" type="button" class="chip"
                :class="{active: activeCategory === cat.name}"
                @click="selectCategory(cat.name)">
          {{ cat.name }}<span class="chip-count">{{ cat.count }}<span class="chip-unit">篇</span></span>
        </button>
      </div>
      <div class="featured-nav">
        <span class="home-muted nav-index" :title="indexHint">
          <template v-if="activeCategory">当前栏目 · </template>第 {{ current + 1 }} 篇 · 共 {{ flatList.length }} 篇
        </span>
        <button type="button" class="nav-btn" aria-label="上一篇" @click="step(-1)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M15 6l-6 6 6 6"/>
          </svg>
        </button>
        <button type="button" class="nav-btn" aria-label="下一篇" @click="step(1)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 6l6 6-6 6"/>
          </svg>
        </button>
      </div>
    </div>
    <div class="featured-shell">
      <div ref="detailEl" class="featured-detail home-card" aria-live="polite">
        <div v-if="active" :key="`${active.category}-${active.url}`" class="detail-inner detail-enter">
          <div class="detail-meta">
            <span class="home-pill">{{ active.category }}</span>
            <span class="home-muted">{{ formatCnDate(active.date) }}</span>
          </div>
          <h3 class="detail-title" :title="active.title">{{ active.title }}</h3>
          <div v-if="active.note" ref="noteBoxEl" class="detail-note-box">
            <p ref="noteEl" class="detail-note" :style="noteStyle">{{ active.note }}</p>
          </div>
          <a class="detail-link" :href="active.url">
            阅读全文
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6"/>
            </svg>
          </a>
        </div>
      </div>
      <div class="featured-list" aria-label="精选文章列表">
        <section v-for="group in renderGroups" :key="group.category" class="feature-group">
          <div class="feature-group-head">
            <span class="feature-group-name">{{ group.category }}</span>
            <span class="home-count">{{ group.posts.length }}<span class="home-count-unit">篇</span></span>
          </div>
          <ul class="feature-rows">
            <li v-for="entry in group.posts" :key="entry.post.url">
              <button :ref="el => setItemRef(el, entry.index)" type="button" class="featured-item"
                      :class="{active: active && entry.post.url === active.url}"
                      :aria-current="active && entry.post.url === active.url ? 'true' : undefined"
                      @click="current = entry.index"
                      @keydown.down.prevent="moveFocus(entry.index, 1)"
                      @keydown.right.prevent="moveFocus(entry.index, 1)"
                      @keydown.up.prevent="moveFocus(entry.index, -1)"
                      @keydown.left.prevent="moveFocus(entry.index, -1)">
                <span class="item-index">{{ String(entry.index + 1).padStart(2, '0') }}</span>
                <span class="item-body">
                  <strong class="item-title">{{ entry.post.title }}</strong>
                  <span class="item-sub home-muted">{{ entry.post.category }}</span>
                </span>
              </button>
            </li>
          </ul>
        </section>
      </div>
    </div>
  </section>
</template>

<script setup>
import {computed, nextTick, onBeforeUnmount, onMounted, ref, watch} from 'vue'
import {formatCnDate} from '../utils/date.mjs'
import {measureFittingLines} from '../utils/lineClamp.mjs'

const props = defineProps(['featured', 'activeCategory'])
const emit = defineEmits(['filter'])

const current = ref(0)
const itemEls = ref([])

const groups = computed(() => {
    const map = new Map()
    for (const post of props.featured) {
        if (!map.has(post.category)) map.set(post.category, [])
        map.get(post.category).push(post)
    }
    return [...map.entries()].map(([category, posts]) => ({category, posts}))
})

const list = computed(() => props.activeCategory
    ? groups.value.filter(group => group.category === props.activeCategory)
    : groups.value)

const flatList = computed(() => list.value.flatMap(group => group.posts))

// 筛选后仍以全部精选为分母，保留“当前栏目/全站”对照
const indexHint = computed(() => props.activeCategory
    ? `当前栏目「${props.activeCategory}」共 ${flatList.value.length} 篇，精选文章共 ${props.featured.length} 篇`
    : `精选文章共 ${props.featured.length} 篇`)

// 全局连续序号，跨栏目翻页时编号不重置
const renderGroups = computed(() => {
    let index = 0
    return list.value.map(group => ({
        category: group.category,
        posts: group.posts.map(post => ({post, index: index++}))
    }))
})

const categories = computed(() => groups.value.map(group => ({
    name: group.category,
    count: group.posts.length
})))

const active = computed(() => flatList.value[Math.min(current.value, flatList.value.length - 1)])

const detailEl = ref(null)
const noteBoxEl = ref(null)
const noteEl = ref(null)
const noteLines = ref(2)
const noteFits = ref(true)
const noteStyle = computed(() => (noteFits.value
    ? {'-webkit-line-clamp': String(noteLines.value)}
    : {display: 'none'}))

let frame = 0
const measureNote = () => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
        const box = noteBoxEl.value
        const note = noteEl.value
        if (!box || !note) return
        const result = measureFittingLines(note, box.getBoundingClientRect().height)
        if (!result) return
        noteFits.value = result.fits
        noteLines.value = result.lines
    })
}

watch(active, async () => {
    await nextTick()
    measureNote()
})

let observer
onMounted(() => {
    measureNote()
    observer = new ResizeObserver(measureNote)
    if (detailEl.value) observer.observe(detailEl.value)

    if (noteBoxEl.value) observer.observe(noteBoxEl.value)
})

onBeforeUnmount(() => {
    cancelAnimationFrame(frame)
    observer?.disconnect()
})

watch(list, () => {
    current.value = 0
    itemEls.value = []
})

const selectCategory = (name) => {
    emit('filter', name)
}

const step = (delta) => {
    const length = flatList.value.length
    if (!length) return
    current.value = (current.value + delta + length) % length
}

const setItemRef = (el, index) => {
    if (el) itemEls.value[index] = el
}

const moveFocus = (index, delta) => {
    const length = flatList.value.length
    if (!length) return
    const next = (index + delta + length) % length
    current.value = next
    itemEls.value[next]?.focus()
}
</script>

<style scoped>
.featured-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--blog-space-3, 12px);
  margin-bottom: var(--blog-space-3, 12px);
}

.featured-chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--blog-space-2, 8px);
}

.featured-nav {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: var(--blog-space-2, 8px);
}

.nav-index {
  min-width: 0;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.nav-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 50%;
  background-color: var(--vp-c-bg-soft);
  color: var(--vp-c-text-2);
  cursor: pointer;
  transition: border-color var(--blog-duration-fast, 150ms) var(--blog-ease, ease),
    color var(--blog-duration-fast, 150ms) var(--blog-ease, ease),
    background-color var(--blog-duration-fast, 150ms) var(--blog-ease, ease);
}

.nav-btn:hover {
  border-color: var(--blog-color-link);
  background-color: var(--blog-color-accent-soft);
  color: var(--blog-color-link);
}

.nav-btn svg {
  width: 15px;
  height: 15px;
}

.featured-shell {
  display: grid;
  grid-template-columns: var(--home-split-columns, repeat(2, minmax(0, 1fr)));
  gap: var(--home-split-gap, var(--blog-space-3, 12px));
  align-items: stretch;
  height: 288px;
}

.featured-detail {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
  padding: var(--blog-space-5, 20px);
  overflow: hidden;
  background:
    radial-gradient(120% 120% at 100% 0%, var(--blog-color-accent-soft), transparent 58%),
    var(--vp-c-bg-soft);
}

.featured-detail::after {
  content: "”";
  position: absolute;
  right: -18px;
  bottom: -34px;
  font-size: var(--blog-fs-display);
  line-height: 1;
  color: var(--blog-color-link);
  opacity: 0.08;
  pointer-events: none;
}

.detail-inner {
  display: flex;
  flex-direction: column;
  gap: var(--blog-space-2, 8px);
  flex: 1;
  min-height: 0;
}

.detail-meta {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--blog-space-3, 12px);
}

.detail-title {
  display: -webkit-box;
  flex: none;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  margin: 0;
  overflow: hidden;
  font-size: var(--blog-fs-2xl);
  font-weight: var(--blog-fw-bold);
  line-height: var(--blog-lh-snug);
  letter-spacing: var(--blog-ls-wide);
  overflow-wrap: break-word;
  color: var(--vp-c-text-1);
}

.detail-note-box {
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
}

.detail-note {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  margin: 0;
  overflow: hidden;
  font-size: var(--blog-fs-base);
  line-height: var(--blog-lh-loose);
  color: var(--vp-c-text-2);
}

.detail-link {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 6px;
  align-self: flex-start;
  margin-top: auto;
  font-size: var(--blog-fs-md);
  font-weight: var(--blog-fw-semibold);
  line-height: var(--blog-lh-base);
  color: var(--blog-color-link);
}

.detail-link svg {
  width: 15px;
  height: 15px;
  transition: transform var(--blog-duration-fast, 150ms) var(--blog-ease, ease);
}

.detail-link:hover svg {
  transform: translateX(3px);
}

.featured-list {
  height: 100%;
  min-height: 0;
  padding: 0 var(--blog-space-2, 8px) var(--blog-space-2, 8px);
  border: 1px solid var(--vp-c-divider);
  border-radius: var(--blog-radius-card, 12px);
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--blog-scroll-thumb) transparent;
}

.featured-list::-webkit-scrollbar {
  width: 6px;
}

.featured-list::-webkit-scrollbar-thumb {
  border-radius: var(--blog-radius-pill, 999px);
  background-color: var(--blog-scroll-thumb);
}

.feature-group + .feature-group {
  margin-top: var(--blog-space-1, 4px);
}

.feature-group-head {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--blog-space-2, 8px);
  min-height: 24px;
  margin: 0 0 2px;
  padding: var(--blog-space-2, 8px) var(--blog-space-2, 8px) 0;
  background-color: var(--vp-c-bg);
  border-bottom: 1px solid var(--vp-c-divider);
  font-size: var(--blog-fs-xs);
  font-weight: var(--blog-fw-semibold);
  line-height: var(--blog-lh-base);
  letter-spacing: var(--blog-ls-wider);
  color: var(--vp-c-text-3);
}

.feature-rows {
  margin: 0;
  padding: 0;
  list-style: none;
}

.featured-item {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
  gap: var(--blog-space-2, 8px);
  width: 100%;
  min-height: 42px;
  padding: 7px var(--blog-space-2, 8px);
  border: 1px solid transparent;
  border-radius: var(--blog-radius, 8px);
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: background-color var(--blog-duration-fast, 150ms) var(--blog-ease, ease),
    border-color var(--blog-duration-fast, 150ms) var(--blog-ease, ease);
}

.featured-item:hover {
  background-color: var(--vp-c-bg-soft);
}

.featured-item.active {
  border-color: var(--blog-color-link);
  background-color: var(--blog-color-accent-soft);
}

.featured-item:focus-visible {
  outline-offset: -2px;
}

.item-index {
  padding-top: 2px;
  font-size: var(--blog-fs-sm);
  font-weight: var(--blog-fw-bold);
  line-height: var(--blog-lh-snug);
  font-variant-numeric: tabular-nums;
  color: var(--vp-c-text-3);
}

.featured-item.active .item-index {
  color: var(--blog-color-link);
}

.item-body {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.item-title {
  font-size: var(--blog-fs-md);
  font-weight: var(--blog-fw-semibold);
  line-height: var(--blog-lh-base);
  color: var(--vp-c-text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.featured-item.active .item-title {
  color: var(--blog-color-link);
}

.item-sub {
  font-size: var(--blog-fs-xs);
  line-height: var(--blog-lh-snug);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.detail-enter {
  animation: detail-in var(--blog-duration, 250ms) var(--blog-ease, ease) both;
}

@keyframes detail-in {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@media (max-width: 860px) {
  .featured-shell {
    height: auto;
  }

  .featured-detail {
    height: 224px;
    min-height: 0;
    padding: var(--blog-space-4, 16px);
  }

  .featured-list {
    height: 272px;
  }
}

@media (max-width: 639px) {
  .featured-toolbar {
    align-items: flex-start;
  }

  .featured-nav {
    margin-left: auto;
  }

  .nav-btn {
    width: 34px;
    height: 34px;
  }

  .featured-detail {
    height: 200px;
    padding: var(--blog-space-4, 16px);
  }

  .featured-list {
    height: 256px;
  }

  .detail-title {
    font-size: var(--blog-fs-2xl);
    line-height: var(--blog-lh-base);
  }

  .detail-note {
    font-size: var(--blog-fs-md);
    line-height: var(--blog-lh-relaxed);
  }

  .featured-item {
    min-height: 42px;
    padding: 7px var(--blog-space-2, 8px);
  }
}
</style>
