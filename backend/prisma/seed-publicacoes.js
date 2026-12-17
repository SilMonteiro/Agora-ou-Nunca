// Copia para o banco as crônicas que estavam escritas no site (frontend/src/App.jsx).
// Pode rodar de novo sem medo: o que já existe no banco não é alterado.
// Uso, dentro de backend/: node prisma/seed-publicacoes.js
import 'dotenv/config'
import { readFile } from 'node:fs/promises'
import { prisma, pool } from '../src/db.js'
import { gerarSlug } from '../src/slug.js'

const EMAIL = process.env.SEED_EMAIL

async function main() {
  if (!EMAIL) {
    throw new Error('Defina SEED_EMAIL no arquivo .env (o mesmo usado no seed.js).')
  }

  const autora = await prisma.usuario.findUnique({ where: { email: EMAIL } })
  if (!autora) {
    throw new Error(`Nenhuma conta com o e-mail "${EMAIL}". Rode antes: node prisma/seed.js`)
  }

  const arquivo = new URL('./publicacoes-iniciais.json', import.meta.url)
  const publicacoes = JSON.parse(await readFile(arquivo, 'utf8'))

  for (const publicacao of publicacoes) {
    const slug = gerarSlug(publicacao.titulo)
    // Meio-dia no horário de Brasília: a data não muda de dia por causa do fuso.
    const data = new Date(`${publicacao.publicado_em}T12:00:00-03:00`)

    const existente = await prisma.publicacao.findUnique({ where: { slug } })

    await prisma.publicacao.upsert({
      where: { slug },
      update: {}, // já existe: não mexe, para não apagar edições feitas no admin
      create: {
        titulo: publicacao.titulo,
        slug,
        resumo: publicacao.resumo,
        conteudo: publicacao.paragrafos.join('\n\n'), // linha em branco separa os parágrafos
        tipo: publicacao.tipo,
        status: 'publicado',
        publicado_em: data,
        criado_em: data,
        autor_id: autora.id,
      },
    })

    console.log(`${existente ? '•  Já existia' : '✔  Criada'}: ${publicacao.titulo} (${slug})`)
  }
}

main()
  .catch((error) => {
    console.error('❌ Erro ao copiar as publicações:', error.message)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
    await pool.end()
  })
