import { Link } from "react-router-dom";
import { FaUserCog } from "react-icons/fa";
import styles from "../styles/avisoAdmin.module.css";

// Aviso mostrado ao administrador nas telas que são do cliente (agendar,
// pagar, se inscrever em torneio), no lugar do formulário. Leva para a
// parte do painel onde ele faz a tarefa correspondente.
export default function AvisoAdministrador({ titulo, texto, destino, rotulo }) {
  return (
    <section className={styles.aviso} role="note">
      <span className={styles.icone} aria-hidden="true">
        <FaUserCog />
      </span>
      <div>
        <h2>{titulo}</h2>
        <p>{texto}</p>
        <div className={styles.acoes}>
          <Link to={destino} className={styles.botaoPrincipal}>
            {rotulo}
          </Link>
          <Link to="/administrador" className={styles.botaoSecundario}>
            Ir para o painel
          </Link>
        </div>
      </div>
    </section>
  );
}
