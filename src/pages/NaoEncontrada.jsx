import { Link } from "react-router-dom";
import styles from "../styles/home.module.css";

// Endereço que não existe no site (ex.: link digitado errado)
export default function NaoEncontrada() {
  return (
    <div className={styles.container}>
      <main className={`${styles.app} ${styles.paymentPage}`}>
        <header className={styles.paymentHeading}>
          <span>ERRO 404</span>
          <h1>Página não encontrada</h1>
          <p>O endereço que você abriu não existe ou foi alterado.</p>
        </header>

        <Link
          to="/home"
          className={`${styles.activeBtn} ${styles.confirmarPagamento} ${styles.pagamentoLink}`}
        >
          Voltar para o início
        </Link>
      </main>
    </div>
  );
}
