import handleContact from '../../src/contact-handler.mjs'

export default async ({request, env, clientIp}) => handleContact(request, env || {}, clientIp)
