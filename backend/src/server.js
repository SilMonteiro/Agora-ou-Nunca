import 'dotenv/config'
import cors from 'cors'
import express from 'express'
import { authRouter } from './routes/auth.js'
import { publicacoesRouter } from './routes/publicacoes.js'

const app = express()
const port = Number(process.env.PORT) || 3000
const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173'

app.use(cors({ origin: frontendUrl }))
app.use(express.json())

// Rotas
app.use('/api/auth', authRouter)
app.use('/api/publicacoes', publicacoesRouter)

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
