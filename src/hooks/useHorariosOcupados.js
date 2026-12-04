import { useEffect, useState } from "react";
import { requisicaoApi } from "../services/api.js";
import { horarioFim } from "../constantes/horarios.js";

function hojeISO() {
  return new Date().toLocaleDateString("sv-SE");
}

// Busca no backend, para uma quadra em uma data ("AAAA-MM-DD"):
// - horarios: inícios em que a quadra funciona (tabela DISPONIBILIDADES)
// - torneio: nome do torneio que ocupa a quadra nesse dia (ou null)
// - ocupados: Set<"HH:MM"> com os horários já reservados e os de hoje que
//   já passaram
// "ignorar" = { data, horaInicio } da própria reserva, ao remarcar.
export default function useHorariosOcupados(idQuadra, data, ignorar) {
  const chave = idQuadra && data ? `${idQuadra}|${data}` : null;
  const [resultado, setResultado] = useState({ chave: null, intervalos: [], horarios: [] });

  useEffect(() => {
    if (!chave) return;

    let ativo = true;
    const [id_qd, dt_agend] = chave.split("|");

    requisicaoApi(`/agendamentos/ocupados?id_qd=${id_qd}&dt_agend=${dt_agend}`)
      .then((resposta) => {
        if (ativo) {
          setResultado({
            chave,
            intervalos: resposta.dados,
            horarios: resposta.horarios || [],
            torneio: resposta.torneio || null,
            erro: "",
          });
        }
      })
      .catch((error) => {
        if (ativo) setResultado({ chave, intervalos: [], horarios: [], erro: error.message });
      });

    return () => {
      ativo = false;
    };
  }, [chave]);

  const atualizado = chave && resultado.chave === chave;
  const horarios = atualizado ? resultado.horarios : [];
  const intervalos = (atualizado ? resultado.intervalos : []).filter(
    (item) => !(ignorar && ignorar.data === data && ignorar.horaInicio === item.inicio),
  );

  const agora = new Date().toTimeString().slice(0, 5);
  const ocupados = new Set(
    horarios.filter(
      (horario) =>
        (data === hojeISO() && horario <= agora) ||
        intervalos.some(
          (item) => item.inicio < horarioFim(horario) && item.fim > horario,
        ),
    ),
  );

  return {
    horarios,
    torneio: atualizado ? resultado.torneio : null,
    ocupados,
    carregando: Boolean(chave) && !atualizado,
    erro: atualizado ? resultado.erro : "",
  };
}
