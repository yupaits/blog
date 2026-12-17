import {getPlateType, normalizePlate} from './plate.mjs'

const API = '/api/contact'
const PLATE_PARAM = 'plate'
const THEMES = [
  {key: 'auto', label: '自动'},
  {key: 'spring', label: '春'},
  {key: 'summer', label: '夏'},
  {key: 'autumn', label: '秋'},
  {key: 'winter', label: '冬'},
  {key: 'night', label: '夜'},
  {key: 'holiday', label: '节'}
]

const THEME_ICONS = {
  auto: '<path d="M4 12a8 8 0 0 1 14-5M20 12a8 8 0 0 1-14 5"/><path d="M18 4v4h-4M6 20v-4h4"/>',
  spring: '<path d="M20 4C11 4 5 8 4 15c4-3 8-4 12-3-4 1-7 3-9 6 8 1 13-4 13-14Z"/>',
  summer: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  autumn: '<path d="M12 3l2 4 4-2-2 5 4 1-4 2 2 5-5-2-1 4-2-4-5 2 2-5-4-2 4-1-2-5 4 2 2-4Z"/>',
  winter: '<path d="M12 2v20M2 12h20M5 5l14 14M19 5 5 19"/><path d="M9 4l3 3 3-3M9 20l3-3 3 3M4 9l3 3-3 3M20 9l-3 3 3 3"/>',
  night: '<path d="M20 15A8 8 0 0 1 9 4a8 8 0 1 0 11 11Z"/>',
  holiday: '<rect x="3" y="9" width="18" height="11" rx="1"/><path d="M3 13h18M12 9v11M12 9c-3 0-5-1-5-3s3-2 5 3Zm0 0c3 0 5-1 5-3s-3-2-5 3Z"/>'
}

const HOLIDAYS = {
  '01-01': '元旦安康',
  '05-01': '劳动节快乐',
  '10-01': '国庆快乐',
  '2026-02-17': '新春快乐',
  '2026-09-25': '中秋快乐',
  '2027-02-06': '新春快乐',
  '2027-09-15': '中秋快乐',
  '2028-01-26': '新春快乐',
  '2028-10-03': '中秋快乐'
}

const $ = (id) => document.getElementById(id)
const els = {
  greeting: $('greeting'),
  subhead: document.querySelector('.subhead'),
  surname: $('surname'),
  contactPanel: $('contact-panel'),
  plateDisplay: $('plate-display'),
  plateNumber: $('plate-number'),
  plateTag: $('plate-tag'),
  accessDenied: $('access-denied'),
  reveal: $('reveal'),
  privacyNote: document.querySelector('.privacy-note'),
  result: $('result'),
  status: $('status'),
  retry: $('retry'),
  themeToggle: $('theme-toggle'),
  dialog: $('dialog'),
  dialogCard: document.querySelector('.dialog-card'),
  question: $('question'),
  answer: $('answer'),
  verify: $('verify'),
  cancel: $('cancel')
}

let themeChoice = 'auto'
try { localStorage.removeItem('movecar-theme') } catch {}
let challengeToken = ''
let lastFocused = null
let currentPlate = ''

const timeGreeting = (hour) => {
  if (hour < 5) return '夜深了'
  if (hour < 10) return '早上好'
  if (hour < 12) return '上午好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  if (hour < 22) return '晚上好'
  return '夜深了'
}

const holidayName = (now) => {
  const md = `${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const full = `${now.getFullYear()}-${md}`
  return HOLIDAYS[full] || HOLIDAYS[md] || ''
}

const seasonTheme = (month) => {
  if (month >= 3 && month <= 5) return 'spring'
  if (month >= 6 && month <= 8) return 'summer'
  if (month >= 9 && month <= 11) return 'autumn'
  return 'winter'
}

const resolveTheme = (now = new Date()) => {
  if (themeChoice !== 'auto') return themeChoice
  if (holidayName(now)) return 'holiday'
  if (now.getHours() < 6 || now.getHours() >= 19) return 'night'
  return seasonTheme(now.getMonth() + 1)
}

const applyTheme = () => {
  const resolved = resolveTheme()
  document.documentElement.dataset.theme = resolved
  const label = THEMES.find((item) => item.key === resolved)?.label || resolved
  els.themeToggle.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${THEME_ICONS[resolved] || THEME_ICONS.auto}</svg>`
  els.themeToggle.setAttribute('aria-label', `当前主题：${label}，点击切换`)
}

const applyGreeting = () => {
  const now = new Date()
  const holiday = holidayName(now)
  els.greeting.textContent = holiday
    ? `${holiday}，打扰您了。`
    : `${timeGreeting(now.getHours())}，如有不便请联系车主。`
}

