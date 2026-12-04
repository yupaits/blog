<template>
  <span class="book-detail">
    <span class="book-badges">
      <span class="badge">{{ author }}</span>
      <span v-if="tag" class="badge badge-tag">{{ tag }}</span>
    </span>
    <span class="book-intro" v-html="intro"></span>
  </span>
</template>

<script setup>
const {author, tag, intro} = defineProps(['author', 'tag', 'intro'])
</script>

<style scoped>
.book-detail {
  display: inline-flex;
  flex-direction: column;
  gap: 6px;
}

.book-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.badge {
  cursor: default;
  color: var(--vp-c-text-2);
  border: 1px solid var(--vp-c-divider);
  border-radius: 4px;
  background-color: var(--blog-color-accent-soft);
  padding: 0 6px;
}

.badge-tag {
  background-color: var(--vp-badge-info-bg);
}

.book-intro {
  --book-intro-lines: 4;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: var(--book-intro-lines);
  line-clamp: var(--book-intro-lines);
  overflow: hidden;
  overflow-wrap: anywhere;
}
</style>