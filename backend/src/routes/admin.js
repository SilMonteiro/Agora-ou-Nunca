import { Router } from 'express'
import { prisma } from '../db.js'
import { autenticar } from '../middleware/autenticar.js'
import { gerarSlug } from '../slug.js'

// Rotas do admin: só funcionam com login (token válido).
export const adminRouter = Router()
adminRouter.use(autenticar) // vale para todas as rotas deste arquivo

const TIPOS = ['Crônicas', 'Resenhas', 'Cartas', 'Outros']
const TAMANHO_MAXIMO_TITULO = 200

// Confere o que veio do formulário. Devolve { erro } ou { dados } já limpos.
function validarPublicacao(corpo) {
  const { titulo, tipo, resumo, conteudo } = corpo ?? {}

  if (typeof titulo !== 'string' || titulo.trim() === '') {
    return { erro: 'Escreva um título.' }
  }
  if (titulo.trim().length > TAMANHO_MAXIMO_TITULO) {
    return { erro: `O título pode ter no máximo ${TAMANHO_MAXIMO_TITULO} letras.` }
  }
  if (typeof conteudo !== 'string' || conteudo.trim() === '') {
    return { erro: 'Escreva o texto.' }
  }
  if (!TIPOS.includes(tipo)) {
    return { erro: `Escolha um tipo: ${TIPOS.join(', ')}.` }
  }
  if (resumo != null && typeof resumo !== 'string') {
    return { erro: 'O resumo precisa ser um texto.' }
  }

  return {
    dados: {
      titulo: titulo.trim(),
      tipo,
      resumo: resumo?.trim() || null, // resumo vazio vira "sem resumo"
      conteudo, // o texto fica exatamente como ela escreveu
    },
  }
}

// "Vintage" -> "vintage"; se já existir, "vintage-2", "vintage-3"...
async function slugDisponivel(titulo) {
  const base = gerarSlug(titulo)
  let slug = base
  for (let numero = 2; await prisma.publicacao.findUnique({ where: { slug } }); numero++) {
    slug = `${base}-${numero}`
  }
  return slug
}

// POST /api/admin/publicacoes: cria um texto novo, sempre como rascunho.
adminRouter.post('/publicacoes', async (request, response) => {
  const { erro, dados } = validarPublicacao(request.body)
  if (erro) {
    return response.status(400).json({ error: erro })
  }

  try {
    const publicacao = await prisma.publicacao.create({
      data: {
        ...dados,
        slug: await slugDisponivel(dados.titulo),
        status: 'rascunho',
        autor_id: request.usuario.id, // quem está logado é a autora
      },
    })

    return response.status(201).json({ publicacao })
  } catch (error) {
    console.error('[admin/criar]', error)
    return response.status(500).json({ error: 'Erro interno no servidor.' })
  }
})
