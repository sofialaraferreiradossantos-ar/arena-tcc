// Níveis e categorias de jogador aceitos nos torneios. O cliente escolhe os
// dele na inscrição (categoria A = mais forte, D = mais iniciante).
export const NIVEIS = ["Iniciante", "Intermediário", "Avançado"];
export const CATEGORIAS_CLIENTE = ["A", "B", "C", "D"];
// Tipo de torneio que o cliente quer ver (campo categoria_torn)
export const TIPOS_TORNEIO = ["Feminino", "Masculino", "Misto"];

// "Minha categoria" do cliente (tipo de torneio, nível e categoria), salva
// no navegador para filtrar os torneios e preencher a inscrição.
// O filtro em si fica em services/torneios.js (torneioCombina).
const MINHA_CATEGORIA_KEY = "arena-minha-categoria";

export function carregarMinhaCategoria() {
  try {
    return JSON.parse(localStorage.getItem(MINHA_CATEGORIA_KEY)) || null;
  } catch {
    return null;
  }
}

export function salvarMinhaCategoria(minhaCategoria) {
  try {
    if (minhaCategoria) {
      localStorage.setItem(MINHA_CATEGORIA_KEY, JSON.stringify(minhaCategoria));
    } else {
      localStorage.removeItem(MINHA_CATEGORIA_KEY);
    }
  } catch {
    // Sem acesso ao armazenamento: a escolha vale só nesta visita.
  }
}
