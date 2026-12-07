import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { FaPlus, FaRegCalendarAlt } from "react-icons/fa";

import styles from "../styles/agendamentos.module.css";

import AgendamentoTabs from "../components/agendamento/AgendamentoTabs";
import AgendamentoCard from "../components/agendamento/Agendamentocard";
import AgendamentoForm from "../components/agendamento/AgendamentoForm";

import { dataISO, formatarData } from "../constantes/datas.js";
import { requisicaoApi } from "../services/api.js";

const POR_PAGINA = 4;

const STATUS = {
  confirmado: { texto: "Pago e confirmado", tipo: "confirmado" },
  pendente: { texto: "Aguardando pagamento", tipo: "pendente" },
};

function Agendamentos() {
  const navigate = useNavigate();
  const logado = Boolean(localStorage.getItem("token_sessao"));

  const [pagina, setPagina] = useState(0);
  const [agendamentos, setAgendamentos] = useState([]);
  const [carregando, setCarregando] = useState(logado);
  const [erro, setErro] = useState("");
  const [precisaLogin, setPrecisaLogin] = useState(!logado);

  // null = fechado, objeto = remarcar esse agendamento.
  const [remarcando, setRemarcando] = useState(null);
  const [aviso, setAviso] = useState("");

  // As reservas vêm do banco (GET /agendamentos/meus)
  const carregar = useCallback(() => {
    return requisicaoApi("/agendamentos/meus", { autenticado: true })
      .then((resultado) => {
        setAgendamentos(resultado.dados);
        setErro("");
      })
      .catch((error) => {
        setErro(error.message);
        if (error.precisaLogin) setPrecisaLogin(true);
      })
      .finally(() => setCarregando(false));
  }, []);

  useEffect(() => {
    if (logado) carregar();
  }, [logado, carregar]);

  useEffect(() => {
    if (!aviso) return;
    const timer = setTimeout(() => setAviso(""), 5000);
    return () => clearTimeout(timer);
  }, [aviso]);

  const hoje = dataISO(new Date());
  const agora = new Date().toTimeString().slice(0, 5);
  const aindaVai = (agendamento) =>
    agendamento.data > hoje ||
    (agendamento.data === hoje && agendamento.horaInicio > agora);

  // Ordem: primeiro os que ainda vão acontecer (do mais próximo ao mais
  // distante), depois os que já passaram (do mais recente ao mais antigo)
  const quando = (agendamento) => `${agendamento.data} ${agendamento.horaInicio}`;
  const ordenados = [
    ...agendamentos
      .filter(aindaVai)
      .sort((a, b) => quando(a).localeCompare(quando(b))),
    ...agendamentos
      .filter((agendamento) => !aindaVai(agendamento))
      .sort((a, b) => quando(b).localeCompare(quando(a))),
  ];

  // 4 cards por página: a página seguinte só existe quando passa de 4
  const totalPaginas = Math.max(1, Math.ceil(ordenados.length / POR_PAGINA));
  // Se um cancelamento esvaziar a última página, volta para a anterior
  const paginaAtual = Math.min(pagina, totalPaginas - 1);
  const filtrados = ordenados.slice(
    paginaAtual * POR_PAGINA,
    (paginaAtual + 1) * POR_PAGINA,
  );

  // Administrador vê todas as reservas (com quem fez) no painel
  if (localStorage.getItem("token_admin")) {
    return <Navigate to="/administrador/agendamentos" replace />;
  }

  async function cancelar(agendamento) {
    const pago = agendamento.status === "confirmado";
    const confirmou = window.confirm(
      pago
        ? "Cancelar esta reserva? O valor pago será estornado."
        : "Cancelar esta reserva? O pagamento em aberto será encerrado.",
    );
    if (!confirmou) return;

    try {
      const resultado = await requisicaoApi(
        `/agendamentos/meus/${agendamento.id}`,
        { method: "DELETE", autenticado: true },
      );
      setAviso(resultado.mensagem);
    } catch (error) {
      setErro(error.message);
    }

    carregar();
  }

  async function remarcar(dados) {
    // Erros sobem para o formulário, que mostra a mensagem
    const resultado = await requisicaoApi(
      `/agendamentos/meus/${remarcando.id}`,
      { method: "PATCH", body: dados, autenticado: true },
    );

    setAviso(resultado.mensagem);
    setRemarcando(null);
    setPagina(0);
    carregar();
  }

  return (
    <div className={styles.mainContent}>
      {/* O menu e o cabeçalho vêm do UnifiedMenu (compartilhado) */}

      <main className={styles.content}>
        {/* TÍTULO */}

        <section className={styles.pageTitle}>
          <div className={styles.titleLine}></div>

          <div>
            <h1>
              Meus <span>Agendamentos</span>
            </h1>

            <p>Confira suas reservas e horários.</p>
          </div>
        </section>

        {/* ABAS + NOVO AGENDAMENTO */}

        <section className={styles.tabsComAcao}>
          <AgendamentoTabs
            pagina={paginaAtual}
            totalPaginas={totalPaginas}
            onMudarPagina={setPagina}
          />

          <button
            type="button"
            className={styles.addPrimaryButton}
            onClick={() => navigate("/agendar-horario")}
          >
            <FaPlus />
            <span>Adicionar agendamento</span>
          </button>
        </section>

        {aviso && (
          <p className={styles.aviso} role="status">
            {aviso}
          </p>
        )}

        {erro && (
          <p className={styles.erroForm} role="alert">
            {erro} {precisaLogin && <Link to="/login">Fazer login</Link>}
          </p>
        )}

        {/* CARDS */}

        <section className={styles.cardsArea}>
          {precisaLogin && !erro && (
            <div className={styles.empty}>
              <div className={styles.emptyIcon}>
                <FaRegCalendarAlt />
              </div>

              <h2>Entre na sua conta</h2>

              <p>
                <Link to="/login">Faça login</Link> para ver suas reservas.
              </p>
            </div>
          )}

          {!precisaLogin && carregando && (
            <div className={styles.empty}>
              <p>Carregando agendamentos...</p>
            </div>
          )}

          {!precisaLogin && !carregando && !erro && filtrados.length === 0 && (
            <div className={styles.empty}>
              <div className={styles.emptyIcon}>
                <FaRegCalendarAlt />
              </div>

              <h2>Nenhum agendamento encontrado</h2>

              <p>Você ainda não possui agendamentos.</p>
            </div>
          )}

          {filtrados.map((agendamento) => {
            const futuro = aindaVai(agendamento);

            return (
              <AgendamentoCard
                key={agendamento.id}
                quadra={agendamento.quadra.nome}
                data={formatarData(agendamento.data)}
                horario={`${agendamento.horaInicio} - ${agendamento.horaFim}`}
                status={STATUS[agendamento.status]}
                onCancelar={futuro ? () => cancelar(agendamento) : undefined}
                onEditar={
                  futuro && agendamento.status === "confirmado"
                    ? () => setRemarcando(agendamento)
                    : undefined
                }
              />
            );
          })}
        </section>
      </main>

      {remarcando && (
        <AgendamentoForm
          agendamento={remarcando}
          onSalvar={remarcar}
          onFechar={() => setRemarcando(null)}
        />
      )}
    </div>
  );
}

export default Agendamentos;
