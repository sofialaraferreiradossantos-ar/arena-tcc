import { useCallback, useEffect, useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import {
  FaBorderAll,
  FaChartBar,
  FaCog,
  FaRegCalendarAlt,
  FaTrophy,
  FaUsers,
} from "react-icons/fa";
import styles from "../styles/administrador.module.css";
import { requisicaoApi } from "../services/api.js";
import NovaReservaAdmin from "../components/admin/NovaReservaAdmin.jsx";

const STATUS_AGENDAMENTO = {
  confirmado: "Confirmado",
  pendente: "Aguardando pagamento",
  cancelado: "Cancelado",
};

const STATUS_USUARIO = {
  ativo: "Ativo",
  inativo: "Inativo",
  pendente: "Pendente",
  recusado: "Recusado",
};

const STATUS_TORNEIO = {
  aberto: "Inscrições abertas",
  "em breve": "Em breve",
  "em andamento": "Em andamento",
  encerrado: "Encerrado",
  inativo: "Inativo",
};

const reais = (valor) =>
  `R$ ${Number(valor || 0).toFixed(2).replace(".", ",")}`;

const dataBR = (iso) => {
  if (!iso) return "—";
  const [ano, mes, dia] = String(iso).slice(0, 10).split("-");
  return `${dia}/${mes}/${ano}`;
};

// Administrador logado (salvo no login): usado em "Minha conta"
function adminLogado() {
  try {
    return JSON.parse(localStorage.getItem("administrador")) || null;
  } catch {
    return null;
  }
}

// Converte o agendamento do banco (GET /agendamentos) para uma linha da lista,
// mostrando quem fez a reserva
function agendamentoParaLinha(agendamento) {
  const [ano, mes, dia] = agendamento.data.split("-");
  const agora = new Date();
  const hoje = agora.toLocaleDateString("sv-SE");
  const futura =
    agendamento.data > hoje ||
    (agendamento.data === hoje && agendamento.horaInicio > agora.toTimeString().slice(0, 5));
  return {
    id: agendamento.id,
    name: agendamento.quadra.nome,
    detail: `${dia}/${mes}/${ano} · ${agendamento.horaInicio} - ${agendamento.horaFim}`,
    role: `Feito por ${agendamento.cliente.nome}`,
    roleDetail: agendamento.cliente.email,
    status: STATUS_AGENDAMENTO[agendamento.status] || agendamento.status,
    statusBanco: agendamento.status,
    // Só reserva que ainda não começou pode ser cancelada
    podeCancelar: futura && agendamento.status !== "cancelado",
  };
}

// Converte a quadra que vem do back-end (GET /quadras) para uma linha da lista
function quadraParaLinha(quadra) {
  return {
    id: quadra.id,
    name: quadra.nome,
    detail: quadra.tipo,
    role: reais(quadra.valor),
    status: quadra.disponivel ? "Disponível" : "Indisponível",
    disponivel: quadra.disponivel,
    // Usados para preencher o formulário "Alterar informações"
    descricao: quadra.descricao,
    valor: Number(quadra.valor),
  };
}

// Usuário do banco (GET /usuarios?status=todos)
function usuarioParaLinha(usuario) {
  return {
    id: usuario.id_usu,
    name: usuario.nome_usu,
    detail: usuario.email_usu,
    role: usuario.tipo_usu === "admin" ? "Administrador" : "Cliente",
    roleDetail: `Cadastro em ${dataBR(usuario.dt_cad)}`,
    status: STATUS_USUARIO[usuario.status_usu] || usuario.status_usu,
    statusBanco: usuario.status_usu,
  };
}

// Torneio do banco (GET /torneios)
function torneioParaLinha(torneio) {
  const limite = torneio.limite_part_torn;
  return {
    id: torneio.id_torn,
    name: torneio.nome_torn,
    detail: [
      dataBR(torneio.dt_torn),
      torneio.modalidade_torn,
      torneio.categoria_torn,
      torneio.nivel_torn,
      torneio.local_torn,
      torneio.valor_part === null ? "Gratuito" : reais(torneio.valor_part),
    ]
      .filter(Boolean)
      .join(" · "),
    role: limite
      ? `${torneio.inscritos} de ${limite} inscritos`
      : `${torneio.inscritos} inscritos`,
    roleDetail: [
      Number(torneio.integrantes_torn) === 2
        ? "Duplas"
        : Number(torneio.integrantes_torn) === 4
          ? "Quartetos"
          : `Equipes de ${torneio.integrantes_torn}`,
      torneio.premiacao_torn,
    ].filter(Boolean).join(" · "),
    integrantes: Number(torneio.integrantes_torn),
    status: STATUS_TORNEIO[torneio.status_torn] || torneio.status_torn,
    statusBanco: torneio.status_torn,
  };
}

// Busca os registros do módulo no back-end
const CARREGAR = {
  quadras: () =>
    requisicaoApi("/quadras?disponivel=todos&limit=100").then((resultado) =>
      resultado.dados.map(quadraParaLinha),
    ),
  // Todos os agendamentos feitos pelos clientes (somente admin)
  agendamentos: () =>
    requisicaoApi("/agendamentos", { autenticado: "admin" }).then(
      (resultado) => resultado.dados.map(agendamentoParaLinha),
    ),
  usuarios: () =>
    requisicaoApi("/usuarios?status=todos", { autenticado: "admin" }).then(
      (resultado) => resultado.dados.map(usuarioParaLinha),
    ),
  torneios: () =>
    requisicaoApi("/torneios").then((resultado) =>
      resultado.dados
        .filter((torneio) => torneio.status_torn !== "inativo")
        .map(torneioParaLinha),
    ),
};

// Campos do formulário "Adicionar" de cada módulo
const CAMPOS = {
  quadras: [
    { name: "nome_qd", placeholder: "Nome da quadra (ex.: Quadra 4)", maxLength: 100, required: true },
    { name: "tipo_qd", placeholder: "Modalidade", options: ["Futevôlei", "Beach Tennis"], required: true },
    { name: "desc_qd", placeholder: "Descrição", maxLength: 300, required: true },
    { name: "valor_qd", placeholder: "Valor por hora (R$)", type: "number", required: true },
    // Foto opcional: sem ela, a quadra usa a imagem padrão da arena
    { name: "imagem_qd", placeholder: "Foto da quadra (opcional)", type: "file" },
  ],
  usuarios: [
    { name: "nome_usu", placeholder: "Nome completo" },
    { name: "email_usu", placeholder: "E-mail", type: "email" },
    { name: "senha_usu", placeholder: "Senha inicial (6 a 20 caracteres)", type: "password" },
  ],
  torneios: [
    { name: "nome_torn", placeholder: "Nome do torneio", required: true },
    { name: "dt_torn", placeholder: "Data", type: "date", required: true },
    { name: "desc_torn", placeholder: "Descrição", required: true },
    { name: "modalidade_torn", placeholder: "Modalidade", options: ["Futevôlei", "Beach Tennis"], required: true },
    { name: "categoria_torn", placeholder: "Categoria", options: ["Feminino", "Masculino", "Misto"], required: true },
    { name: "nivel_torn", placeholder: "Nível dos jogadores", options: ["Iniciante", "Intermediário", "Avançado"], required: true },
    // Opções preenchidas com as quadras cadastradas (o torneio ocupa a quadra no dia)
    { name: "local_torn", placeholder: "Quadra do torneio", options: [], required: true },
    { name: "integrantes_torn", placeholder: "Integrantes por equipe (ex.: 2)", type: "number", required: true },
    { name: "limite_part_torn", placeholder: "Limite de participantes", type: "number" },
    { name: "premiacao_torn", placeholder: "Premiação" },
    { name: "valor_part", placeholder: "Valor da inscrição (R$)", type: "number" },
  ],
};

const moduleData = {
  usuarios: {
    icon: <FaUsers />,
    title: "Usuários",
    description: "Gerencie os acessos e os perfis cadastrados no sistema.",
    action: "Adicionar usuário",
    fonte: "usuarios",
    vazio: "Nenhum usuário cadastrado.",
    rows: [],
  },
  quadras: {
    icon: <FaBorderAll />,
    title: "Quadras",
    description:
      "Controle as quadras disponíveis, modalidades e situação de uso.",
    action: "Adicionar quadra",
    // As quadras vêm do banco de dados (GET /quadras), não de dados fixos
    fonte: "quadras",
    vazio: "Nenhuma quadra cadastrada.",
    rows: [],
  },
  agendamentos: {
    icon: <FaRegCalendarAlt />,
    title: "Agendamentos",
    description:
      "Todas as reservas, com quem fez cada uma. Registre reservas para clientes e cancele quando preciso.",
    action: "Nova reserva",
    fonte: "agendamentos",
    vazio:
      "Nenhum agendamento ainda. As reservas aparecem aqui quando um cliente agenda uma quadra ou a arena registra uma.",
    rows: [],
  },
  torneios: {
    icon: <FaTrophy />,
    title: "Torneios",
    description:
      "Organize competições, acompanhe inscrições e atualize os eventos.",
    action: "Adicionar torneio",
    fonte: "torneios",
    vazio: "Nenhum torneio cadastrado.",
    rows: [],
  },
};

function getStatusClass(status) {
  const normalizedStatus = String(status).toLowerCase();
  if (
    normalizedStatus.includes("indisponível") ||
    normalizedStatus.includes("cancelado") ||
    normalizedStatus.includes("inativ") ||
    normalizedStatus.includes("recusado") ||
    normalizedStatus.includes("encerrado")
  ) {
    return styles.statusDanger;
  }
  if (
    normalizedStatus.includes("manutenção") ||
    normalizedStatus.includes("pendente") ||
    normalizedStatus.includes("aguardando") ||
    normalizedStatus.includes("preparação") ||
    normalizedStatus.includes("em breve")
  ) {
    return styles.statusPending;
  }
  return styles.statusSuccess;
}

// A "key" recria a tela a cada módulo (/administrador/quadras,
// /administrador/usuarios...), assim o estado de um módulo não vaza para o outro.
function AdminModulo() {
  const { modulo } = useParams();
  return <ConteudoModulo key={modulo} modulo={modulo} />;
}

function ConteudoModulo({ modulo }) {
  const config = moduleData[modulo];
  const [rows, setRows] = useState(config?.rows || []);
  const [showForm, setShowForm] = useState(false);
  const [formDados, setFormDados] = useState({});
  const [notice, setNotice] = useState("");
  // Módulos ligados ao banco: quadras, agendamentos, usuários e torneios
  const fonte = config?.fonte;
  const [carregando, setCarregando] = useState(Boolean(fonte));
  const [erroBanco, setErroBanco] = useState("");
  const [salvandoId, setSalvandoId] = useState(null);
  // Torneios: inscritos do torneio aberto na lista
  const [inscritosDe, setInscritosDe] = useState(null);
  const [equipes, setEquipes] = useState([]);
  // Quadras: quadra com o formulário "Alterar informações" aberto
  const [editandoId, setEditandoId] = useState(null);
  const [edicao, setEdicao] = useState({});
  // Relatórios e Minha conta
  const [relatorio, setRelatorio] = useState(null);
  const [senhas, setSenhas] = useState({ senhaAtual: "", novaSenha: "" });
  const admin = adminLogado();
  // Configurações: dados da conta vindos do banco (GET /auth/admin/conta)
  const [conta, setConta] = useState(null);
  const [dadosConta, setDadosConta] = useState({ nome_usu: "", email_usu: "" });
  // Quadras: horários da semana (DISPONIBILIDADES) da quadra aberta na lista
  const [horariosDe, setHorariosDe] = useState(null);
  const [horariosQuadra, setHorariosQuadra] = useState([]);
  // Torneios: nomes das quadras para o campo "Quadra do torneio"
  const [nomesQuadras, setNomesQuadras] = useState([]);

  const mensagemErro = (error) =>
    error.precisaLogin
      ? "Sua sessão terminou. Saia e entre novamente no painel."
      : error.message;

  // Busca os registros do módulo no back-end
  const recarregar = useCallback(() => {
    if (!fonte) return Promise.resolve();
    return CARREGAR[fonte]()
      .then((linhas) => {
        setRows(linhas);
        setErroBanco("");
      })
      .catch((error) => setErroBanco(mensagemErro(error)))
      .finally(() => setCarregando(false));
  }, [fonte]);

  useEffect(() => {
    recarregar();
  }, [recarregar]);

  // Relatórios calculados no banco (GET /relatorios)
  useEffect(() => {
    if (modulo !== "relatorios") return;
    requisicaoApi("/relatorios", { autenticado: "admin" })
      .then((resultado) => setRelatorio(resultado.dados))
      .catch((error) => setErroBanco(mensagemErro(error)));
  }, [modulo]);

  // Torneios: lista de quadras para escolher o local do torneio
  useEffect(() => {
    if (modulo !== "torneios") return;
    requisicaoApi("/quadras?disponivel=todos&limit=100")
      .then((resultado) => setNomesQuadras(resultado.dados.map((q) => q.nome)))
      .catch(() => setNomesQuadras([]));
  }, [modulo]);

  // Configurações: carrega os dados da conta do administrador logado
  useEffect(() => {
    if (modulo !== "configuracoes") return;
    requisicaoApi("/auth/admin/conta", { autenticado: "admin" })
      .then((resultado) => {
        setConta(resultado.dados);
        setDadosConta({
          nome_usu: resultado.dados.nome_usu,
          email_usu: resultado.dados.email_usu,
        });
      })
      .catch((error) => setErroBanco(mensagemErro(error)));
  }, [modulo]);

  if (!config && modulo !== "relatorios" && modulo !== "configuracoes") {
    return <Navigate to="/administrador" replace />;
  }

  const currentTitle =
    config?.title || (modulo === "relatorios" ? "Relatórios" : "Configurações");
  const currentIcon =
    config?.icon || (modulo === "relatorios" ? <FaChartBar /> : <FaCog />);
  const currentDescription =
    config?.description ||
    (modulo === "relatorios"
      ? "Acompanhe os principais indicadores da Arena Beach."
      : "Dados da sua conta de administrador.");

  const executar = async (id, acao, sucesso) => {
    setSalvandoId(id);
    setNotice("");
    setErroBanco("");
    try {
      const resultado = await acao();
      // "sucesso" pode ser um texto fixo ou uma função que usa a resposta
      setNotice(typeof sucesso === "function" ? sucesso(resultado) : sucesso);
      await recarregar();
      return true;
    } catch (error) {
      setErroBanco(mensagemErro(error));
      return false;
    } finally {
      setSalvandoId(null);
    }
  };

  // "Adicionar usuário" (POST /usuarios), "Adicionar torneio" (POST /torneios)
  // e "Adicionar quadra" (POST /quadras, com foto opcional)
  const handleAdd = async (event) => {
    event.preventDefault();
    let dados = { ...formDados };
    let caminho = "/usuarios";
    let sucesso = "Usuário cadastrado com sucesso.";
    if (modulo === "quadras") {
      caminho = "/quadras";
      sucesso = "Quadra cadastrada com sucesso.";
      // multipart: a foto vai no campo "imagem_qd", como o backend espera
      const envio = new FormData();
      Object.entries({ ...dados, status_qd: "disponivel" }).forEach(([campo, valor]) => {
        if (valor !== undefined && valor !== "" && valor !== null) envio.append(campo, valor);
      });
      dados = envio;
    } else if (modulo === "torneios") {
      sucesso = "Torneio cadastrado com sucesso.";
      caminho = "/torneios";
      dados.status_torn = "aberto";
      ["limite_part_torn", "valor_part", "premiacao_torn", "modalidade_torn", "categoria_torn", "nivel_torn", "local_torn"].forEach((campo) => {
        if (dados[campo] === "" || dados[campo] === undefined) dados[campo] = null;
      });
      // Integrantes por equipe (o administrador define em cada torneio)
      if (dados.integrantes_torn === "" || dados.integrantes_torn === undefined) delete dados.integrantes_torn;
      else dados.integrantes_torn = Number(dados.integrantes_torn);
    }
    const deuCerto = await executar(
      "novo",
      () => requisicaoApi(caminho, { method: "POST", body: dados, autenticado: "admin" }),
      sucesso,
    );
    // Se deu erro, mantém o formulário aberto com o que foi digitado
    if (deuCerto) {
      setFormDados({});
      setShowForm(false);
    }
  };

  // Usuários: ativa ou inativa a conta (PATCH /usuarios/:id)
  const alterarStatusUsuario = (row) => {
    const novo = row.statusBanco === "ativo" ? "inativo" : "ativo";
    executar(
      row.id,
      () =>
        requisicaoApi(`/usuarios/${row.id}`, {
          method: "PATCH",
          body: { status_usu: novo },
          autenticado: "admin",
        }),
      `${row.name} agora está ${novo}.`,
    );
  };

  // Usuários: senha nova para quem esqueceu (PATCH /usuarios/:id/redefinir-senha)
  const redefinirSenha = (row) => {
    const novaSenha = window.prompt(
      `Nova senha para ${row.name} (6 a 20 caracteres). Informe essa senha ao cliente.`,
    );
    if (!novaSenha) return;
    executar(
      `s${row.id}`,
      () =>
        requisicaoApi(`/usuarios/${row.id}/redefinir-senha`, {
          method: "PATCH",
          body: { novaSenha },
          autenticado: "admin",
        }),
      `Senha de ${row.name} redefinida.`,
    );
  };

  // Torneios: abre ou encerra as inscrições (PATCH /torneios/:id)
  const alterarStatusTorneio = (row) => {
    const novo = row.statusBanco === "aberto" ? "encerrado" : "aberto";
    executar(
      row.id,
      () =>
        requisicaoApi(`/torneios/${row.id}`, {
          method: "PATCH",
          body: { status_torn: novo },
          autenticado: "admin",
        }),
      novo === "aberto"
        ? `Inscrições abertas em ${row.name}.`
        : `Inscrições encerradas em ${row.name}.`,
    );
  };

  // Torneios: lista as equipes e participantes (GET /torneios/:id/participantes)
  const carregarInscritos = async (idTorneio) => {
    const resultado = await requisicaoApi(`/torneios/${idTorneio}/participantes`, {
      autenticado: "admin",
    });
    setEquipes(resultado.dados.equipes);
  };

  // Torneios: cadastra uma equipe no torneio (POST /torneios/:id/equipes)
  const adicionarEquipe = (row) => {
    const nome = window.prompt(`Nome da nova equipe do ${row.name} (${row.integrantes} integrantes):`);
    if (!nome || !nome.trim()) return;
    executar(
      `e${row.id}`,
      async () => {
        await requisicaoApi(`/torneios/${row.id}/equipes`, {
          method: "POST",
          body: { nome_equipe: nome.trim() },
          autenticado: "admin",
        });
        await carregarInscritos(row.id);
        setInscritosDe(row.id);
      },
      `Equipe ${nome.trim()} cadastrada.`,
    );
  };

  const verInscritos = async (row) => {
    if (inscritosDe === row.id) {
      setInscritosDe(null);
      return;
    }
    setErroBanco("");
    try {
      await carregarInscritos(row.id);
      setInscritosDe(row.id);
    } catch (error) {
      setErroBanco(mensagemErro(error));
    }
  };

  // Agendamentos: cancela a reserva (DELETE /agendamentos/:id). Pagamento
  // on-line pago é estornado no Stripe e o cliente recebe uma notificação.
  const cancelarReserva = (row) => {
    const confirmou = window.confirm(
      `Cancelar a reserva da ${row.name} (${row.detail}), ${row.role.toLowerCase()}?\n\n` +
        "Se já foi paga on-line, o valor é estornado ao cliente. O cliente recebe um aviso.",
    );
    if (!confirmou) return;
    executar(
      `c${row.id}`,
      () =>
        requisicaoApi(`/agendamentos/${row.id}`, {
          method: "DELETE",
          autenticado: "admin",
        }),
      (resposta) => resposta.mensagem,
    );
  };

  // Quadras: horários da semana da quadra (GET /disponibilidades?id_qd=)
  const carregarHorarios = async (idQuadra) => {
    const resultado = await requisicaoApi(
      `/disponibilidades?id_qd=${idQuadra}&status=todos`,
    );
    setHorariosQuadra(resultado.dados);
  };

  const verHorarios = async (row) => {
    if (horariosDe === row.id) {
      setHorariosDe(null);
      return;
    }
    setErroBanco("");
    try {
      await carregarHorarios(row.id);
      setHorariosDe(row.id);
    } catch (error) {
      setErroBanco(mensagemErro(error));
    }
  };

  // Quadras: abre ou fecha um dia da semana (PATCH /disponibilidades/:id)
  const alterarDiaQuadra = (row, horarioDia) => {
    const abrir = horarioDia.status_disp !== "disponivel";
    executar(
      `d${horarioDia.id_disp}`,
      async () => {
        await requisicaoApi(`/disponibilidades/${horarioDia.id_disp}`, {
          method: "PATCH",
          body: { status_disp: abrir ? "disponivel" : "indisponivel" },
          autenticado: "admin",
        });
        await carregarHorarios(row.id);
      },
      `${row.name}: ${horarioDia.dia_semana} ${abrir ? "aberto para reservas" : "fechado para reservas"}.`,
    );
  };

  // Quadras: deixa a quadra disponível ou indisponível (PATCH /quadras/:id)
  const alterarDisponibilidade = (row) => {
    const ficaDisponivel = !row.disponivel;
    executar(
      row.id,
      () =>
        requisicaoApi(`/quadras/${row.id}`, {
          method: "PATCH",
          body: { status_qd: ficaDisponivel ? "disponivel" : "indisponivel" },
          autenticado: "admin",
        }),
      `${row.name} agora está ${ficaDisponivel ? "disponível" : "indisponível"}.`,
    );
  };

  // Quadras: abre (ou fecha) o formulário de edição já preenchido
  const abrirEdicao = (row) => {
    if (editandoId === row.id) {
      setEditandoId(null);
      return;
    }
    setEdicao({
      nome_qd: row.name,
      tipo_qd: row.detail,
      desc_qd: row.descricao,
      valor_qd: row.valor,
    });
    setEditandoId(row.id);
    setNotice("");
    setErroBanco("");
  };

  // Quadras: salva as alterações (PATCH /quadras/:id, com foto opcional)
  const salvarEdicao = async (event) => {
    event.preventDefault();
    const envio = new FormData();
    Object.entries(edicao).forEach(([campo, valor]) => {
      if (valor !== undefined && valor !== "" && valor !== null) envio.append(campo, valor);
    });
    const deuCerto = await executar(
      `q${editandoId}`,
      () =>
        requisicaoApi(`/quadras/${editandoId}`, {
          method: "PATCH",
          body: envio,
          autenticado: "admin",
        }),
      `${edicao.nome_qd} atualizada com sucesso.`,
    );
    if (deuCerto) setEditandoId(null);
  };

  // Um campo de formulário (texto, número, lista ou foto), usado tanto no
  // "Adicionar" quanto no "Alterar informações"
  const renderCampo = (campo, valores, setValores) =>
    campo.options ? (
      <select
        key={campo.name}
        value={valores[campo.name] ?? ""}
        onChange={(event) =>
          setValores((atual) => ({ ...atual, [campo.name]: event.target.value }))
        }
        aria-label={campo.placeholder}
        required={campo.required}
        style={{ minWidth: "200px" }}
      >
        <option value="">{campo.placeholder}</option>
        {campo.options.map((opcao) => (
          <option key={opcao} value={opcao}>
            {opcao}
          </option>
        ))}
      </select>
    ) : campo.type === "file" ? (
      // Arquivo não pode ser input controlado: guarda o File escolhido
      <label
        key={campo.name}
        style={{ display: "flex", flexDirection: "column", gap: "4px", minWidth: "200px", fontSize: "12px" }}
      >
        {campo.placeholder}
        <input
          type="file"
          accept="image/png, image/jpeg, image/gif"
          onChange={(event) =>
            setValores((atual) => ({ ...atual, [campo.name]: event.target.files[0] }))
          }
        />
      </label>
    ) : (
      <input
        key={campo.name}
        maxLength={campo.maxLength}
        required={campo.required}
        type={campo.type || "text"}
        step={campo.type === "number" ? "any" : undefined}
        min={campo.type === "number" ? "0" : undefined}
        value={valores[campo.name] ?? ""}
        onChange={(event) =>
          setValores((atual) => ({ ...atual, [campo.name]: event.target.value }))
        }
        placeholder={campo.placeholder}
        aria-label={campo.placeholder}
        style={{ minWidth: "200px" }}
      />
    );

  // Minha conta: troca a senha do administrador (PATCH /usuarios/atualiza-senha/:id)
  const trocarSenha = (event) => {
    event.preventDefault();
    executar(
      "senha",
      () =>
        requisicaoApi(`/usuarios/atualiza-senha/${conta.id_usu}`, {
          method: "PATCH",
          body: senhas,
        }),
      "Senha alterada com sucesso.",
    );
    setSenhas({ senhaAtual: "", novaSenha: "" });
  };

  // Minha conta: altera nome e e-mail (PATCH /usuarios/:id)
  const salvarDadosConta = async (event) => {
    event.preventDefault();
    const nome_usu = dadosConta.nome_usu.trim();
    const email_usu = dadosConta.email_usu.trim().toLowerCase();
    const ok = await executar(
      "conta",
      () =>
        requisicaoApi(`/usuarios/${conta.id_usu}`, {
          method: "PATCH",
          body: { nome_usu, email_usu },
          autenticado: "admin",
        }),
      "Dados da conta atualizados.",
    );
    if (!ok) return;
    setConta((atual) => ({ ...atual, nome_usu, email_usu }));
    // Atualiza o nome salvo no navegador ("Olá, ..." no painel)
    localStorage.setItem(
      "administrador",
      JSON.stringify({ ...(admin || {}), nome_usu, email_usu }),
    );
  };

  const cards = relatorio
    ? [
        {
          value: String(relatorio.reservasMes),
          label: "Reservas no mês",
          detail: `${reais(relatorio.receitaMes)} recebidos em reservas pagas`,
        },
        {
          value: String(relatorio.clientesAtivos),
          label: "Clientes ativos",
          detail:
            Number(relatorio.clientesNovosMes) === 1
              ? "1 novo cliente neste mês"
              : `${relatorio.clientesNovosMes} novos clientes neste mês`,
        },
        {
          value: `${relatorio.quadrasDisponiveis} de ${relatorio.quadrasTotal}`,
          label: "Quadras disponíveis",
          detail: relatorio.horarioMaisReservado
            ? `Horário mais reservado: ${relatorio.horarioMaisReservado}`
            : "Ainda não há reservas",
        },
      ]
    : [];

  return (
    <div className={styles.mainContent}>
      <main className={styles.modulePage}>
        <div className={styles.moduleTopline}>
          <span>PAINEL ADMINISTRATIVO</span>
        </div>

        <header className={styles.moduleHeading}>
          <span className={styles.moduleIcon}>{currentIcon}</span>
          <div>
            <h1>{currentTitle}</h1>
            <p>{currentDescription}</p>
          </div>
        </header>

        {modulo === "relatorios" && (
          <section
            className={styles.reportGrid}
            aria-label="Indicadores do sistema"
          >
            {!relatorio && !erroBanco && (
              <article className={styles.reportCard}>
                <span>Carregando indicadores...</span>
              </article>
            )}
            {cards.map((report) => (
              <article className={styles.reportCard} key={report.label}>
                <span>{report.label}</span>
                <strong>{report.value}</strong>
                <small>{report.detail}</small>
              </article>
            ))}
            {relatorio && (
              <article
                className={`${styles.modulePanel} ${styles.reportHighlight}`}
              >
                <div>
                  <span className={styles.panelEyebrow}>TORNEIOS</span>
                  <h2>
                    {relatorio.torneiosAbertos}{" "}
                    {relatorio.torneiosAbertos === 1
                      ? "torneio com inscrições abertas"
                      : "torneios com inscrições abertas"}
                  </h2>
                  <p>
                    {relatorio.inscricoesConfirmadas} inscrições confirmadas e{" "}
                    {relatorio.inscricoesPendentes} aguardando pagamento.
                  </p>
                </div>
                <span className={styles.reportTrend}>
                  {relatorio.inscricoesPendentes}
                </span>
              </article>
            )}
            {erroBanco && (
              <p className={styles.errorMessage} role="alert">
                {erroBanco}
              </p>
            )}
          </section>
        )}

        {modulo === "configuracoes" && (
          <section className={styles.modulePanel}>
            <span className={styles.panelEyebrow}>MINHA CONTA</span>
            <h2 className={styles.contaTitulo}>Dados da conta</h2>

            {!conta && !erroBanco && (
              <p className={styles.recordsEmpty}>Carregando dados da conta...</p>
            )}

            {conta && (
              <dl className={styles.contaGrid}>
                <div>
                  <dt>Nome</dt>
                  <dd>{conta.nome_usu}</dd>
                </div>
                <div>
                  <dt>E-mail</dt>
                  <dd>{conta.email_usu}</dd>
                </div>
                <div>
                  <dt>Perfil</dt>
                  <dd>Administrador</dd>
                </div>
                <div>
                  <dt>Situação</dt>
                  <dd>
                    <span className={styles.contaStatus}>
                      {conta.status_usu === "ativo" ? "Ativo" : conta.status_usu}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt>Cadastrado em</dt>
                  <dd>{conta.emergencia ? "Conta do servidor (.env)" : dataBR(conta.dt_cad)}</dd>
                </div>
                <div>
                  <dt>Código da conta</dt>
                  <dd>{conta.emergencia ? "—" : `#${conta.id_usu}`}</dd>
                </div>
              </dl>
            )}

            {conta && !conta.emergencia && (
              <>
                <h3 className={styles.contaSubtitulo}>Editar dados</h3>
                <form className={styles.moduleForm} onSubmit={salvarDadosConta}>
                  <input
                    type="text"
                    value={dadosConta.nome_usu}
                    onChange={(event) =>
                      setDadosConta((atual) => ({ ...atual, nome_usu: event.target.value }))
                    }
                    placeholder="Nome"
                    aria-label="Nome"
                    maxLength={100}
                    required
                  />
                  <input
                    type="email"
                    value={dadosConta.email_usu}
                    onChange={(event) =>
                      setDadosConta((atual) => ({ ...atual, email_usu: event.target.value }))
                    }
                    placeholder="E-mail"
                    aria-label="E-mail"
                    maxLength={100}
                    required
                  />
                  <button
                    type="submit"
                    className={styles.moduleButton}
                    disabled={salvandoId === "conta"}
                  >
                    {salvandoId === "conta" ? "Salvando..." : "Salvar dados"}
                  </button>
                </form>

                <h3 className={styles.contaSubtitulo}>Trocar senha</h3>
              </>
            )}

            {conta && !conta.emergencia ? (
              <form className={styles.moduleForm} onSubmit={trocarSenha}>
                <input
                  type="password"
                  value={senhas.senhaAtual}
                  onChange={(event) =>
                    setSenhas((atual) => ({ ...atual, senhaAtual: event.target.value }))
                  }
                  placeholder="Senha atual"
                  aria-label="Senha atual"
                  required
                />
                <input
                  type="password"
                  value={senhas.novaSenha}
                  onChange={(event) =>
                    setSenhas((atual) => ({ ...atual, novaSenha: event.target.value }))
                  }
                  placeholder="Nova senha (6 a 20 caracteres)"
                  aria-label="Nova senha"
                  required
                />
                <button
                  type="submit"
                  className={styles.moduleButton}
                  disabled={salvandoId === "senha"}
                >
                  {salvandoId === "senha" ? "Salvando..." : "Trocar senha"}
                </button>
              </form>
            ) : null}
            {erroBanco && (
              <p className={styles.errorMessage} role="alert">
                {erroBanco}
              </p>
            )}
            {notice && <p className={styles.successMessage}>{notice}</p>}
          </section>
        )}

        {config && (
          <section className={styles.modulePanel}>
            <div className={styles.moduleToolbar}>
              <div>
                <span className={styles.panelEyebrow}>VISÃO GERAL</span>
                <h2>
                  {carregando
                    ? "Carregando..."
                    : `${rows.length} registros cadastrados`}
                </h2>
              </div>
              {config.action && (
                <button
                  type="button"
                  className={styles.moduleButton}
                  onClick={() => setShowForm((current) => !current)}
                >
                  {showForm ? "Cancelar" : config.action}
                </button>
              )}
            </div>

            {showForm && modulo === "agendamentos" && (
              <NovaReservaAdmin
                onSalvo={(mensagem) => {
                  setErroBanco("");
                  setNotice(mensagem);
                  setShowForm(false);
                  recarregar();
                }}
                onErro={setErroBanco}
              />
            )}

            {showForm && modulo !== "agendamentos" && (
              <form
                className={styles.moduleForm}
                style={{ flexWrap: "wrap" }}
                onSubmit={handleAdd}
              >
                {(CAMPOS[modulo] || [])
                  // O local do torneio é escolhido entre as quadras cadastradas
                  .map((campo) =>
                    campo.name === "local_torn" ? { ...campo, options: nomesQuadras } : campo,
                  )
                  .map((campo) => renderCampo(campo, formDados, setFormDados)
                )}
                <button
                  type="submit"
                  className={styles.moduleButton}
                  disabled={salvandoId === "novo"}
                >
                  {salvandoId === "novo" ? "Salvando..." : "Salvar"}
                </button>
              </form>
            )}

            <div className={styles.recordsList}>
              {!carregando && !erroBanco && rows.length === 0 && config.vazio && (
                <p className={styles.recordsEmpty}>{config.vazio}</p>
              )}
              {rows.map((row, index) => (
                <div key={`${row.id}-${index}`}>
                  <article
                    className={[
                      styles.recordRow,
                      // colunas fixas: alinhado mesmo quando a linha não tem botão
                      fonte === "agendamentos" ? styles.recordRowAgendamento : "",
                      fonte === "usuarios" ? styles.recordRowUsuario : "",
                    ].join(" ")}
                  >
                    <div>
                      <strong>{row.name}</strong>
                      <span>{row.detail}</span>
                    </div>
                    <span className={styles.recordRole}>
                      {row.role}
                      {row.roleDetail && (
                        <small className={styles.recordRoleDetail}>
                          {row.roleDetail}
                        </small>
                      )}
                    </span>
                    <span
                      className={`${styles.status} ${getStatusClass(row.status)}`}
                    >
                      {row.status}
                    </span>
                    {fonte === "usuarios" &&
                      ["ativo", "inativo"].includes(row.statusBanco) &&
                      String(row.id) !== String(admin?.id_usu) && (
                        <span style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className={styles.rowButton}
                            onClick={() => alterarStatusUsuario(row)}
                            disabled={salvandoId === row.id}
                          >
                            {salvandoId === row.id
                              ? "Salvando..."
                              : row.statusBanco === "ativo"
                                ? "Inativar"
                                : "Reativar"}
                          </button>
                          <button
                            type="button"
                            className={styles.rowButton}
                            onClick={() => redefinirSenha(row)}
                            disabled={salvandoId === `s${row.id}`}
                          >
                            Redefinir senha
                          </button>
                        </span>
                      )}
                    {fonte === "torneios" && (
                      <span style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                        <button
                          type="button"
                          className={styles.rowButton}
                          onClick={() => verInscritos(row)}
                        >
                          {inscritosDe === row.id ? "Fechar equipes" : "Ver equipes"}
                        </button>
                        <button
                          type="button"
                          className={styles.rowButton}
                          onClick={() => adicionarEquipe(row)}
                          disabled={salvandoId === `e${row.id}`}
                        >
                          Adicionar equipe
                        </button>
                        <button
                          type="button"
                          className={styles.rowButton}
                          onClick={() => alterarStatusTorneio(row)}
                          disabled={salvandoId === row.id}
                        >
                          {salvandoId === row.id
                            ? "Salvando..."
                            : row.statusBanco === "aberto"
                              ? "Encerrar inscrições"
                              : "Abrir inscrições"}
                        </button>
                      </span>
                    )}
                    {fonte === "quadras" && (
                      <span style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                        <button
                          type="button"
                          className={styles.rowButton}
                          onClick={() => abrirEdicao(row)}
                        >
                          {editandoId === row.id ? "Cancelar edição" : "Alterar informações"}
                        </button>
                        <button
                          type="button"
                          className={styles.rowButton}
                          onClick={() => verHorarios(row)}
                        >
                          {horariosDe === row.id ? "Fechar horários" : "Horários"}
                        </button>
                        <button
                          type="button"
                          className={styles.rowButton}
                          onClick={() => alterarDisponibilidade(row)}
                          disabled={salvandoId === row.id}
                        >
                          {salvandoId === row.id
                            ? "Salvando..."
                            : row.disponivel
                              ? "Deixar indisponível"
                              : "Deixar disponível"}
                        </button>
                      </span>
                    )}
                    {fonte === "agendamentos" && row.podeCancelar && (
                      <button
                        type="button"
                        className={styles.rowButton}
                        onClick={() => cancelarReserva(row)}
                        disabled={salvandoId === `c${row.id}`}
                      >
                        {salvandoId === `c${row.id}` ? "Cancelando..." : "Cancelar reserva"}
                      </button>
                    )}
                  </article>

                  {fonte === "quadras" && editandoId === row.id && (
                    <form
                      className={styles.moduleForm}
                      style={{ flexWrap: "wrap", paddingLeft: "18px" }}
                      onSubmit={salvarEdicao}
                    >
                      {CAMPOS.quadras.map((campo) =>
                        renderCampo(
                          campo.type === "file"
                            ? { ...campo, placeholder: "Trocar foto (opcional)" }
                            : campo,
                          edicao,
                          setEdicao,
                        ),
                      )}
                      <button
                        type="submit"
                        className={styles.moduleButton}
                        disabled={salvandoId === `q${row.id}`}
                      >
                        {salvandoId === `q${row.id}` ? "Salvando..." : "Salvar alterações"}
                      </button>
                    </form>
                  )}

                  {/* Horários da semana da quadra (tabela DISPONIBILIDADES) */}
                  {fonte === "quadras" && horariosDe === row.id && (
                    <div className={styles.recordsList} style={{ paddingLeft: "18px" }}>
                      <p
                        className={styles.recordsEmpty}
                        style={{ margin: "6px 0 0", textAlign: "left" }}
                      >
                        Horários de funcionamento da <strong>{row.name}</strong>. Um dia
                        fechado não aparece para os clientes na hora de agendar.
                      </p>
                      {horariosQuadra.length === 0 && (
                        <p className={styles.recordsEmpty}>
                          Sem horários cadastrados: vale o horário padrão da arena
                          (seg a sex 08h-22h, sáb e dom 08h-18h).
                        </p>
                      )}
                      {horariosQuadra.map((horarioDia) => (
                        <article className={styles.recordRow} key={horarioDia.id_disp}>
                          <div>
                            <strong>{horarioDia.dia_semana}</strong>
                            <span>
                              {horarioDia.hora_inicio} às {horarioDia.hora_fim}
                            </span>
                          </div>
                          <span className={styles.recordRole}>Reservas de 1 hora</span>
                          <span
                            className={`${styles.status} ${getStatusClass(
                              horarioDia.status_disp === "disponivel" ? "Aberto" : "Indisponível",
                            )}`}
                          >
                            {horarioDia.status_disp === "disponivel" ? "Aberto" : "Fechado"}
                          </span>
                          <button
                            type="button"
                            className={styles.rowButton}
                            onClick={() => alterarDiaQuadra(row, horarioDia)}
                            disabled={salvandoId === `d${horarioDia.id_disp}`}
                          >
                            {horarioDia.status_disp === "disponivel" ? "Fechar este dia" : "Abrir este dia"}
                          </button>
                        </article>
                      ))}
                    </div>
                  )}

                  {fonte === "torneios" && inscritosDe === row.id && (
                    <div className={styles.recordsList} style={{ paddingLeft: "18px" }}>
                      {equipes.length === 0 && (
                        <p className={styles.recordsEmpty}>
                          Nenhuma equipe cadastrada neste torneio. Use
                          "Adicionar equipe".
                        </p>
                      )}
                      {equipes.map((equipe) => [
                        <p
                          key={`eq${equipe.id}`}
                          className={styles.recordsEmpty}
                          style={{ margin: "6px 0 0", textAlign: "left" }}
                        >
                          <strong>Equipe {equipe.nome}</strong> —{" "}
                          {equipe.participantes.filter((p) => p.status !== "cancelado").length} de{" "}
                          {row.integrantes} integrantes
                        </p>,
                        ...equipe.participantes.map((participante) => (
                          <article
                            className={styles.recordRow}
                            key={participante.idParticipacao}
                          >
                            <div>
                              <strong>{participante.nome}</strong>
                              <span>
                                {[participante.email, participante.telefone]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </span>
                            </div>
                            <span className={styles.recordRole}>
                              Equipe {equipe.nome}
                              {(participante.nivel || participante.categoria) && (
                                <small className={styles.recordRoleDetail}>
                                  {[
                                    participante.nivel,
                                    participante.categoria && `Categoria ${participante.categoria}`,
                                  ]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </small>
                              )}
                            </span>
                            <span
                              className={`${styles.status} ${getStatusClass(participante.status)}`}
                            >
                              {participante.status === "confirmado"
                                ? "Pago e confirmado"
                                : participante.status === "cancelado"
                                  ? "Cancelado"
                                  : "Aguardando pagamento"}
                            </span>
                          </article>
                        )),
                      ])}
                    </div>
                  )}
                </div>
              ))}
            </div>
            {erroBanco && (
              <p className={styles.errorMessage} role="alert">
                {erroBanco}
              </p>
            )}
            {notice && <p className={styles.successMessage}>{notice}</p>}
          </section>
        )}
      </main>
    </div>
  );
}

export default AdminModulo;
