import {normalizePlate} from './plate.mjs'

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

const NO_STORE = {'cache-control': 'no-store'}

// 每个车主的联系方式只存在于服务端配置中
const readOwners = (env) => {
  let configured = null
  try {
    const raw = env.MOVECAR_OWNERS
    if (typeof raw === 'string' && raw.trim()) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) configured = parsed.filter((item) => item && typeof item === 'object')
    }
  } catch {
  }

  const legacy = () => ({
    plate: '',
    surname: env.MOVECAR_SURNAME || '车主',
    gender: env.MOVECAR_GENDER || '',
    phone: env.MOVECAR_PHONE || '',
    wechat: env.MOVECAR_WECHAT || '',
    email: env.MOVECAR_EMAIL || ''
  })

  if (configured && configured.length) {
    const lookup = new Map()
    for (const item of configured) {
      const plate = normalizePlate(item.plate)
      if (!plate || lookup.has(plate)) continue
      lookup.set(plate, {
        plate,
        surname: String(item.surname || '车主'),
        gender: String(item.gender || ''),
        phone: String(item.phone || ''),
        wechat: String(item.wechat || ''),
        email: String(item.email || '')
      })
    }
    if (lookup.size) {
      // 默认车主：优先用 MOVECAR_DEFAULT_PLATE 指定，否则取第一位配置的车主
      const preferred = normalizePlate(env.MOVECAR_DEFAULT_PLATE)
      const fallback = (preferred && lookup.get(preferred)) || lookup.values().next().value
      return {plateRequired: true, lookup, fallback}
    }
  }

  return {plateRequired: false, lookup: new Map(), fallback: legacy()}
}

const ownerLabel = (owner) => {
  const gender = String(owner.gender || '').trim().toLowerCase()
  const title = ['female', 'woman', '女士', '女'].includes(gender) ? '女士'
    : ['male', 'man', '先生', '男'].includes(gender) ? '先生' : ''
  return `${owner.surname || '车主'}${title}`
}

const resolveOwner = (config, plateRaw) => {
  if (!config.plateRequired) return {owner: config.fallback, matched: true}
  const plate = normalizePlate(plateRaw)
  const owner = plate ? config.lookup.get(plate) : null
  return owner ? {owner, matched: true} : {owner: config.fallback, matched: false}
}

const publicConfig = (config, plateRaw) => {
  const {owner, matched} = resolveOwner(config, plateRaw)
  return {
    plateRequired: config.plateRequired,
    matched,
    plate: owner.plate,
    ownerLabel: ownerLabel(owner)
  }
}

const revealLog = new Map()
const usedNonces = new Map()

const checkRateLimit = (ip, env) => {
  const limit = Number(env.MOVECAR_RATE_LIMIT || 5)
  const windowMs = Number(env.MOVECAR_RATE_WINDOW_MS || 600000)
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

const createChallenge = async (secret, plate = '') => {
  const a = randomInt(2, 9)
  const b = randomInt(2, 9)
  const payload = base64url(JSON.stringify({
    a,
    b,
    plate,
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
  if (typeof token !== 'string' || !token.includes('.')) return null
  const [payload, signature] = token.split('.')
  if (await sign(payload, secret) !== signature) return null

  try {
    for (const [nonce, exp] of usedNonces) {
      if (exp < Date.now()) usedNonces.delete(nonce)
    }
    const data = JSON.parse(fromBase64url(payload))
    if (data.exp < Date.now() || usedNonces.has(data.nonce)) return null
    if (Number(answer) !== data.a + data.b) return null
    usedNonces.set(data.nonce, data.exp)
    return data
  } catch {
    return null
  }
}

export default async (request, env = {}, clientIp = '') => {
  const url = new URL(request.url)
  const config = readOwners(env)
  const plateRaw = url.searchParams.get('plate') || ''

  if (request.method === 'GET' && url.searchParams.get('challenge') === '1') {
    const secret = env.MOVECAR_CHALLENGE_SECRET
    if (!secret) return json({error: '服务尚未配置验证密钥'}, 500, NO_STORE)
    const {owner} = resolveOwner(config, plateRaw)
    const challenge = await createChallenge(secret, owner.plate)
    return json(challenge, 200, NO_STORE)
  }

  if (request.method === 'GET') {
    return json(publicConfig(config, plateRaw), 200, {'cache-control': 'public, max-age=60'})
  }

  if (request.method === 'POST') {
    const secret = env.MOVECAR_CHALLENGE_SECRET
    if (!secret) return json({error: '服务尚未配置验证密钥'}, 500, NO_STORE)

    let body
    try {
      body = await request.json()
    } catch {
      return json({error: '请求格式不正确'}, 400, NO_STORE)
    }

    const data = await verifyChallenge(body?.token, body?.answer, secret)
    if (!data) return json({error: '验证未通过'}, 400, NO_STORE)

    const owner = config.plateRequired ? config.lookup.get(data.plate) : config.fallback
    if (!owner) return json({error: '车主信息已变更，请重新获取'}, 409, NO_STORE)

    const ip = clientIp || request.headers.get('x-nf-client-connection-ip') || 'local'
    if (!checkRateLimit(ip, env)) {
      return json({error: '查询过于频繁，请稍后再试'}, 429, NO_STORE)
    }

    return json({
      plate: owner.plate,
      ownerLabel: ownerLabel(owner),
      phone: owner.phone,
      wechat: owner.wechat,
      email: owner.email
    }, 200, NO_STORE)
  }

  return json({error: '不支持的请求方法'}, 405, NO_STORE)
}
