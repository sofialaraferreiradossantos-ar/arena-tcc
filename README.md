# Arena Beach

Sistema web da **Arena Beach**, arena de esportes de areia em Tupã/SP. Os clientes
reservam quadras de **Beach Tennis** e **Futevôlei**, pagam on-line e se inscrevem
em torneios. A administração gerencia quadras, horários, reservas, torneios e
usuários por um painel.

Trabalho de Conclusão de Curso (TCC) — ETEC.

## Funcionalidades

**Cliente**
- Cadastro e login.
- Lista de quadras com filtro por modalidade e página de detalhes.
- Reserva de horário (1 hora) escolhendo quadra, data e horário livre. Os horários
  respeitam o funcionamento de cada quadra e os dias de torneio.
- Pagamento on-line pelo **Stripe** (cartão ou Pix). O horário fica guardado por
  30 minutos; se o pagamento não for concluído, ele é liberado automaticamente.
- "Meus agendamentos": remarcar e cancelar (com estorno automático do valor pago).
- Torneios com filtro por tipo (Feminino, Masculino ou Misto) e nível
  (Iniciante, Intermediário ou Avançado); inscrição escolhendo uma equipe com vaga
  e pagamento da inscrição pelo Stripe.
- Notificações (lembrete de torneio, reserva registrada ou cancelada pela arena).

**Administrador**
- Painel com usuários, quadras, agendamentos, torneios, relatórios e "Minha conta".
- Quadras: cadastrar (com foto), deixar indisponível e abrir ou fechar dias da
  semana (tabela de disponibilidades).
- Agendamentos: ver todas as reservas, registrar reserva para um cliente
  (ex.: mensalista) e cancelar reservas (o cliente é avisado e o valor é estornado).
- Torneios: cadastrar, abrir e encerrar inscrições, cadastrar as equipes e ver os
  inscritos.
- Aprovação de novos administradores e notificações (novo cliente, reserva paga,
  inscrição, cancelamento).
- Faturas mensais para clientes fixos (Stripe Invoicing), pela API ou pelo comando
  `npm run faturar`.

Administrador e cliente são papéis separados: a conta de administrador só entra
pela "Área administrativa" e não faz reservas nem inscrições como cliente.

## Tecnologias

| Parte | Tecnologias |
|---|---|
| Frontend | React 19, React Router, Vite, CSS Modules, React Icons |
| Backend | Node.js, Express 5, MySQL (mysql2), bcrypt, Multer (upload de fotos) |
| Pagamentos | Stripe Checkout, Stripe Invoicing e webhooks |

## Estrutura

```
arena-tcc/
├── src/                     Frontend (React)
│   ├── pages/               Telas (agendar, torneios, pagamento, painel...)
│   ├── components/          Componentes (menu, formulários, cartões)
│   ├── services/            Chamadas à API
│   ├── hooks/               Hooks (horários livres de uma quadra)
│   ├── constantes/          Níveis, categorias, horários e datas
│   └── styles/              CSS Modules
├── public/                  Imagem de fundo e ícone
├── scripts/dev.js           Sobe o frontend e o backend juntos
└── backend/
    ├── index.js             Servidor Express
    ├── public/quadras/      Fotos das quadras
    └── src/
        ├── routes/          Rotas da API
        ├── controllers/     Regras de cada recurso
        ├── middleware/      Login (token assinado) e upload
        ├── utils/           Validações, horários e notificações
        ├── scripts/         Fatura mensal e criptografia de senhas
        └── database/create_db/   Scripts SQL
```

## Como rodar

### 1. Pré-requisitos
- Node.js 20 ou superior
- MySQL 8
- Conta de teste no Stripe (para os pagamentos)

### 2. Banco de dados
Rode os scripts de `backend/src/database/create_db/` nesta ordem:

1. `001--CRIAR_BD.sql` — cria o banco `bd_tcc_etim_124_arena`
2. `002--CRIAR_TABELAS.sql` — cria todas as tabelas
3. `005--INSERIR-REGISTROS.sql` — dados de exemplo (quadras, horários, torneios, equipes)
4. `006--RECURSOS.sql` — índices e views

Os scripts `008` a `017` servem só para **atualizar um banco antigo**; num banco
novo, o `002` já cria tudo.

### 3. Configuração
No `backend/.env`:

| Variável | Para que serve |
|---|---|
| `BD_SERVIDOR`, `BD_PORTA`, `BD_USUARIO`, `BD_SENHA`, `BD_BANCO` | Conexão com o MySQL |
| `PORT` | Porta da API (padrão 3333) |
| `ADMIN_EMAIL`, `ADMIN_SENHA` | Conta de administrador de emergência |
| `API_BASE_URL` | Endereço da API usado nas URLs das fotos |

No `backend/.env.local` (fica fora do git, guarda os segredos):

| Variável | Para que serve |
|---|---|
| `STRIPE_SECRET_KEY` | Chave secreta de teste do Stripe (`sk_test_...`) |
| `STRIPE_WEBHOOK_SECRET` | Segredo do webhook (`whsec_...`), mostrado pelo `stripe listen` |
| `FRONTEND_URL` | Para onde o Stripe devolve o cliente depois de pagar |
| `SESSAO_SEGREDO` | Chave que assina os logins (trocar desconecta todo mundo) |

### 4. Instalar e iniciar
```bash
npm install        # instala o frontend e, em seguida, o backend
npm run dev        # sobe o frontend e o backend juntos
```
- Site: http://localhost:5173
- API: http://localhost:3333

### 5. Pagamentos em modo de teste
- Cartão de teste do Stripe: `4242 4242 4242 4242`, qualquer data futura e qualquer CVC.
- Para o sistema receber as confirmações do Stripe (faturas, estornos feitos pelo
  Dashboard), deixe rodando em outro terminal:
  ```bash
  stripe listen --forward-to localhost:3333/webhooks/stripe
  ```
  Mesmo sem o webhook, o backend confere a cada minuto os pagamentos abandonados e
  libera os horários.

## Comandos

| Onde | Comando | O que faz |
|---|---|---|
| raiz | `npm run dev` | Frontend + backend |
| raiz | `npm run build` | Gera o site para publicação (`dist/`) |
| raiz | `npm run lint` | Confere o código do frontend (ESLint) |
| raiz | `npm run tema-claro` | Regera as cores do tema claro |
| backend | `npm run faturar -- AAAA-MM` | Gera as faturas mensais do mês |
| backend | `npm run senhas` | Criptografa senhas antigas que estejam em texto puro |

## Contas de exemplo
Os clientes do `005--INSERIR-REGISTROS.sql` (ex.: `sofia.almeida@email.com`) usam a
senha `senha123`. O administrador de emergência usa o e-mail e a senha definidos em
`ADMIN_EMAIL` e `ADMIN_SENHA` no `backend/.env`.

## Licença
Projeto acadêmico, distribuído sob a licença MIT (ver `LICENSE`).
