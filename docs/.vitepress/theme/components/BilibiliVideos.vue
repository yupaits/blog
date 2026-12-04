<template>
  <div class="bili-grid" :style="{'--bili-grid-columns': columnCount}">
    <section v-for="(video, index) in videos" :key="video.bvid || video.aid || index" class="bili-grid__item">
      <header class="bili-grid__header">
        <div class="bili-grid__title">{{ video.title || video.bvid || video.aid }}</div>
      </header>
      <div class="bili-grid__player" @pointerdown="activatePlayer(index)" @focusin="activatePlayer(index)">
        <iframe
          :ref="el => registerPlayer(el, index)"
          :src="playerUrl(video)"
          :title="video.title || video.bvid || video.aid"
          type="text/html"
          frameborder="0"
          scrolling="no"
          webkitallowfullscreen
          mozallowfullscreen
          allowfullscreen
          allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
          loading="lazy"
        />
      </div>
    </section>
  </div>
</template>

<script>
const biliPlayers = new Set()
let activeBiliPlayer = null
let messageListenerBound = false

function playerOrigin(iframe) {
  try {
    return new URL(iframe.src).origin
  } catch {
    return 'https://player.bilibili.com'
  }
}

function pauseBiliPlayer(iframe) {
  if (!iframe?.contentWindow) return
  iframe.dataset.biliPauseAck = ''
  try {
    iframe.contentWindow.postMessage(JSON.stringify({type: 'pause'}), playerOrigin(iframe))
  } catch {
  }
  window.setTimeout(() => {
    if (!iframe.isConnected || iframe.dataset.biliPauseAck === '1') return
    try {
      iframe.src = iframe.src
    } catch {
    }
  }, 180)
}

function activateBiliPlayer(iframe) {
  if (activeBiliPlayer === iframe) return
  activeBiliPlayer = iframe
  biliPlayers.forEach(player => {
    if (player !== iframe) pauseBiliPlayer(player)
  })
}

function onBiliPlayerMessage(event) {
  if (!['https://player.bilibili.com', 'http://player.bilibili.com'].includes(event.origin)) return
  let data = event.data
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data)
    } catch {
      return
    }
  }
  const type = data?.type || data?.event || data?.cmd || data?.action
  const iframe = [...biliPlayers].find(player => player.contentWindow === event.source)
  if (!iframe) return
  if (['play', 'playing', 'start'].includes(type)) {
    iframe.dataset.biliPauseAck = ''
    activateBiliPlayer(iframe)
  } else if (['pause', 'paused', 'stop', 'ended'].includes(type)) {
    iframe.dataset.biliPauseAck = '1'
    if (activeBiliPlayer === iframe) activeBiliPlayer = null
  }
}

function bindBiliMessageListener() {
  if (messageListenerBound || typeof window === 'undefined') return
  window.addEventListener('message', onBiliPlayerMessage)
  messageListenerBound = true
}

function unbindBiliMessageListener() {
  if (!messageListenerBound || biliPlayers.size || typeof window === 'undefined') return
  window.removeEventListener('message', onBiliPlayerMessage)
  messageListenerBound = false
}
</script>

<script setup>
import {computed, onBeforeUnmount, onMounted} from 'vue'

const props = defineProps({
  columns: {type: [Number, String], default: 1},
  videos: {type: Array, required: true}
})

const columnCount = computed(() => {
  const value = Math.floor(Number(props.columns) || 1)
  return Math.min(Math.max(value, 1), 4)
})

const localPlayers = []
const playersByIndex = []

function registerPlayer(iframe, index) {
  if (!iframe || localPlayers.includes(iframe)) return
  playersByIndex[index] = iframe
  localPlayers.push(iframe)
  biliPlayers.add(iframe)
}

function activatePlayer(index) {
  const iframe = playersByIndex[index]
  if (iframe) activateBiliPlayer(iframe)
}

onMounted(bindBiliMessageListener)

onBeforeUnmount(() => {
  localPlayers.forEach(iframe => {
    if (activeBiliPlayer === iframe) activeBiliPlayer = null
    biliPlayers.delete(iframe)
  })
  localPlayers.length = 0
  playersByIndex.length = 0
  unbindBiliMessageListener()
})

function asFlag(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback ? '1' : '0'
  return value ? '1' : '0'
}

function playerUrl(video) {
  const params = new URLSearchParams()
  params.set('isOutside', 'true')

  if (video.bvid) params.set('bvid', video.bvid)
  else if (video.aid) params.set('aid', video.aid)

  if (video.cid) params.set('cid', video.cid)
  if (video.page) params.set('p', video.page)
  if (video.start !== undefined || video.t !== undefined) params.set('t', video.start ?? video.t)

  params.set('autoplay', asFlag(video.autoplay))
  params.set('danmaku', asFlag(video.danmaku))
  params.set('high_quality', asFlag(video.highQuality ?? video.high_quality, true))
  params.set('as_wide', asFlag(video.asWide ?? video.as_wide, true))

  if (video.muted !== undefined) params.set('muted', asFlag(video.muted))
  if (video.autoplayNext !== undefined || video.autoplay_next !== undefined) {
    params.set('autoplay-next', asFlag(video.autoplayNext ?? video.autoplay_next))
  }
  if (video.next !== undefined) params.set('next', video.next)

  Object.entries(video.params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
  })

  return `//player.bilibili.com/player.html?${params.toString()}`
}
</script>

<style scoped>
.bili-grid {
  display: grid;
  grid-template-columns: repeat(var(--bili-grid-columns), minmax(0, 1fr));
  gap: 18px;
  margin: 20px 0;
}

.bili-grid__item {
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--vp-c-divider);
  border-radius: var(--blog-radius-card, 12px);
  background-color: var(--vp-c-bg-soft);
  transition:
    border-color var(--blog-duration-fast, 150ms) var(--blog-ease, ease),
    box-shadow var(--blog-duration-fast, 150ms) var(--blog-ease, ease);
}

.bili-grid__item:hover {
  border-color: var(--blog-color-accent-border);
  box-shadow: var(--blog-shadow-brand-soft);
}

.bili-grid__header {
  padding: 12px;
}

.bili-grid__title {
  margin: 0;
  color: var(--vp-c-text-1);
  font-size: var(--blog-fs-base);
  font-weight: var(--blog-fw-semibold);
  line-height: var(--blog-lh-tight);
  overflow-wrap: anywhere;
}

.bili-grid__player {
  aspect-ratio: 16 / 9;
  width: 100%;
  background-color: #000;
}

.bili-grid__player iframe {
  display: block;
  width: 100%;
  height: 100%;
  border: 0;
}

@media (max-width: 1023px) {
  .bili-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 767px) {
  .bili-grid {
    grid-template-columns: 1fr;
  }
}
</style>
