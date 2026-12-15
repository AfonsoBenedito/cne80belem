// The Expedição's (Exploradores) quadro de pontuações, from the sheet "Pontuações" of the Livro
// de Unidade 2026/2027. The sheet is the authority: each activity's `points` holds each
// patrulha's value in each of the sheet's columns, as the sheet has it (a column left out is 0),
// and a day's total is the sheet's TOTAL. Presenças and Farda (`lost`) count faltas: the sheet
// stores them positive and subtracts them (TOTAL = SUM(G:J) - K - L / 2: a Farda falta is half), so here they're points
// lost too, in the totals and wherever a category is shown on its own (`catValue`). `details` is
// an activity's own scoring sheet (the hidden sheets, like Raid), shown as its breakdown; it never counts towards a
// total (the Pontuações sheet holds the result it led to, e.g. 50 or 25 in Atividade principal).
//
// Patrulha colours: `color` marks the jar, marbles and chart line (both checked for colour-blind
// separation on white); `surface` + `onSurface` is a fill carrying text, `ink` is text (AA 4.5:1).
export const patrulhas = [
  { key: 'lobo', name: 'Lobo', emoji: '🐺', color: '#3a6ea5', surface: '#2f5f91', onSurface: '#ffffff', ink: '#2f5f91' },
  { key: 'esquilo', name: 'Esquilo', emoji: '🐿️', color: '#d97a2b', surface: '#a4521a', onSurface: '#ffffff', ink: '#a4521a' },
];

// `about` says what the category is, in the patrulhas' own words; `tip` is said to whoever did
// worse in it
export const categorias = [
  { key: 'atividade', label: 'Atividade principal', emoji: '⭐', about: 'O jogo ou a prova grande de cada sábado. Vale até 50 pontos!', tip: 'Joguem em equipa e ouçam bem as regras antes de começar.' },
  { key: 'sala', label: 'Tarefa de sala', emoji: '🧩', about: 'As missões que a patrulha faz durante a reunião, na sede.', tip: 'Dividam bem as tarefas: cada um faz a sua parte.' },
  { key: 'casa', label: 'Tarefa de casa', emoji: '🏠', about: 'O desafio para fazer em casa e trazer na reunião seguinte.', tip: 'Combinem na reunião quem faz o quê durante a semana.' },
  { key: 'grito', label: 'Grito', emoji: '📣', about: 'O grito da patrulha: quanto mais alto e afinado, mais pontos!', tip: 'Ensaiem o grito juntos até sair bem alto!' },
  { key: 'presencas', label: 'Presenças', emoji: '🙋', lost: 1, about: 'Cada falta de um elemento da patrulha conta como pontos perdidos.', tip: 'Lembrem-se uns aos outros das reuniões: cada falta conta!' },
  { key: 'farda', label: 'Farda', emoji: '👕', lost: 0.5, about: 'Cada peça da farda que falta ou está errada tira meio ponto à patrulha.', tip: 'Preparem a farda na véspera: lenço, camisa e tudo!' },
];

