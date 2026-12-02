// Torneios vindos do banco (GET /torneios), no formato usado pelas telas
// de lista, detalhes e inscrição.
import { requisicaoApi } from "./api.js";
import quadra1 from "../mockup/imagens/quadra1.jpg";
import quadra2 from "../mockup/imagens/quadra2.jpg";
import quadra3 from "../mockup/imagens/quadra3.jpg";

// Fotos da arena usadas quando não há foto de quadra cadastrada
const FOTOS_ARENA = [quadra1, quadra2, quadra3];

const STATUS_TEXTO = {
  aberto: "Inscrições abertas",
  "em breve": "Em breve",
  "em andamento": "Em andamento",
  encerrado: "Encerrado",
};

export function formatarData(dataISO) {
  if (!dataISO) return "—";
  const [ano, mes, dia] = String(dataISO).slice(0, 10).split("-");
  return `${dia}/${mes}/${ano}`;
}

export function formatarValor(valor) {
  if (valor === null || valor === undefined) return "Gratuito";
  return `R$ ${Number(valor).toFixed(2).replace(".", ",")}`;
}

export const MODALIDADES = ["Futevôlei", "Beach Tennis"];
export const CATEGORIAS_TORNEIO = ["Feminino", "Masculino", "Misto"];

// Filtro de "Minha categoria": mostra SÓ os torneios exatamente da categoria
// (Feminino, Masculino ou Misto) e do nível escolhidos pelo cliente.
export function torneioCombina(torneio, minhaCategoria) {
  if (!minhaCategoria) return true;
  const categoriaOk =
    !minhaCategoria.genero || torneio.categoria === minhaCategoria.genero;
  // Torneio sem nível (backend antigo, ainda sem a coluna nivel_torn): não
  // some da lista por causa disso
  const nivelOk =
    !minhaCategoria.nivel || !torneio.nivel || torneio.nivel === minhaCategoria.nivel;
  return categoriaOk && nivelOk;
}

// "2 integrantes" -> "Duplas", "4 integrantes" -> "Quartetos"
export function formatoEquipe(integrantes) {
  const nomes = { 1: "Individual", 2: "Duplas", 3: "Trios", 4: "Quartetos" };
  return nomes[integrantes] || `Equipes de ${integrantes}`;
}

function converter(t, fotosQuadras = []) {
  const limite = t.limite_part_torn ? Number(t.limite_part_torn) : null;
  const inscritos = Number(t.inscritos || 0);
  // Vagas que dá para ocupar de fato = lugares livres nas equipes
  // cadastradas pelo administrador (sem passar do limite do torneio)
  const vagasEquipes = Number(t.vagas_equipes || 0);
  const vagasRestantes =
    limite === null
      ? vagasEquipes
      : Math.min(vagasEquipes, Math.max(0, limite - inscritos));
  const integrantesPorEquipe = Number(t.integrantes_torn || 2);

  return {
    id: t.id_torn,
    nome: t.nome_torn,
    // Colunas modalidade_torn, categoria_torn, nivel_torn e local_torn
    modalidade: t.modalidade_torn || null,
    categoria: t.categoria_torn || null,
    nivel: t.nivel_torn || null,
    local: t.local_torn || "A definir",
    data: formatarData(t.dt_torn),
    descricao: t.desc_torn,
    status: t.status_torn,
    statusTexto: STATUS_TEXTO[t.status_torn] || t.status_torn,
    premiacao: t.premiacao_torn || "A definir",
    valor: t.valor_part === null ? null : Number(t.valor_part),
    limite,
    inscritos,
    // Integrantes por equipe, definido pelo administrador (integrantes_torn)
    integrantesPorEquipe,
    formato: formatoEquipe(integrantesPorEquipe),
    vagasRestantes,
    vagasTexto:
      vagasRestantes === 0
        ? "Sem vagas no momento"
        : `${vagasRestantes} ${vagasRestantes === 1 ? "vaga disponível" : "vagas disponíveis"}`,
    aceitaInscricao: t.status_torn === "aberto" && vagasRestantes > 0,
    imagem: imagemDoTorneio(t, fotosQuadras),
  };
}

// O banco não guarda foto do torneio: cada torneio recebe a foto de uma das
// quadras cadastradas, em rodízio pelo id, para os cards não ficarem iguais.
// Sem fotos de quadra, usa as fotos fixas da arena no mesmo rodízio.
function imagemDoTorneio(t, fotosQuadras) {
  const fotos = fotosQuadras.length > 0 ? fotosQuadras : FOTOS_ARENA;
  return fotos[Number(t.id_torn) % fotos.length];
}

// Fotos das quadras (sem a imagem padrão de quadra sem foto). Se a busca
// falhar, os torneios continuam aparecendo com as imagens fixas.
async function buscarFotosQuadras() {
  try {
    const resultado = await requisicaoApi("/quadras?disponivel=todos&limit=100");
    const fotos = resultado.dados
      .map((q) => q.imagem)
      .filter((url) => url && !url.includes("sem-imagem"));
    return [...new Set(fotos)];
  } catch {
    return [];
  }
}

// Torneios inativos (excluídos pelo administrador) não aparecem para o cliente
export async function buscarTorneios() {
  const [resultado, fotosQuadras] = await Promise.all([
    requisicaoApi("/torneios"),
    buscarFotosQuadras(),
  ]);
  return resultado.dados
    .filter((t) => t.status_torn !== "inativo")
    .map((t) => converter(t, fotosQuadras));
}

export async function buscarTorneio(id) {
  const torneios = await buscarTorneios();
  return torneios.find((t) => t.id === Number(id)) || null;
}

// Equipes cadastradas pelo administrador, com as vagas de cada uma
// (o limite de cada equipe vem do torneio: campo integrantes_torn)
export async function buscarEquipes(idTorneio) {
  const resultado = await requisicaoApi(`/torneios/${idTorneio}/equipes`);
  return resultado.dados;
}

// O cliente logado entra na equipe escolhida (participantes_equipe), com o
// telefone, o nível e a categoria dele.
export function inscreverNoTorneio(id, { id_equipe, telefone, nivel, categoria }) {
  return requisicaoApi(`/torneios/${id}/inscricao`, {
    method: "POST",
    autenticado: true,
    body: {
      id_equipe: Number(id_equipe),
      telefone_part: telefone,
      nivel_part: nivel,
      categoria_part: categoria,
    },
  });
}

// Abre o pagamento da inscrição no Stripe e devolve a URL do Checkout
export async function pagarInscricao(id_part) {
  const resultado = await requisicaoApi("/pagamentos/stripe/checkout-inscricao", {
    method: "POST",
    autenticado: true,
    body: { id_part },
  });
  return resultado.dados.url;
}
