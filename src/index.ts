import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { analyzeHandler } from './handlers/analyze'
import tsmcData from '../data/tsmc.json'
import nvidiaData from '../data/nvidia.json'

type Bindings = { ANTHROPIC_API_KEY: string; ASSETS: Fetcher }

const app = new Hono<{ Bindings: Bindings }>()

app.use('/api/*', cors())

app.get('/api/health', (c) => c.json({ status: 'ok' }))
app.get('/api/chain/tsmc', (c) => c.json(tsmcData))
app.get('/api/chain/nvidia', (c) => c.json(nvidiaData))
app.post('/api/analyze', analyzeHandler)

app.get('*', (c) => c.env.ASSETS.fetch(c.req.raw))

export default app
