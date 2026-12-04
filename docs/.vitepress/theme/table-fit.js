// Canvas 估宽 + Range 行数复核；跨列/跨行表格保持原样
const MAX_LINES = 3
const MAX_ROUNDS = 3
const LATIN_TOKEN = /[A-Za-z0-9_+\-./:%@#=&?~$^'"[\](){}<>|\\,;!*]+/g

let canvasCtx
const measureText = (text, font) => {
    if (!canvasCtx) canvasCtx = document.createElement('canvas').getContext('2d')
    canvasCtx.font = font
    return canvasCtx.measureText(text).width
}

const fontOf = (cs) => `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`

const segmentsOf = (cell) => {
    const segments = []
    let nodes = []
    for (const node of cell.childNodes) {
        if (node.nodeName === 'BR') {
            if (nodes.length) segments.push(nodes)
            nodes = []
            continue
        }
        nodes.push(node)
    }
    if (nodes.length) segments.push(nodes)
    return segments
}

const segmentText = (nodes) =>
    nodes.map((node) => node.textContent || '').join('').replace(/\s+/g, ' ').trim()

const countLines = (nodes) => {
    const range = document.createRange()
    range.setStartBefore(nodes[0])
    range.setEndAfter(nodes[nodes.length - 1])
    const tops = []
    for (const rect of range.getClientRects()) {
        if (!rect.width && !rect.height) continue
        if (!tops.some((top) => Math.abs(top - rect.top) < 4)) tops.push(rect.top)
    }
    return Math.max(1, tops.length)
}

const cellLines = (cell) => {
    const segments = segmentsOf(cell)
    if (!segments.length) return 1
    return segments.reduce((max, nodes) => Math.max(max, countLines(nodes)), 0)
}

const cellNeed = (cell) => {
    const cs = getComputedStyle(cell)
    const padding = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight)
    const font = fontOf(cs)
    let need = 0
    for (const nodes of segmentsOf(cell)) {
        const text = segmentText(nodes)
        if (!text) continue
        const total = measureText(text, font)
        let longest = measureText('中', font)
        for (const token of text.match(LATIN_TOKEN) || []) {
            longest = Math.max(longest, measureText(token, font))
        }
        need = Math.max(need, longest, total / MAX_LINES)
    }
    return Math.ceil(need + padding) + 1
}

const resetTable = (table) => {
    table.querySelector(':scope > colgroup[data-table-fit]')?.remove()
    table.style.removeProperty('table-layout')
    table.style.removeProperty('width')
}

const applyWidths = (table, widths) => {
    let colgroup = table.querySelector(':scope > colgroup[data-table-fit]')
    if (!colgroup) {
        colgroup = document.createElement('colgroup')
        colgroup.dataset.tableFit = ''
        while (colgroup.children.length < widths.length) colgroup.appendChild(document.createElement('col'))
        table.insertBefore(colgroup, table.firstChild)
    }
    ;[...colgroup.children].forEach((col, index) => {
        col.style.width = widths[index] + 'px'
    })
    table.style.tableLayout = 'fixed'
    table.style.width = widths.reduce((sum, width) => sum + width, 0) + 'px'
}

const refine = (table, widths) => {
    const head = table.rows[0]
    if (!head) return
    const bodyRows = [...table.rows].slice(1)
    for (let round = 0; round < MAX_ROUNDS; round++) {
        let changed = false
        for (let index = 0; index < head.cells.length; index++) {
            const cells = bodyRows.map((row) => row.cells[index]).filter(Boolean)
            const maxLines = cells.reduce((max, cell) => Math.max(max, cellLines(cell)), 0)
            if (maxLines > MAX_LINES) {
                widths[index] = Math.ceil(widths[index] * Math.max(1.15, maxLines / MAX_LINES))
                changed = true
            }
        }
        if (!changed) return
        applyWidths(table, widths)
    }
}

const fitTable = (wrapper) => {
    const table = wrapper.querySelector(':scope > table')
    if (!table) return
    resetTable(table)
    const head = table.rows[0]
    if (!head?.cells.length || table.rows.length < 2) return
    if (table.querySelector('[colspan], [rowspan]')) return

    const bodyRows = [...table.rows].slice(1)
    const widths = [...head.cells].map((cell) => cell.getBoundingClientRect().width)
    const targets = [...widths]
    let changed = false

    for (let index = 0; index < head.cells.length; index++) {
        const cells = bodyRows.map((row) => row.cells[index]).filter(Boolean)
        const wrapped = cells.filter((cell) => cellLines(cell) > MAX_LINES)
        if (!wrapped.length) continue
        let need = Math.max(widths[index], head.cells[index].scrollWidth || 0)
        for (const cell of wrapped) need = Math.max(need, cellNeed(cell))
        if (need > widths[index] + 1) {
            targets[index] = need
            changed = true
        }
    }
    if (!changed) return

    applyWidths(table, targets)
    refine(table, targets)
}

export const fitTables = () => {
    if (typeof window === 'undefined') return
    document.querySelectorAll('.vp-doc .vp-table-wrapper').forEach((wrapper) => {
        try {
            fitTable(wrapper)
        } catch {
        }
        // CSS 用该标记结束测量前的隐藏
        wrapper.dataset.tableFit = 'done'
    })
}

let rafId = 0
export const fitTablesSoon = () => {
    if (typeof window === 'undefined') return
    cancelAnimationFrame(rafId)
    rafId = requestAnimationFrame(fitTables)
}

export const initTableFit = () => {
    if (typeof window === 'undefined') return
    const warmTableFonts = async () => {
        const specs = new Set()
        document.querySelectorAll('.vp-doc .vp-table-wrapper code, .vp-doc .vp-table-wrapper kbd').forEach((el) => {
            const cs = getComputedStyle(el)
            specs.add(`${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`)
        })
        if (!specs.size || !document.fonts?.load) return
        await Promise.race([
            Promise.all([...specs].map((spec) => document.fonts.load(spec).catch(() => {}))),
            new Promise((resolve) => setTimeout(resolve, 600))
        ])
    }
    const fonts = document.fonts?.ready || Promise.resolve()
    let timedOut = false
    Promise.race([
        fonts,
        new Promise((resolve) => setTimeout(() => {
            timedOut = true
            resolve()
        }, 400))
    ]).then(async () => {
        await warmTableFonts()
        fitTablesSoon()
        if (timedOut) fonts.then(() => fitTablesSoon())
    })
    window.addEventListener('resize', fitTablesSoon, {passive: true})
}
