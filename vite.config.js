import {defineConfig, loadEnv} from 'vite'
import contact from './netlify/functions/contact.mjs'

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
      name: 'netlify-functions-dev',
      configureServer(server) {
        server.middlewares.use('/.netlify/functions/contact', async (req, res) => {
          const body = req.method === 'POST' ? await readBody(req) : undefined
          const request = new Request(`http://localhost/.netlify/functions/contact${req.url}`, {
            method: req.method,
            headers: req.headers,
            body
          })
          const response = await contact(request)
          res.statusCode = response.status
          response.headers.forEach((value, key) => res.setHeader(key, value))
          res.end(await response.text())
        })
      }
    }]
  }
})
