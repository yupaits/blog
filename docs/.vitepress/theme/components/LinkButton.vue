<template>
  <a :href="link?.href" :target="link?.target" class="link-btn">{{ value }}</a>
</template>

<script setup>
const {value, link} = defineProps(['value', 'link'])
</script>

<style scoped>
a.link-btn {
  border: 1px solid var(--vp-c-border);
  border-radius: var(--blog-radius-sm);
  background-color: var(--vp-c-bg);
  padding: 5px 10px;
  height: 16px;
  line-height: 16px;
  font-size: var(--blog-fs-sm);
  white-space: nowrap;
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