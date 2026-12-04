-- =====================================================
-- ARENA BEACH - INSERÇÃO DE REGISTROS DE EXEMPLO
-- =====================================================

-- --------------------------------------------------
-- USUARIOS
-- Clientes: a senha de todos é "senha123", gravada já criptografada (hash bcrypt).
-- Administrador: mesma senha do ADMIN_SENHA do .env, também em hash.
-- --------------------------------------------------
INSERT INTO usuarios (nome_usu, email_usu, senha_usu, tipo_usu, status_usu, dt_cad) VALUES
('Sofia Almeida',     'sofia.almeida@email.com',   '$2b$10$az6OmaEYrc8xEiW7uW26Ce06dtwDQPTmaLc8sgtmjaZWHaVdu0Iou',  'cliente', 'ativo', '2025-01-10'),
('Lucas Pereira',     'lucas.pereira@email.com',   '$2b$10$az6OmaEYrc8xEiW7uW26Ce06dtwDQPTmaLc8sgtmjaZWHaVdu0Iou',  'cliente', 'ativo', '2025-01-15'),
('Marina Costa',      'marina.costa@email.com',    '$2b$10$az6OmaEYrc8xEiW7uW26Ce06dtwDQPTmaLc8sgtmjaZWHaVdu0Iou',  'cliente', 'ativo', '2025-02-01'),
('Rafael Souza',      'rafael.souza@email.com',    '$2b$10$az6OmaEYrc8xEiW7uW26Ce06dtwDQPTmaLc8sgtmjaZWHaVdu0Iou',  'cliente', 'ativo', '2025-02-10'),
('Beatriz Lima',      'beatriz.lima@email.com',    '$2b$10$az6OmaEYrc8xEiW7uW26Ce06dtwDQPTmaLc8sgtmjaZWHaVdu0Iou',  'cliente', 'inativo', '2025-03-05'),
('Administrador',     'admin@arena-beach.com',     '$2b$10$jqifi6lL4NDjTvl6gAR70O76mejJX/bXC.7j2aJt6hHLu/XHX828S',  'admin',   'ativo', '2025-01-01');

-- --------------------------------------------------
-- QUADRAS (todas na mesma arena, em Tupã/SP)
-- --------------------------------------------------
INSERT INTO quadras
    (nome_qd, tipo_qd, desc_qd, status_qd, valor_qd, imagem_qd, destaque_qd)
VALUES
('Quadra 1', 'Futevôlei', 'Quadra oficial de futevôlei com areia nivelada', 'disponivel', 90.00, 'quadra1.jpg', 1),
('Quadra 2', 'Beach Tennis', 'Quadra de beach tennis com rede padrão profissional', 'disponivel', 80.00, 'quadra2.jpg', 1),
('Quadra 3', 'Futevôlei', 'Quadra ampla para futevôlei com iluminação noturna', 'disponivel', 75.00, 'quadra3.jpg', 0),
('Quadra 4', 'Beach Tennis', 'Quadra de beach tennis com rede profissional', 'disponivel', 75.00, 'quadra4.jpg', 0),
('Quadra 5', 'Beach Tennis', 'Quadra de beach tennis com iluminação noturna', 'disponivel', 90.00, 'quadra5.jpg', 0),
('Quadra 6', 'Beach Tennis', 'Quadra de beach tennis ao ar livre com iluminação', 'disponivel', 90.00, 'quadra6.jpg', 0);

