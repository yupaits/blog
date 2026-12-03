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

// 再次点击同一栏目即取消筛选；筛选状态写入 URL，支持分享与浏览器后退
const toggleCategory = (name) => {
    const next = activeCategory.value === name ? '' : name
    activeCategory.value = next
    updateUrl(next)
}

// 概览里的栏目与时间轴联动，并滚动到时间轴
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
