<template>
  <a
    :href="link?.href"
    :target="link?.target"
    :aria-label="value"
    :title="value"
    class="link-btn"
  >
    <img
      v-if="iconSrc"
      class="link-btn__icon"
      :class="`link-btn__icon--${iconKey}`"
      :src="iconSrc"
      :alt="value"
    />
    <span v-else>{{ value }}</span>
  </a>
</template>

<script setup>
import {computed} from 'vue'

const props = defineProps(['value', 'link'])

const iconSources = {
  bilibili: '/icon/bilibili-logo.svg',
  gitea: '/icon/gitea.svg',
  github: '/icon/github.svg'
}

const iconKey = computed(() => String(props.value ?? '').toLowerCase())
const iconSrc = computed(() => iconSources[iconKey.value] ?? '')
</script>

<style scoped>
a.link-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--vp-c-border);
  border-radius: var(--blog-radius-sm);
  background-color: var(--vp-c-bg);
  box-sizing: border-box;
  padding: 5px 8px;
  height: 28px;
  line-height: 16px;
  font-size: var(--blog-fs-sm);
  white-space: nowrap;
  vertical-align: middle;
}

.link-btn__icon {
  display: block;
  width: 16px;
  height: 16px;
}

.link-btn__icon--bilibili {
  width: 32px;
  height: auto;
}

html.dark .link-btn__icon--github {
  filter: invert(1);
}

a.link-btn.link-btn:hover {
  text-decoration: none;
  background-color: var(--vp-c-bg-soft);
}

a[target='_blank'].link-btn::after {
  width: 0;
  height: 0;
  margin: 0;
  mask-image: none;
}
</style>