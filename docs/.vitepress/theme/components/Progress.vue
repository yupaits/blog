<template>
  <div :style="{ width: `${width ?? '100%'}` }" class="progress-container">
    <div v-if="label" :style="{ width: `${labelWidth ?? '120px'}` }" class="progress-label">{{ label }}</div>
    <div class="progress-bar" role="progressbar" :aria-valuenow="percent || 0" aria-valuemin="0" aria-valuemax="100"
         :aria-label="label || '进度'">
      <div :style="{ width: `${percent || 0}%` }" class="progress-value"></div>
    </div>
    <div v-if="percent !== undefined && percent !== null" class="percentage-label">
      <span v-if="percent >= 100">✔</span>
      <span v-else style="font-style: italic;">{{ percent || 0 }}%</span>
    </div>
  </div>
</template>

<script setup>
const {label, width, labelWidth, percent} = defineProps(['label', 'width', 'labelWidth', 'percent'])
</script>

<style scoped>
.progress-container {
  display: flex;
  align-items: center;
  gap: 8px;
  line-height: 36px;
}

.progress-label {
  text-align: right;
  font-size: var(--blog-fs-md);
  color: var(--vp-c-text-1);
}

.percentage-label {
  min-width: 48px;
  text-align: right;
  font-size: var(--blog-fs-sm);
  color: var(--vp-c-text-1);
}

.progress-bar {
  width: 100%;
  max-width: 100%;
  height: 8px;
  background-color: var(--vp-c-gray-soft);
  border-radius: 4px;
  position: relative;
  overflow: hidden;
}

.progress-value {
  position: absolute;
  height: 100%;
  background-image: linear-gradient(to right, var(--blog-color-accent-decor), var(--blog-color-accent));
  border-radius: inherit;
  transition: width var(--blog-duration, 250ms) var(--blog-ease, ease);
}
</style>