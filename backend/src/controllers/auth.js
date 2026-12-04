const crypto = require("crypto");
const bcrypt = require("bcrypt");
const db = require("../database/Connection");
const { validarEmail, validarId } = require("../utils/validacoes");
const { notificarAdmins } = require("../utils/notificacoes");

const SALT_ROUNDS = 10;

// =====================================================
// SESSÃO COM TOKEN ASSINADO
// O token leva os dados do usuário logado e uma assinatura (HMAC-SHA256)
// feita com a chave SESSAO_SEGREDO do .env.local. O servidor confere a
// assinatura e não precisa guardar as sessões na memória: assim o login
// continua valendo quando o backend é reiniciado e só termina no "Sair".
// =====================================================
const SEGREDO_SESSAO =
  process.env.SESSAO_SEGREDO ||
  // Sem a chave configurada: deriva uma chave fixa dos dados do .env
  crypto
    .createHash("sha256")
    .update(
      `arena-beach-sessao|${process.env.BD_SENHA}|${process.env.BD_BANCO}|${process.env.ADMIN_SENHA}`,
    )
    .digest("hex");

// Tokens de quem clicou em "Sair" (não valem mais)
const tokensEncerrados = new Set();

function assinar(conteudo) {
  return crypto
    .createHmac("sha256", SEGREDO_SESSAO)
    .update(conteudo)
    .digest("base64url");
}

// Novo administrador começa "pendente" e só entra depois que outro
// administrador aprovar. Se for recusado, fica "recusado".
const MENSAGENS_STATUS = {
  pendente:
    "Seu acesso de administrador ainda não foi aprovado. Aguarde a autorização de outro administrador.",
  recusado: "Sua solicitação de acesso administrativo foi recusada.",
};

function statusAtivo(status) {
  const valor = String(status ?? "")
    .trim()
    .toLowerCase();
  return (
    valor !== "" &&
    !["0", "inativo", "false", "pendente", "recusado"].includes(valor)
  );
}

// Mensagem específica para conta pendente/recusada (só depois de a senha
// estar correta, para não revelar a situação de contas de outras pessoas)
function mensagemDeBloqueio(status) {
  return MENSAGENS_STATUS[String(status ?? "").trim().toLowerCase()] || null;
}

function criarSessao(usuario) {
  const conteudo = Buffer.from(
    JSON.stringify({ usuario, criadaEm: Date.now(), id: crypto.randomUUID() }),
  ).toString("base64url");

  return `${conteudo}.${assinar(conteudo)}`;
}

// Confere a assinatura do token e devolve a sessão (ou null)
function lerToken(token) {
  if (!token || tokensEncerrados.has(token)) return null;

  const [conteudo, assinatura, ...resto] = String(token).split(".");
  if (!conteudo || !assinatura || resto.length > 0) return null;

  const esperada = Buffer.from(assinar(conteudo));
  const recebida = Buffer.from(assinatura);
  if (esperada.length !== recebida.length || !crypto.timingSafeEqual(esperada, recebida)) {
    return null;
  }

  try {
    const sessao = JSON.parse(Buffer.from(conteudo, "base64url").toString("utf8"));
    return sessao?.usuario ? sessao : null;
  } catch {
    return null;
  }
}

function obterToken(request) {
  const autorizacao = request.headers.authorization;

  if (autorizacao?.startsWith("Bearer ")) {
    return autorizacao.slice(7);
  }

  return request.headers["x-session-token"];
}

// Usado pelo middleware de autenticação para saber quem está logado
function obterSessao(request) {
  return lerToken(obterToken(request));
}

// A conta da sessão continua ativa no banco? (inativada ou com acesso de
// administrador recusado perde o acesso na hora, mesmo com o token)
async function contaAtiva(usuario) {
  // Conta de emergência do .env: não está na tabela usuarios
  if (usuario.id_usu === "admin-env") return true;

  const [[conta]] = await db.query(
    "SELECT tipo_usu, status_usu FROM usuarios WHERE id_usu = ?;",
    [usuario.id_usu],
  );
  if (!conta || !statusAtivo(conta.status_usu)) return false;
  return usuario.tipo !== "admin" || conta.tipo_usu === "admin";
}

