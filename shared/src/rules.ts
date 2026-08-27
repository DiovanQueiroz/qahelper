import type { Category, CategoryId } from './types.js';

/** Dados por jogada. */
export const DICE_COUNT = 5;
/** Lancamentos por rodada (1 inicial + 2 relancamentos). */
export const MAX_ROLLS = 3;
/** Rodadas por partida = uma para cada linha da cartela. */
export const ROUNDS = 10;

/**
 * Pontuacao fixa das combinacoes e regra do bonus.
 * Valores do Bozo tradicional brasileiro.
 */
export const RULES = {
  full: 15,
  sequencia: 20,
  quadra: 30,
  quina: 40,
  /** Soma minima na secao de numeros para ganhar o bonus. */
  bonusMinimo: 35,
  bonusPontos: 35,
} as const;

export const CATEGORIES: readonly Category[] = [
  { id: 'um', label: 'Um', hint: 'Soma dos dados com 1', section: 'numeros' },
  { id: 'dois', label: 'Dois', hint: 'Soma dos dados com 2', section: 'numeros' },
  { id: 'tres', label: 'Três', hint: 'Soma dos dados com 3', section: 'numeros' },
  { id: 'quatro', label: 'Quatro', hint: 'Soma dos dados com 4', section: 'numeros' },
  { id: 'cinco', label: 'Cinco', hint: 'Soma dos dados com 5', section: 'numeros' },
  { id: 'seis', label: 'Seis', hint: 'Soma dos dados com 6', section: 'numeros' },
  { id: 'full', label: 'Full', hint: `Trinca + par = ${RULES.full} pts`, section: 'combinacoes' },
  {
    id: 'sequencia',
    label: 'Sequência',
    hint: `1-2-3-4-5 ou 2-3-4-5-6 = ${RULES.sequencia} pts`,
    section: 'combinacoes',
  },
  { id: 'quadra', label: 'Quadra', hint: `4 dados iguais = ${RULES.quadra} pts`, section: 'combinacoes' },
  { id: 'quina', label: 'Quina', hint: `5 dados iguais = ${RULES.quina} pts`, section: 'combinacoes' },
];

export const CATEGORY_IDS: readonly CategoryId[] = CATEGORIES.map((c) => c.id);

export const NUMBER_CATEGORIES: readonly CategoryId[] = CATEGORIES.filter(
  (c) => c.section === 'numeros',
).map((c) => c.id);

const byId = new Map<CategoryId, Category>(CATEGORIES.map((c) => [c.id, c]));

export function getCategory(id: CategoryId): Category {
  const category = byId.get(id);
  if (!category) throw new Error(`Categoria desconhecida: ${id}`);
  return category;
}

/** Face do dado que cada linha de numeros conta (um -> 1, dois -> 2, ...). */
export const NUMBER_FACE: Partial<Record<CategoryId, number>> = {
  um: 1,
  dois: 2,
  tres: 3,
  quatro: 4,
  cinco: 5,
  seis: 6,
};
