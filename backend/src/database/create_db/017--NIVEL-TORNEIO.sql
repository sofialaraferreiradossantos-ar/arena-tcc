-- =====================================================
-- 017 - NÍVEL DO TORNEIO
-- Cada torneio passa a ser para um nível de jogador:
-- 'Iniciante', 'Intermediário' ou 'Avançado'.
-- A lista de torneios do site filtra pelo nível e pela categoria
-- (Feminino, Masculino ou Misto) que o cliente escolhe em
-- "Minha categoria", e a inscrição só aceita jogador do mesmo nível.
-- Banco novo: não precisa, o 002 já cria a coluna.
-- =====================================================
ALTER TABLE torneios
    ADD COLUMN nivel_torn VARCHAR(20) NULL AFTER categoria_torn;

-- Torneios já cadastrados (inclusive os de exemplo do 005, cujos
-- participantes são de nível 'Intermediário')
UPDATE torneios SET nivel_torn = 'Intermediário' WHERE nivel_torn IS NULL;

ALTER TABLE torneios
    MODIFY nivel_torn VARCHAR(20) NOT NULL;