module.exports = {
  obterSessao,
  contaAtiva,

  async login(request, response) {
    const { email, senha } = request.body || {};
    const emailNormalizado = String(email || "")
      .trim()
      .toLowerCase();

    if (!emailNormalizado || !senha) {
      return response.status(400).json({
        sucesso: false,
        mensagem: "Informe o e-mail e a senha.",
      });
    }

    try {
      const [rows] = await db.query(
        "SELECT id_usu, nome_usu, email_usu, senha_usu, tipo_usu, status_usu " +
          "FROM usuarios WHERE LOWER(email_usu) = ? LIMIT 1;",
        [emailNormalizado],
      );

      const usuarioBanco = rows[0];

      // Compara a senha digitada com o hash salvo no banco (bcrypt)
      const senhaCorreta = usuarioBanco
        ? await bcrypt.compare(String(senha), usuarioBanco.senha_usu)
        : false;

      // Administrador e cliente são papéis separados: conta de administrador
      // entra só pela Área administrativa (aviso só com a senha correta,
      // para não revelar o tipo de conta de outras pessoas)
      if (senhaCorreta && usuarioBanco.tipo_usu === "admin") {
        return response.status(403).json({
          sucesso: false,
          mensagem: "Esta é uma conta de administrador. Use a Área administrativa.",
        });
      }

      const bloqueio =
        senhaCorreta && mensagemDeBloqueio(usuarioBanco.status_usu);

      if (bloqueio) {
        return response.status(403).json({ sucesso: false, mensagem: bloqueio });
      }

      if (
        !usuarioBanco ||
        !senhaCorreta ||
        !statusAtivo(usuarioBanco.status_usu)
      ) {
        return response.status(401).json({
          sucesso: false,
          mensagem: "E-mail ou senha incorretos.",
        });
      }

      const usuario = {
        id_usu: usuarioBanco.id_usu,
        nome_usu: usuarioBanco.nome_usu,
        email_usu: usuarioBanco.email_usu,
        tipo: "usuario",
      };

      return response.status(200).json({
        sucesso: true,
        mensagem: "Login realizado com sucesso.",
        token: criarSessao(usuario),
        usuario,
      });
    } catch (error) {
      return response.status(500).json({
        sucesso: false,
        mensagem: "Não foi possível realizar o login.",
        dados: error.message,
      });
    }
  },

  async adminLogin(request, response) {
    const { email, senha } = request.body || {};
    const emailNormalizado = String(email || "")
      .trim()
      .toLowerCase();

    if (!emailNormalizado || !senha) {
      return response.status(400).json({
        sucesso: false,
        mensagem: "Informe o e-mail e a senha.",
      });
    }

    const adminEmail = String(process.env.ADMIN_EMAIL || "")
      .trim()
      .toLowerCase();
    const adminSenha = process.env.ADMIN_SENHA || "";

    // Acesso de emergência configurado no .env
    if (adminEmail && emailNormalizado === adminEmail && senha === adminSenha) {
      const administrador = {
        id_usu: "admin-env",
        nome_usu: "Administrador",
        email_usu: adminEmail,
        tipo: "admin",
      };

      return response.status(200).json({
        sucesso: true,
        mensagem: "Login administrativo realizado com sucesso.",
        token: criarSessao(administrador),
        usuario: administrador,
      });
    }

    try {
      // Administrador é um usuário com tipo_usu = 'admin' (conforme o MER)
      const [rows] = await db.query(
        "SELECT id_usu, nome_usu, email_usu, senha_usu, tipo_usu, status_usu " +
          "FROM usuarios WHERE LOWER(email_usu) = ? LIMIT 1;",
        [emailNormalizado],
      );

      const usuarioBanco = rows[0];

      const senhaCorreta = usuarioBanco
        ? await bcrypt.compare(String(senha), usuarioBanco.senha_usu)
        : false;

      const bloqueio =
        senhaCorreta && mensagemDeBloqueio(usuarioBanco.status_usu);

      if (bloqueio) {
        return response.status(403).json({ sucesso: false, mensagem: bloqueio });
      }

      if (
        !usuarioBanco ||
        !senhaCorreta ||
        !statusAtivo(usuarioBanco.status_usu)
      ) {
        return response.status(401).json({
          sucesso: false,
          mensagem: "E-mail ou senha administrativos incorretos.",
        });
      }

      if (usuarioBanco.tipo_usu !== "admin") {
        return response.status(403).json({
          sucesso: false,
          mensagem: "Este usuário não tem acesso administrativo.",
        });
      }

      const administrador = {
        id_usu: usuarioBanco.id_usu,
        nome_usu: usuarioBanco.nome_usu,
        email_usu: usuarioBanco.email_usu,
        tipo: "admin",
      };

      return response.status(200).json({
        sucesso: true,
        mensagem: "Login administrativo realizado com sucesso.",
        token: criarSessao(administrador),
        usuario: administrador,
      });
    } catch (error) {
      return response.status(500).json({
        sucesso: false,
        mensagem: "Não foi possível realizar o login administrativo.",
        dados: error.message,
      });
    }
  },

  async adminCadastro(request, response) {
    try {
      // Mesmos nomes das colunas da tabela usuarios (admin = tipo_usu 'admin')
      const { nome_usu, email_usu, senha_usu } = request.body || {};
      const emailNormalizado = String(email_usu || "")
        .trim()
        .toLowerCase();

      if (!nome_usu || !emailNormalizado || !senha_usu) {
        return response.status(400).json({
          sucesso: false,
          mensagem: "Nome, e-mail e senha são obrigatórios.",
        });
      }

      if (String(nome_usu).length > 100 || !validarEmail(emailNormalizado) || emailNormalizado.length > 100) {
        return response.status(400).json({
          sucesso: false,
          mensagem: "Nome com até 100 caracteres e um e-mail válido são obrigatórios.",
        });
      }

      if (String(senha_usu).length < 6 || String(senha_usu).length > 20) {
        return response.status(400).json({
          sucesso: false,
          mensagem: "A senha deve ter entre 6 e 20 caracteres.",
        });
      }

      const [emailExiste] = await db.query(
        "SELECT id_usu FROM usuarios WHERE LOWER(email_usu) = ?;",
        [emailNormalizado],
      );

      if (emailExiste.length > 0) {
        return response.status(409).json({
          sucesso: false,
          mensagem: "Este e-mail já está cadastrado.",
        });
      }

      const hashedPassword = await bcrypt.hash(String(senha_usu), SALT_ROUNDS);

      // O administrador é gravado em usuarios com tipo_usu = 'admin', mas
      // fica "pendente" até outro administrador aprovar o acesso.
      const [resultado] = await db.query(
        `INSERT INTO usuarios
          (nome_usu, email_usu, senha_usu, tipo_usu, status_usu, dt_cad)
         VALUES (?, ?, ?, 'admin', 'pendente', ?);`,
        [
          String(nome_usu).trim(),
          emailNormalizado,
          hashedPassword,
          new Date().toLocaleDateString("sv-SE"),
        ],
      );

      await notificarAdmins({
        tipo: "pedido_admin",
        titulo: "Novo pedido de acesso de administrador",
        mensagem: `${String(nome_usu).trim()} (${emailNormalizado}) pediu acesso ao painel. Aprove ou recuse em Solicitações de acesso.`,
        link: "/administrador",
      });

      return response.status(201).json({
        sucesso: true,
        mensagem:
          "Solicitação enviada! Um administrador precisa aprovar seu acesso antes do primeiro login.",
        dados: { id_usu: resultado.insertId, tipo_usu: "admin", status_usu: "pendente" },
      });
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        return response.status(409).json({
          sucesso: false,
          mensagem: "Este e-mail administrativo já está cadastrado.",
        });
      }

      return response.status(500).json({
        sucesso: false,
        mensagem: "Não foi possível realizar o cadastro administrativo.",
        dados: error.message,
      });
    }
  },

  // =====================================================
  // SOLICITAÇÕES DE ACESSO ADMINISTRATIVO (somente administrador)
  // =====================================================

  // GET /auth/admin/solicitacoes
  async listarSolicitacoes(request, response) {
    try {
      const [rows] = await db.query(
        `SELECT id_usu, nome_usu, email_usu, DATE_FORMAT(dt_cad, '%Y-%m-%d') AS dt_cad
         FROM usuarios
         WHERE tipo_usu = 'admin' AND status_usu = 'pendente'
         ORDER BY dt_cad, id_usu;`,
      );

      return response.status(200).json({
        sucesso: true,
        mensagem: "Solicitações de acesso pendentes.",
        items: rows.length,
        dados: rows,
      });
    } catch (error) {
      return response.status(500).json({
        sucesso: false,
        mensagem: "Erro na requisição.",
        dados: error.message,
      });
    }
  },

  // PATCH /auth/admin/solicitacoes/:id/aprovar e /recusar
  async responderSolicitacao(request, response) {
    const { id, acao } = request.params;
    const novoStatus = { aprovar: "ativo", recusar: "recusado" }[acao];

    if (!validarId(id) || !novoStatus) {
      return response.status(400).json({
        sucesso: false,
        mensagem: "Solicitação inválida.",
      });
    }

    try {
      // Só muda contas de administrador que ainda estão pendentes
      const [resultado] = await db.query(
        `UPDATE usuarios SET status_usu = ?
         WHERE id_usu = ? AND tipo_usu = 'admin' AND status_usu = 'pendente';`,
        [novoStatus, id],
      );

      if (resultado.affectedRows === 0) {
        return response.status(404).json({
          sucesso: false,
          mensagem: "Solicitação não encontrada ou já respondida.",
        });
      }

      return response.status(200).json({
        sucesso: true,
        mensagem:
          acao === "aprovar"
            ? "Acesso aprovado. O novo administrador já pode entrar."
            : "Solicitação recusada.",
        dados: { id_usu: Number(id), status_usu: novoStatus },
      });
    } catch (error) {
      return response.status(500).json({
        sucesso: false,
        mensagem: "Erro na requisição.",
        dados: error.message,
      });
    }
  },

  // =====================================================
  // MINHA CONTA (administrador logado) - GET /auth/admin/conta
  // Dados da conta para a tela de Configurações do painel.
  // =====================================================
  async contaAdmin(request, response) {
    const { id_usu, nome_usu, email_usu } = request.usuario;

    // Conta de emergência definida no .env: não está na tabela usuarios
    if (id_usu === "admin-env") {
      return response.status(200).json({
        sucesso: true,
        mensagem: "Dados da conta.",
        dados: {
          id_usu: null,
          nome_usu,
          email_usu,
          tipo_usu: "admin",
          status_usu: "ativo",
          dt_cad: null,
          emergencia: true,
        },
      });
    }

    try {
      const [[conta]] = await db.query(
        `SELECT id_usu, nome_usu, email_usu, tipo_usu, status_usu,
                DATE_FORMAT(dt_cad, '%Y-%m-%d') AS dt_cad
         FROM usuarios WHERE id_usu = ?;`,
        [id_usu],
      );

      if (!conta) {
        return response.status(404).json({
          sucesso: false,
          mensagem: "Conta não encontrada.",
          dados: null,
        });
      }

      return response.status(200).json({
        sucesso: true,
        mensagem: "Dados da conta.",
        dados: { ...conta, emergencia: false },
      });
    } catch (error) {
      return response.status(500).json({
        sucesso: false,
        mensagem: "Erro na requisição.",
        dados: error.message,
      });
    }
  },

  logout(request, response) {
    const token = obterToken(request);

    // O token de quem saiu deixa de valer
    if (lerToken(token)) {
      tokensEncerrados.add(token);
    }

    return response.status(200).json({
      sucesso: true,
      mensagem: "Sessão encerrada.",
    });
  },

  sessaoAtual(request, response) {
    const sessao = lerToken(obterToken(request));

    if (!sessao) {
      return response.status(401).json({
        sucesso: false,
        mensagem: "Sessão inválida ou expirada.",
      });
    }

    return response.status(200).json({
      sucesso: true,
      usuario: sessao.usuario,
    });
  },
};
