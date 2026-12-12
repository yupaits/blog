<template>
  <a class="linkcard no-icon" :class="{ 'is-book': isBookDetail }" :style="bookStyle" draggable="false"
     :href="safeLink" :target="group?.external ? '_blank' : undefined"
     :rel="group?.external ? 'noopener noreferrer' : undefined"
     :aria-describedby="tipVisible && fullIntro ? tooltipId : undefined"
     @pointerdown="onCardPointerDown" @click="onCardClick"
     @focus="showCardTip" @blur="hideTip">
    <img :src="iconUrl" :alt="`${option?.text ?? '链接'} 图标`" width="48" height="48"
         loading="lazy" decoding="async" @error="onIconError" :style="imageStyle"/>
    <p class="description">
      <span v-if="option?.text" class="title-row">
        <strong ref="titleEl" class="title">{{ option?.text }}</strong>
        <svg v-if="group?.external" class="external-mark" viewBox="0 0 16 16" width="14" height="14"
             aria-hidden="true" focusable="false">
          <path d="M9 2h5v5M14 2 7.5 8.5" fill="none" stroke="currentColor" stroke-width="1.5"
                stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M11.5 8.5V13a1 1 0 0 1-1 1h-8a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1H6" fill="none"
                stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </span>
      <br>
      <span v-if="$slots.description" class="subtitle has-tooltip"
            :class="{ 'has-book-detail': isBookDetail }"
            @mouseenter="showTip" @mouseleave="scheduleHide"
            @pointermove="onPointerMove">
        <slot name="description"></slot>
      </span>
      <span v-else class="subtitle">{{ option.description }}</span>
    </p>
    <span v-if="group?.external" class="sr-only">（外部链接，将在新窗口打开）</span>
    <Teleport to="body">
      <Transition name="tip-pop">
        <div v-if="tipVisible && fullIntro" :id="tooltipId" ref="tipEl" class="linkcard-tooltip"
             :class="{ 'is-follow': mode === 'pointer' }" role="tooltip" :style="tipStyle"
             @mouseenter="cancelHide" @mouseleave="scheduleHide">
          {{ fullIntro }}
        </div>
      </Transition>
    </Teleport>
  </a>
</template>

<script setup>
import {computed, nextTick, onBeforeUnmount, onMounted, ref, useId} from 'vue';
import {getSiteIcon} from '../utils/siteIcons.mjs'
import {clamp} from '../utils/math.mjs'
import {measureFittingLines} from '../utils/lineClamp.mjs'

const {group, option} = defineProps(['group', 'option'])
const defaultIconUrl = '/icon/url.png'
const fallback = ref(false)

const iconUrl = computed(() => fallback.value
    ? defaultIconUrl
    : option?.icon || getSiteIcon(option?.link))
const safeLink = computed(() => {
  const raw = typeof option?.link === 'string' ? option.link.trim() : ''
  if (!raw) return undefined
  const scheme = raw.match(/^([a-z][a-z\d+.-]*):/i)?.[1]?.toLowerCase()
  if (scheme && !['http', 'https', 'mailto', 'tel'].includes(scheme)) return undefined
  return raw
})
const onIconError = () => {
  fallback.value = true
}

const isCover = computed(() => {
  const height = parseFloat(option?.imgHeight ?? group?.imgHeight)
  return Number.isFinite(height) && height > 64
})

const imageStyle = computed(() => {
  const height = option?.imgHeight ?? group?.imgHeight
  const width = option?.imgWidth ?? group?.imgWidth
  if (isCover.value) {
    return {
      height: height ?? '145px',
      width: width ?? '100px',
      objectFit: 'contain'
    }
  }
  return {
    height: height ?? '48px',
    minWidth: width ?? '48px',
    maxWidth: option?.imgMaxWidth ?? group?.imgMaxWidth ?? '64px'
  }
})

const fullIntro = computed(() => {
  const description = option?.description
  return description && typeof description === 'object' ? description.props?.intro ?? '' : ''
})

const isBookDetail = computed(() => option?.description?.name === 'BookDetail')

const titleEl = ref(null)
const introLines = ref(4)
const bookStyle = computed(() => isBookDetail.value
    ? {'--book-intro-lines': introLines.value}
    : undefined)

const syncBookIntroLines = () => {
  if (!isBookDetail.value || !titleEl.value) return
  const lineHeight = parseFloat(getComputedStyle(titleEl.value).lineHeight)
  if (!lineHeight) return
  const titleLines = Math.max(1, Math.round(titleEl.value.getBoundingClientRect().height / lineHeight))
  introLines.value = Math.max(1, 5 - titleLines)
}