-- --------------------------------------------------
-- DISPONIBILIDADES
-- --------------------------------------------------
-- Horário de funcionamento de cada quadra: seg-sex 08h-22h, sáb e dom 08h-18h.
-- A reserva usa esta tabela (o administrador fecha um dia pelo painel).
INSERT INTO disponibilidades (id_qd, dia_semana, hora_inicio, hora_fim, status_disp)
SELECT q.id_qd, d.dia_semana, d.hora_inicio, d.hora_fim, 'disponivel'
FROM quadras q
CROSS JOIN (
    SELECT 'Segunda-feira' AS dia_semana, '08:00:00' AS hora_inicio, '22:00:00' AS hora_fim, 1 AS ordem UNION ALL
    SELECT 'Terça-feira',   '08:00:00', '22:00:00', 2 UNION ALL
    SELECT 'Quarta-feira',  '08:00:00', '22:00:00', 3 UNION ALL
    SELECT 'Quinta-feira',  '08:00:00', '22:00:00', 4 UNION ALL
    SELECT 'Sexta-feira',   '08:00:00', '22:00:00', 5 UNION ALL
    SELECT 'Sábado',        '08:00:00', '18:00:00', 6 UNION ALL
    SELECT 'Domingo',       '08:00:00', '18:00:00', 7
) d
ORDER BY q.id_qd, d.ordem;

-- --------------------------------------------------
-- AGENDAMENTOS
-- --------------------------------------------------
INSERT INTO agendamentos (id_qd, id_usu, dt_agend, hora_inicio, hora_fim, status_agend) VALUES
(1, 1, '2026-09-01', '09:00:00', '10:00:00', 'confirmado'),
(2, 2, '2026-09-02', '18:00:00', '19:00:00', 'confirmado'),
(1, 3, '2026-09-03', '10:00:00', '11:00:00', 'cancelado'),
(3, 4, '2026-09-05', '15:00:00', '16:00:00', 'pendente');

-- --------------------------------------------------
-- PAGAMENTOS DAS RESERVAS (sempre on-line: Pix, Cartão ou Fatura)
-- Reserva confirmada = pagamento pago; reserva pendente = pagamento pendente.
-- --------------------------------------------------
INSERT INTO pagamentos (id_agend, valor_pag, forma_pag, status_pag) VALUES
(1, 80.00, 'Pix',    'pago'),
(2, 70.00, 'Cartão', 'pago'),
(3, 80.00, 'Pix',    'estornado'),
(4, 75.00, 'Online', 'pendente');

-- --------------------------------------------------
-- TORNEIOS
-- modalidade_torn: 'Futevôlei' ou 'Beach Tennis'
-- categoria_torn: 'Feminino', 'Masculino' ou 'Misto'
-- nivel_torn: 'Iniciante', 'Intermediário' ou 'Avançado'
-- integrantes_torn: integrantes por equipe (2 = duplas)
-- --------------------------------------------------
INSERT INTO torneios
    (nome_torn, dt_torn, desc_torn, status_torn, limite_part_torn, integrantes_torn, premiacao_torn, dt_cad, valor_part, modalidade_torn, categoria_torn, nivel_torn, local_torn)
