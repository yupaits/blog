const PRIMARY_CATEGORY_NAMES = ['技术博客', '软件开发', '文章收录']
const SECONDARY_CATEGORY_NAMES = ['个人项目', '生活记录']

// 首页内容栏目清单，供 home.data.mjs 复用，避免栏目增删时两处漏改
export const CATEGORY_NAMES = [...PRIMARY_CATEGORY_NAMES, ...SECONDARY_CATEGORY_NAMES]

const categoryNav = (name) => ({
    text: name,
    link: `/${name}/`,
    activeMatch: `/${name}/`
})

export default [
    ...PRIMARY_CATEGORY_NAMES.map(categoryNav),
    {
        text: '更多',
        items: [
            {
                text: '个人中心',
                items: SECONDARY_CATEGORY_NAMES.map(categoryNav)
            },
            {
                text: '站点收录',
                items: [
                    {text: '行业博客', link: '/站点收录/行业博客'},
                    {text: 'AI生产力', link: '/站点收录/AI生产力'},
                ]
            },
            {text: 'yupaits的博客', link: 'https://blog.yupaits.top/'},
        ]
    },
]
