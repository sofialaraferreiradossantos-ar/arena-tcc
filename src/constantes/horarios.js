// Horários de reserva (1 hora cada), usados no agendamento e na remarcação.
// Os horários em que cada quadra funciona vêm do banco (tabela
// DISPONIBILIDADES), junto com os já ocupados: ver hooks/useHorariosOcupados.js.
// Aqui eles só são separados em Manhã, Tarde e Noite para a tela.

// ["08:00", "13:00", "19:00"] -> [{ label: "Manhã", horarios: [...] }, ...]
export function agruparPorPeriodo(horarios) {
  const periodos = [
    { label: "Manhã", horarios: horarios.filter((h) => h < "12:00") },
    { label: "Tarde", horarios: horarios.filter((h) => h >= "12:00" && h < "18:00") },
    { label: "Noite", horarios: horarios.filter((h) => h >= "18:00") },
  ];
  return periodos.filter((periodo) => periodo.horarios.length > 0);
}

// "09:00" -> "10:00" (fim de uma reserva de 1 hora)
export function horarioFim(inicio) {
  const hora = Number(inicio.slice(0, 2)) + 1;
  return `${String(hora).padStart(2, "0")}:00`;
}
