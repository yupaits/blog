<script setup>
defineProps({
    timestamp: {type: String, default: ''},
    type: {type: String, default: 'info'},
    size: {type: String, default: 'normal'},
    hollow: {type: Boolean, default: false}
})
</script>

<template>
    <li class="timeline-item" :class="[`is-${type}`, `is-${size}`]">
        <span class="timeline-item__tail" aria-hidden="true"></span>
        <span class="timeline-item__node" :class="{'is-hollow': hollow}" aria-hidden="true"></span>
        <div class="timeline-item__wrapper">
            <div v-if="timestamp" class="timeline-item__timestamp">{{ timestamp }}</div>
            <div class="timeline-item__content">
                <slot/>
            </div>
        </div>
    </li>
</template>
