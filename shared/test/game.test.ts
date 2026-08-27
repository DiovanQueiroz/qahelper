import { describe, expect, it } from 'vitest';
import {
  bestAvailableCategory,
  chooseCategory,
  createGame,
  currentPlayer,
  GameError,
  isGameOver,
  MAX_ROLLS,
  rollDice,
  seededRng,
  setHold,
  standings,
  toggleHold,
  totalScore,
  type CategoryId,
  type GameState,
} from '../src/index.js';

const novoJogo = () =>
  createGame({
    id: 'teste',
    mode: 'local',
    players: [
      { id: 'a', name: 'Ana' },
      { id: 'b', name: 'Beto' },
    ],
  });

describe('fluxo da rodada', () => {
  it('comeca com o primeiro jogador e sem lancamentos', () => {
    const jogo = novoJogo();
    expect(currentPlayer(jogo).id).toBe('a');
    expect(jogo.rollsUsed).toBe(0);
    expect(jogo.round).toBe(1);
  });

  it('bloqueia jogada fora da vez', () => {
    const jogo = novoJogo();
    expect(() => rollDice(jogo, 'b')).toThrow(GameError);
  });

  it('permite no maximo tres lancamentos', () => {
    let jogo = novoJogo();
    const rng = seededRng(7);
    for (let i = 0; i < MAX_ROLLS; i += 1) jogo = rollDice(jogo, 'a', rng);
    expect(jogo.rollsUsed).toBe(MAX_ROLLS);
    expect(() => rollDice(jogo, 'a', rng)).toThrow(/três lançamentos/);
  });

  it('nao deixa marcar a cartela antes de lancar', () => {
    const jogo = novoJogo();
    expect(() => chooseCategory(jogo, 'a', 'um')).toThrow(/Lance os dados/);
  });

  it('mantem os dados travados no relancamento', () => {
    const rng = seededRng(42);
    let jogo = rollDice(novoJogo(), 'a', rng);
    const primeiro = jogo.dice[0]!;
    jogo = toggleHold(jogo, 'a', 0);
    expect(jogo.held[0]).toBe(true);
    jogo = rollDice(jogo, 'a', rng);
    expect(jogo.dice[0]).toBe(primeiro);
  });

  it('destrava tudo no primeiro lancamento da rodada seguinte', () => {
    const rng = seededRng(3);
    let jogo = rollDice(novoJogo(), 'a', rng);
    jogo = setHold(jogo, 'a', [true, true, false, false, false]);
    jogo = chooseCategory(jogo, 'a', 'um');
    expect(jogo.held.every((h) => h === false)).toBe(true);
    expect(jogo.rollsUsed).toBe(0);
  });

  it('nao deixa travar dado depois do terceiro lancamento', () => {
    const rng = seededRng(11);
    let jogo = novoJogo();
    for (let i = 0; i < MAX_ROLLS; i += 1) jogo = rollDice(jogo, 'a', rng);
    expect(() => toggleHold(jogo, 'a', 0)).toThrow(/relançamentos/);
  });
});

describe('marcacao e troca de turno', () => {
  it('grava os pontos e passa a vez', () => {
    const rng = seededRng(99);
    let jogo = rollDice(novoJogo(), 'a', rng);
    const esperado = jogo.dice.filter((v) => v === 1).length;
    jogo = chooseCategory(jogo, 'a', 'um');
    expect(jogo.players[0]!.card.um).toBe(esperado);
    expect(currentPlayer(jogo).id).toBe('b');
    expect(jogo.lastMove?.category).toBe('um');
  });

  it('avanca a rodada quando todos jogaram', () => {
    const rng = seededRng(5);
    let jogo = rollDice(novoJogo(), 'a', rng);
    jogo = chooseCategory(jogo, 'a', 'um');
    jogo = rollDice(jogo, 'b', rng);
    jogo = chooseCategory(jogo, 'b', 'um');
    expect(jogo.round).toBe(2);
    expect(currentPlayer(jogo).id).toBe('a');
  });

  it('recusa linha ja preenchida', () => {
    const rng = seededRng(5);
    let jogo = rollDice(novoJogo(), 'a', rng);
    jogo = chooseCategory(jogo, 'a', 'um');
    jogo = rollDice(jogo, 'b', rng);
    jogo = chooseCategory(jogo, 'b', 'um');
    jogo = rollDice(jogo, 'a', rng);
    expect(() => chooseCategory(jogo, 'a', 'um')).toThrow(/já foi preenchida/);
  });
});

/** Joga a partida inteira marcando as linhas na ordem da cartela. */
function jogarPartidaCompleta(): GameState {
  const ordem: CategoryId[] = [
    'um',
    'dois',
    'tres',
    'quatro',
    'cinco',
    'seis',
    'full',
    'sequencia',
    'quadra',
    'quina',
  ];
  const rng = seededRng(2024);
  let jogo = novoJogo();
  for (const categoria of ordem) {
    for (const jogador of ['a', 'b']) {
      jogo = rollDice(jogo, jogador, rng);
      jogo = rollDice(jogo, jogador, rng);
      jogo = rollDice(jogo, jogador, rng);
      jogo = chooseCategory(jogo, jogador, categoria);
    }
  }
  return jogo;
}

describe('fim de partida', () => {
  it('encerra depois de dez rodadas', () => {
    const jogo = jogarPartidaCompleta();
    expect(isGameOver(jogo)).toBe(true);
    expect(jogo.round).toBe(10);
    expect(() => rollDice(jogo, 'a')).toThrow(/não está em andamento/);
  });

  it('classifica por pontuacao', () => {
    const jogo = jogarPartidaCompleta();
    const tabela = standings(jogo);
    expect(tabela).toHaveLength(2);
    expect(tabela[0]!.total).toBeGreaterThanOrEqual(tabela[1]!.total);
    expect(tabela[0]!.position).toBe(1);
    expect(tabela[0]!.total).toBe(totalScore(tabela[0]!.player.card));
  });
});

describe('melhor linha disponivel', () => {
  it('escolhe a linha que pontua mais com a mao atual', () => {
    const rng = seededRng(1);
    let jogo = rollDice(novoJogo(), 'a', rng);
    jogo = { ...jogo, dice: [6, 6, 6, 6, 6] };
    expect(bestAvailableCategory(jogo, 'a')).toBe('quina');
  });
});
