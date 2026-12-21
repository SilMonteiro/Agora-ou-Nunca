import 'dotenv/config'
import cors from 'cors'
import express from 'express'
import { authRouter } from './routes/auth.js'
import { adminRouter } from './routes/admin.js'
import { publicacoesRouter } from './routes/publicacoes.js'

const app = express()
const port = Number(process.env.PORT) || 3000
const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173'

app.use(cors({ origin: frontendUrl }))
app.use(express.json({ limit: '1mb' })) // textos longos cabem (o padrão é 100 KB)

// Rotas
app.use('/api/auth', authRouter)
app.use('/api/publicacoes', publicacoesRouter)
app.use('/api/admin', adminRouter)

app.get('/api/health', (_request, response) => {
  response.json({
    status: 'ok',
    service: 'agora-ou-nunca-backend',
    timestamp: new Date().toISOString(),
  })
})

app.listen(port, () => {
  console.log(`Backend rodando em http://localhost:${port}`)
})
