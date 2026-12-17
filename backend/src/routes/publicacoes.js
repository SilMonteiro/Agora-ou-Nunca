import { Router } from 'express'
import { prisma } from '../db.js'

// Rotas públicas: qualquer visitante do site pode usar, sem login.
// Só mostram textos com status "publicado"; rascunhos nunca saem daqui.
export const publicacoesRouter = Router()

// Campos que os visitantes podem ver. Dados internos (id, autora, datas de edição) ficam de fora.
const camposDoCartao = {
  titulo: true,
  slug: true,
  resumo: true,
  tipo: true,
  publicado_em: true,
}

// GET /api/publicacoes: lista para a página inicial e "Todas as publicações".
// Não envia o texto completo, só o necessário para os cartões; fica mais leve.
publicacoesRouter.get('/', async (_request, response) => {
  try {
    const publicacoes = await prisma.publicacao.findMany({
      where: { status: 'publicado' },
      orderBy: { publicado_em: 'desc' }, // da mais nova para a mais antiga
      select: camposDoCartao,
    })

    return response.json({ publicacoes })
  } catch (error) {
    console.error('[publicacoes/listar]', error)
    return response.status(500).json({ error: 'Erro interno no servidor.' })
  }
})

// GET /api/publicacoes/:slug: uma crônica completa, para a página de leitura.
// Exemplo: /api/publicacoes/a-casinha
publicacoesRouter.get('/:slug', async (request, response) => {
  try {
    // findFirst com as duas condições: um rascunho responde igual a um endereço que não existe,
    // assim ninguém descobre que há um texto ainda não publicado.
    const publicacao = await prisma.publicacao.findFirst({
      where: { slug: request.params.slug, status: 'publicado' },
      select: { ...camposDoCartao, conteudo: true },
    })

    if (!publicacao) {
      return response.status(404).json({ error: 'Publicação não encontrada.' })
    }

    return response.json({ publicacao })
  } catch (error) {
    console.error('[publicacoes/ler]', error)
    return response.status(500).json({ error: 'Erro interno no servidor.' })
  }
})
