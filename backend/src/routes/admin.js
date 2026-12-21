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

// GET /api/admin/publicacoes: a lista "Meus textos", com rascunhos e publicados.
// Os mexidos por último aparecem primeiro. Sem o texto completo, para ficar leve.
adminRouter.get('/publicacoes', async (_request, response) => {
  try {
    const publicacoes = await prisma.publicacao.findMany({
      orderBy: { atualizado_em: 'desc' },
      select: {
        id: true,
        titulo: true,
        slug: true,
        tipo: true,
        status: true,
        publicado_em: true,
        atualizado_em: true,
      },
    })

    return response.json({ publicacoes })
  } catch (error) {
    console.error('[admin/listar]', error)
    return response.status(500).json({ error: 'Erro interno no servidor.' })
  }
})

// GET /api/admin/publicacoes/:id: abre um texto (rascunho ou publicado) para editar.
adminRouter.get('/publicacoes/:id', async (request, response) => {
  try {
    const publicacao = await prisma.publicacao.findUnique({ where: { id: request.params.id } })

    if (!publicacao) {
      return response.status(404).json({ error: 'Texto não encontrado.' })
    }

    return response.json({ publicacao })
  } catch (error) {
    console.error('[admin/abrir]', error)
    return response.status(500).json({ error: 'Erro interno no servidor.' })
  }
})

// PUT /api/admin/publicacoes/:id: salva as alterações de um texto.
// O endereço (slug) não muda, mesmo trocando o título: links já enviados continuam funcionando.
// O status também não muda aqui: publicar e despublicar têm rotas próprias.
adminRouter.put('/publicacoes/:id', async (request, response) => {
  const { erro, dados } = validarPublicacao(request.body)
  if (erro) {
    return response.status(400).json({ error: erro })
  }

  try {
    const publicacao = await prisma.publicacao.update({
      where: { id: request.params.id },
      data: dados, // só título, tipo, resumo e texto
    })

    return response.json({ publicacao })
  } catch (error) {
    if (error.code === 'P2025') { // o Prisma não achou o texto com esse id
      return response.status(404).json({ error: 'Texto não encontrado.' })
    }
    console.error('[admin/editar]', error)
    return response.status(500).json({ error: 'Erro interno no servidor.' })
  }
})

// POST /api/admin/publicacoes/:id/publicar: coloca o texto no site.
// A data de publicação só é preenchida na primeira vez. Se ela tirar do site e publicar
// de novo, o texto mantém a data original e não pula para o topo da lista.
adminRouter.post('/publicacoes/:id/publicar', async (request, response) => {
  try {
    const atual = await prisma.publicacao.findUnique({ where: { id: request.params.id } })

    if (!atual) {
      return response.status(404).json({ error: 'Texto não encontrado.' })
    }

    const publicacao = await prisma.publicacao.update({
      where: { id: atual.id },
      data: {
        status: 'publicado',
        publicado_em: atual.publicado_em ?? new Date(),
      },
    })

    return response.json({ publicacao })
  } catch (error) {
    console.error('[admin/publicar]', error)
    return response.status(500).json({ error: 'Erro interno no servidor.' })
  }
})

// POST /api/admin/publicacoes/:id/despublicar: tira o texto do site, sem apagar.
// Ele volta a ser rascunho e continua no admin. A data original fica guardada.
adminRouter.post('/publicacoes/:id/despublicar', async (request, response) => {
  try {
    const publicacao = await prisma.publicacao.update({
      where: { id: request.params.id },
      data: { status: 'rascunho' },
    })

    return response.json({ publicacao })
  } catch (error) {
    if (error.code === 'P2025') {
      return response.status(404).json({ error: 'Texto não encontrado.' })
    }
    console.error('[admin/despublicar]', error)
    return response.status(500).json({ error: 'Erro interno no servidor.' })
  }
})

// DELETE /api/admin/publicacoes/:id: apaga o texto de vez. Não tem como desfazer
// (só pelo backup); por isso a tela vai pedir confirmação antes (etapa 15).
adminRouter.delete('/publicacoes/:id', async (request, response) => {
  try {
    await prisma.publicacao.delete({ where: { id: request.params.id } })

    return response.json({ mensagem: 'Texto excluído.' })
  } catch (error) {
    if (error.code === 'P2025') {
      return response.status(404).json({ error: 'Texto não encontrado.' })
    }
    console.error('[admin/excluir]', error)
    return response.status(500).json({ error: 'Erro interno no servidor.' })
  }
})
