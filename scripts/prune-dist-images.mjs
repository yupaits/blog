import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'docs', '.vitepress', 'dist')
const sourceImages = path.join(dist, 'images')

if (!fs.existsSync(dist)) {
    console.error('未找到构建产物，请先执行 vitepress build docs')
    process.exit(1)
}

const walk = (dir, out = []) => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
        const full = path.join(dir, entry.name)
        if (entry.isDirectory()) walk(full, out)
        else out.push(full)
    }
    return out
}

// 安全闸：若仍有 HTML 引用 /images/，说明图片清单漏项，保留源图并直接失败。
const htmlFiles = walk(dist).filter(file => file.endsWith('.html'))
const leaked = htmlFiles.find(file => /["'(]\/images\//.test(fs.readFileSync(file, 'utf8')))
if (leaked) {
    console.error(`仍有页面引用 /images/，已保留源图目录：${path.relative(root, leaked)}`)
    process.exit(1)
}

if (!fs.existsSync(sourceImages)) {
    console.log('[prune] dist/images 不存在，跳过')
    process.exit(0)
}

const files = walk(sourceImages)
const bytes = files.reduce((sum, file) => sum + fs.statSync(file).size, 0)
fs.rmSync(sourceImages, {recursive: true, force: true})
console.log(`[prune] 已从 dist 移除源图目录：${files.length} 个文件，${(bytes / 1048576).toFixed(1)} MB`)