VALUES
('Copa Arena Beach 2026', '2026-12-12', 'Torneio aberto de futevôlei, categoria amador', 'aberto', 16, 2, 'Troféu + R$ 1.000,00', '2026-08-01', 50.00, 'Futevôlei', 'Misto', 'Intermediário', 'Quadra 1'),
('Beach Tennis Open', '2026-12-19', 'Torneio de beach tennis em duplas mistas', 'em breve', 8, 2, 'Troféu + kit esportivo', '2026-08-10', 40.00, 'Beach Tennis', 'Misto', 'Intermediário', 'Quadra 2'),
('Copa Masculina de Futevôlei', '2026-12-20', 'Torneio masculino de futevôlei em duplas para atletas de nível avançado, com jogos eliminatórios ao longo do dia.', 'aberto', 12, 2, 'Troféu + R$ 600,00', '2026-12-01', 40.00, 'Futevôlei', 'Masculino', 'Avançado', 'Quadra 3'),
('Copa Feminina de Beach Tennis', '2027-01-09', 'Torneio feminino de beach tennis em duplas para jogadoras iniciantes, com jogos curtos e clima amistoso.', 'aberto', 12, 2, 'Troféu + kit esportivo', '2026-12-01', 45.00, 'Beach Tennis', 'Feminino', 'Iniciante', 'Quadra 4'),
('Torneio de Verão Misto', '2027-01-23', 'Duplas mistas de beach tennis para abrir a temporada de verão da Arena Beach.', 'aberto', 16, 2, 'Troféu + R$ 1.200,00', '2026-12-01', 50.00, 'Beach Tennis', 'Misto', 'Intermediário', 'Quadra 5'),
('Festival de Futevôlei Iniciante', '2027-02-06', 'Festival gratuito para quem está começando no futevôlei. Duplas mistas e sem ranking.', 'aberto', 12, 2, 'Medalhas para os finalistas', '2026-12-01', NULL, 'Futevôlei', 'Misto', 'Iniciante', 'Quadra 1'),
('Futevôlei 4x4 Raiz', '2027-01-16', 'Equipes de 4 jogadores, no formato que lembra o início do futevôlei nas praias do Rio, quando os times tinham mais de dois atletas. Ótimo para quem está começando.', 'aberto', 16, 4, 'Troféu + medalhas', '2026-12-01', 30.00, 'Futevôlei', 'Masculino', 'Iniciante', 'Quadra 3'),
('Beach Tennis por Equipes', '2027-02-13', 'Cada equipe tem 4 atletas (2 homens e 2 mulheres). Os confrontos têm jogos de dupla masculina, feminina e mista, como nas competições por equipes de beach tennis.', 'aberto', 16, 4, 'Troféu para a equipe campeã', '2026-12-01', 60.00, 'Beach Tennis', 'Misto', 'Intermediário', 'Quadra 6'),
('Liga Feminina de Futevôlei 4x4', '2027-02-20', 'Liga feminina de futevôlei com equipes de 4 jogadoras. Jogos em sistema de rodízio entre as equipes e final no mesmo dia.', 'aberto', 16, 4, 'Troféu + kit esportivo', '2026-12-01', 30.00, 'Futevôlei', 'Feminino', 'Intermediário', 'Quadra 1'),
('Futevôlei Feminino Iniciante', '2027-01-30', 'Torneio de futevôlei em duplas femininas para quem está começando. Jogos curtos e acompanhamento da arbitragem nas regras básicas.', 'aberto', 8, 2, 'Medalhas + kit esportivo', '2026-12-01', 35.00, 'Futevôlei', 'Feminino', 'Iniciante', 'Quadra 1'),
('Open Feminino de Beach Tennis', '2027-02-27', 'Torneio de beach tennis em duplas femininas para jogadoras de nível intermediário, com fase de grupos e eliminatórias.', 'aberto', 8, 2, 'Troféu + R$ 500,00', '2026-12-01', 50.00, 'Beach Tennis', 'Feminino', 'Intermediário', 'Quadra 2'),
('Copa Feminina de Futevôlei Pro', '2027-03-06', 'Competição de futevôlei em duplas femininas para atletas de nível avançado, com chave eliminatória dupla.', 'aberto', 8, 2, 'Troféu + R$ 1.000,00', '2026-12-01', 60.00, 'Futevôlei', 'Feminino', 'Avançado', 'Quadra 3'),
('Beach Tennis Feminino Elite', '2027-03-13', 'Torneio de beach tennis em duplas femininas para jogadoras de nível avançado. Jogos em sets curtos com tie-break.', 'aberto', 8, 2, 'Troféu + R$ 1.200,00', '2026-12-01', 70.00, 'Beach Tennis', 'Feminino', 'Avançado', 'Quadra 5'),
('Beach Tennis Masculino Iniciante', '2027-02-06', 'Torneio de beach tennis em duplas masculinas para iniciantes, com jogos curtos e regras explicadas antes das partidas.', 'aberto', 8, 2, 'Medalhas + kit esportivo', '2026-12-01', 35.00, 'Beach Tennis', 'Masculino', 'Iniciante', 'Quadra 4'),
('Torneio Masculino de Futevôlei', '2027-01-09', 'Torneio de futevôlei em duplas masculinas para jogadores de nível intermediário, com fase de grupos e mata-mata.', 'aberto', 8, 2, 'Troféu + R$ 800,00', '2026-12-01', 45.00, 'Futevôlei', 'Masculino', 'Intermediário', 'Quadra 3'),
('Copa Masculina de Beach Tennis', '2027-03-20', 'Torneio de beach tennis em duplas masculinas para jogadores de nível intermediário, com fase de grupos e eliminatórias.', 'aberto', 8, 2, 'Troféu + R$ 600,00', '2026-12-01', 50.00, 'Beach Tennis', 'Masculino', 'Intermediário', 'Quadra 6'),
('Beach Tennis Masculino Pro', '2027-03-27', 'Torneio de beach tennis em duplas masculinas para atletas de nível avançado, com chave principal e repescagem.', 'aberto', 8, 2, 'Troféu + R$ 1.500,00', '2026-12-01', 70.00, 'Beach Tennis', 'Masculino', 'Avançado', 'Quadra 2'),
('Beach Tennis Misto para Iniciantes', '2027-01-16', 'Duplas mistas de beach tennis para iniciantes, com um homem e uma mulher por dupla e jogos curtos em clima amistoso.', 'aberto', 8, 2, 'Medalhas para os finalistas', '2026-12-01', 35.00, 'Beach Tennis', 'Misto', 'Iniciante', 'Quadra 6'),
('Futevôlei Misto Pro', '2027-03-13', 'Duplas mistas de futevôlei para atletas de nível avançado, com um homem e uma mulher por dupla e chave eliminatória.', 'aberto', 8, 2, 'Troféu + R$ 1.000,00', '2026-12-01', 60.00, 'Futevôlei', 'Misto', 'Avançado', 'Quadra 1'),
('Beach Tennis Misto Elite', '2027-04-03', 'Duplas mistas de beach tennis para atletas de nível avançado, com fase de grupos e finais no mesmo dia.', 'aberto', 8, 2, 'Troféu + R$ 1.200,00', '2026-12-01', 70.00, 'Beach Tennis', 'Misto', 'Avançado', 'Quadra 4');

