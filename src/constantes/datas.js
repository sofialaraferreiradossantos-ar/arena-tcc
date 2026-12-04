// Datas no formato do banco ("AAAA-MM-DD") e no formato da tela ("DD/MM/AAAA")

// Date -> "AAAA-MM-DD" no fuso local (toISOString usaria o fuso UTC)
export function dataISO(data) {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

// "AAAA-MM-DD" -> "DD/MM/AAAA"
export function formatarData(iso) {
  const [ano, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${ano}`;
}
