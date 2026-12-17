// Transforma um título no "slug", o pedaço do endereço que identifica o texto.
// Exemplo: "Agora ou Nunca - Parte 2: A hora da Vivi" -> "agora-ou-nunca-parte-2-a-hora-da-vivi"
export function gerarSlug(titulo) {
  const slug = String(titulo)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // tira acentos: "crônica" -> "cronica"
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-') // qualquer outro caractere vira hífen
    .replace(/^-+|-+$/g, '') // sem hífen no começo ou no fim

  return slug || 'texto'
}
