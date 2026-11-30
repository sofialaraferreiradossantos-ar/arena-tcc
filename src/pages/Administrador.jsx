import { Link } from "react-router-dom";
import {
  FaBorderAll,
  FaChartBar,
  FaCog,
  FaRegCalendarAlt,
  FaTrophy,
  FaUsers,
} from "react-icons/fa";
import styles from "../styles/administrador.module.css";
import SolicitacoesAdmin from "../components/admin/SolicitacoesAdmin.jsx";

function Administrador() {
  const cards = [
    {
      icon: <FaUsers />,
      label: "Usuários",
      desc: "Gerenciar usuários",
      to: "/administrador/usuarios",
    },
    {
      icon: <FaBorderAll />,
      label: "Quadras",
      desc: "Gerenciar quadras",
      to: "/administrador/quadras",
    },
    {
      icon: <FaRegCalendarAlt />,
      label: "Agendamentos",
      desc: "Gerenciar agendamentos",
      to: "/administrador/agendamentos",
    },
    {
      icon: <FaTrophy />,
      label: "Torneios",
      desc: "Gerenciar torneios",
      to: "/administrador/torneios",
    },
    {
      icon: <FaChartBar />,
      label: "Relatórios",
      desc: "Ver estatísticas",
      to: "/administrador/relatorios",
    },
    {
      icon: <FaCog />,
      label: "Configurações",
      desc: "Configurações do sistema",
      to: "/administrador/configuracoes",
    },
  ];

  // Primeiro nome do administrador logado (salvo no login)
  let nome = "Administrador";
  try {
    const admin = JSON.parse(localStorage.getItem("administrador") || "null");
    nome = String(admin?.nome_usu || "").trim().split(" ")[0] || nome;
  } catch {
    // dado inválido no navegador: mantém "Administrador"
  }

  // O menu e o cabeçalho vêm do UnifiedMenu (compartilhado)
  return (
    <div className={styles.mainContent}>

      {/* TÍTULO */}
      <div className={styles.pageTitle}>
        <h1>
          Olá, <span>{nome}!</span>
        </h1>
        <p>Gerencie as informações do sistema.</p>
      </div>

      {/* NOVOS ADMINISTRADORES AGUARDANDO APROVAÇÃO */}
      <SolicitacoesAdmin />

      {/* CARDS */}
      <section className={styles.cardsArea}>
        {cards.map((c) => (
          <Link to={c.to} className={styles.card} key={c.label}>
            <div className={styles.cardHeader}>
              <div className={styles.cardIcon}>{c.icon}</div>
              <div>
                <span className={styles.cardLabel}>{c.label}</span>
                <h3 className={styles.cardTitle}>{c.desc}</h3>
              </div>
            </div>
            <span className={styles.cardAction}>
              Abrir módulo <span aria-hidden="true">→</span>
            </span>
          </Link>
        ))}
      </section>
    </div>
  );
}

export default Administrador;
