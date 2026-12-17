import { Router } from 'express'
import { prisma } from '../db.js'

// Rotas públicas: qualquer visitante do site pode usar, sem login.
// Só mostram textos com status "publicado"; rascunhos nunca saem daqui.
export const publicacoesRouter = Router()

// GET /api/publicacoes: lista para a página inicial e "Todas as publicações".
// Não envia o texto completo, só o necessário para os cartões; fica mais leve.
publicacoesRouter.get('/', async (_request, response) => {
  try {
    const publicacoes = await prisma.publicacao.findMany({
      where: { status: 'publicado' },
      orderBy: { publicado_em: 'desc' }, // da mais nova para a mais antiga
      select: {
        titulo: true,
        slug: true,
        resumo: true,
        tipo: true,
        publicado_em: true,
      },
    })

    return response.json({ publicacoes })
  } catch (error) {
    console.error('[publicacoes/listar]', error)
    return response.status(500).json({ error: 'Erro interno no servidor.' })
  }
})