-- --------------------------------------------------
-- EQUIPES_TORNEIO
-- --------------------------------------------------
INSERT INTO equipes_torneio (id_torn, nome_equipe, desc_equipe, status_equipe) VALUES
(1, 'Areia Quente', 'Equipe formada por atletas locais de futevôlei', 'inscrita'),
(1, 'Praia Cheia', 'Equipe mista com foco em categoria amador', 'inscrita'),
(2, 'Dupla Perfeita', 'Dupla de beach tennis inscrita no torneio', 'inscrita'),
(1, 'Rede Alta', 'Dupla do torneio.', 'inscrita'),
(1, 'Pé na Areia', 'Dupla do torneio.', 'inscrita'),
(1, 'Sol de Tupã', 'Dupla do torneio.', 'inscrita'),
(1, 'Bola Alta', 'Dupla do torneio.', 'inscrita'),
(1, 'Maré Cheia', 'Dupla do torneio.', 'inscrita'),
(1, 'Vento Sul', 'Dupla do torneio.', 'inscrita'),
(3, 'Os Cabeceiras', 'Dupla do torneio.', 'inscrita'),
(3, 'Dupla Raiz', 'Dupla do torneio.', 'inscrita'),
(3, 'Chapa Quente', 'Dupla do torneio.', 'inscrita'),
(3, 'Peixe Voador', 'Dupla do torneio.', 'inscrita'),
(3, 'Ataque Certo', 'Dupla do torneio.', 'inscrita'),
(3, 'Garra Tupã', 'Dupla do torneio.', 'inscrita'),
(4, 'Raquete de Ouro', 'Dupla do torneio.', 'inscrita'),
(4, 'Areia Fina', 'Dupla do torneio.', 'inscrita'),
(4, 'Sol e Mar', 'Dupla do torneio.', 'inscrita'),
(4, 'Smash Feminino', 'Dupla do torneio.', 'inscrita'),
(4, 'As Imbatíveis', 'Dupla do torneio.', 'inscrita'),
(4, 'Brisa do Mar', 'Dupla do torneio.', 'inscrita'),
(5, 'Ponto Final', 'Dupla do torneio.', 'inscrita'),
(5, 'Duplo Saque', 'Dupla do torneio.', 'inscrita'),
(5, 'Lob Perfeito', 'Dupla do torneio.', 'inscrita'),
(5, 'Areia Dourada', 'Dupla do torneio.', 'inscrita'),
(5, 'Fim de Tarde', 'Dupla do torneio.', 'inscrita'),
(5, 'Rede Firme', 'Dupla do torneio.', 'inscrita'),
(5, 'Saque Fatal', 'Dupla do torneio.', 'inscrita'),
(5, 'Golden Set', 'Dupla do torneio.', 'inscrita'),
(6, 'Primeiro Toque', 'Dupla do torneio.', 'inscrita'),
(6, 'Novatos da Areia', 'Dupla do torneio.', 'inscrita'),
(6, 'Pé de Pato', 'Dupla do torneio.', 'inscrita'),
(6, 'Calcanhar de Ouro', 'Dupla do torneio.', 'inscrita'),
(6, 'Dupla Estreante', 'Dupla do torneio.', 'inscrita'),
(6, 'Bola na Rede', 'Dupla do torneio.', 'inscrita'),
(7, 'Toque de Craque', 'Equipe de 4 integrantes.', 'inscrita'),
(7, 'Pé de Areia', 'Equipe de 4 integrantes.', 'inscrita'),
(7, 'Os Raízes', 'Equipe de 4 integrantes.', 'inscrita'),
(7, 'Chute de Bico', 'Equipe de 4 integrantes.', 'inscrita'),
(8, 'Raquetada', 'Equipe de 4 integrantes.', 'inscrita'),
(8, 'Ace Tupã', 'Equipe de 4 integrantes.', 'inscrita'),
(8, 'Drop Shot', 'Equipe de 4 integrantes.', 'inscrita'),
(8, 'Areia Branca', 'Equipe de 4 integrantes.', 'inscrita'),
(9, 'Leoas da Areia', 'Equipe de 4 integrantes.', 'inscrita'),
(9, 'Toque Feminino', 'Equipe de 4 integrantes.', 'inscrita'),
(9, 'Garra e Areia', 'Equipe de 4 integrantes.', 'inscrita'),
(9, 'As Craques', 'Equipe de 4 integrantes.', 'inscrita'),
(2, 'Saque Certeiro', 'Dupla do torneio.', 'inscrita'),
(2, 'Rede Dourada', 'Dupla do torneio.', 'inscrita'),
(2, 'Ponto de Ouro', 'Dupla do torneio.', 'inscrita'),
(10, 'Primeiro Saque', 'Dupla do torneio.', 'inscrita'),
(10, 'Areia Leve', 'Dupla do torneio.', 'inscrita'),
(10, 'Toque Suave', 'Dupla do torneio.', 'inscrita'),
(10, 'Pé na Bola', 'Dupla do torneio.', 'inscrita'),
(11, 'Raquete Veloz', 'Dupla do torneio.', 'inscrita'),
(11, 'Areia Quente BT', 'Dupla do torneio.', 'inscrita'),
(11, 'Duas Raquetes', 'Dupla do torneio.', 'inscrita'),
(11, 'Golpe Certo', 'Dupla do torneio.', 'inscrita'),
(12, 'Pantera Negra', 'Dupla do torneio.', 'inscrita'),
(12, 'Shark Tupã', 'Dupla do torneio.', 'inscrita'),
(12, 'Rainhas da Areia', 'Dupla do torneio.', 'inscrita'),
(12, 'Força Total', 'Dupla do torneio.', 'inscrita'),
(13, 'Smash de Ouro', 'Dupla do torneio.', 'inscrita'),
(13, 'Elite BT', 'Dupla do torneio.', 'inscrita'),
(13, 'Rede Perfeita', 'Dupla do torneio.', 'inscrita'),
(13, 'Match Point', 'Dupla do torneio.', 'inscrita'),
(14, 'Primeira Raquetada', 'Dupla do torneio.', 'inscrita'),
(14, 'Novos na Rede', 'Dupla do torneio.', 'inscrita'),
(14, 'Areia Fofa', 'Dupla do torneio.', 'inscrita'),
(14, 'Bola Baixa', 'Dupla do torneio.', 'inscrita'),
(15, 'Peito de Aço', 'Dupla do torneio.', 'inscrita'),
(15, 'Shark Areia', 'Dupla do torneio.', 'inscrita'),
(15, 'Cabeça de Ouro', 'Dupla do torneio.', 'inscrita'),
(15, 'Pé Quente', 'Dupla do torneio.', 'inscrita'),
(16, 'Raquete Brava', 'Dupla do torneio.', 'inscrita'),
(16, 'Voleio Certo', 'Dupla do torneio.', 'inscrita'),
(16, 'Smash Tupã', 'Dupla do torneio.', 'inscrita'),
(16, 'Lob Alto', 'Dupla do torneio.', 'inscrita'),
(17, 'Pro Smash', 'Dupla do torneio.', 'inscrita'),
(17, 'Ace Total', 'Dupla do torneio.', 'inscrita'),
(17, 'Dupla de Aço', 'Dupla do torneio.', 'inscrita'),
(17, 'Golden Point', 'Dupla do torneio.', 'inscrita'),
(18, 'Casal da Areia', 'Dupla do torneio.', 'inscrita'),
(18, 'Primeira Rede', 'Dupla do torneio.', 'inscrita'),
(18, 'Sol Nascente', 'Dupla do torneio.', 'inscrita'),
(18, 'Dupla Iniciante', 'Dupla do torneio.', 'inscrita'),
(19, 'Fogo na Areia', 'Dupla do torneio.', 'inscrita'),
(19, 'Mista de Elite', 'Dupla do torneio.', 'inscrita'),
(19, 'Shark e Sereia', 'Dupla do torneio.', 'inscrita'),
(19, 'Duo Pro', 'Dupla do torneio.', 'inscrita'),
(20, 'Elite Mista', 'Dupla do torneio.', 'inscrita'),
(20, 'Smash e Voleio', 'Dupla do torneio.', 'inscrita'),
(20, 'Par Perfeito', 'Dupla do torneio.', 'inscrita'),
(20, 'Top Ranking', 'Dupla do torneio.', 'inscrita');

