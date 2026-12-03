import {computed} from 'vue'
import {useRoute} from 'vitepress'

export const usePageUrl = () => {
    const route = useRoute()
    const origin = typeof window === 'undefined' ? '' : window.location.origin
    return computed(() => `${origin}${route.path}`)
}
