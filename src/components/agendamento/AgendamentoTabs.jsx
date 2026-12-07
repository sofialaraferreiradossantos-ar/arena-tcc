import styles from "../../styles/agendamentos.module.css";

// Paginação dos agendamentos: "Anterior" e "Próximo" trocam de página
// (4 cards por página). "Próximo" só libera quando há mais de 4.
function AgendamentoTabs({ pagina, totalPaginas, onMudarPagina }) {
  return (
    <div className={styles.tabs}>
      <button
        type="button"
        onClick={() => onMudarPagina(pagina - 1)}
        disabled={pagina === 0}
      >
        Anterior
      </button>
      <button
        type="button"
        onClick={() => onMudarPagina(pagina + 1)}
        disabled={pagina >= totalPaginas - 1}
      >
        Próximo
      </button>
      {totalPaginas > 1 && (
        <span className={styles.paginaInfo}>
          Página {pagina + 1} de {totalPaginas}
        </span>
      )}
    </div>
  );
}

export default AgendamentoTabs;
