import { useEffect, useState, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FaUserCircle } from "react-icons/fa";
import styles from "../styles/agendarHorario.module.css";
import { periodosDoDia } from "../mockup/horarios.js";
import useHorariosOcupados from "../hooks/useHorariosOcupados.js";

const apiUrl = (path) =>
  `${(import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "")}${path}`;

const DIAS_SEMANA = ["D", "S", "T", "Q", "Q", "S", "S"];
const MESES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

function AgendarHorario() {
  const navigate = useNavigate();
  const [menuAberto, setMenuAberto] = useState(false);
  const [quadra, setQuadra] = useState("");
  // id da quadra escolhida (vem do banco de dados)
  const [numeroQuadra, setNumeroQuadra] = useState("");
  const [quadrasBanco, setQuadrasBanco] = useState([]);
  const [carregandoQuadras, setCarregandoQuadras] = useState(true);
  const [erroQuadras, setErroQuadras] = useState("");

  // Só as quadras disponíveis no banco aparecem para agendar.
  // O administrador muda isso em Administração > Quadras.
  useEffect(() => {
    let ativo = true;

    fetch(apiUrl("/quadras?disponivel=1&limit=100"))
      .then(async (resposta) => {
        const resultado = await resposta.json().catch(() => null);
        if (!resposta.ok || !resultado?.sucesso) {
          throw new Error(resultado?.mensagem || "Não foi possível carregar as quadras.");
        }
        return resultado.dados;
      })
      .then((dados) => {
        if (ativo) setQuadrasBanco(dados);
      })
      .catch(() => {
        if (ativo) {
          setErroQuadras(
            "Não foi possível carregar as quadras. Verifique se o backend está iniciado.",
          );
        }
      })
      .finally(() => {
        if (ativo) setCarregandoQuadras(false);
      });

    return () => {
      ativo = false;
    };
  }, []);

  // Só as quadras da modalidade escolhida (campo tipo_qd do banco)
  const quadrasDaModalidade = quadra
    ? quadrasBanco.filter((item) => item.tipo === quadra)
    : quadrasBanco;

  const escolherModalidade = (modalidade) => {
    setQuadra(modalidade);
    // A quadra escolhida antes pode não ser da nova modalidade
    const atual = quadrasBanco.find((item) => String(item.id) === numeroQuadra);
    if (atual && modalidade && atual.tipo !== modalidade) {
      setNumeroQuadra("");
      setHorario("");
    }
  };

  const quadraEscolhida = quadrasDaModalidade.find(
    (item) => String(item.id) === numeroQuadra,
  );
  const nomeQuadra = quadraEscolhida?.nome || "";
  const [horario, setHorario] = useState("");

  const hoje = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const [mesAtual, setMesAtual] = useState(
    new Date(hoje.getFullYear(), hoje.getMonth(), 1),
  );
  const [dataSelecionada, setDataSelecionada] = useState(null);

  const diasDoMes = useMemo(() => {
    const ano = mesAtual.getFullYear();
    const mes = mesAtual.getMonth();

    const primeiroDiaSemana = new Date(ano, mes, 1).getDay();
    const totalDias = new Date(ano, mes + 1, 0).getDate();

    const dias = [];

    // espaços vazios antes do dia 1
    for (let i = 0; i < primeiroDiaSemana; i++) {
      dias.push(null);
    }

    for (let dia = 1; dia <= totalDias; dia++) {
      dias.push(new Date(ano, mes, dia));
    }

    return dias;
  }, [mesAtual]);

  const mudarMes = (delta) => {
    setMesAtual(
      (atual) => new Date(atual.getFullYear(), atual.getMonth() + delta, 1),
    );
    setDataSelecionada(null);
    setHorario("");
  };

  const podeVoltarMes =
    mesAtual.getFullYear() > hoje.getFullYear() ||
    (mesAtual.getFullYear() === hoje.getFullYear() &&
      mesAtual.getMonth() > hoje.getMonth());

  const selecionarDia = (dia) => {
    if (!dia || dia < hoje) return;
    setDataSelecionada(dia);
    setHorario("");
  };

  const formatarDataResumo = (dia) => {
    if (!dia) return "";
    return dia.toLocaleDateString("pt-BR", {
      weekday: "long",
      day: "2-digit",
      month: "long",
    });
  };

  // Horários já reservados no banco para a quadra e o dia escolhidos
  const {
    ocupados,
    carregando: carregandoHorarios,
    erro: erroHorarios,
  } = useHorariosOcupados(
    numeroQuadra,
    dataSelecionada?.toLocaleDateString("sv-SE"),
  );

  const podeConfirmar =
    quadra &&
    numeroQuadra &&
    dataSelecionada &&
    horario &&
    !carregandoHorarios &&
    !ocupados.has(horario);

  const irParaPagamento = () => {
    if (!podeConfirmar) return;
    navigate("/pagamento", {
      state: {
        agendamento: {
          quadra,
          quadraId: quadraEscolhida?.id,
          numeroQuadra: nomeQuadra,
          // Data local "AAAA-MM-DD" (toISOString usaria o fuso UTC)
          data: dataSelecionada?.toLocaleDateString("sv-SE"),
          horario,
          // Só para exibir: o valor cobrado é calculado pelo backend
          valor: quadraEscolhida?.valor,
        },
      },
    });
  };

  return (
    <div className={styles.mainContent}>
      {/* HEADER */}
      <header className={styles.topHeader}>
        <button
          type="button"
          className={styles.menuButton}
          onClick={() => setMenuAberto(true)}
        >
          ☰
        </button>

        <div className={styles.logoArea}>
          <h2>
            ARENA <span>BEACH</span>
          </h2>
        </div>

        <div className={styles.userIcon}>
          <FaUserCircle />
        </div>
      </header>

      {menuAberto && (
        <div
          className={styles.sidebarOverlay}
          onClick={() => setMenuAberto(false)}
        />
      )}

      <aside className={`${styles.sidebar} ${menuAberto ? styles.open : ""}`}>
        <button
          type="button"
          className={styles.closeButton}
          onClick={() => setMenuAberto(false)}
        >
          ✕
        </button>

        <div className={styles.sidebarBrand}>
          <strong>ARENA BEACH</strong>
        </div>

        <nav className={styles.sidebarNav}>
          <Link to="/home" onClick={() => setMenuAberto(false)}>
            Início
          </Link>
          <Link to="/quadra" onClick={() => setMenuAberto(false)}>
            Quadras
          </Link>
          <Link to="/agendar-horario" onClick={() => setMenuAberto(false)}>
            Agendar Horário
          </Link>
          <Link to="/agendamentos" onClick={() => setMenuAberto(false)}>
            Meus Agendamentos
          </Link>
          <Link to="/torneios" onClick={() => setMenuAberto(false)}>
            Torneios
          </Link>
        </nav>

        <div className={styles.sidebarBottom}>
          <Link to="/login" onClick={() => setMenuAberto(false)}>
            Sair
          </Link>
        </div>
      </aside>

      {/* TÍTULO */}
      <div className={styles.pageTitle}>
        <h1>
          Agendar <span>Horário</span>
        </h1>
        <p>Escolha a quadra, a data e o horário desejado.</p>
      </div>

      <div className={styles.formLayout}>
        {/* ETAPA 1 - QUADRA */}
        <section className={`${styles.formCard} ${styles.cardFull}`}>
          <span className={styles.stepTag}>Etapa 1</span>
          <div className={styles.quadraCampos}>
            <div>
              <label htmlFor="quadra" className={styles.label}>
                Modalidade
              </label>
              <select
                id="quadra"
                className={styles.select}
                value={quadra}
                onChange={(e) => escolherModalidade(e.target.value)}
              >
                <option value="">Selecione uma modalidade</option>
                <option value="Beach Tennis">Beach Tennis</option>
                <option value="Futevôlei">Futevôlei</option>
              </select>
            </div>

            <div>
              <label htmlFor="numeroQuadra" className={styles.label}>
                Número da quadra
              </label>
              <select
                id="numeroQuadra"
                className={styles.select}
                value={numeroQuadra}
                onChange={(e) => setNumeroQuadra(e.target.value)}
                disabled={carregandoQuadras || quadrasDaModalidade.length === 0}
              >
                <option value="">
                  {carregandoQuadras
                    ? "Carregando quadras..."
                    : quadrasDaModalidade.length === 0
                      ? "Nenhuma quadra disponível"
                      : "Selecione a quadra"}
                </option>
                {quadrasDaModalidade.map((item) => (
                  <option key={item.id} value={String(item.id)}>
                    {item.nome}
                  </option>
                ))}
              </select>
              {erroQuadras && (
                <p className={styles.hintText} role="alert">
                  {erroQuadras}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* ETAPA 2 - DATA */}
        <section className={styles.formCard}>
          <span className={styles.stepTag}>Etapa 2</span>
          <span className={styles.label}>Data</span>

          {/* CALENDÁRIO */}
          <div className={styles.calendar}>
            <div className={styles.calendarHeader}>
              <button
                type="button"
                className={styles.calendarNav}
                onClick={() => mudarMes(-1)}
                disabled={!podeVoltarMes}
              >
                ‹
              </button>

              <span className={styles.calendarMonth}>
                {MESES[mesAtual.getMonth()]} {mesAtual.getFullYear()}
              </span>

              <button
                type="button"
                className={styles.calendarNav}
                onClick={() => mudarMes(1)}
              >
                ›
              </button>
            </div>

            <div className={styles.calendarWeekdays}>
              {DIAS_SEMANA.map((d, i) => (
                <span key={`${d}-${i}`}>{d}</span>
              ))}
            </div>

            <div className={styles.calendarGrid}>
              {diasDoMes.map((dia, index) => {
                if (!dia) {
                  return (
                    <span
                      key={`vazio-${index}`}
                      className={styles.calendarEmpty}
                    />
                  );
                }

                const passado = dia < hoje;
                const selecionado =
                  dataSelecionada &&
                  dia.toDateString() === dataSelecionada.toDateString();
                const ehHoje = dia.toDateString() === hoje.toDateString();

                return (
                  <button
                    key={dia.toISOString()}
                    type="button"
                    disabled={passado}
                    className={[
                      styles.calendarDay,
                      selecionado ? styles.calendarDaySelected : "",
                      ehHoje && !selecionado ? styles.calendarDayToday : "",
                    ].join(" ")}
                    onClick={() => selecionarDia(dia)}
                  >
                    {dia.getDate()}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* ETAPA 3 - HORÁRIO */}
        <section className={styles.formCard}>
          <span className={styles.stepTag}>Etapa 3</span>
          <span className={styles.label}>Horário</span>

          <div className={styles.horariosBlock}>
            {!dataSelecionada || !numeroQuadra ? (
              <p className={styles.hintText}>
                Selecione a quadra e uma data para ver os horários disponíveis.
              </p>
            ) : carregandoHorarios ? (
              <p className={styles.hintText}>Carregando horários...</p>
            ) : erroHorarios ? (
              <p className={styles.hintText} role="alert">
                {erroHorarios}
              </p>
            ) : (
              periodosDoDia(dataSelecionada).map((periodo) => (
                <div key={periodo.label} className={styles.periodo}>
                  <span className={styles.periodoLabel}>{periodo.label}</span>

                  <div className={styles.horarios}>
                    {periodo.horarios.map((item) => {
                      const ocupado = ocupados.has(item);
                      const selecionado = horario === item;

                      return (
                        <button
                          key={item}
                          type="button"
                          disabled={ocupado}
                          className={[
                            styles.horarioBtn,
                            selecionado ? styles.horarioSelecionado : "",
                            ocupado ? styles.horarioOcupado : "",
                          ].join(" ")}
                          onClick={() => setHorario(item)}
                        >
                          {item}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* BARRA DE AÇÃO FIXA */}
      <div className={styles.actionBar}>
        <p className={styles.actionHint}>
          {podeConfirmar
            ? `${quadra} • ${nomeQuadra} • ${formatarDataResumo(dataSelecionada)} • ${horario}`
            : "Preencha modalidade, quadra, data e horário para continuar."}
        </p>

        <button
          type="button"
          className={styles.agendar}
          disabled={!podeConfirmar}
          onClick={irParaPagamento}
        >
          Agendar
        </button>
      </div>
    </div>
  );
}

export default AgendarHorario;
