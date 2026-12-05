<template>
  <div class="bili-grid" :style="{'--bili-grid-columns': columnCount}">
    <section v-for="(video, index) in videos" :key="video.bvid || video.aid || index" class="bili-grid__item">
      <header class="bili-grid__header">
        <img
          class="bili-tv"
          src="/icon/bilibili-favicon.ico"
          alt=""
          aria-hidden="true"
          width="20"
          height="20"
        />
        <div class="bili-grid__title">{{ videoTitle(video) }}</div>
      </header>
      <div class="bili-grid__player">
        <button type="button" class="bili-grid__placeholder" @click="openVideo(index)">
          <span class="bili-grid__play-icon" aria-hidden="true">▶</span>
          <span class="bili-grid__play-label">点击播放</span>
          <img
            class="bili-grid__wordmark"
            src="/icon/bilibili-logo.svg"
            alt=""
            aria-hidden="true"
          />
        </button>
      </div>
    </section>
  </div>

  <Teleport to="body">
    <div
      v-if="activeVideo"
      class="bili-modal"
      role="dialog"
      aria-modal="true"
      :aria-label="`播放 ${videoTitle(activeVideo)}`"
      @click.self="closeVideo"
    >
      <div class="bili-modal__panel">
        <header class="bili-modal__header">
          <div class="bili-modal__heading">
            <img
              class="bili-tv"
              src="/icon/bilibili-favicon.ico"
              alt=""
              aria-hidden="true"
              width="20"
              height="20"
            />
            <div class="bili-modal__title">{{ videoTitle(activeVideo) }}</div>
          </div>
          <button
            ref="closeButton"
            type="button"
            class="bili-modal__close"
            aria-label="关闭播放器"
            @click="closeVideo"
          >
            <svg class="bili-modal__close-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18"/>
            </svg>
          </button>
        </header>
        <div class="bili-modal__player">
          <iframe
            :key="activePlayerKey"
            :src="playerUrl(activeVideo)"
            :title="videoTitle(activeVideo)"
            type="text/html"
            frameborder="0"
            scrolling="no"
            webkitallowfullscreen
            mozallowfullscreen
            allowfullscreen
            allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
            referrerpolicy="no-referrer"
            loading="eager"
          />
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import {computed, nextTick, onBeforeUnmount, ref, watch} from 'vue'

const props = defineProps({
  columns: {type: [Number, String], default: 1},
  videos: {type: Array, required: true}
})

const columnCount = computed(() => {
  const value = Math.floor(Number(props.columns) || 1)
  return Math.min(Math.max(value, 1), 4)
})

const activeIndex = ref(null)
const closeButton = ref(null)
let pageLocked = false
let previousOverflow = ''
let keydownBound = false

const activeVideo = computed(() => {
  if (activeIndex.value === null) return null
  return props.videos[activeIndex.value] || null
})

const activePlayerKey = computed(() => {
  const video = activeVideo.value
  if (!video) return ''
  return `${activeIndex.value}:${video.bvid || video.aid || ''}`
})

function videoTitle(video) {
  return video.title || video.bvid || video.aid || '视频'
}

function onKeydown(event) {
  if (event.key === 'Escape') closeVideo()
}

function lockPage() {
  if (pageLocked || typeof document === 'undefined') return
  previousOverflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
  pageLocked = true
}

function unlockPage() {
  if (!pageLocked || typeof document === 'undefined') return
  document.body.style.overflow = previousOverflow
  previousOverflow = ''
  pageLocked = false
}

function openVideo(index) {
  activeIndex.value = index
  lockPage()
  if (!keydownBound && typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeydown)
    keydownBound = true
  }
  nextTick(() => closeButton.value?.focus())
}

function closeVideo() {
  activeIndex.value = null
  unlockPage()
  if (keydownBound && typeof window !== 'undefined') {
    window.removeEventListener('keydown', onKeydown)
    keydownBound = false
  }
}

watch(activeVideo, (video) => {
  if (!video && activeIndex.value !== null) closeVideo()
})

onBeforeUnmount(() => {
  closeVideo()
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

  return `https://player.bilibili.com/player.html?${params.toString()}`
}
</script>

<style scoped>
.bili-grid,
.bili-modal {
  --bili-pink: #fb7299;
  --bili-pink-strong: #f25d8e;
  --bili-blue: #00a1d6;
  --bili-blue-deep: #008ac1;
}

.bili-grid {
  display: grid;
  grid-template-columns: repeat(var(--bili-grid-columns), minmax(0, 1fr));
  gap: 18px;
  margin: 20px 0;
}

.bili-grid__item {
  position: relative;
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--vp-c-divider);
  border-radius: var(--blog-radius-card, 12px);
  background-color: var(--vp-c-bg-soft);
  transition:
    transform var(--blog-duration, 250ms) var(--blog-ease, ease),
    border-color var(--blog-duration-fast, 150ms) var(--blog-ease, ease),
    box-shadow var(--blog-duration, 250ms) var(--blog-ease, ease);
}

.bili-grid__item:hover {
  transform: translateY(-3px);
  border-color: var(--bili-pink);
  box-shadow:
    0 16px 32px -20px rgb(251 114 153 / 65%),
    var(--blog-shadow-brand-soft);
}

.bili-grid__header {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 7px 12px 6px;
}

