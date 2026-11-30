const path = require("path");
// .env.local (fora do git, chaves secretas como a do Stripe) tem prioridade sobre o .env
require("dotenv").config({
  path: [path.join(__dirname, ".env.local"), path.join(__dirname, ".env")],
  quiet: true,
});

const express = require("express");
const cors = require("cors");
const multer = require("multer");

const router = require("./src/routes/routes");
const StripeController = require("./src/controllers/stripe");

const app = express();

app.use(cors());

// O Stripe assina o corpo exato da requisição; por isso o webhook recebe o
// corpo "cru" e precisa vir ANTES do express.json().
app.post(
  "/webhooks/stripe",
  express.raw({ type: "application/json" }),
  StripeController.webhook,
);

app.use(express.json());

app.use(router);

// tornar a pasta public acessível externamente
app.use("/public", express.static(path.join(__dirname, "public")));

// Erros do upload de imagem (formato inválido, arquivo grande, campo errado)
// devolvem JSON no mesmo padrão das outras respostas da API.
app.use((error, request, response, next) => {
  // JSON mal escrito no corpo (ex.: vírgula sobrando no Insomnia): responde
  // 400 em JSON, sem encher o terminal com a pilha de erro
  if (error.type === "entity.parse.failed") {
    return response.status(400).json({
      sucesso: false,
      mensagem: "JSON inválido no corpo da requisição. Confira aspas e vírgulas.",
      dados: null,
    });
  }

  const erroDeUpload =
    error instanceof multer.MulterError ||
    String(error.message).startsWith("Formato de imagem");

  if (!erroDeUpload) {
    return next(error);
  }

  const mensagens = {
    LIMIT_FILE_SIZE: "A imagem deve ter no máximo 5MB.",
    LIMIT_UNEXPECTED_FILE: `Campo de arquivo '${error.field}' não esperado. Envie a imagem no campo 'imagem_qd'.`,
  };

  return response.status(400).json({
    sucesso: false,
    mensagem: mensagens[error.code] || error.message,
    dados: null,
  });
});

const porta = process.env.PORT || 3333;

app.listen(porta, () => {
  console.log(`Servidor iniciado em http://localhost:${porta}`);
});

// Pagamento abandonado (cliente fechou o Stripe sem pagar): confere no
// Stripe e libera o horário/vaga depois que a sessão expira. Roda ao
// iniciar e a cada 1 minuto, para funcionar mesmo sem o webhook.
const UM_MINUTO = 60 * 1000;
const liberarExpirados = () =>
  StripeController.liberarPagamentosExpirados()
    .then((total) => {
      if (total > 0) console.log(`[stripe] ${total} pagamento(s) expirado(s) liberado(s).`);
    })
    .catch((error) => console.error("[stripe] Erro ao liberar pagamentos expirados:", error.message));
setTimeout(liberarExpirados, 5000);
setInterval(liberarExpirados, UM_MINUTO).unref();

app.get("/", (request, response) => {
  response.json({ sucesso: true, mensagem: "API Arena Beach funcionando.", dados: null });
});

// Rota que não existe: responde em JSON, no mesmo padrão da API
// (sem isso o Express devolve uma página HTML e o site não entende)
app.use((request, response) => {
  response.status(404).json({
    sucesso: false,
    mensagem: "Rota não encontrada.",
    dados: null,
  });
});