const setStatus = (text, type = 'info') => {
  els.status.textContent = text
  els.status.classList.toggle('error', type === 'error')
  els.status.classList.toggle('success', type === 'success')
}

const setLoading = (button, loading, text) => {
  button.classList.toggle('is-loading', loading)
  button.setAttribute('aria-busy', String(loading))
  if (text) button.dataset.idleText = text
  button.textContent = loading ? '处理中…' : (button.dataset.idleText || text)
}

const shakeDialog = () => {
  els.dialogCard.classList.remove('is-shake')
  void els.dialogCard.offsetWidth
  els.dialogCard.classList.add('is-shake')
}

const readPlateParam = () => normalizePlate(new URLSearchParams(location.search).get(PLATE_PARAM) || '')

const writePlateParam = (plate) => {
  const url = new URL(location.href)
  if (plate) url.searchParams.set(PLATE_PARAM, plate)
  else url.searchParams.delete(PLATE_PARAM)
  history.replaceState(null, '', url)
}

const showOwner = (config) => {
  const matched = config.matched === true
  els.result.hidden = true
  els.result.replaceChildren()
  els.accessDenied.hidden = matched
  els.subhead.hidden = !matched
  els.contactPanel.hidden = !matched
  els.reveal.hidden = !matched
  els.privacyNote.hidden = !matched

  if (!matched) {
    els.plateNumber.textContent = ''
    els.plateTag.hidden = true
    delete els.plateDisplay.dataset.plateType
    els.plateDisplay.hidden = true
    els.reveal.disabled = true
    document.title = '需要挪车？'
    return
  }

  const ownerLabel = config.ownerLabel || '车主'
  els.surname.textContent = ownerLabel
  document.title = `需要挪车？联系${ownerLabel}`
  const plate = normalizePlate(config.plate)
  const plateType = getPlateType(plate)
  els.plateNumber.textContent = plate
  els.plateDisplay.dataset.plateType = plateType
  els.plateTag.hidden = plateType !== 'green'
  els.plateDisplay.hidden = !plate
  els.reveal.disabled = false
}

const loadConfig = async () => {
  els.retry.hidden = true
  els.accessDenied.hidden = true
  els.subhead.hidden = true
  els.contactPanel.hidden = true
  els.reveal.hidden = true
  els.reveal.disabled = true
  els.plateDisplay.hidden = true
  setLoading(els.reveal, true, '立即获取车主电话')
  currentPlate = readPlateParam()
  try {
    const query = currentPlate ? `?${PLATE_PARAM}=${encodeURIComponent(currentPlate)}` : ''
    const response = await fetch(`${API}${query}`)
    if (!response.ok) throw new Error(String(response.status))
    const config = await response.json()
    showOwner(config)
    // 用服务端返回的匹配车牌作为后续验证依据
    currentPlate = normalizePlate(config.plate)
    if (currentPlate) writePlateParam(currentPlate)
    setStatus('')
  } catch {
    els.plateDisplay.hidden = true
    els.accessDenied.hidden = true
    els.subhead.hidden = true
    els.contactPanel.hidden = true
    els.reveal.hidden = true
    setStatus('加载失败，请稍后重试。', 'error')
    els.retry.hidden = false
    els.reveal.disabled = true
  } finally {
    setLoading(els.reveal, false)
  }
}

const askChallenge = async () => {
  const query = currentPlate ? `?challenge=1&${PLATE_PARAM}=${encodeURIComponent(currentPlate)}` : '?challenge=1'
  const response = await fetch(`${API}${query}`, {cache: 'no-store'})
  if (!response.ok) throw new Error(String(response.status))
  const data = await response.json()
  challengeToken = data.token
  lastFocused = document.activeElement
  els.question.textContent = `请计算：${data.question}`
  els.answer.value = ''
  els.dialog.hidden = false
  els.answer.focus()
  els.answer.select()
}

const closeDialog = () => {
  els.dialog.hidden = true
  challengeToken = ''
  lastFocused?.focus?.()
}

