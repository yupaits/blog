<script setup>
import {computed} from 'vue'
import {useData} from 'vitepress'

const {theme} = useData()
const icp = computed(() => String(theme.value.icp || '').trim())
</script>

<template>
  <div v-if="icp" class="site-beian">
    <a
      class="site-beian__link"
      href="https://beian.miit.gov.cn/"
      target="_blank"
      rel="noopener noreferrer"
    >{{ icp }}</a>
  </div>
</template>

<style scoped>
.site-beian {
    margin: 4px auto 20px;
    padding: 0 12px;
    color: var(--vp-c-text-2);
    font-size: 13px;
    line-height: 1.5;
    text-align: center;
}

.site-beian__link {
    display: inline-block;
    max-width: 100%;
    white-space: nowrap;
    color: inherit;
    text-decoration: none;
}

.site-beian__link:hover {
    color: var(--vp-c-brand-1);
    text-decoration: underline;
}
</style>
