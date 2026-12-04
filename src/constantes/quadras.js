// Modalidades das quadras (filtro da página "Nossas quadras")
export const modalidades = [
  { id: "beach-tennis", label: "Beach tennis" },
  { id: "futevolei", label: "Futevôlei" },
];

// Uma quadra pode ter uma modalidade ("futevolei") ou várias
// (["beach-tennis", "futevolei"]). Use as funções abaixo para ler o campo.
export const listaModalidades = (quadra) => [].concat(quadra?.modalidade ?? []);

export const temModalidade = (quadra, id) => listaModalidades(quadra).includes(id);

export const nomesModalidades = (quadra) =>
  listaModalidades(quadra)
    .map((id) => modalidades.find((item) => item.id === id)?.label)
    .filter(Boolean)
    .join(" • ");