let titleObserver = null

onMounted(async () => {
  if (!isBookDetail.value) return
  await nextTick()
  syncBookIntroLines()
  if (typeof ResizeObserver !== 'undefined' && titleEl.value) {
    titleObserver = new ResizeObserver(syncBookIntroLines)
    titleObserver.observe(titleEl.value)
  }
  document.fonts?.ready.then(syncBookIntroLines)
})

let hadSelection = false

const hasTextSelection = () => {
  const selection = window.getSelection()
  return !!selection && selection.rangeCount > 0 && !selection.isCollapsed
      && String(selection).trim().length > 0
}

const onCardPointerDown = () => {
  hadSelection = hasTextSelection()
}

// detail=0 是键盘激活；有选区时不触发跳转
const onCardClick = (event) => {
  const selection = hadSelection || hasTextSelection()
  hadSelection = false
  if (event.detail === 0) return
  if (selection) {
    event.preventDefault()
    event.stopPropagation()
  }
}

const TIP_WIDTH = 360
const TIP_WIDTH_LONG = 480
const TIP_GAP = 14
const TIP_EDGE = 8

const tooltipId = `linkcard-tip-${useId()}`

const tipEl = ref(null)
const tipVisible = ref(false)
const tipStyle = ref({left: '-9999px', top: '0px'})

let hideTimer = null
let rafId = 0
let listening = false
let tipHeight = 0
let pointerX = 0
let pointerY = 0
let cardRect = null
let anchorEl = null
const mode = ref('pointer')
let hSide = ''
let vSide = ''

const tipWidth = () => {
  const chars = fullIntro.value.length
  const preferred = chars > 300 ? TIP_WIDTH_LONG : chars > 120 ? 420 : TIP_WIDTH
  const maxWidth = Math.max(TIP_EDGE * 2, window.innerWidth - TIP_EDGE * 2)
  return Math.min(preferred, maxWidth)
}
const cancelHide = () => {
  if (hideTimer) {
    clearTimeout(hideTimer)
    hideTimer = null
  }
}

const unbind = () => {
  if (!listening) return
  window.removeEventListener('scroll', onViewportChange)
  window.removeEventListener('resize', onViewportChange)
  listening = false
}

const hideTip = () => {
  cancelHide()
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = 0
  }
  tipVisible.value = false
  unbind()
}

const scheduleHide = () => {
  cancelHide()
  hideTimer = setTimeout(hideTip, 140)
}

const bind = () => {
  if (listening) return
  window.addEventListener('scroll', onViewportChange, {passive: true})
  window.addEventListener('resize', onViewportChange)
  listening = true
}

const onViewportChange = () => {
  if (mode.value === 'card' && anchorEl) {
    cardRect = anchorEl.getBoundingClientRect()
    if (tipVisible.value) {
      measureTipHeight()
      applyStyle()
    }
  } else {
    hideTip()
  }
}

const pointerLeft = () => {
  const width = tipWidth()
  const maxLeft = Math.max(TIP_EDGE, window.innerWidth - TIP_EDGE - width)
  const right = pointerX + TIP_GAP
  const left = pointerX - TIP_GAP - width
  const fitsRight = right <= maxLeft
  const fitsLeft = left >= TIP_EDGE
  if (hSide === 'right' && !fitsRight && fitsLeft) hSide = 'left'
  else if (hSide === 'left' && !fitsLeft && fitsRight) hSide = 'right'
  else if (!hSide) hSide = fitsRight || !fitsLeft ? 'right' : 'left'
  return clamp(hSide === 'right' ? right : left, TIP_EDGE, maxLeft)
}

const pointerTop = () => {
  const height = tipHeight || 180
  const maxTop = Math.max(TIP_EDGE, window.innerHeight - TIP_EDGE - height)
  const bottom = pointerY + TIP_GAP
  const top = pointerY - TIP_GAP - height
  const fitsBottom = bottom <= maxTop
  const fitsTop = top >= TIP_EDGE
  if (vSide === 'bottom' && !fitsBottom && fitsTop) vSide = 'top'
  else if (vSide === 'top' && !fitsTop && fitsBottom) vSide = 'bottom'
  else if (!vSide) vSide = fitsBottom || !fitsTop ? 'bottom' : 'top'
  return clamp(vSide === 'bottom' ? bottom : top, TIP_EDGE, maxTop)
}

