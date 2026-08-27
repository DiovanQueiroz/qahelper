import { defaultRng, reroll, type Rng } from './dice.js';
import { MAX_ROLLS } from './rules.js';
import { faceCounts, numbersSubtotal, openCategories, scoreFor } from './scoring.js';
import { RULES } from './rules.js';
import type { BotLevel, CategoryId, DieValue, GameState, ScoreCard } from './types.js';

/**
 * Valor esperado de deixar a linha em aberto para as proximas rodadas.
 * Serve de custo de oportunidade: gastar a Quina num zero custa pouco,
 * queimar o Seis custa caro.
 */
const RESIDUAL: Record<CategoryId, number> = {
  um: 2,
  dois: 4,
  tres: 6,
  quatro: 8,
  cinco: 10,
  seis: 12,
  full: 9,
  sequencia: 7,
  quadra: 7,
  quina: 2,
};

const SIMULATIONS: Record<BotLevel, number> = { facil: 8, medio: 60, dificil: 240 };
/** Chance de o bot facil jogar de qualquer jeito. */
const NOISE: Record<BotLevel, number> = { facil: 0.35, medio: 0.08, dificil: 0 };

const NUMBER_IDS: CategoryId[] = ['um', 'dois', 'tres', 'quatro', 'cinco', 'seis'];

/** Quanto o bonus ainda vale, considerando o que da para somar nas linhas abertas. */
function bonusOutlook(card: ScoreCard): number {
  const atual = numbersSubtotal(card);
  if (atual >= RULES.bonusMinimo) return 0;
  const potencial = NUMBER_IDS.filter((id) => card[id] === null).reduce(
    (sum, id) => sum + RESIDUAL[id],
    atual,
  );
  return potencial >= RULES.bonusMinimo ? RULES.bonusPontos : 0;
}

/** Ganho liquido de marcar `category` com a mao atual. */
export function categoryValue(card: ScoreCard, category: CategoryId, dice: readonly DieValue[]): number {
  const pontos = scoreFor(category, dice);
  const antes = bonusOutlook(card);
  const depois = bonusOutlook({ ...card, [category]: pontos });
  // Marcar um numero fraco pode matar o bonus: desconta a diferenca.
  const bonusDelta = (depois - antes) * 0.6;
  return pontos - RESIDUAL[category] + bonusDelta;
}

/** Melhor linha para marcar a mao atual, pesando o custo de oportunidade. */
export function chooseCategoryForBot(card: ScoreCard, dice: readonly DieValue[]): CategoryId {
  const open = openCategories(card);
  if (open.length === 0) throw new Error('Cartela completa.');
  let best = open[0]!;
  let bestValue = -Infinity;
  for (const id of open) {
    const value = categoryValue(card, id, dice);
    if (value > bestValue) {
      bestValue = value;
      best = id;
    }
  }
  return best;
}

/** Valor da mao se ela fosse marcada agora. */
function handValue(card: ScoreCard, dice: readonly DieValue[]): number {
  const open = openCategories(card);
  let best = -Infinity;
  for (const id of open) {
    const pontos = scoreFor(id, dice);
    const bonusDelta = (bonusOutlook({ ...card, [id]: pontos }) - bonusOutlook(card)) * 0.6;
    best = Math.max(best, pontos + bonusDelta);
  }
  return best === -Infinity ? 0 : best;
}

/** Heuristica barata usada dentro das simulacoes: segura o maior grupo de faces iguais. */
function heuristicKeep(dice: readonly DieValue[]): boolean[] {
  const counts = faceCounts(dice);
  let bestFace = 0;
  let bestScore = -1;
  for (let face = 1; face <= 6; face += 1) {
    const count = counts[face] ?? 0;
    const score = count * 10 + face;
    if (count >= 2 && score > bestScore) {
      bestScore = score;
      bestFace = face;
    }
  }
  if (bestFace === 0) {
    // Sem par: fica com os dados altos.
    return dice.map((die) => die >= 5);
  }
  return dice.map((die) => die === bestFace);
}

function simulate(
  card: ScoreCard,
  dice: readonly DieValue[],
  keep: readonly boolean[],
  rollsLeft: number,
  rng: Rng,
): number {
  let current = reroll(dice, keep, rng);
  for (let i = 1; i < rollsLeft; i += 1) {
    current = reroll(current, heuristicKeep(current), rng);
  }
  return handValue(card, current);
}

/** Todas as 32 combinacoes de dados guardados. */
function allMasks(size: number): boolean[][] {
  const masks: boolean[][] = [];
  for (let bits = 0; bits < 1 << size; bits += 1) {
    masks.push(Array.from({ length: size }, (_, i) => (bits & (1 << i)) !== 0));
  }
  return masks;
}

/** Escolhe quais dados manter, por simulacao de Monte Carlo. */
export function chooseKeep(
  card: ScoreCard,
  dice: readonly DieValue[],
  rollsLeft: number,
  level: BotLevel = 'medio',
  rng: Rng = defaultRng,
): boolean[] {
  if (rollsLeft <= 0) return dice.map(() => true);

  const masks = allMasks(dice.length);
  if (rng() < NOISE[level]) {
    return masks[Math.floor(rng() * masks.length)] ?? dice.map(() => false);
  }

  const runs = SIMULATIONS[level];
  let best = masks[0]!;
  let bestValue = -Infinity;
  for (const mask of masks) {
    let total = 0;
    for (let i = 0; i < runs; i += 1) total += simulate(card, dice, mask, rollsLeft, rng);
    const avg = total / runs;
    if (avg > bestValue) {
      bestValue = avg;
      best = mask;
    }
  }
  // Manter a mao inteira so compensa se ela ja for melhor que relancar.
  return best;
}

export type BotAction =
  | { type: 'roll' }
  | { type: 'hold'; held: boolean[] }
  | { type: 'score'; category: CategoryId };

/**
 * Proxima acao do bot no estado atual. A UI aplica uma acao por vez
 * para que o jogador humano acompanhe a jogada.
 */
export function decideBotAction(state: GameState, rng: Rng = defaultRng): BotAction {
  const player = state.players[state.turn];
  if (!player) throw new Error('Turno inválido.');

  if (state.rollsUsed === 0) return { type: 'roll' };

  const level = player.botLevel ?? 'medio';
  const rollsLeft = MAX_ROLLS - state.rollsUsed;
  if (rollsLeft > 0) {
    const keep = chooseKeep(player.card, state.dice, rollsLeft, level, rng);
    const keepAll = keep.every(Boolean);
    if (keepAll) return { type: 'score', category: chooseCategoryForBot(player.card, state.dice) };
    if (keep.some((held, i) => held !== state.held[i])) return { type: 'hold', held: keep };
    return { type: 'roll' };
  }

  return { type: 'score', category: chooseCategoryForBot(player.card, state.dice) };
}
