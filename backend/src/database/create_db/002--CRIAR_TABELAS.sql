-- =====================================================
-- ARENA BEACH - CRIAÇÃO DAS TABELAS
-- Baseado no MER (tcc-v2) e no Dicionário de Dados
-- =====================================================

-- --------------------------------------------------
-- USUARIOS
-- --------------------------------------------------
CREATE TABLE usuarios (
    id_usu      INT(11)      NOT NULL AUTO_INCREMENT,
    nome_usu    VARCHAR(100) NOT NULL,
    email_usu   VARCHAR(100) NOT NULL,
    -- Guarda o hash do bcrypt, que tem 60 caracteres
    senha_usu   VARCHAR(60)  NOT NULL,
    -- 'cliente' ou 'admin' (administrador é um usuário com tipo 'admin')
    tipo_usu    VARCHAR(20)  NOT NULL DEFAULT 'cliente',
    status_usu  VARCHAR(20)  NOT NULL,
    dt_cad      DATE         NOT NULL,
    -- Cliente no Stripe (criado no primeiro pagamento on-line)
    stripe_customer_id VARCHAR(255) NULL,
    PRIMARY KEY (id_usu),
    UNIQUE KEY uq_usuarios_email (email_usu),
    UNIQUE KEY uq_usuarios_stripe_customer (stripe_customer_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- --------------------------------------------------
-- QUADRAS (todas da mesma arena, em Tupã/SP)
-- --------------------------------------------------
CREATE TABLE quadras (
    id_qd       INT(11)        NOT NULL AUTO_INCREMENT,
    nome_qd     VARCHAR(100)   NOT NULL,
    tipo_qd     VARCHAR(50)    NOT NULL,
    desc_qd     VARCHAR(300)   NOT NULL,
    status_qd   VARCHAR(20)    NOT NULL,
    valor_qd    DECIMAL(10,2)  NOT NULL,
    imagem_qd   VARCHAR(255)   NULL,
    destaque_qd TINYINT(1)     NOT NULL DEFAULT 0,
    PRIMARY KEY (id_qd),
    KEY idx_quadras_status (status_qd),
    KEY idx_quadras_tipo (tipo_qd),
    KEY idx_quadras_destaque (destaque_qd)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- --------------------------------------------------
-- DISPONIBILIDADES
-- --------------------------------------------------
CREATE TABLE disponibilidades (
    id_disp      INT(11)      NOT NULL AUTO_INCREMENT,
    id_qd        INT(11)      NOT NULL,
    dia_semana   VARCHAR(20)  NOT NULL,
    hora_inicio  TIME         NOT NULL,
    hora_fim     TIME         NOT NULL,
    status_disp  VARCHAR(20)  NOT NULL,
    PRIMARY KEY (id_disp),
    CONSTRAINT fk_disponibilidades_quadra
        FOREIGN KEY (id_qd) REFERENCES quadras (id_qd)
        ON UPDATE CASCADE
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- --------------------------------------------------
-- AGENDAMENTOS
-- --------------------------------------------------
CREATE TABLE agendamentos (
    id_agend     INT(11)      NOT NULL AUTO_INCREMENT,
    id_qd        INT(11)      NOT NULL,
    id_usu       INT(11)      NOT NULL,
    dt_agend     DATE         NOT NULL,
    hora_inicio  TIME         NOT NULL,
    hora_fim     TIME         NOT NULL,
    status_agend VARCHAR(20)  NOT NULL,
    PRIMARY KEY (id_agend),
    CONSTRAINT fk_agendamentos_quadra
        FOREIGN KEY (id_qd) REFERENCES quadras (id_qd)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT fk_agendamentos_usuario
        FOREIGN KEY (id_usu) REFERENCES usuarios (id_usu)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- --------------------------------------------------
-- TORNEIOS
-- --------------------------------------------------
CREATE TABLE torneios (
    id_torn           INT(11)       NOT NULL AUTO_INCREMENT,
    nome_torn         VARCHAR(100)  NOT NULL,
    dt_torn           DATE          NOT NULL,
    desc_torn         VARCHAR(300)  NOT NULL,
    status_torn       VARCHAR(20)   NOT NULL,
    limite_part_torn  INT(11)       NULL,
    -- Integrantes por equipe, definido pelo administrador (2 = duplas)
    integrantes_torn  INT(11)       NOT NULL DEFAULT 2,
    premiacao_torn    VARCHAR(300)  NULL,
    dt_cad            DATE          NOT NULL,
    valor_part        DECIMAL(10,2) NULL,
    -- 'Futevôlei' ou 'Beach Tennis'
    modalidade_torn   VARCHAR(20)   NOT NULL,
    -- 'Feminino', 'Masculino' ou 'Misto'
    categoria_torn    VARCHAR(20)   NOT NULL,
    -- 'Iniciante', 'Intermediário' ou 'Avançado' (nível dos jogadores)
    nivel_torn        VARCHAR(20)   NOT NULL,
    -- Quadra onde o torneio acontece (ex.: 'Quadra 1')
    local_torn        VARCHAR(20)   NOT NULL,
    PRIMARY KEY (id_torn)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- --------------------------------------------------
-- EQUIPES_TORNEIO
-- --------------------------------------------------
CREATE TABLE equipes_torneio (
    id_equipe     INT(11)      NOT NULL AUTO_INCREMENT,
    id_torn       INT(11)      NOT NULL,
    nome_equipe   VARCHAR(100) NOT NULL,
    desc_equipe   VARCHAR(300) NOT NULL,
    status_equipe VARCHAR(20)  NOT NULL,
    PRIMARY KEY (id_equipe),
    CONSTRAINT fk_equipes_torneio
        FOREIGN KEY (id_torn) REFERENCES torneios (id_torn)
        ON UPDATE CASCADE
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- --------------------------------------------------
-- PARTICIPANTES_EQUIPE
-- --------------------------------------------------
CREATE TABLE participantes_equipe (
    id_part      INT(11)     NOT NULL AUTO_INCREMENT,
    id_equipe    INT(11)     NOT NULL,
    id_usu       INT(11)     NOT NULL,
    dt_part      DATE        NOT NULL,
    status_part  VARCHAR(20) NOT NULL,
    -- Dados informados na inscrição pelo site
    telefone_part  VARCHAR(20) NOT NULL,
    -- 'Iniciante', 'Intermediário' ou 'Avançado'
    nivel_part     VARCHAR(20) NOT NULL,
    -- 'A', 'B', 'C' ou 'D'
    categoria_part VARCHAR(20) NOT NULL,
    PRIMARY KEY (id_part),
    CONSTRAINT fk_participantes_equipe
        FOREIGN KEY (id_equipe) REFERENCES equipes_torneio (id_equipe)
        ON UPDATE CASCADE
        ON DELETE CASCADE,
    CONSTRAINT fk_participantes_usuario
        FOREIGN KEY (id_usu) REFERENCES usuarios (id_usu)
        ON UPDATE CASCADE
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- --------------------------------------------------
-- PAGAMENTOS
-- Reserva de quadra (id_agend) OU inscrição em torneio (id_part):
-- sempre um dos dois, nunca os dois (regra conferida também no back-end)
-- Forma de pagamento (forma_pag): 'Pix', 'Cartão' ou 'Fatura' (sempre
-- on-line); 'Online' enquanto o pagamento pelo Stripe não é concluído.
-- Banco novo: este arquivo já cria tudo. Os scripts 008 a 017 servem só
-- para atualizar um banco criado com a versão antiga do 002.
-- --------------------------------------------------
CREATE TABLE pagamentos (
    id_pag            INT(11)       NOT NULL AUTO_INCREMENT,
    id_agend          INT(11)       NULL,
    id_part           INT(11)       NULL,
    valor_pag         DECIMAL(10,2) NOT NULL,
    forma_pag         VARCHAR(50)   NOT NULL,
    status_pag        VARCHAR(20)   NOT NULL,
    stripe_session_id VARCHAR(255)  NULL,
    stripe_invoice_id VARCHAR(255)  NULL,
    PRIMARY KEY (id_pag),
    UNIQUE KEY uq_pagamentos_stripe_session (stripe_session_id),
    KEY ix_pagamentos_stripe_invoice (stripe_invoice_id),
    CONSTRAINT fk_pagamentos_agendamento
        FOREIGN KEY (id_agend) REFERENCES agendamentos (id_agend)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT fk_pagamentos_participacao
        FOREIGN KEY (id_part) REFERENCES participantes_equipe (id_part)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT ck_pagamentos_origem
        CHECK ((id_agend IS NOT NULL AND id_part IS NULL) OR (id_agend IS NULL AND id_part IS NOT NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- --------------------------------------------------
-- NOTIFICACOES (avisos do ícone de sino da barra superior)
-- Cliente: id_usu preenchido e para_admin = 0 (lembrete de torneio).
-- Administradores: id_usu nulo e para_admin = 1 (novo cliente, pedido de
-- acesso, reserva paga ou cancelada, inscrição em torneio).
-- tipo_not: 'torneio_proximo', 'pedido_admin', 'novo_cliente',
--           'inscricao_torneio', 'nova_reserva' ou 'reserva_cancelada'
-- chave_not impede gravar o mesmo lembrete duas vezes.
-- --------------------------------------------------
CREATE TABLE notificacoes (
    id_not      INT(11)       NOT NULL AUTO_INCREMENT,
    id_usu      INT(11)       NULL,
    para_admin  TINYINT(1)    NOT NULL DEFAULT 0,
    tipo_not    VARCHAR(30)   NOT NULL,
    titulo_not  VARCHAR(120)  NOT NULL,
    msg_not     VARCHAR(300)  NOT NULL,
    link_not    VARCHAR(200)  NULL,
    lida_not    TINYINT(1)    NOT NULL DEFAULT 0,
    chave_not   VARCHAR(120)  NULL,
    dt_not      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_not),
    UNIQUE KEY uq_notificacoes_chave (chave_not),
    KEY idx_notificacoes_usuario (id_usu, lida_not),
    KEY idx_notificacoes_admin (para_admin, lida_not),
    CONSTRAINT fk_notificacoes_usuario
        FOREIGN KEY (id_usu) REFERENCES usuarios (id_usu)
        ON UPDATE CASCADE
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;