// `mock`: true shows the page with invented points (the band says "Dados de exemplo")
export const pontuacoes = {
  mock: false,
  unidade: 'Expedição',
  year: '2026/2027',
  trimesters: [
    {
      label: '1º Trimestre',
      activities: [
        { date: '2026-10-03', name: 'Abertura do Ano 2026/2027', points: { lobo: { presencas: 1 }, esquilo: { presencas: 1 } } },
        { date: '2026-10-10', name: 'Venda de Calendários', points: { lobo: { presencas: 1 }, esquilo: { presencas: 1 } } },
        { date: '2026-10-17', name: 'Elaboração do Programa do Trimestre', points: { lobo: {}, esquilo: { presencas: 1 } } },
        { date: '2026-10-24', name: 'Variedade de Jogos', points: { lobo: { atividade: 30, presencas: 2 }, esquilo: { atividade: 15, grito: 5, presencas: 2 } } },
        { date: '2026-10-30', name: 'Acantonamento', points: { lobo: { sala: 10, presencas: 3 }, esquilo: { sala: 20, presencas: 4 } } },
        {
          date: '2026-11-07',
          name: 'Raid',
          points: { lobo: { atividade: 25, grito: 5, presencas: 1 }, esquilo: { atividade: 50, presencas: 1 } },
          details: {
            note: 'Quem fez mais pontos no Raid ganhou 50 pontos na Atividade principal; a outra patrulha ganhou 25.',
            groups: [
              {
                label: 'Tempo',
                rows: [
                  {
                    label: 'Chegada (início 16:15, hora limite 18:45)',
                    lobo: { result: '18:35, 10 min antes', points: 0 },
                    esquilo: { result: '18:50, 5 min atrasados', points: -5 },
                  },
                ],
              },
              {
                label: 'Vendas',
                rows: [
                  {
                    label: 'Calendários vendidos',
                    lobo: { result: '5 calendários', points: 10 },
                    esquilo: { result: '4 calendários', points: 8 },
                  },
                ],
              },
              {
                label: 'Perguntas',
                rows: [
                  { label: 'Pergunta 1', lobo: { result: 'Correta', points: 10 }, esquilo: { result: 'Não apareceu', points: -5 } },
                  { label: 'Pergunta 2', lobo: { result: 'Não apareceu', points: -5 }, esquilo: { result: 'Não apareceu', points: -5 } },
                  { label: 'Pergunta 3', lobo: { result: 'Não apareceu', points: -5 }, esquilo: { result: 'Correta', points: 10 } },
                  { label: 'Pergunta 4', lobo: { result: 'Não apareceu', points: -5 }, esquilo: { result: 'Correta', points: 10 } },
                  { label: 'Pergunta 5', lobo: { result: 'Não apareceu', points: -5 }, esquilo: { result: 'Correta', points: 10 } },
                ],
              },
              {
                label: 'Penalizações',
                rows: [
                  {
                    label: 'Penalização',
                    lobo: { result: 'Nenhuma', points: 0 },
                    esquilo: { result: 'Apanharam o autocarro', points: -5 },
                  },
                ],
              },
            ],
          },
        },
        {
          date: '2026-11-14',
          name: 'Competição de Jangadas',
          points: { lobo: { atividade: 40, grito: 2.5, presencas: 1 }, esquilo: { atividade: 20, grito: 2.5, presencas: 3 } },
          details: {
            note: 'Quem fez mais pontos na Competição ganhou 40 pontos na Atividade principal; a outra patrulha ganhou 20.',
            groups: [
              {
                label: 'Avaliação do júri',
                rows: [
                  {
                    label: 'Material trazido de casa (0 a 5)',
                    lobo: { result: 'Trouxeram muito material', points: 5 },
                    esquilo: { result: 'Só trouxeram um garrafão', points: 0 },
                  },
                  {
                    label: 'Nome da jangada (0 a 3)',
                    lobo: { result: 'Pérola de Plástico', points: 3 },
                    esquilo: { result: 'Kraken', points: 2 },
                  },
                  { label: 'Aspeto (0 a 10)', lobo: { result: '6 em 10', points: 6 }, esquilo: { result: '8 em 10', points: 8 } },
                  { label: 'Corrida (0 a 15)', lobo: { result: '15 em 15', points: 15 }, esquilo: { result: '7,5 em 15', points: 7.5 } },
                ],
              },
            ],
          },
        },
        { date: '2026-11-21', name: 'Dia de Núcleo', points: { lobo: { casa: 2, presencas: 5 }, esquilo: { presencas: 3 } } },
        { date: '2026-11-28', name: 'Banco Alimentar', points: { lobo: {}, esquilo: { presencas: 1 } } },
        { date: '2026-12-05', name: 'Dia da Sede / Material de Campo', points: { lobo: { casa: 3, grito: 5, presencas: 1, farda: 8 }, esquilo: { casa: 1, presencas: 2, farda: 8 } } },
        { date: '2026-12-12', name: "Preparação do ACANAT '26", points: { lobo: { grito: 2.5, presencas: 2, farda: 4 }, esquilo: { atividade: 10, grito: 2.5, presencas: 3, farda: 4 } } },
        { date: '2026-12-19', name: "ACANAT '26" },
      ],
    },
    {
      label: '2º Trimestre',
      activities: [
        { date: '2027-01-09', name: 'Ceia de Reis' },
        { date: '2027-01-30', name: 'INDABA' },
        { date: '2027-02-06', name: "ACACAR '27" },
        { date: '2027-03-05', name: 'Vigília' },
        { date: '2027-03-06', name: 'Promessas' },
        { date: '2027-03-20', name: "ACAGRUP '27" },
      ],
    },
    {
      label: '3º Trimestre',
      activities: [
        { date: '2027-04-10', name: 'Indaba' },
        { date: '2027-04-17', name: 'Início do Trimestre' },
        { date: '2027-04-24', name: 'São Jorge' },
        { date: '2027-05-01', name: 'Venda de Flores' },
        { date: '2027-05-08', name: 'Lx Aventura' },
        { date: '2027-05-15', name: 'Momento Espiritual' },
        { date: '2027-05-29', name: 'Banco Alimentar' },
        { date: '2027-06-05', name: 'Arraial de SFX' },
        { date: '2027-06-19', name: '47º Aniversário do Agrupamento' },
      ],
    },
  ],
};

// What each falta takes away: a whole point for Presenças, half for Farda (the sheet's TOTAL is
// SUM(G:J) - K - L / 2)
const LOST = Object.fromEntries(categorias.filter((c) => c.lost).map((c) => [c.key, c.lost]));

// One category's value for a patrulha on a day, as shown on its own: faltas are points lost
export const catValue = (activity, key, cat) => {
  const v = activity.points?.[key]?.[cat] ?? 0;
  return LOST[cat] ? -v * LOST[cat] : v;
};

// The sheet's TOTAL: the points scored minus the faltas
export const dayTotal = (activity, key) =>
  Object.keys(activity.points?.[key] ?? {}).reduce((sum, cat) => sum + catValue(activity, key, cat), 0);