const cardLeft = () => {
  const maxLeft = Math.max(TIP_EDGE, window.innerWidth - TIP_EDGE - tipWidth())
  return clamp(cardRect.left, TIP_EDGE, maxLeft)
}

const cardTop = () => {
  const height = tipHeight || 180
  const maxTop = Math.max(TIP_EDGE, window.innerHeight - TIP_EDGE - height)
  const bottom = cardRect.bottom + TIP_GAP
  const top = cardRect.top - TIP_GAP - height
  const below = window.innerHeight - TIP_EDGE - bottom
  const above = cardRect.top - TIP_GAP - TIP_EDGE
  const y = below >= height ? bottom : above >= height ? top : above > below ? top : bottom
  return clamp(y, TIP_EDGE, maxTop)
}

const measureTipHeight = () => {
  tipHeight = tipEl.value?.offsetHeight ?? 0
}

const applyStyle = () => {
  if (!tipVisible.value) return
  const useCard = mode.value === 'card' && cardRect
  tipStyle.value = {
    left: `${useCard ? cardLeft() : pointerLeft()}px`,
    top: `${useCard ? cardTop() : pointerTop()}px`,
    width: `${tipWidth()}px`
  }
}

const scheduleUpdate = () => {
  if (rafId) return
  rafId = requestAnimationFrame(() => {
    rafId = 0
    applyStyle()
  })
}

const resetTipClamp = () => {
  const el = tipEl.value
  if (!el) return
  el.style.display = ''
  el.style.webkitBoxOrient = ''
  el.style.webkitLineClamp = ''
}

// 先离屏测量可显示行数，再定位浮层，避免边缘抖动
const fitFollowTip = () => {
  const el = tipEl.value
  if (!el || mode.value !== 'pointer') return
  const cs = getComputedStyle(el)
  const maxHeight = parseFloat(cs.maxHeight)
  if (!maxHeight) return
  const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom)
  const borderY = parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth)
  const available = maxHeight - padY - borderY
  if (available <= 0 || el.scrollHeight - padY <= available + 0.5) return
  const result = measureFittingLines(el, available)
  if (!result) return
  el.style.display = '-webkit-box'
  el.style.webkitBoxOrient = 'vertical'
  el.style.webkitLineClamp = String(result.lines)
}

const open = async (nextMode, event) => {
  cancelHide()
  mode.value = nextMode
  hSide = ''
  vSide = ''
  tipHeight = 0
  const hasPoint = typeof event?.clientX === 'number' && (event.clientX !== 0 || event.clientY !== 0)
  if (mode.value === 'pointer' && !hasPoint) mode.value = 'card'
  if (mode.value === 'pointer') {
    pointerX = event.clientX
    pointerY = event.clientY
    anchorEl = null
  } else {
    const host = event?.currentTarget?.closest?.('.linkcard') ?? event?.currentTarget
    anchorEl = host ?? null
    cardRect = host?.getBoundingClientRect?.() ?? null
  }
  tipStyle.value = {left: '-9999px', top: '0px', width: `${tipWidth()}px`}
  tipVisible.value = true
  await nextTick()
  resetTipClamp()
  fitFollowTip()
  measureTipHeight()
  applyStyle()
  bind()
}

const showTip = (event) => {
  if (!fullIntro.value) return
  cancelHide()
  if (tipVisible.value) {
    if (mode.value === 'pointer' && typeof event?.clientX === 'number') {
      pointerX = event.clientX
      pointerY = event.clientY
      scheduleUpdate()
    }
    return
  }
  open('pointer', event)
}

const showCardTip = (event) => {
  if (!fullIntro.value) return
  if (!event?.target?.matches?.(':focus-visible')) return
  cancelHide()
  open('card', event)
}

const onPointerMove = (event) => {
  if (event.pointerType === 'touch') return
  if (!tipVisible.value) {
    open('pointer', event)
    return
  }
  if (mode.value !== 'pointer') return
  pointerX = event.clientX
  pointerY = event.clientY
  scheduleUpdate()
}

onBeforeUnmount(() => {
  hideTip()
  titleObserver?.disconnect()
})
</script>

