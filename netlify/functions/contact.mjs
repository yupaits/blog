const encoder = new TextEncoder()

const base64url = (value) => Buffer.from(value).toString('base64url')
const fromBase64url = (value) => Buffer.from(value, 'base64url').toString()
const randomInt = (min, max) => min + crypto.getRandomValues(new Uint32Array(1))[0] % (max - min + 1)

const sign = async (payload, secret) => {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    {name: 'HMAC', hash: 'SHA-256'},
    false,
    ['sign']
  )
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(payload))
  return Buffer.from(signature).toString('base64url')
}

const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status,
  headers: {'content-type': 'application/json; charset=utf-8', ...headers}
})

const maskPhone = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '')
  if (digits.length < 7) return ''
  return `${digits.slice(0, 3)}${'*'.repeat(digits.length - 5)}${digits.slice(-2)}`
}

const revealLog = new Map()
const usedNonces = new Map()

const checkRateLimit = (ip) => {
  const limit = Number(process.env.MOVECAR_RATE_LIMIT || 5)
  const windowMs = Number(process.env.MOVECAR_RATE_WINDOW_MS || 600000)
  const now = Date.now()
  const hits = (revealLog.get(ip) || []).filter((time) => now - time < windowMs)
  if (hits.length >= limit) {
    revealLog.set(ip, hits)
    return false
  }
  hits.push(now)
  revealLog.set(ip, hits)
  return true
}

const ownerLabel = () => {
  const gender = String(process.env.MOVECAR_GENDER || '').trim().toLowerCase()
  const title = ['female', 'woman', '女士', '女'].includes(gender) ? '女士'
    : ['male', 'man', '先生', '男'].includes(gender) ? '先生' : ''
  return `${process.env.MOVECAR_SURNAME || '车主'}${title}`
}

const publicConfig = () => ({
  ownerLabel: ownerLabel(),
  phoneMask: maskPhone(process.env.MOVECAR_PHONE),
  message: process.env.MOVECAR_MESSAGE || '请先完成简单验证，再联系车主。通话时请说明车牌与停车位置。'
})

const createChallenge = async (secret) => {
  const a = randomInt(2, 9)
  const b = randomInt(2, 9)
  const payload = base64url(JSON.stringify({
    a,
    b,
    exp: Date.now() + 300000,
    nonce: crypto.randomUUID()
  }))
  const signature = await sign(payload, secret)
  return {
    token: `${payload}.${signature}`,
    question: `${a} + ${b} = ?`
  }
}

const verifyChallenge = async (token, answer, secret) => {
  if (typeof token !== 'string' || !token.includes('.')) return false
  const [payload, signature] = token.split('.')
  if (await sign(payload, secret) !== signature) return false

  try {
    for (const [nonce, exp] of usedNonces) {
      if (exp < Date.now()) usedNonces.delete(nonce)
    }
    const data = JSON.parse(fromBase64url(payload))
    if (data.exp < Date.now() || usedNonces.has(data.nonce)) return false
    if (Number(answer) !== data.a + data.b) return false
    usedNonces.set(data.nonce, data.exp)
    return true
  } catch {
    return false
  }
}

export default async (request) => {
  const url = new URL(request.url)

  if (request.method === 'GET' && url.searchParams.get('challenge') === '1') {
    const secret = process.env.MOVECAR_CHALLENGE_SECRET
    if (!secret) return json({error: '服务尚未配置验证密钥'}, 500, {'cache-control': 'no-store'})
    const challenge = await createChallenge(secret)
    return json(challenge, 200, {'cache-control': 'no-store'})
  }

  if (request.method === 'GET') {
    return json(publicConfig(), 200, {'cache-control': 'public, max-age=60'})
  }

  if (request.method === 'POST') {
    const secret = process.env.MOVECAR_CHALLENGE_SECRET
    if (!secret) return json({error: '服务尚未配置验证密钥'}, 500, {'cache-control': 'no-store'})

    let body
    try {
      body = await request.json()
    } catch {
      return json({error: '请求格式不正确'}, 400, {'cache-control': 'no-store'})
    }

    if (!await verifyChallenge(body?.token, body?.answer, secret)) {
      return json({error: '验证未通过'}, 400, {'cache-control': 'no-store'})
    }

    const ip = request.headers.get('x-nf-client-connection-ip') || 'local'
    if (!checkRateLimit(ip)) {
      return json({error: '查询过于频繁，请稍后再试'}, 429, {'cache-control': 'no-store'})
    }

    return json({
      phone: process.env.MOVECAR_PHONE || '',
      wechat: process.env.MOVECAR_WECHAT || '',
      email: process.env.MOVECAR_EMAIL || ''
    }, 200, {'cache-control': 'no-store'})
  }

  return json({error: '不支持的请求方法'}, 405, {'cache-control': 'no-store'})
}