.bili-tv {
  display: block;
  flex: none;
  width: 20px;
  height: 20px;
  margin-top: -1px;
  object-fit: contain;
}

.bili-grid__title {
  min-width: 0;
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
  background-color: #0b1626;
}

.bili-grid__placeholder {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  overflow: hidden;
  width: 100%;
  height: 100%;
  padding: 0;
  border: 0;
  background:
    radial-gradient(circle at 18% 18%, rgb(0 161 214 / 42%), transparent 48%),
    radial-gradient(circle at 82% 82%, rgb(251 114 153 / 42%), transparent 50%),
    linear-gradient(120deg, #0b1626 0%, #17263d 46%, #2b1630 100%);
  color: #fff;
  font-size: var(--blog-fs-md);
  font-weight: var(--blog-fw-medium);
  cursor: pointer;
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 8%);
  transition: background var(--blog-duration, 250ms) var(--blog-ease, ease);
}

.bili-grid__placeholder::before {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgb(255 255 255 / 6%) 1px, transparent 1px),
    linear-gradient(90deg, rgb(255 255 255 / 6%) 1px, transparent 1px);
  background-size: 24px 24px;
  mask-image: linear-gradient(to bottom, rgb(0 0 0 / 80%), transparent);
  content: '';
}

.bili-grid__placeholder:hover {
  background:
    radial-gradient(circle at 18% 18%, rgb(0 161 214 / 58%), transparent 52%),
    radial-gradient(circle at 82% 82%, rgb(251 114 153 / 58%), transparent 54%),
    linear-gradient(120deg, #0b1626 0%, #1b2c48 46%, #35193a 100%);
}

.bili-grid__play-icon {
  position: relative;
  z-index: 1;
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  padding-left: 4px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--bili-pink), var(--bili-pink-strong));
  box-shadow:
    0 12px 26px -10px rgb(251 114 153 / 85%),
    inset 0 0 0 1px rgb(255 255 255 / 35%);
  color: #fff;
  font-size: 18px;
  transition: transform var(--blog-duration, 250ms) var(--blog-ease, ease);
}

.bili-grid__play-label {
  position: relative;
  z-index: 1;
  letter-spacing: 0.04em;
  text-shadow: 0 1px 6px rgb(0 0 0 / 35%);
}

.bili-grid__wordmark {
  position: absolute;
  z-index: 1;
  bottom: 10px;
  left: 14px;
  width: 76px;
  height: auto;
  opacity: 0.9;
  filter: drop-shadow(0 1px 8px rgb(0 0 0 / 45%));
}

.bili-grid__placeholder:hover .bili-grid__play-icon {
  transform: scale(1.08);
}

.bili-grid__placeholder:focus-visible,
.bili-modal__close:focus-visible {
  outline: 3px solid var(--bili-blue);
  outline-offset: 3px;
}

.bili-modal {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: grid;
  place-items: center;
  padding: 24px;
  background-color: rgb(0 0 0 / 72%);
  backdrop-filter: blur(6px);
}

.bili-modal__panel {
  position: relative;
  width: min(100%, 960px);
  max-height: calc(100vh - 48px);
  overflow: auto;
  border: 1px solid var(--vp-c-divider);
  border-radius: var(--blog-radius-card, 12px);
  background-color: var(--vp-c-bg);
  box-shadow:
    0 24px 60px -28px rgb(0 0 0 / 75%),
    0 0 0 1px rgb(251 114 153 / 12%);
  animation: bili-modal-in var(--blog-duration, 250ms) var(--blog-ease, ease);
}

.bili-modal__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 14px;
}

.bili-modal__heading {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
}

.bili-modal__title {
  min-width: 0;
  margin: 0;
  color: var(--vp-c-text-1);
  font-size: var(--blog-fs-base);
  font-weight: var(--blog-fw-semibold);
  line-height: var(--blog-lh-tight);
  overflow-wrap: anywhere;
}

.bili-modal__close {
  display: grid;
  flex: none;
  place-items: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background-color: var(--vp-c-bg-soft);
  color: var(--vp-c-text-2);
  cursor: pointer;
  transition:
    background-color var(--blog-duration-fast, 150ms) var(--blog-ease, ease),
    color var(--blog-duration-fast, 150ms) var(--blog-ease, ease);
}

.bili-modal__close-icon {
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  pointer-events: none;
}

.bili-modal__close:hover {
  background-color: var(--bili-pink);
  color: #fff;
}

.bili-modal__player {
  aspect-ratio: 16 / 9;
  width: 100%;
  background-color: #000;
}

.bili-modal__player iframe {
  display: block;
  width: 100%;
  height: 100%;
  border: 0;
}

@keyframes bili-modal-in {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.98);
  }

  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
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

  .bili-modal {
    padding: 12px;
  }

  .bili-modal__panel {
    max-height: calc(100vh - 24px);
  }

  .bili-grid__play-icon {
    width: 48px;
    height: 48px;
    font-size: 16px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .bili-grid__item,
  .bili-grid__placeholder,
  .bili-grid__play-icon,
  .bili-modal__panel,
  .bili-modal__close {
    animation: none;
    transition: none;
  }

  .bili-grid__item:hover {
    transform: none;
  }

  .bili-grid__placeholder:hover .bili-grid__play-icon {
    transform: none;
  }
}
</style>
