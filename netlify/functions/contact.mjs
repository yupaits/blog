import handleContact from '../../src/contact-handler.mjs'

export default async (request) => handleContact(request, process.env)
