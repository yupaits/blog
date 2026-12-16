import {defineConfig, loadEnv} from 'vite'
import contact from './cloud-functions/api/contact.js'

const readBody = async (req) => {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  return Buffer.concat(chunks).toString()
}

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), '')
  Object.assign(process.env, env)

  return {
    plugins: [{
      name: 'contact-api-dev',
      configureServer(server) {
        server.middlewares.use('/api/contact', async (req, res) => {
          const body = req.method === 'POST' ? await readBody(req) : undefined
          const request = new Request(`http://localhost/api/contact${req.url}`, {
            method: req.method,
            headers: req.headers,
            body
          })
          const response = await contact({
            request,
            env: process.env,
            clientIp: req.socket?.remoteAddress || 'local'
          })
          res.statusCode = response.status
          response.headers.forEach((value, key) => res.setHeader(key, value))
          res.end(await response.text())
        })
      }
    }]
  }
})
