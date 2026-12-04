import { useEffect, useState } from "react";

import { FaFilter, FaListUl, FaUserTag } from "react-icons/fa";

import styles from "../styles/torneios.module.css";

import TorneioCard from "../components/torneios/TorneioCard";
import MinhaCategoriaForm from "../components/torneios/MinhaCategoriaForm";

import {
  carregarMinhaCategoria,
  salvarMinhaCategoria,
} from "../constantes/torneios.js";

import { buscarTorneios, torneioCombina } from "../services/torneios.js";

function Torneios() {
  const [minhaCategoria, setMinhaCategoria] = useState(carregarMinhaCategoria);
  const [escolhendoCategoria, setEscolhendoCategoria] = useState(false);
  // "Ver todos os torneios" mostra a lista inteira sem apagar a categoria salva
  const [verTodos, setVerTodos] = useState(false);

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

  const torneios = verTodos
    ? todosTorneios
    : todosTorneios.filter((torneio) => torneioCombina(torneio, minhaCategoria));

  function atualizarMinhaCategoria(novaCategoria) {
    salvarMinhaCategoria(novaCategoria);
    setMinhaCategoria(novaCategoria);
    setEscolhendoCategoria(false);
    // Categoria nova (ou limpa): volta a mostrar só o que combina com ela
    setVerTodos(false);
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

            {/* Alterna entre a categoria escolhida e todos os torneios,
                sem apagar a escolha salva */}
            {minhaCategoria && (
              <button
                type="button"
                className={styles.categoriaSecondaryButton}
                onClick={() => setVerTodos((atual) => !atual)}
                aria-pressed={verTodos}
              >
                {verTodos ? <FaFilter /> : <FaListUl />}
                <span>
                  {verTodos ? "Só a minha categoria" : "Ver todos os torneios"}
                </span>
              </button>
            )}
          </div>

          {minhaCategoria && (
            <div className={styles.filtroAtivo} role="status">
              <span className={styles.filtroRotulo}>
                {verTodos ? "Sua categoria:" : "Filtrando por:"}
              </span>
              <span className={styles.filtroChip}>{minhaCategoria.genero}</span>
              <span className={styles.filtroChip}>{minhaCategoria.nivel}</span>
              <span className={styles.filtroChip}>
                Categoria {minhaCategoria.categoria}
              </span>
              <span className={styles.filtroContagem}>
                {verTodos
                  ? `Mostrando todos os ${todosTorneios.length} torneios`
                  : `${torneios.length} de ${todosTorneios.length} torneios`}
              </span>
            </div>
          )}

          {carregando && <p className={styles.subtitle}>Carregando torneios...</p>}

          {erro && (
            <p className={styles.subtitle} role="alert">
              {erro}
            </p>
          )}

          {!carregando && !erro && torneios.length === 0 && (
            <p className={styles.subtitle}>
              {minhaCategoria
                ? `Nenhum torneio ${minhaCategoria.genero.toLowerCase()} de nível ${minhaCategoria.nivel.toLowerCase()} no momento. Altere sua categoria ou clique em "Ver todos os torneios".`
                : "Nenhum torneio disponível no momento."}
            </p>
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
                nivel={torneio.nivel}
                formato={torneio.formato}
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
