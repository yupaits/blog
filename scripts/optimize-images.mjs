import fs from 'node:fs/promises'
import path from 'node:path'
import {createHash} from 'node:crypto'
import sharp from 'sharp'

const ROOT = path.resolve('docs')
const SRC_DIR = path.join(ROOT, 'public', 'images')
const OUT_DIR = path.join(ROOT, 'public', 'images-opt')
const MANIFEST = path.join(ROOT, 'public', 'images-opt', 'image-manifest.json')
const MAX_WIDTH = 1400
const MIN_BYTES = 200 * 1024
const QUALITY = 78
const STRICT = process.env.CI === 'true' || process.env.NODE_ENV === 'production'
const EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif', '.svg'])
const OPTIMIZABLE = new Set(['.png', '.jpg', '.jpeg', '.webp'])
const DIRECT_ONLY = new Set(['.gif', '.avif', '.svg'])

const walk = async (dir, base = '') => {
    const entries = await fs.readdir(dir, {withFileTypes: true})
    const files = []
    for (const entry of entries) {
        const rel = path.join(base, entry.name)
        if (entry.isDirectory()) {
            files.push(...await walk(path.join(dir, entry.name), rel))
        } else if (EXTS.has(path.extname(entry.name).toLowerCase())) {
            files.push(rel)
        }
    }
    return files
}

const statFile = async (file) => {
    try {
        return await fs.stat(file)
    } catch {
        return null
    }
}

const key = (rel) => '/images/' + rel.split(path.sep).join('/')
const toOutSrc = (rel) => '/images-opt/' + rel.split(path.sep).join('/')
const optimizedRel = (rel) => rel.replace(/\.(png|jpe?g|webp)$/i, '.webp')
const entry = (src, width, height, stat, fingerprint, extra = {}) => ({
    src,
    width,
    height,
    bytes: stat.size,
    ...fingerprint,
    ...extra
})

const hashFile = async (file) => createHash('sha1').update(await fs.readFile(file)).digest('hex')

const readManifest = async (file) => {
    try {
        return JSON.parse(await fs.readFile(file, 'utf8'))
    } catch {
        return {}
    }
}

const copyOriginal = async (srcFile, outFile) => {
    await fs.mkdir(path.dirname(outFile), {recursive: true})
    await fs.copyFile(srcFile, outFile)
    return fs.stat(outFile)
}

const svgSizeToPx = (raw) => {
    const match = String(raw).trim().match(/^(-?\d+(?:\.\d+)?)(px|ex|em|pt|pc|mm|cm|in)?$/i)
    if (!match) return 0
    const value = Number.parseFloat(match[1])
    const unit = (match[2] || 'px').toLowerCase()
    const factors = {
        px: 1,
        ex: 8,
        em: 16,
        pt: 4 / 3,
        pc: 16,
        mm: 96 / 25.4,
        cm: 96 / 2.54,
        in: 96
    }
    return Number.isFinite(value) ? value * (factors[unit] || 1) : 0
}