-- --------------------------------------------------
-- PARTICIPANTES_EQUIPE
-- nivel_part: 'Iniciante', 'Intermediário' ou 'Avançado'
-- categoria_part: 'A', 'B', 'C' ou 'D'
-- --------------------------------------------------
INSERT INTO participantes_equipe (id_equipe, id_usu, dt_part, status_part, telefone_part, nivel_part, categoria_part) VALUES
(1, 1, '2026-08-05', 'confirmado', '(14) 90000-0001', 'Intermediário', 'B'),
(1, 2, '2026-08-05', 'confirmado', '(14) 90000-0002', 'Intermediário', 'B'),
(2, 3, '2026-08-06', 'confirmado', '(14) 90000-0003', 'Intermediário', 'B'),
(3, 4, '2026-08-12', 'pendente',   '(14) 90000-0004', 'Intermediário', 'B');

-- --------------------------------------------------
-- PAGAMENTOS DAS INSCRIÇÕES (id_part preenchido, id_agend nulo)
-- Participação confirmada = inscrição paga.
-- --------------------------------------------------
INSERT INTO pagamentos (id_part, valor_pag, forma_pag, status_pag) VALUES
(1, 50.00, 'Cartão', 'pago'),
(2, 50.00, 'Pix',    'pago'),
(3, 50.00, 'Cartão', 'pago');
