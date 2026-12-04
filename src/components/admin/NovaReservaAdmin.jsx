import { useEffect, useState } from "react";
import styles from "../../styles/administrador.module.css";
import { requisicaoApi } from "../../services/api.js";
import { horarioFim } from "../../constantes/horarios.js";
import useHorariosOcupados from "../../hooks/useHorariosOcupados.js";

// Como a reserva feita pela arena vai ser paga. O pagamento é sempre
// on-line (Pix, Cartão ou Fatura), não existe pagamento em dinheiro.
const PAGAMENTO = [
  { valor: "fatura", rotulo: "Cobrar na fatura mensal (fica aguardando pagamento)" },
  { valor: "Pix", rotulo: "Já pago na recepção - Pix" },
  { valor: "Cartão", rotulo: "Já pago na recepção - Cartão" },
];

function hojeISO() {
  return new Date().toLocaleDateString("sv-SE");
}

// Formulário "Nova reserva" do painel (Agendamentos): o administrador
// registra uma reserva para um cliente (ex.: mensalista que liga para a
// arena). Usa POST /agendamentos e, se já foi pago, POST /pagamentos.
export default function NovaReservaAdmin({ onSalvo, onErro }) {
  const [clientes, setClientes] = useState([]);
  const [quadras, setQuadras] = useState([]);
  const [form, setForm] = useState({ id_usu: "", id_qd: "", data: "", hora: "", pagamento: "fatura" });
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    Promise.all([
      requisicaoApi("/usuarios", { autenticado: "admin" }),
      requisicaoApi("/quadras?disponivel=1&limit=100"),
    ])
      .then(([usuarios, listaQuadras]) => {
        setClientes(usuarios.dados.filter((u) => u.tipo_usu === "cliente"));
        setQuadras(listaQuadras.dados);
      })
      .catch((error) => onErro(error.message));
  }, [onErro]);

  const { horarios, torneio, ocupados, carregando } = useHorariosOcupados(
    form.id_qd,
    form.data,
  );
  const livres = horarios.filter((hora) => !ocupados.has(hora));

  const mudar = (campo) => (event) =>
    setForm((atual) => ({
      ...atual,
      [campo]: event.target.value,
      // trocar quadra ou data invalida o horário escolhido
      ...(campo === "id_qd" || campo === "data" ? { hora: "" } : {}),
    }));

  async function salvar(event) {
    event.preventDefault();
    if (!form.id_usu || !form.id_qd || !form.data || !form.hora) return;

    setSalvando(true);
    try {
      const reserva = await requisicaoApi("/agendamentos", {
        method: "POST",
        autenticado: "admin",
        body: {
          id_usu: Number(form.id_usu),
          id_qd: Number(form.id_qd),
          dt_agend: form.data,
          hora_inicio: form.hora,
          hora_fim: horarioFim(form.hora),
          status_agend: "pendente",
        },
      });

      // Já pago na recepção: registra o pagamento (confirma a reserva)
      if (form.pagamento !== "fatura") {
        const quadra = quadras.find((q) => String(q.id) === form.id_qd);
        await requisicaoApi("/pagamentos", {
          method: "POST",
          autenticado: "admin",
          body: {
            id_agend: reserva.dados.id_agend,
            valor_pag: Number(quadra?.valor),
            forma_pag: form.pagamento,
            status_pag: "pago",
          },
        });
      }

      const cliente = clientes.find((c) => String(c.id_usu) === form.id_usu);
      onSalvo(
        form.pagamento === "fatura"
          ? `Reserva registrada para ${cliente?.nome_usu}. Fica aguardando pagamento e entra na fatura mensal.`
          : `Reserva registrada e paga para ${cliente?.nome_usu}.`,
      );
    } catch (error) {
      onErro(error.message);
      setSalvando(false);
    }
  }

  return (
    <form
      className={styles.moduleForm}
      style={{ flexWrap: "wrap" }}
      onSubmit={salvar}
    >
      <select value={form.id_usu} onChange={mudar("id_usu")} aria-label="Cliente" required style={{ minWidth: "200px" }}>
        <option value="">Cliente</option>
        {clientes.map((cliente) => (
          <option key={cliente.id_usu} value={cliente.id_usu}>
            {cliente.nome_usu} ({cliente.email_usu})
          </option>
        ))}
      </select>

      <select value={form.id_qd} onChange={mudar("id_qd")} aria-label="Quadra" required style={{ minWidth: "200px" }}>
        <option value="">Quadra</option>
        {quadras.map((quadra) => (
          <option key={quadra.id} value={quadra.id}>
            {quadra.nome} - {quadra.tipo}
          </option>
        ))}
      </select>

      <input
        type="date"
        value={form.data}
        min={hojeISO()}
        onChange={mudar("data")}
        aria-label="Data"
        required
        style={{ minWidth: "200px" }}
      />

      <select
        value={form.hora}
        onChange={mudar("hora")}
        aria-label="Horário"
        required
        disabled={!form.id_qd || !form.data || carregando || livres.length === 0}
        style={{ minWidth: "200px" }}
      >
        <option value="">
          {!form.id_qd || !form.data
            ? "Horário (escolha quadra e data)"
            : carregando
              ? "Carregando horários..."
              : torneio
                ? `Dia do torneio ${torneio}`
                : livres.length === 0
                  ? "Nenhum horário livre neste dia"
                  : "Horário"}
        </option>
        {livres.map((hora) => (
          <option key={hora} value={hora}>
            {hora} às {horarioFim(hora)}
          </option>
        ))}
      </select>

      <select value={form.pagamento} onChange={mudar("pagamento")} aria-label="Pagamento" style={{ minWidth: "200px" }}>
        {PAGAMENTO.map((opcao) => (
          <option key={opcao.valor} value={opcao.valor}>
            {opcao.rotulo}
          </option>
        ))}
      </select>

      <button type="submit" className={styles.moduleButton} disabled={salvando}>
        {salvando ? "Salvando..." : "Registrar reserva"}
      </button>
    </form>
  );
}
