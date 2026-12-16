import handleContact from '../../src/contact-handler.mjs'

export default async function onRequest({request, env, clientIp}) {
  const runtimeEnv = {...(globalThis.process?.env || {}), ...(env || {})}
  return handleContact(request, runtimeEnv, clientIp)
}
