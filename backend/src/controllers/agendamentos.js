const db = require("../database/Connection");
const { validarId, validarData, validarHora } = require("../utils/validacoes");
const montarUpdate = require("../utils/montarUpdate");
const {
    normalizarHora,
    existeConflito,
    estaNoFuturo,
    validarReservaCliente,
    horariosDaQuadra,
    conferirHorarioDaQuadra
} = require("../utils/agendamento");
const { cancelarPagamentoOnline } = require("./stripe");
const { notificarAdmins, notificarUsuario } = require("../utils/notificacoes");

const STATUS_AGENDAMENTO = ["pendente", "confirmado", "cancelado"];

// Agendamento pelo id. Com id_usu, só se for desse cliente (senão null).
async function buscarAgendamento(id_agend, id_usu = null, conexao = db, bloquear = false) {
    const [rows] = await conexao.query(
        `
            SELECT
                a.id_agend,
                a.id_qd,
                a.id_usu,
                DATE_FORMAT(a.dt_agend, '%Y-%m-%d') AS dt_agend,
                TIME_FORMAT(a.hora_inicio, '%H:%i:%s') AS hora_inicio,
                TIME_FORMAT(a.hora_fim, '%H:%i:%s') AS hora_fim,
                a.status_agend,
                q.nome_qd,
                u.nome_usu
            FROM agendamentos a
            INNER JOIN quadras q ON q.id_qd = a.id_qd
            INNER JOIN usuarios u ON u.id_usu = a.id_usu
            WHERE a.id_agend = ? ${id_usu === null ? "" : "AND a.id_usu = ?"}
            ${bloquear ? "FOR UPDATE" : ""};
        `,
        id_usu === null ? [id_agend] : [id_agend, id_usu]
    );
    return rows[0] || null;
}

function erro(response, status, mensagem) {
    return response.status(status).json({ sucesso: false, mensagem, dados: null });
}

function dataBR(dataISO) {
    const [ano, mes, dia] = dataISO.split("-");
    return `${dia}/${mes}/${ano}`;
}

// =====================================================
// CANCELAMENTO DE UMA RESERVA (usado pelo cliente e pelo administrador)
// Pagamento on-line pendente: a cobrança é encerrada no Stripe.
// Pagamento on-line pago: o valor é estornado no Stripe.
// Devolve { erro: [status, mensagem] } ou { estornado }.
// =====================================================
async function cancelarReserva(agendamento, { porAdmin = false } = {}) {
    if (agendamento.status_agend === "cancelado") {
        return { erro: [400, "Este agendamento já foi cancelado."] };
    }

    if (!estaNoFuturo(agendamento.dt_agend, agendamento.hora_inicio)) {
        return { erro: [400, "Não é possível cancelar uma reserva que já começou."] };
    }

    const [pagamentos] = await db.query(
        `SELECT id_pag, id_agend, status_pag, stripe_session_id, stripe_invoice_id
         FROM pagamentos
         WHERE id_agend = ? AND status_pag IN ('pendente', 'pago');`,
        [agendamento.id_agend]
    );

    // Reserva cobrada na fatura mensal: a fatura já tem o valor dela
    if (pagamentos.some((p) => p.stripe_invoice_id)) {
        return {
            erro: [409, porAdmin
                ? "Esta reserva está numa fatura mensal. Anule a fatura no Dashboard do Stripe antes de cancelar."
                : "Esta reserva está na sua fatura mensal. Para cancelar, fale com a recepção."]
        };
    }

    // Pagamento registrado manualmente pelo administrador (sem Stripe): só
    // o administrador cancela, e a devolução do valor é feita pela arena
    const pagoNaArena = pagamentos.some((p) => !p.stripe_session_id && p.status_pag === "pago");
    if (pagoNaArena && !porAdmin) {
        return { erro: [409, "O pagamento desta reserva foi registrado pela administração. Para cancelar, fale com a recepção."] };
    }

    let estornado = false;

    for (const pagamento of pagamentos) {
        if (pagamento.stripe_session_id) {
            try {
                const resultado = await cancelarPagamentoOnline(pagamento);
                if (resultado === "estornado") estornado = true;
            } catch (error) {
                console.error("[stripe] Erro ao cancelar pagamento:", error.message);
                return { erro: [502, "Não foi possível cancelar o pagamento no Stripe. Tente novamente."] };
            }
        } else {
            // Manual: pendente vira cancelado; pago vira estornado (a arena devolve)
            await db.query(
                "UPDATE pagamentos SET status_pag = ? WHERE id_pag = ?;",
                [pagamento.status_pag === "pago" ? "estornado" : "cancelado", pagamento.id_pag]
            );
        }
    }

    await db.query("UPDATE agendamentos SET status_agend = 'cancelado' WHERE id_agend = ?;", [agendamento.id_agend]);

    const quando = `${dataBR(agendamento.dt_agend)} às ${agendamento.hora_inicio.slice(0, 5)}`;

    if (porAdmin) {
        // Avisa o cliente que a arena cancelou a reserva dele
        await notificarUsuario(agendamento.id_usu, {
            tipo: "reserva_cancelada",
            titulo: "Sua reserva foi cancelada pela arena",
            mensagem: `A reserva da ${agendamento.nome_qd} em ${quando} foi cancelada pela Arena Beach${estornado ? ". O valor foi estornado e volta pela mesma forma de pagamento" : pagoNaArena ? ". Procure a recepção para receber o valor de volta" : ""}.`,
            link: "/agendamentos"
        });
    } else if (agendamento.status_agend === "confirmado") {
        // Reserva confirmada cancelada pelo cliente: avisa os administradores
        // que o horário foi liberado (reserva só pendente não gera aviso)
        await notificarAdmins({
            tipo: "reserva_cancelada",
            titulo: "Reserva cancelada pelo cliente",
            mensagem: `${agendamento.nome_usu} cancelou a reserva de ${agendamento.nome_qd} em ${quando}${estornado ? " (valor estornado)" : ""}. O horário está livre.`,
            link: "/administrador/agendamentos"
        });
    }

    return { estornado, pagoNaArena };
}

