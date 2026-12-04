<template>
  <div class="home-sections">
    <HomeStats :stats="data.stats" :categories="data.categories" :active-category="activeCategory"
               @filter="filterFromStats"/>
    <HomeFeatured :featured="data.featured" :active-category="activeCategory" @filter="toggleCategory"/>
    <HomeTimeline :years="data.years" :categories="data.categories" :active-category="activeCategory"
                  @clear="toggleCategory('')"/>
  </div>
</template>

<script setup>
import {onBeforeUnmount, onMounted, ref} from 'vue'
import {data} from '../../../data/home.data.mjs'
import HomeFeatured from './HomeFeatured.vue'
import HomeStats from './HomeStats.vue'
import HomeTimeline from './HomeTimeline.vue'

const activeCategory = ref('')
const validCategory = (name) => data.categories.some(category => category.name === name)

const syncFromUrl = () => {
    const name = new URLSearchParams(window.location.search).get('category') || ''
    activeCategory.value = validCategory(name) ? name : ''
}

const updateUrl = (name) => {
    const url = new URL(window.location.href)
    if (name) url.searchParams.set('category', name)
    else url.searchParams.delete('category')
    window.history.pushState({}, '', url)
}

// 筛选状态写入 URL；从统计卡触发时再联动滚动到时间轴
const toggleCategory = (name) => {
    const next = activeCategory.value === name ? '' : name
    activeCategory.value = next
    updateUrl(next)
}

const filterFromStats = (name) => {
    toggleCategory(name)
    const target = document.getElementById('home-timeline')
    if (!target) return
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    target.scrollIntoView({behavior: reduceMotion ? 'auto' : 'smooth', block: 'start'})
}

onMounted(() => {
    syncFromUrl()
    window.addEventListener('popstate', syncFromUrl)
})

onBeforeUnmount(() => window.removeEventListener('popstate', syncFromUrl))
</script>