<style scoped>
.linkcard {
  display: flex;
  align-items: flex-start;
  gap: var(--blog-space-3, 12px);
  position: relative;
  cursor: pointer;
  user-select: text;
  padding: var(--blog-space-4, 16px);
  background-color: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  border-radius: var(--blog-radius-card, 12px);
  box-shadow: var(--blog-shadow-card, none);
  transition:
    transform var(--blog-duration, 250ms) var(--blog-ease, ease),
    border-color var(--blog-duration-fast, 150ms) var(--blog-ease, ease),
    background-color var(--blog-duration-fast, 150ms) var(--blog-ease, ease),
    box-shadow var(--blog-duration-fast, 150ms) var(--blog-ease, ease);
}

.linkcard:hover {
  transform: translateY(-2px);
  border-color: var(--blog-color-accent-border);
  background-color: var(--vp-c-bg-elv);
  box-shadow: var(--blog-shadow-brand-soft);
}

.linkcard.linkcard:hover {
  text-decoration: none;
}

.linkcard:focus-visible {
  outline: 2px solid var(--blog-color-focus);
  outline-offset: 2px;
}

.linkcard .description .title-row {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.linkcard .external-mark {
  flex: 0 0 auto;
  align-self: center;
  width: 14px;
  height: 14px;
  color: var(--vp-c-text-3);
  opacity: 0;
  transform: translateX(-2px);
  transition:
    opacity var(--blog-duration-fast, 150ms) var(--blog-ease, ease),
    transform var(--blog-duration-fast, 150ms) var(--blog-ease, ease),
    color var(--blog-duration-fast, 150ms) var(--blog-ease, ease);
}

.linkcard:hover .external-mark,
.linkcard:focus-visible .external-mark,
.linkcard:focus-within .external-mark {
  opacity: 1;
  transform: none;
  color: var(--vp-c-text-2);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.linkcard .description {
  flex: 1;
  min-width: 0;
  margin: 0;
  color: var(--vp-c-text-1);
}

.linkcard .description br {
  display: none;
}

.linkcard .description .title {
  display: block;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: var(--blog-fs-lg);
  font-weight: var(--blog-fw-semibold);
  line-height: var(--blog-lh-snug);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.linkcard.is-book .description .title {
  overflow: visible;
  white-space: normal;
  overflow-wrap: anywhere;
  text-overflow: clip;
}

.linkcard .description .subtitle {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  overflow: hidden;
  margin-top: 4px;
  color: var(--vp-c-text-2);
  font-size: var(--blog-fs-md);
  line-height: var(--blog-lh-relaxed);
}

.linkcard img {
  flex: 0 0 auto;
  margin: 0;
  max-height: 64px;
  object-fit: contain;
  background-color: var(--vp-c-bg-elv);
  border: 1px solid var(--vp-c-divider);
  border-radius: var(--blog-radius, 8px);
  padding: 4px;
}

.linkcard.block img {
  max-height: none;
  padding: 0;
  background-color: transparent;
}

.linkcard.block .description .subtitle {
  -webkit-line-clamp: 5;
  line-clamp: 5;
  min-height: calc(5 * 1.65em);
  cursor: help;
}

.linkcard.block .description .subtitle.has-book-detail {
  display: block;
  -webkit-line-clamp: unset;
  line-clamp: unset;
  min-height: 0;
}

.linkcard.block .description .subtitle:focus-visible {
  outline: 2px solid var(--blog-color-focus);
  outline-offset: 3px;
}

.linkcard-tooltip {
  position: fixed;
  z-index: 100;
  max-height: 45vh;
  overflow: auto;
  padding: 10px 12px;
  border: 1px solid var(--vp-c-divider);
  border-radius: var(--blog-radius, 8px);
  background-color: var(--vp-c-bg-elv);
  box-shadow: var(--blog-shadow-card, 0 8px 24px rgba(0, 0, 0, 0.12));
  color: var(--vp-c-text-2);
  font-size: var(--blog-fs-md);
  line-height: var(--blog-lh-relaxed);
  text-align: left;
  white-space: normal;
  overscroll-behavior: contain;
}

.linkcard-tooltip.is-follow {
  pointer-events: none;
  overflow: hidden;
}

.tip-pop-enter-active,
.tip-pop-leave-active {
  transition:
    opacity 160ms var(--blog-ease, ease),
    transform 160ms var(--blog-ease, ease);
  will-change: opacity, transform;
}

.tip-pop-leave-active {
  transition-duration: 110ms;
}

.linkcard-tooltip.tip-pop-leave-active {
  pointer-events: none;
}

.tip-pop-enter-from,
.tip-pop-leave-to {
  opacity: 0;
  transform: translateY(4px) scale(0.98);
}
</style>
