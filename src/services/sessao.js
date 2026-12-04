// Quem está usando o site agora (salvo no navegador no login)

// Administrador logado pela Área administrativa. Administrador e cliente
// são papéis separados: o administrador gerencia a arena pelo painel e não
// agenda quadra nem se inscreve em torneio como cliente.
export function ehAdministrador() {
  return Boolean(localStorage.getItem("token_admin"));
}

// Cliente logado pela tela "Entrar"
export function ehCliente() {
  return !ehAdministrador() && Boolean(localStorage.getItem("token_sessao"));
}