module.exports = {

    // =====================================================
    // LISTAR AGENDAMENTOS - GET
    // INNER JOIN pelas chaves estrangeiras: traz o nome da quadra
    // e o nome do cliente em vez de só os números (id_qd, id_usu).
    // =====================================================
    async listarAgendamentos(request, response) {
        try {

            const sql = `
                SELECT
                    a.id_agend,
                    DATE_FORMAT(a.dt_agend, '%Y-%m-%d') AS dt_agend,
                    TIME_FORMAT(a.hora_inicio, '%H:%i') AS hora_inicio,
                    TIME_FORMAT(a.hora_fim, '%H:%i') AS hora_fim,
                    a.status_agend,
                    q.id_qd,
                    q.nome_qd,
                    q.tipo_qd,
                    u.id_usu,
                    u.nome_usu,
                    u.email_usu
                FROM agendamentos a
                INNER JOIN quadras q ON q.id_qd = a.id_qd
                INNER JOIN usuarios u ON u.id_usu = a.id_usu
                ORDER BY a.dt_agend DESC, a.hora_inicio DESC;
            `;

            const [rows] = await db.query(sql);

            // Devolve os dados com os nomes dos campos tratados
            const dados = rows.map(agendamento => ({
                id: agendamento.id_agend,
                data: agendamento.dt_agend,
                horaInicio: agendamento.hora_inicio,
                horaFim: agendamento.hora_fim,
                status: agendamento.status_agend,
                quadra: {
                    id: agendamento.id_qd,
                    nome: agendamento.nome_qd,
                    tipo: agendamento.tipo_qd
                },
                cliente: {
                    id: agendamento.id_usu,
                    nome: agendamento.nome_usu,
                    email: agendamento.email_usu
                }
            }));

            return response.status(200).json({
                sucesso: true,
                mensagem: "Lista de agendamentos.",
                items: dados.length,
                dados
            });

        } catch (error) {

            return response.status(500).json({
                sucesso: false,
                mensagem: "Erro na requisição.",
                dados: error.message
            });

        }
    },


    // =====================================================
    // CADASTRAR AGENDAMENTO - POST
    // Todo agendamento começa "pendente" e é confirmado
    // quando o pagamento for registrado como "pago".
    // =====================================================
    async cadastrarAgendamentos(request, response) {
        try {

            const {
                id_qd,
                id_usu,
                dt_agend,
                hora_inicio,
                hora_fim,
                status_agend = "pendente"
            } = request.body || {};

            if (!id_qd || !id_usu || !dt_agend || !hora_inicio || !hora_fim) {
                return response.status(400).json({
                    sucesso: false,
                    mensagem: "Campos obrigatórios: id_qd, id_usu, dt_agend, hora_inicio e hora_fim.",
                    dados: null
                });
            }

            if (!validarId(id_qd) || !validarId(id_usu)) {
                return response.status(400).json({
                    sucesso: false,
                    mensagem: "Os campos id_qd e id_usu devem ser números.",
                    dados: null
                });
            }

            if (!validarData(dt_agend)) {
                return response.status(400).json({
                    sucesso: false,
                    mensagem: "Data do agendamento inválida. Use o formato YYYY-MM-DD.",
                    dados: null
                });
            }

            if (dt_agend < new Date().toLocaleDateString("sv-SE")) {
                return response.status(400).json({
                    sucesso: false,
                    mensagem: "Não é possível agendar em uma data que já passou.",
                    dados: null
                });
            }

            if (!validarHora(hora_inicio) || !validarHora(hora_fim)) {
                return response.status(400).json({
                    sucesso: false,
                    mensagem: "Horário inválido. Use o formato HH:MM.",
                    dados: null
                });
            }

            const inicio = normalizarHora(hora_inicio);
            const fim = normalizarHora(hora_fim);

            if (fim <= inicio) {
                return response.status(400).json({
                    sucesso: false,
                    mensagem: "A hora de fim deve ser maior que a hora de início.",
                    dados: null
                });
            }

            if (!estaNoFuturo(dt_agend, inicio)) {
                return response.status(400).json({
                    sucesso: false,
                    mensagem: "Não é possível agendar um horário que já passou.",
                    dados: null
                });
            }

            if (!STATUS_AGENDAMENTO.includes(status_agend)) {
                return response.status(400).json({
                    sucesso: false,
                    mensagem: `O status deve ser: ${STATUS_AGENDAMENTO.join(", ")}.`,
                    dados: null
                });
            }

            // Verificar se a quadra existe e está disponível
            const [quadraResult] = await db.query(
                "SELECT nome_qd, status_qd FROM quadras WHERE id_qd = ?;",
                [id_qd]
            );

            if (quadraResult.length === 0) {
                return response.status(404).json({
                    sucesso: false,
                    mensagem: "Quadra não encontrada.",
                    dados: null
                });
            }

            if (quadraResult[0].status_qd !== "disponivel") {
                return response.status(400).json({
                    sucesso: false,
                    mensagem: "Esta quadra está indisponível para agendamento.",
                    dados: null
                });
            }

            // Verificar se o cliente existe e está ativo (reserva é de cliente,
            // não de administrador)
            const [usuarioResult] = await db.query(
                "SELECT id_usu FROM usuarios WHERE id_usu = ? AND status_usu = 'ativo' AND tipo_usu = 'cliente';",
                [id_usu]
            );

            if (usuarioResult.length === 0) {
                return response.status(404).json({
                    sucesso: false,
                    mensagem: "Cliente não encontrado ou inativo.",
                    dados: null
                });
            }

            // Horário de funcionamento da quadra (disponibilidades) e dia de torneio
            const erroHorario = await conferirHorarioDaQuadra(id_qd, dt_agend, inicio, fim);
            if (erroHorario) {
                return response.status(400).json({ sucesso: false, mensagem: erroHorario, dados: null });
            }

            // Verificar se o horário já está ocupado
            if (await existeConflito(id_qd, dt_agend, inicio, fim)) {
                return response.status(409).json({
                    sucesso: false,
                    mensagem: "Já existe um agendamento nesta quadra nesse horário.",
                    dados: null
                });
            }

            const sql = `
                INSERT INTO agendamentos
                    (id_qd, id_usu, dt_agend, hora_inicio, hora_fim, status_agend)
                VALUES
                    (?, ?, ?, ?, ?, ?);
            `;

            const [resultado] = await db.query(sql, [id_qd, id_usu, dt_agend, inicio, fim, status_agend]);

            // Avisa o cliente que a arena registrou uma reserva para ele
            await notificarUsuario(id_usu, {
                tipo: "nova_reserva",
                titulo: "A arena registrou uma reserva para você",
                mensagem: `${quadraResult[0].nome_qd} em ${dataBR(dt_agend)}, das ${inicio.slice(0, 5)} às ${fim.slice(0, 5)}.${status_agend === "pendente" ? " O pagamento é feito na sua fatura mensal ou com a recepção." : ""}`,
                link: "/agendamentos"
            });

            return response.status(201).json({
                sucesso: true,
                mensagem: "Agendamento cadastrado com sucesso.",
                dados: {
                    id_agend: resultado.insertId,
                    id_qd: Number(id_qd),
                    id_usu: Number(id_usu),
                    dt_agend,
                    hora_inicio: inicio,
                    hora_fim: fim,
                    status_agend
                }
            });

        } catch (error) {

            return response.status(500).json({
                sucesso: false,
                mensagem: "Erro na requisição.",
                dados: error.message
            });

        }
    },


    // =====================================================
    // EDITAR AGENDAMENTO - PATCH (UPDATE DINÂMICO)
    // =====================================================
    async editarAgendamentos(request, response) {
        try {

            const { id } = request.params;
            const dados = { ...request.body };

            if (!validarId(id)) {
                return response.status(400).json({
                    sucesso: false,
                    mensagem: "O id do agendamento deve ser numérico.",
                    dados: null
                });
            }

            const [atualRows] = await db.query(
                `
                    SELECT
                        id_qd,
                        DATE_FORMAT(dt_agend, '%Y-%m-%d') AS dt_agend,
                        TIME_FORMAT(hora_inicio, '%H:%i:%s') AS hora_inicio,
                        TIME_FORMAT(hora_fim, '%H:%i:%s') AS hora_fim,
                        status_agend
                    FROM agendamentos
                    WHERE id_agend = ?;
                `,
                [id]
            );

            if (atualRows.length === 0) {
                return response.status(404).json({
                    sucesso: false,
                    mensagem: `Agendamento com ID ${id} não encontrado.`,
                    dados: null
                });
            }

            if (dados.dt_agend !== undefined && !validarData(dados.dt_agend)) {
                return response.status(400).json({
                    sucesso: false,
                    mensagem: "Data do agendamento inválida. Use o formato YYYY-MM-DD.",
                    dados: null
                });
            }

            for (const campo of ["hora_inicio", "hora_fim"]) {
                if (dados[campo] !== undefined) {
                    if (!validarHora(dados[campo])) {
                        return response.status(400).json({
                            sucesso: false,
                            mensagem: "Horário inválido. Use o formato HH:MM.",
                            dados: null
                        });
                    }
                    dados[campo] = normalizarHora(dados[campo]);
                }
            }

            if (dados.status_agend !== undefined && !STATUS_AGENDAMENTO.includes(dados.status_agend)) {
                return response.status(400).json({
                    sucesso: false,
                    mensagem: `O status deve ser: ${STATUS_AGENDAMENTO.join(", ")}.`,
                    dados: null
                });
            }

            const { setClauses, values } = montarUpdate(dados, {
                dt_agend: "dt_agend",
                hora_inicio: "hora_inicio",
                hora_fim: "hora_fim",
                status_agend: "status_agend"
            });

            if (setClauses.length === 0) {
                return response.status(400).json({
                    sucesso: false,
                    mensagem: "Nenhum campo válido enviado para atualização.",
                    dados: null
                });
            }

            // Junta os dados atuais com os novos para validar o horário final
            const final = { ...atualRows[0], ...dados };

            if (final.hora_fim <= final.hora_inicio) {
                return response.status(400).json({
                    sucesso: false,
                    mensagem: "A hora de fim deve ser maior que a hora de início.",
                    dados: null
                });
            }

            if (
                final.status_agend !== "cancelado" &&
                await existeConflito(final.id_qd, final.dt_agend, final.hora_inicio, final.hora_fim, id)
            ) {
                return response.status(409).json({
                    sucesso: false,
                    mensagem: "Já existe um agendamento nesta quadra nesse horário.",
                    dados: null
                });
            }

            values.push(id);

            await db.query(
                `UPDATE agendamentos SET ${setClauses.join(", ")} WHERE id_agend = ?;`,
                values
            );

            return response.status(200).json({
                sucesso: true,
                mensagem: "Agendamento atualizado com sucesso.",
                dados: { id_agend: Number(id) }
            });

        } catch (error) {

            return response.status(500).json({
                sucesso: false,
                mensagem: "Erro na requisição.",
                dados: error.message
            });

        }
    },


    // =====================================================
    // CANCELAR AGENDAMENTO (administrador) - DELETE /agendamentos/:id
    // Mesma regra do cancelamento do cliente: pagamento on-line pendente é
    // encerrado no Stripe e pagamento on-line pago é estornado. O cliente
    // recebe uma notificação.
    // =====================================================
    async apagarAgendamentos(request, response) {
        try {
            const { id } = request.params;

            if (!validarId(id)) return erro(response, 400, "O id do agendamento deve ser numérico.");

            const agendamento = await buscarAgendamento(id);
            if (!agendamento) return erro(response, 404, "Agendamento não encontrado.");

            const resultado = await cancelarReserva(agendamento, { porAdmin: true });
            if (resultado.erro) return erro(response, ...resultado.erro);

            return response.status(200).json({
                sucesso: true,
                mensagem: resultado.estornado
                    ? "Reserva cancelada e valor estornado ao cliente."
                    : resultado.pagoNaArena
                        ? "Reserva cancelada. O pagamento foi feito na arena: devolva o valor ao cliente."
                        : "Reserva cancelada.",
                dados: { id_agend: Number(id), estornado: resultado.estornado }
            });
        } catch (error) {
            return response.status(500).json({ sucesso: false, mensagem: "Erro na requisição.", dados: error.message });
        }
    },


    // =====================================================
    // HORÁRIOS OCUPADOS - GET /agendamentos/ocupados?id_qd=1&dt_agend=AAAA-MM-DD
    // Público: devolve os intervalos ocupados (sem dados dos clientes), os
    // horários em que a quadra funciona nesse dia (tabela disponibilidades)
    // e o torneio que ocupa a quadra nesse dia, se houver.
    // =====================================================
    async listarOcupados(request, response) {
        try {
            const { id_qd, dt_agend } = request.query;

            if (!validarId(id_qd) || !validarData(dt_agend)) {
                return erro(response, 400, "Informe id_qd e dt_agend (AAAA-MM-DD).");
            }

            const [rows] = await db.query(
                `
                    SELECT
                        TIME_FORMAT(hora_inicio, '%H:%i') AS inicio,
                        TIME_FORMAT(hora_fim, '%H:%i') AS fim
                    FROM agendamentos
                    WHERE id_qd = ?
                      AND dt_agend = ?
                      AND status_agend <> 'cancelado'
                    ORDER BY hora_inicio;
                `,
                [id_qd, dt_agend]
            );

            const { torneio, inicios } = await horariosDaQuadra(id_qd, dt_agend);

            return response.status(200).json({
                sucesso: true,
                mensagem: "Horários ocupados.",
                items: rows.length,
                dados: rows,
                horarios: inicios.map((hora) => hora.slice(0, 5)),
                torneio
            });
        } catch (error) {
            return response.status(500).json({ sucesso: false, mensagem: "Erro na requisição.", dados: error.message });
        }
    },


    // =====================================================
    // MEUS AGENDAMENTOS - GET /agendamentos/meus (cliente logado)
    // =====================================================
    async listarMeus(request, response) {
        try {
            const [rows] = await db.query(
                `
                    SELECT
                        a.id_agend,
                        DATE_FORMAT(a.dt_agend, '%Y-%m-%d') AS dt_agend,
                        TIME_FORMAT(a.hora_inicio, '%H:%i') AS hora_inicio,
                        TIME_FORMAT(a.hora_fim, '%H:%i') AS hora_fim,
                        a.status_agend,
                        q.id_qd,
                        q.nome_qd,
                        q.tipo_qd,
                        (
                            SELECT p.status_pag
                            FROM pagamentos p
                            WHERE p.id_agend = a.id_agend
                            ORDER BY p.id_pag DESC
                            LIMIT 1
                        ) AS status_pag
                    FROM agendamentos a
                    INNER JOIN quadras q ON q.id_qd = a.id_qd
                    WHERE a.id_usu = ?
                      AND a.status_agend <> 'cancelado'
                    ORDER BY a.dt_agend, a.hora_inicio;
                `,
                [request.usuario.id_usu]
            );

            const dados = rows.map((agendamento) => ({
                id: agendamento.id_agend,
                data: agendamento.dt_agend,
                horaInicio: agendamento.hora_inicio,
                horaFim: agendamento.hora_fim,
                status: agendamento.status_agend,
                pagamento: agendamento.status_pag,
                quadra: {
                    id: agendamento.id_qd,
                    nome: agendamento.nome_qd,
                    tipo: agendamento.tipo_qd
                }
            }));

            return response.status(200).json({
                sucesso: true,
                mensagem: "Seus agendamentos.",
                items: dados.length,
                dados
            });
        } catch (error) {
            return response.status(500).json({ sucesso: false, mensagem: "Erro na requisição.", dados: error.message });
        }
    },


    // =====================================================
    // REMARCAR - PATCH /agendamentos/meus/:id (cliente logado)
    // Body: { dt_agend, hora_inicio }. Só muda data/horário: a quadra
    // continua a mesma, então o valor pago continua correto.
    // =====================================================
    async remarcarMeu(request, response) {
        const { id } = request.params;
        const { dt_agend, hora_inicio } = request.body || {};

        if (!validarId(id)) return erro(response, 400, "O id do agendamento deve ser numérico.");

        const validacao = validarReservaCliente(dt_agend, hora_inicio);
        if (validacao.erro) return erro(response, 400, validacao.erro);

        const conexao = await db.getConnection();

        try {
            await conexao.beginTransaction();

            const atual = await buscarAgendamento(id, request.usuario.id_usu, conexao, true);

            if (!atual) {
                await conexao.rollback();
                return erro(response, 404, "Agendamento não encontrado.");
            }

            if (atual.status_agend !== "confirmado") {
                await conexao.rollback();
                return erro(response, 400, atual.status_agend === "pendente"
                    ? "Conclua o pagamento antes de remarcar."
                    : "Este agendamento foi cancelado.");
            }

            if (!estaNoFuturo(atual.dt_agend, atual.hora_inicio)) {
                await conexao.rollback();
                return erro(response, 400, "Não é possível remarcar uma reserva que já começou.");
            }

            // Trava a quadra para ninguém reservar o mesmo horário ao mesmo tempo
            const [quadras] = await conexao.query(
                "SELECT status_qd FROM quadras WHERE id_qd = ? FOR UPDATE;",
                [atual.id_qd]
            );

            if (quadras[0]?.status_qd !== "disponivel") {
                await conexao.rollback();
                return erro(response, 400, "Esta quadra está indisponível no momento.");
            }

            // Horário de funcionamento da quadra (disponibilidades) e dia de torneio
            const erroHorario = await conferirHorarioDaQuadra(atual.id_qd, dt_agend, validacao.inicio, validacao.fim, conexao);
            if (erroHorario) {
                await conexao.rollback();
                return erro(response, 400, erroHorario);
            }

            if (await existeConflito(atual.id_qd, dt_agend, validacao.inicio, validacao.fim, id, conexao)) {
                await conexao.rollback();
                return erro(response, 409, "Este horário já está ocupado. Escolha outro.");
            }

            await conexao.query(
                "UPDATE agendamentos SET dt_agend = ?, hora_inicio = ?, hora_fim = ? WHERE id_agend = ?;",
                [dt_agend, validacao.inicio, validacao.fim, id]
            );

            await conexao.commit();

            return response.status(200).json({
                sucesso: true,
                mensagem: "Agendamento remarcado com sucesso.",
                dados: {
                    id_agend: Number(id),
                    dt_agend,
                    hora_inicio: validacao.inicio.slice(0, 5),
                    hora_fim: validacao.fim.slice(0, 5)
                }
            });
        } catch (error) {
            await conexao.rollback().catch(() => {});
            return response.status(500).json({ sucesso: false, mensagem: "Erro na requisição.", dados: error.message });
        } finally {
            conexao.release();
        }
    },


    // =====================================================
    // CANCELAR - DELETE /agendamentos/meus/:id (cliente logado)
    // Pagamento online pendente: a cobrança é encerrada no Stripe.
    // Pagamento online pago: o valor é estornado automaticamente.
    // =====================================================
    async cancelarMeu(request, response) {
        try {
            const { id } = request.params;

            if (!validarId(id)) return erro(response, 400, "O id do agendamento deve ser numérico.");

            const agendamento = await buscarAgendamento(id, request.usuario.id_usu);
            if (!agendamento) return erro(response, 404, "Agendamento não encontrado.");

            const resultado = await cancelarReserva(agendamento);
            if (resultado.erro) return erro(response, ...resultado.erro);

            return response.status(200).json({
                sucesso: true,
                mensagem: resultado.estornado
                    ? "Reserva cancelada. O valor foi estornado e volta pela mesma forma de pagamento."
                    : "Reserva cancelada.",
                dados: { id_agend: Number(id), estornado: resultado.estornado }
            });
        } catch (error) {
            return response.status(500).json({ sucesso: false, mensagem: "Erro na requisição.", dados: error.message });
        }
    }

};