const readSvgSize = async (file) => {
    const text = await fs.readFile(file, 'utf8')
    const tag = text.match(/<svg\b[^>]*>/i)?.[0] || ''
    const attr = (name) => {
        const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`, 'i'))
        return match ? svgSizeToPx(match[1]) : 0
    }
    return {width: attr('width'), height: attr('height')}
}

const main = async () => {
    await fs.mkdir(OUT_DIR, {recursive: true})
    const files = await walk(SRC_DIR)
    const prevManifest = await readManifest(MANIFEST)
    const manifest = {}
    const used = new Set()
    let sourceBytes = 0
    let outputBytes = 0
    let converted = 0
    let noGain = 0
    let passthrough = 0
    let reused = 0
    let failed = 0

    for (const rel of files) {
        const srcFile = path.join(SRC_DIR, rel)
        const srcStat = await statFile(srcFile)
        if (!srcStat) continue
        const url = key(rel)
        sourceBytes += srcStat.size
        const fingerprint = {srcBytes: srcStat.size, srcHash: await hashFile(srcFile)}
        const ext = path.extname(rel).toLowerCase()
        const prev = prevManifest[url]
        // 以内容哈希复用产物，CI 不依赖 mtime
        if (prev && prev.srcBytes === fingerprint.srcBytes && prev.srcHash === fingerprint.srcHash
            && prev.src?.startsWith('/images-opt/')) {
            const prevOut = path.join(OUT_DIR, prev.src.slice('/images-opt/'.length))
            const prevStat = await statFile(prevOut)
            if (prevStat) {
                used.add(prevOut)
                manifest[url] = {...prev, bytes: prevStat.size}
                outputBytes += prevStat.size
                if (prev.passthrough) passthrough++
                else if (prev.noGain) noGain++
                else reused++
                continue
            }
        }

        let meta = null
        if (ext === '.svg') {
            meta = await readSvgSize(srcFile)
        } else {
            try {
                meta = await sharp(srcFile).metadata()
            } catch {
                if (!DIRECT_ONLY.has(ext)) failed++
            }
        }
        const {width = 0, height = 0} = meta || {}
        const canOptimize = OPTIMIZABLE.has(ext)
        const needResize = canOptimize && width > MAX_WIDTH
        const needCompress = canOptimize && srcStat.size > MIN_BYTES

        if (!meta || !needResize && !needCompress) {
            const directFile = path.join(OUT_DIR, rel)
            const copied = await copyOriginal(srcFile, directFile)
            used.add(directFile)
            const extra = meta ? {noGain: true} : {passthrough: true}
            manifest[url] = entry(toOutSrc(rel), width, height, copied, fingerprint, extra)
            outputBytes += copied.size
            if (meta) noGain++
            else passthrough++
            continue
        }

        const webpFile = path.join(OUT_DIR, optimizedRel(rel))
        const directFile = path.join(OUT_DIR, rel)
        try {
            const buffer = await sharp(srcFile)
                .resize({width: needResize ? MAX_WIDTH : undefined, withoutEnlargement: true})
                .webp({quality: QUALITY, effort: 4})
                .toBuffer()
            await fs.mkdir(path.dirname(webpFile), {recursive: true})
            await fs.writeFile(webpFile, buffer)
            const outMeta = await sharp(buffer).metadata()
            const finalStat = await statFile(webpFile)
            if (!finalStat) throw new Error('压缩产物不存在')

            if (finalStat.size >= srcStat.size * 0.95) {
                await fs.unlink(webpFile).catch(() => {
                })
                const copied = await copyOriginal(srcFile, directFile)
                used.add(directFile)
                manifest[url] = entry(toOutSrc(rel), outMeta.width || width, outMeta.height || height, copied, fingerprint, {noGain: true})
                outputBytes += copied.size
                noGain++
                continue
            }

            used.add(webpFile)
            manifest[url] = entry(toOutSrc(optimizedRel(rel)), outMeta.width || width, outMeta.height || height, finalStat, fingerprint)
            outputBytes += finalStat.size
            converted++
        } catch (e) {
            failed++
            await fs.unlink(webpFile).catch(() => {
            })
            const copied = await copyOriginal(srcFile, directFile)
            used.add(directFile)
            manifest[url] = entry(toOutSrc(rel), width, height, copied, fingerprint, {passthrough: true})
            outputBytes += copied.size
            passthrough++
            console.error(`[images] ${rel} 优化失败，已回退原图：`, e.message)
        }
    }

    const prune = async (dir) => {
        const entries = await fs.readdir(dir, {withFileTypes: true}).catch(() => [])
        for (const entry of entries) {
            const file = path.join(dir, entry.name)
            if (entry.isDirectory()) {
                await prune(file)
                const left = await fs.readdir(file).catch(() => [])
                if (!left.length) await fs.rmdir(file).catch(() => {
                })
            } else if (entry.name !== 'image-manifest.json' && !used.has(file)) {
                await fs.unlink(file).catch(() => {
                })
            }
        }
    }
    await prune(OUT_DIR)

    await fs.mkdir(path.dirname(MANIFEST), {recursive: true})
    await fs.writeFile(MANIFEST, JSON.stringify(manifest))

    const mb = (n) => (n / 1024 / 1024).toFixed(1)
    console.log(`[images] ${files.length} 张，转码 ${converted} 张，直出 ${passthrough} 张，跳过 ${noGain + reused} 张（无收益 ${noGain} / 复用 ${reused}），失败 ${failed} 张`)
    console.log(`[images] 源图 ${mb(sourceBytes)}MB → 页面实际使用 ${mb(outputBytes)}MB`)
    if (STRICT && failed > 0) process.exitCode = 1
}

main().catch((e) => {
    console.error('[images] 优化失败：', e)
    process.exitCode = STRICT ? 1 : 0
})