const row = (label, value, href) => {
  const item = document.createElement('div')
  item.className = 'result-row'

  const pill = document.createElement('span')
  pill.className = 'contact-pill'

  const labelEl = document.createElement('span')
  labelEl.className = 'contact-label'
  labelEl.textContent = label

  const scroll = document.createElement('span')
  scroll.className = 'contact-value-scroll'
  scroll.tabIndex = 0

  const text = document.createElement(href ? 'a' : 'span')
  text.className = 'contact-value'
  text.textContent = value
  if (href) {
    text.href = href
    if (href.startsWith('mailto:')) text.rel = 'noopener'
  }
  scroll.append(text)
  pill.append(labelEl, scroll)

  const copyButton = document.createElement('button')
  copyButton.type = 'button'
  copyButton.textContent = '复制'
  copyButton.addEventListener('click', () => copy(value, copyButton))

  item.append(pill, copyButton)
  return item
}

const copy = async (value, button) => {
  const idle = button.dataset.idleText || button.textContent
  button.dataset.idleText = idle
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value)
    } else {
      const input = document.createElement('textarea')
      input.value = value
      input.style.position = 'fixed'
      input.style.opacity = '0'
      document.body.append(input)
      input.select()
      document.execCommand('copy')
      input.remove()
    }
    button.textContent = '已复制'
    button.classList.add('is-copied')
  } catch {
    button.textContent = '请长按复制'
  }
  setTimeout(() => {
    button.textContent = idle
    button.classList.remove('is-copied')
  }, 1600)
}

const renderContact = (data) => {
  els.result.replaceChildren()
  if (data.phone) {
    const call = document.createElement('a')
    call.className = 'call-button'
    call.href = `tel:${data.phone.replace(/\s|-/g, '')}`
    call.textContent = `拨打 ${data.phone}`
    const copyButton = document.createElement('button')
    copyButton.type = 'button'
    copyButton.textContent = '复制号码'
    copyButton.dataset.idleText = '复制号码'
    copyButton.addEventListener('click', () => copy(data.phone, copyButton))
    const phoneRow = document.createElement('div')
    phoneRow.className = 'result-row'
    phoneRow.append(call, copyButton)
    els.result.append(phoneRow)
  }
  if (data.wechat) els.result.append(row('微信', data.wechat))
  if (data.email) els.result.append(row('邮箱', data.email, `mailto:${data.email}`))
  els.result.hidden = els.result.childElementCount === 0
}

const verifyAnswer = async () => {
  if (!challengeToken || !els.answer.value.trim()) {
    setStatus('请先填写答案。', 'error')
    shakeDialog()
    els.answer.focus()
    return
  }

  els.verify.disabled = true
  setLoading(els.verify, true, '确认')
  setStatus('')
  try {
    const response = await fetch(API, {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({token: challengeToken, answer: els.answer.value.trim()})
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || String(response.status))
    renderContact(data)
    els.reveal.hidden = true
    els.privacyNote.hidden = true
    lastFocused = null
    closeDialog()
    els.result.querySelector('.call-button')?.focus?.()
    setStatus('请说明车牌与位置，感谢您的理解。', 'success')
  } catch (error) {
    setStatus(error.message === '验证未通过' ? '答案不正确，请再试一次。' : '暂时无法获取，请稍后重试。', 'error')
    shakeDialog()
    els.answer.value = ''
    els.answer.focus()
    els.answer.select()
  } finally {
    els.verify.disabled = false
    setLoading(els.verify, false)
  }
}

els.themeToggle.addEventListener('click', () => {
  const index = THEMES.findIndex((item) => item.key === themeChoice)
  themeChoice = THEMES[(index + 1) % THEMES.length].key
  applyTheme()
})

els.reveal.addEventListener('click', async () => {
  els.reveal.disabled = true
  setLoading(els.reveal, true)
  setStatus('')
  try {
    await askChallenge()
  } catch {
    setStatus('验证加载失败，请稍后重试。', 'error')
  } finally {
    els.reveal.disabled = false
    setLoading(els.reveal, false)
  }
})

els.retry.addEventListener('click', loadConfig)

els.cancel.addEventListener('click', () => {
  closeDialog()
  setStatus('')
})

els.verify.addEventListener('click', verifyAnswer)
els.answer.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') verifyAnswer()
})
document.addEventListener('keydown', (event) => {
  if (els.dialog.hidden) return
  if (event.key === 'Escape') {
    closeDialog()
    return
  }
  if (event.key !== 'Tab') return
  const focusables = [els.answer, els.cancel, els.verify]
  const index = focusables.indexOf(document.activeElement)
  if (index === -1) {
    event.preventDefault()
    els.answer.focus()
    return
  }
  const next = event.shiftKey
    ? (index - 1 + focusables.length) % focusables.length
    : (index + 1) % focusables.length
  event.preventDefault()
  focusables[next].focus()
})

applyTheme()
applyGreeting()
loadConfig()
setInterval(() => {
  applyTheme()
  applyGreeting()
}, 60000)
