import { useEffect, useState } from "react";

import { FaUserTag } from "react-icons/fa";

import styles from "../styles/torneios.module.css";

import TorneioCard from "../components/torneios/TorneioCard";
import MinhaCategoriaForm from "../components/torneios/MinhaCategoriaForm";

import {
  carregarMinhaCategoria,
  salvarMinhaCategoria,
} from "../mockup/torneios.js";

import { buscarTorneios, torneioCombina } from "../services/torneios.js";

function Torneios() {
  const [minhaCategoria, setMinhaCategoria] = useState(carregarMinhaCategoria);
  const [escolhendoCategoria, setEscolhendoCategoria] = useState(false);

  // Torneios do banco de dados (GET /torneios)
  const [todosTorneios, setTodosTorneios] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  useEffect(() => {
    buscarTorneios()
      .then(setTodosTorneios)
      .catch((error) => setErro(error.message))
      .finally(() => setCarregando(false));
  }, []);

  const torneios = todosTorneios.filter((torneio) =>
    torneioCombina(torneio, minhaCategoria),
  );

  function atualizarMinhaCategoria(novaCategoria) {
    salvarMinhaCategoria(novaCategoria);
    setMinhaCategoria(novaCategoria);
    setEscolhendoCategoria(false);
  }

  // O menu lateral e o cabeçalho vêm do UnifiedMenu (compartilhado)
  return (
    <div className={styles.pageWrapper}>
      {/* CONTEÚDO */}

      <main className={styles.mainContent}>

        {/* CONTEÚDO PRINCIPAL */}

        <section className={styles.content}>
          <h1>
            Torneios <span>Disponíveis</span>
          </h1>

          <div className={styles.titleLine} />

          <p className={styles.subtitle}>
            Confira os torneios disponíveis e participe das competições.
          </p>

          {/* MINHA CATEGORIA */}

          <div className={styles.minhaCategoria}>
            <button
              type="button"
              className={styles.categoriaPrimaryButton}
              onClick={() => setEscolhendoCategoria(true)}
            >
              <FaUserTag />
              <span>
                {minhaCategoria
                  ? "Alterar minha categoria"
                  : "Selecionar minha categoria"}
              </span>
            </button>

            {minhaCategoria && (
              <p className={styles.categoriaResumo}>
                <strong>
                  {minhaCategoria.genero} · {minhaCategoria.nivel} · Categoria{" "}
                  {minhaCategoria.categoria}
                </strong>{" "}
                — mostrando {torneios.length} de {todosTorneios.length} torneios
                (do seu gênero e mistos).{" "}
                <button
                  type="button"
                  className={styles.verTodos}
                  onClick={() => atualizarMinhaCategoria(null)}
                >
                  Ver todos
                </button>
              </p>
            )}
          </div>

          {carregando && <p className={styles.subtitle}>Carregando torneios...</p>}

          {erro && (
            <p className={styles.subtitle} role="alert">
              {erro}
            </p>
          )}

          {!carregando && !erro && torneios.length === 0 && (
            <p className={styles.subtitle}>Nenhum torneio disponível no momento.</p>
          )}

          {/* CARDS */}

          <div className={styles.cardsArea}>
            {torneios.map((torneio) => (
              <TorneioCard
                key={torneio.id}
                id={torneio.id}
                nome={torneio.nome}
                status={torneio.statusTexto}
                modalidade={torneio.modalidade}
                categoria={torneio.categoria}
                data={torneio.data}
                local={torneio.local}
                vagas={torneio.vagasTexto}
                imagem={torneio.imagem}
              />
            ))}
          </div>
        </section>
      </main>

      {escolhendoCategoria && (
        <MinhaCategoriaForm
          atual={minhaCategoria}
          onSalvar={atualizarMinhaCategoria}
          onLimpar={() => atualizarMinhaCategoria(null)}
          onFechar={() => setEscolhendoCategoria(false)}
        />
      )}
    </div>
  );
}

export default Torneios;
