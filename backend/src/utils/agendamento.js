const db = require("../database/Connection");
const { validarData, validarHora } = require("./validacoes");

// Uma reserva dura 1 hora e começa sempre em hora cheia (08:00, 09:00...).
//
// HORÁRIOS DE CADA QUADRA: vêm da tabela DISPONIBILIDADES (dia da semana,
// hora de início e de fim, situação). Se a quadra ainda não tiver nenhum
// horário cadastrado, vale o horário padrão da arena:
// segunda a sexta 08h-22h, sábado e domingo 08h-18h.
//
// DIA DE TORNEIO: no dia de um torneio, a quadra onde ele acontece
// (local_torn = nome da quadra) fica reservada para o torneio.

// Mesmo texto usado em disponibilidades.dia_semana (índice = Date.getDay())
const DIAS_SEMANA = [
    "Domingo",
    "Segunda-feira",
    "Terça-feira",
    "Quarta-feira",
    "Quinta-feira",
    "Sexta-feira",
    "Sábado"
];

const HORARIO_PADRAO = {
    semana: { hora_inicio: "08:00:00", hora_fim: "22:00:00" },
    fimDeSemana: { hora_inicio: "08:00:00", hora_fim: "18:00:00" }
};

// "09:00" -> "09:00:00", para comparar horários como texto
function normalizarHora(hora) {
    return String(hora).length === 5 ? `${hora}:00` : String(hora);
}

function somarUmaHora(hora) {
    const [h, m, s] = hora.split(":");
    return `${String(Number(h) + 1).padStart(2, "0")}:${m}:${s}`;
}

// "AAAA-MM-DD" -> "Segunda-feira", "Sábado"...
function diaDaSemana(dt_agend) {
    return DIAS_SEMANA[new Date(`${dt_agend}T00:00:00`).getDay()];
}

// A data/hora ("AAAA-MM-DD", "HH:MM:SS") ainda não chegou?
function estaNoFuturo(dt_agend, hora) {
    const agora = new Date();
    const hoje = agora.toLocaleDateString("sv-SE");
    const horaAgora = agora.toTimeString().slice(0, 8);
    return dt_agend > hoje || (dt_agend === hoje && normalizarHora(hora) > horaAgora);
}

// Valida o formato da reserva de 1 hora feita pelo cliente (data, hora
// cheia e no futuro). Os horários de funcionamento da quadra são conferidos
// em conferirHorarioDaQuadra. Devolve { erro } ou { inicio, fim }.
function validarReservaCliente(dt_agend, hora_inicio) {
    if (!validarData(dt_agend) || !validarHora(hora_inicio)) {
        return { erro: "Data (AAAA-MM-DD) ou horário (HH:MM) inválidos." };
    }

    const inicio = normalizarHora(hora_inicio);

    if (!inicio.endsWith(":00:00")) {
        return { erro: "As reservas começam sempre em hora cheia (ex.: 09:00)." };
    }

    if (!estaNoFuturo(dt_agend, inicio)) {
        return { erro: "Não é possível agendar um horário que já passou." };
    }

    return { inicio, fim: somarUmaHora(inicio) };
}

// Torneio que ocupa a quadra nesse dia (ou null)
async function torneioNaQuadra(id_qd, dt_agend, conexao = db) {
    const [[torneio]] = await conexao.query(
        `
            SELECT t.id_torn, t.nome_torn
            FROM torneios t
            INNER JOIN quadras q ON q.nome_qd = t.local_torn
            WHERE q.id_qd = ? AND t.dt_torn = ? AND t.status_torn <> 'inativo'
            LIMIT 1;
        `,
        [id_qd, dt_agend]
    );
    return torneio || null;
}

// Horários em que a quadra funciona na data: { torneio, inicios: ["08:00:00", ...] }
async function horariosDaQuadra(id_qd, dt_agend, conexao = db) {
    const torneio = await torneioNaQuadra(id_qd, dt_agend, conexao);
    if (torneio) return { torneio: torneio.nome_torn, inicios: [] };

    const dia = diaDaSemana(dt_agend);
    const [linhas] = await conexao.query(
        `
            SELECT dia_semana,
                   TIME_FORMAT(hora_inicio, '%H:%i:%s') AS hora_inicio,
                   TIME_FORMAT(hora_fim, '%H:%i:%s') AS hora_fim,
                   status_disp
            FROM disponibilidades
            WHERE id_qd = ?;
        `,
        [id_qd]
    );

    // Sem nenhum horário cadastrado: horário padrão da arena
    const intervalos = linhas.length === 0
        ? [["Sábado", "Domingo"].includes(dia) ? HORARIO_PADRAO.fimDeSemana : HORARIO_PADRAO.semana]
        : linhas.filter((l) => l.dia_semana === dia && l.status_disp === "disponivel");

    const inicios = new Set();
    for (const { hora_inicio, hora_fim } of intervalos) {
        // Primeira hora cheia do intervalo até a última que ainda cabe 1 hora
        let h = Number(hora_inicio.slice(0, 2)) + (hora_inicio.slice(3) === "00:00" ? 0 : 1);
        while (`${String(h + 1).padStart(2, "0")}:00:00` <= hora_fim) {
            inicios.add(`${String(h).padStart(2, "0")}:00:00`);
            h += 1;
        }
    }

    return { torneio: null, inicios: [...inicios].sort() };
}

// Confere se as horas [inicio, fim) estão no funcionamento da quadra.
// Devolve a mensagem de erro ou null.
async function conferirHorarioDaQuadra(id_qd, dt_agend, inicio, fim, conexao = db) {
    const { torneio, inicios } = await horariosDaQuadra(id_qd, dt_agend, conexao);

    if (torneio) {
        return `Neste dia a quadra está reservada para o torneio ${torneio}. Escolha outra data ou quadra.`;
    }

    for (let hora = normalizarHora(inicio); hora < normalizarHora(fim); hora = somarUmaHora(hora)) {
        if (!inicios.includes(hora)) {
            return inicios.length === 0
                ? "A quadra não funciona neste dia."
                : "Horário fora do funcionamento desta quadra.";
        }
    }
    return null;
}

// Existe outro agendamento ativo na mesma quadra e data com horário sobreposto?
// Aceita uma conexão para rodar dentro de uma transação.
async function existeConflito(id_qd, dt_agend, hora_inicio, hora_fim, ignorarId = 0, conexao = db) {
    const [rows] = await conexao.query(
        `
            SELECT id_agend
            FROM agendamentos
            WHERE id_qd = ?
              AND dt_agend = ?
              AND status_agend <> 'cancelado'
              AND id_agend <> ?
              AND hora_inicio < ?
              AND hora_fim > ?;
        `,
        [id_qd, dt_agend, ignorarId, hora_fim, hora_inicio]
    );
    return rows.length > 0;
}

module.exports = {
    DIAS_SEMANA,
    HORARIO_PADRAO,
    normalizarHora,
    somarUmaHora,
    estaNoFuturo,
    validarReservaCliente,
    horariosDaQuadra,
    conferirHorarioDaQuadra,
    existeConflito
};
