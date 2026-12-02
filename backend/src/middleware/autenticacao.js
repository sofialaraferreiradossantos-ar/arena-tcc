const { obterSessao, contaAtiva } = require("../controllers/auth");

// Exige um token de sessão válido (Authorization: Bearer <token>).
// O token é assinado pelo servidor (ver controllers/auth.js) e continua
// valendo depois que o backend reinicia: a sessão só termina no "Sair".
// Também confere no banco se a conta continua ativa.
// O usuário da sessão fica disponível em request.usuario.
async function exigirLogin(request, response, next) {
    const sessao = obterSessao(request);

    if (!sessao) {
        return response.status(401).json({
            sucesso: false,
            mensagem: "Sessão inválida. Faça login novamente.",
            dados: null
        });
    }

    try {
        if (!(await contaAtiva(sessao.usuario))) {
            return response.status(401).json({
                sucesso: false,
                mensagem: "Sua conta não está ativa. Fale com a administração da arena.",
                dados: null
            });
        }
    } catch (error) {
        return response.status(500).json({
            sucesso: false,
            mensagem: "Não foi possível conferir a sua sessão. Tente novamente.",
            dados: error.message
        });
    }

    request.usuario = sessao.usuario;
    return next();
}

function exigirTipo(tipo, mensagem) {
    return (request, response, next) =>
        exigirLogin(request, response, () => {
            if (request.usuario.tipo !== tipo) {
                return response.status(403).json({
                    sucesso: false,
                    mensagem,
                    dados: null
                });
            }
            return next();
        });
}

// Rotas de cliente (ex.: pagar a própria reserva)
const exigirUsuario = exigirTipo("usuario", "Entre com a sua conta de cliente para continuar.");

// Rotas administrativas (ex.: alterar status de pagamentos)
const exigirAdmin = exigirTipo("admin", "Acesso restrito ao administrador.");

module.exports = { exigirLogin, exigirUsuario, exigirAdmin };
