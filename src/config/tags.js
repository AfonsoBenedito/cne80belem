export const massMoments = [
  { value: 'entrada', label: 'Entrada' },
  { value: 'perdão', label: 'Perdão' },
  { value: 'aleluia', label: 'Aclamação ao Evangelho (Aleluia)' },
  { value: 'ofertório', label: 'Ofertório' },
  { value: 'santo', label: 'Santo' },
  { value: 'cordeiro', label: 'Cordeiro' },
  { value: 'comunhão', label: 'Comunhão' },
  { value: 'ação de graças', label: 'Ação de graças' },
  { value: 'final', label: 'Final' },
];

export const tagCategories = [
  {
    key: 'tema',
    label: 'Tema',
    tags: [
      { value: 'oração', label: 'Oração' },
      { value: 'animação', label: 'Animação' },
      { value: 'louvor', label: 'Louvor' },
      { value: 'mariana', label: 'Mariana' },
    ],
  },
  {
    key: 'ocasião',
    label: 'Ocasião',
    tags: [
      { value: 'missa', label: 'Missa' },
      { value: 'acampamento', label: 'Acampamento' },
      { value: 'encontro', label: 'Encontro' },
      { value: 'promessa', label: 'Promessa' },
    ],
  },
  {
    key: 'seccao',
    label: 'Secção',
    tags: [
      { value: 'lobitos', label: 'Lobitos' },
      { value: 'exploradores', label: 'Exploradores' },
      { value: 'pioneiros', label: 'Pioneiros' },
      { value: 'caminheiros', label: 'Caminheiros' },
    ],
  },
  {
    key: 'momento-missa',
    label: 'Momento da Missa',
    tags: massMoments,
  },
];

export const allTags = tagCategories.flatMap((c) => c.tags);
