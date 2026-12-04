import { Link, useParams } from "react-router-dom";

import styles from "../styles/quadras.module.css";

import { formatarValor, useQuadras } from "../services/quadras.js";
import { ehAdministrador } from "../services/sessao.js";

// Estrutura da arena (é a mesma em todas as quadras)
const ESTRUTURA = [
  "Iluminação LED",
  "Areia selecionada",
  "Agendamento online",
  "Eventos e torneios",
];

function QuadraDetalhes() {
  const { id } = useParams();
  // Quadras do banco de dados (GET /quadras)
  const { quadras, carregando, erro } = useQuadras();
  const quadraSelecionada =
    quadras.find((item) => item.id === Number(id)) || quadras[0];

  if (!quadraSelecionada) {
    return (
      <div className={styles.detailsContainer}>
        <h1 className={styles.titleDetails}>
          Detalhes da <span>Quadra</span>
        </h1>
        <p className={styles.avisoIndisponivel}>
          {carregando ? "Carregando quadra..." : erro || "Quadra não encontrada."}
        </p>
      </div>
    );
  }

  return (
    <div className={styles.detailsContainer}>
      {/* O menu, o cabeçalho e o botão Voltar vêm do UnifiedMenu (compartilhado) */}

      {/* TÍTULO */}
      <h1 className={styles.titleDetails}>
        Detalhes da <span>Quadra</span>
      </h1>

      <div className={styles.detailsContent}>
        {/* IMAGEM DA QUADRA */}
        <div className={styles.galleryBox}>
          <img
            src={quadraSelecionada.image}
            alt={quadraSelecionada.title}
            className={styles.mainImage}
          />
        </div>

        {/* INFORMAÇÕES */}
        <div className={styles.infoBox}>
          <h2>{quadraSelecionada.title}</h2>

          <p className={styles.location}>
            {quadraSelecionada.cidade} - {quadraSelecionada.uf}
          </p>

          <div className={styles.infoTags}>
            <span className={styles.infoTag}>{quadraSelecionada.tipo}</span>
            <span className={styles.infoTag}>
              {formatarValor(quadraSelecionada.valor)} por hora
            </span>
            <span
              className={`${styles.infoTag} ${
                quadraSelecionada.available
                  ? styles.tagDisponivel
                  : styles.tagIndisponivel
              }`}
            >
              {quadraSelecionada.available ? "Disponível" : "Indisponível"}
            </span>
          </div>

          <div>
            <h3>Sobre a quadra</h3>

            <p>
              {quadraSelecionada.descricao}. A quadra pode ser reservada para
              jogos, aulas, eventos e torneios.
            </p>
          </div>

          <div>
            <h3>Estrutura</h3>

            <ul className={styles.estrutura}>
              {ESTRUTURA.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          <div className={styles.horario}>
            <strong>Horário de Funcionamento:</strong> segunda a sexta, das 08h
            às 22h; sábado e domingo, das 08h às 18h
          </div>

          {ehAdministrador() ? (
            // Administrador gerencia as quadras pelo painel
            <Link to="/administrador/quadras" className={styles.agendarPrimary}>
              Gerenciar no painel
            </Link>
          ) : quadraSelecionada.available ? (
            <Link to="/agendar-horario" className={styles.agendarPrimary}>
              Agendar horário
            </Link>
          ) : (
            <p className={styles.avisoIndisponivel}>
              Esta quadra está indisponível no momento.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default QuadraDetalhes;
