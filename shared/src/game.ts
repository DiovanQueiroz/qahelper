import { defaultRng, rollAll, reroll, type Rng } from './dice.js';
import { DICE_COUNT, MAX_ROLLS, ROUNDS } from './rules.js';
import { emptyCard, isCardComplete, openCategories, scoreFor, totalScore } from './scoring.js';
import type { BotLevel, CategoryId, DieValue, GameMode, GameState, Player } from './types.js';

export class GameError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GameError';
  }
}

export interface PlayerSeed {
  id: string;
  name: string;
  bot?: boolean;
  botLevel?: BotLevel;
}

export interface CreateGameOptions {
  id: string;
  mode: GameMode;
  players: PlayerSeed[];
  status?: GameState['status'];
  now?: number;
}

export function createGame({ id, mode, players, status = 'jogando', now = Date.now() }: CreateGameOptions): GameState {
  if (players.length < 1) throw new GameError('É preciso ao menos um jogador.');
  return {
    id,
    mode,
    players: players.map(toPlayer),
    turn: 0,
    dice: Array.from({ length: DICE_COUNT }, () => 1 as DieValue),
    held: Array.from({ length: DICE_COUNT }, () => false),
    rollsUsed: 0,
    round: 1,
    status,
    createdAt: now,
    updatedAt: now,
  };
}

function toPlayer(seed: PlayerSeed): Player {
  return {
    id: seed.id,
    name: seed.name,
    bot: seed.bot ?? false,
    ...(seed.botLevel ? { botLevel: seed.botLevel } : {}),
    card: emptyCard(),
    connected: true,
  };
}

export function currentPlayer(state: GameState): Player {
  const player = state.players[state.turn];
  if (!player) throw new GameError('Turno inválido.');
  return player;
}

export function canRoll(state: GameState): boolean {
  return state.status === 'jogando' && state.rollsUsed < MAX_ROLLS;
}

/** Precisa ter lancado ao menos uma vez para marcar a cartela. */
export function canScore(state: GameState): boolean {
  return state.status === 'jogando' && state.rollsUsed > 0;
}

function assertTurn(state: GameState, playerId: string): void {
  if (state.status !== 'jogando') throw new GameError('A partida não está em andamento.');
  if (currentPlayer(state).id !== playerId) throw new GameError('Não é a sua vez.');
}

export function rollDice(state: GameState, playerId: string, rng: Rng = defaultRng): GameState {
  assertTurn(state, playerId);
  if (!canRoll(state)) throw new GameError('Você já usou os três lançamentos desta rodada.');

  const first = state.rollsUsed === 0;
  const dice = first ? rollAll(rng) : reroll(state.dice, state.held, rng);
  return {
    ...state,
    dice,
    held: first ? state.held.map(() => false) : state.held,
    rollsUsed: state.rollsUsed + 1,
    updatedAt: Date.now(),
  };
}

/** Trava/destrava um dado entre relancamentos. */
export function toggleHold(state: GameState, playerId: string, index: number): GameState {
  assertTurn(state, playerId);
  if (state.rollsUsed === 0) throw new GameError('Lance os dados antes de separar.');
  if (state.rollsUsed >= MAX_ROLLS) throw new GameError('Não há mais relançamentos nesta rodada.');
  if (index < 0 || index >= state.dice.length) throw new GameError('Dado inexistente.');
  const held = state.held.slice();
  held[index] = !held[index];
  return { ...state, held, updatedAt: Date.now() };
}

/** Define de uma vez quais dados ficam travados (usado pelo bot e pelo servidor). */
export function setHold(state: GameState, playerId: string, held: readonly boolean[]): GameState {
  assertTurn(state, playerId);
  if (state.rollsUsed === 0) throw new GameError('Lance os dados antes de separar.');
  if (held.length !== state.dice.length) throw new GameError('Seleção de dados inválida.');
  return { ...state, held: [...held], updatedAt: Date.now() };
}

/** Marca a mao atual numa linha aberta e passa a vez. */
export function chooseCategory(state: GameState, playerId: string, category: CategoryId): GameState {
  assertTurn(state, playerId);
  if (!canScore(state)) throw new GameError('Lance os dados antes de marcar a cartela.');

  const player = currentPlayer(state);
  if (player.card[category] !== null) throw new GameError('Essa linha já foi preenchida.');

  const points = scoreFor(category, state.dice);
  const players = state.players.map((p) =>
    p.id === player.id ? { ...p, card: { ...p.card, [category]: points } } : p,
  );

  const next = nextTurn(state, players);
  return {
    ...next,
    players,
    lastMove: { playerId: player.id, category, points, dice: [...state.dice] },
    updatedAt: Date.now(),
  };
}

function nextTurn(state: GameState, players: Player[]): GameState {
  const finished = players.every((p) => isCardComplete(p.card));
  if (finished) {
    return { ...state, status: 'encerrado', rollsUsed: 0, held: state.held.map(() => false) };
  }
  let turn = state.turn;
  let round = state.round;
  // Pula quem ja fechou a cartela (so acontece com desistencia/desconexao).
  do {
    turn = (turn + 1) % players.length;
    if (turn === 0) round = Math.min(round + 1, ROUNDS);
  } while (isCardComplete(players[turn]!.card));

  return {
    ...state,
    turn,
    round,
    rollsUsed: 0,
    dice: state.dice.map(() => 1 as DieValue),
    held: state.held.map(() => false),
  };
}

/** Melhor linha disponivel quando o tempo acaba ou o jogador desiste da vez. */
export function bestAvailableCategory(state: GameState, playerId: string): CategoryId {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) throw new GameError('Jogador não encontrado.');
  const open = openCategories(player.card);
  if (open.length === 0) throw new GameError('Cartela já completa.');
  return open.reduce((best, id) =>
    scoreFor(id, state.dice) > scoreFor(best, state.dice) ? id : best,
  );
}

export interface Standing {
  player: Player;
  total: number;
  position: number;
}

export function standings(state: GameState): Standing[] {
  return state.players
    .map((player) => ({ player, total: totalScore(player.card) }))
    .sort((a, b) => b.total - a.total)
    .map((entry, i, all) => ({
      ...entry,
      // Empate mantem a mesma posicao.
      position: all.findIndex((other) => other.total === entry.total) + 1,
    }));
}

export function isGameOver(state: GameState): boolean {
  return state.status === 'encerrado';
}
