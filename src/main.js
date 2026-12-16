const API = '/.netlify/functions/contact'
const THEMES = [
  {key: 'auto', label: '自动'},
  {key: 'spring', label: '春'},
  {key: 'summer', label: '夏'},
  {key: 'autumn', label: '秋'},
  {key: 'winter', label: '冬'},
  {key: 'night', label: '夜'},
  {key: 'holiday', label: '节'}
]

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
  surname: $('surname'),
  message: $('message'),
  mask: $('phone-mask'),
  reveal: $('reveal'),
  privacyNote: document.querySelector('.privacy-note'),
  result: $('result'),
  status: $('status'),
  themeToggle: $('theme-toggle'),
  themeLabel: $('theme-label'),
  dialog: $('dialog'),
  question: $('question'),
  answer: $('answer'),
  verify: $('verify'),
  cancel: $('cancel')
}

let themeChoice = localStorage.getItem('movecar-theme') || 'auto'
let challengeToken = ''
let lastFocused = null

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
  els.themeLabel.textContent = themeChoice === 'auto' ? `自动 · ${label}` : label
}

const applyGreeting = () => {
  const now = new Date()
  const holiday = holidayName(now)
  els.greeting.textContent = holiday
    ? `${holiday}，打扰您了。`
    : `${timeGreeting(now.getHours())}，如有不便请联系车主。`
}

const setStatus = (text, isError = false) => {
  els.status.textContent = text
  els.status.classList.toggle('error', isError)
}

const loadConfig = async () => {
  try {
    const response = await fetch(API)
    if (!response.ok) throw new Error(String(response.status))
    const config = await response.json()
    els.surname.textContent = config.ownerLabel || '车主'
    els.message.textContent = config.message || '请简单验证后联系车主，通话时说明车牌与位置。'
    els.mask.textContent = config.phoneMask || ''
    els.mask.hidden = !config.phoneMask
  } catch {
    els.mask.textContent = '联系方式暂时不可用'
    els.mask.hidden = false
    setStatus('加载失败，请稍后重试。', true)
    els.reveal.disabled = true
  }
}

const askChallenge = async () => {
  const response = await fetch(`${API}?challenge=1`, {cache: 'no-store'})
  if (!response.ok) throw new Error(String(response.status))
  const data = await response.json()
  challengeToken = data.token
  lastFocused = document.activeElement
  els.question.textContent = `请计算：${data.question}`
  els.answer.value = ''
  els.dialog.hidden = false
  els.answer.focus()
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

  const text = document.createElement(href ? 'a' : 'span')
  text.className = 'contact-value'
  text.textContent = value
  if (href) {
    text.href = href
    if (href.startsWith('mailto:')) text.rel = 'noopener'
  }
  pill.append(labelEl, text)

  const copyButton = document.createElement('button')
  copyButton.type = 'button'
  copyButton.textContent = '复制'
  copyButton.addEventListener('click', () => copy(value, copyButton))

  item.append(pill, copyButton)
  return item
}

const copy = async (value, button) => {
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
  } catch {
    button.textContent = '请长按复制'
  }
  setTimeout(() => { button.textContent = '复制' }, 1600)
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
    setStatus('请先填写答案。', true)
    return
  }

  els.verify.disabled = true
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
    closeDialog()
    els.reveal.hidden = true
    els.privacyNote.hidden = true
    setStatus('请说明车牌与位置，感谢您的理解。')
  } catch (error) {
    setStatus(error.message === '验证未通过' ? '答案不正确，请再试一次。' : '暂时无法获取，请稍后重试。', true)
    els.answer.value = ''
    els.answer.focus()
  } finally {
    els.verify.disabled = false
  }
}

els.themeToggle.addEventListener('click', () => {
  const index = THEMES.findIndex((item) => item.key === themeChoice)
  themeChoice = THEMES[(index + 1) % THEMES.length].key
  localStorage.setItem('movecar-theme', themeChoice)
  applyTheme()
})

els.reveal.addEventListener('click', async () => {
  els.reveal.disabled = true
  setStatus('')
  try {
    await askChallenge()
  } catch {
    setStatus('验证加载失败，请稍后重试。', true)
  } finally {
    els.reveal.disabled = false
  }
})

els.cancel.addEventListener('click', () => {
  closeDialog()
  setStatus('')
})

els.verify.addEventListener('click', verifyAnswer)
els.answer.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') verifyAnswer()
})
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !els.dialog.hidden) closeDialog()
})

applyTheme()
applyGreeting()
loadConfig()
setInterval(() => {
  applyTheme()
  applyGreeting()
}, 60000)
