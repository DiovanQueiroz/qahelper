import { CATEGORY_IDS, NUMBER_CATEGORIES, NUMBER_FACE, RULES } from './rules.js';
import type { CategoryId, Dice, ScoreBreakdown, ScoreCard } from './types.js';

/** Quantidade de cada face: counts[3] = quantos dados mostram 3. */
export function faceCounts(dice: Dice): number[] {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const die of dice) counts[die] = (counts[die] ?? 0) + 1;
  return counts;
}

function hasFull(counts: number[]): boolean {
  const has3 = counts.some((c) => c === 3);
  const has2 = counts.some((c) => c === 2);
  // Quina tambem vale como full na maioria das mesas: 5 iguais = trinca + par.
  return (has3 && has2) || counts.some((c) => c === 5);
}

function hasSequencia(counts: number[]): boolean {
  const baixa = [1, 2, 3, 4, 5].every((face) => (counts[face] ?? 0) >= 1);
  const alta = [2, 3, 4, 5, 6].every((face) => (counts[face] ?? 0) >= 1);
  return baixa || alta;
}

/** Pontos que a mao vale numa linha especifica (0 quando nao fecha a combinacao). */
export function scoreFor(category: CategoryId, dice: Dice): number {
  const counts = faceCounts(dice);
  const face = NUMBER_FACE[category];
  if (face !== undefined) return (counts[face] ?? 0) * face;

  switch (category) {
    case 'full':
      return hasFull(counts) ? RULES.full : 0;
    case 'sequencia':
      return hasSequencia(counts) ? RULES.sequencia : 0;
    case 'quadra':
      return counts.some((c) => c >= 4) ? RULES.quadra : 0;
    case 'quina':
      return counts.some((c) => c === 5) ? RULES.quina : 0;
    default:
      throw new Error(`Categoria desconhecida: ${category}`);
  }
}

/** Previa de pontuacao para todas as linhas ainda abertas. */
export function possibleScores(card: ScoreCard, dice: Dice): Record<CategoryId, number | null> {
  const out = {} as Record<CategoryId, number | null>;
  for (const id of CATEGORY_IDS) {
    out[id] = card[id] === null ? scoreFor(id, dice) : null;
  }
  return out;
}

export function emptyCard(): ScoreCard {
  const card = {} as ScoreCard;
  for (const id of CATEGORY_IDS) card[id] = null;
  return card;
}

export function openCategories(card: ScoreCard): CategoryId[] {
  return CATEGORY_IDS.filter((id) => card[id] === null);
}

export function isCardComplete(card: ScoreCard): boolean {
  return openCategories(card).length === 0;
}

/** Soma da secao de numeros, o que decide o bonus. */
export function numbersSubtotal(card: ScoreCard): number {
  return NUMBER_CATEGORIES.reduce((sum, id) => sum + (card[id] ?? 0), 0);
}

export function scoreCard(card: ScoreCard): ScoreBreakdown {
  const numeros = numbersSubtotal(card);
  const bonus = numeros >= RULES.bonusMinimo ? RULES.bonusPontos : 0;
  const combinacoes = CATEGORY_IDS.filter((id) => !NUMBER_CATEGORIES.includes(id)).reduce(
    (sum, id) => sum + (card[id] ?? 0),
    0,
  );
  return {
    numeros,
    bonus,
    combinacoes,
    total: numeros + bonus + combinacoes,
    faltaBonus: Math.max(0, RULES.bonusMinimo - numeros),
  };
}

export function totalScore(card: ScoreCard): number {
  return scoreCard(card).total;
}
