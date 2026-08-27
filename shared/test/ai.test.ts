import { describe, expect, it } from 'vitest';
import {
  chooseCategoryForBot,
  chooseKeep,
  createGame,
  decideBotAction,
  emptyCard,
  rollDice,
  seededRng,
  type DieValue,
  type ScoreCard,
} from '../src/index.js';

const d = (...v: number[]) => v as DieValue[];

describe('escolha de linha do bot', () => {
  it('marca a quina quando fecha cinco iguais', () => {
    expect(chooseCategoryForBot(emptyCard(), d(4, 4, 4, 4, 4))).toBe('quina');
  });

  it('descarta numa linha barata quando a mao nao vale nada', () => {
    // Mao sem combinacao e sem repeticao: o bot nao pode queimar Cinco nem Seis.
    const escolha = chooseCategoryForBot(emptyCard(), d(1, 2, 3, 5, 6));
    expect(['um', 'quina']).toContain(escolha);
  });

  it('respeita as linhas ja preenchidas', () => {
    const card: ScoreCard = { ...emptyCard(), quina: 0, quadra: 0, seis: 30 };
    const escolha = chooseCategoryForBot(card, d(6, 6, 6, 6, 6));
    expect(['full', 'sequencia', 'um', 'dois', 'tres', 'quatro', 'cinco']).toContain(escolha);
  });
});

describe('escolha de dados do bot', () => {
  it('segura a trinca e relanca o resto', () => {
    const rng = seededRng(17);
    const keep = chooseKeep(emptyCard(), d(5, 5, 5, 1, 2), 2, 'dificil', rng);
    expect(keep.slice(0, 3)).toEqual([true, true, true]);
    expect(keep[3]).toBe(false);
    expect(keep[4]).toBe(false);
  });

  it('segura a mao inteira quando ja fechou a quina', () => {
    const rng = seededRng(17);
    const keep = chooseKeep(emptyCard(), d(6, 6, 6, 6, 6), 2, 'dificil', rng);
    expect(keep.every(Boolean)).toBe(true);
  });
});

describe('acoes do bot', () => {
  const jogoComBot = () =>
    createGame({
      id: 'bot',
      mode: 'solo',
      players: [{ id: 'cpu', name: 'CPU', bot: true, botLevel: 'medio' }],
    });

  it('lanca os dados quando a rodada comeca', () => {
    expect(decideBotAction(jogoComBot()).type).toBe('roll');
  });

  it('marca a cartela quando acabam os lancamentos', () => {
    const rng = seededRng(8);
    let jogo = jogoComBot();
    jogo = rollDice(jogo, 'cpu', rng);
    jogo = rollDice(jogo, 'cpu', rng);
    jogo = rollDice(jogo, 'cpu', rng);
    const acao = decideBotAction(jogo, rng);
    expect(acao.type).toBe('score');
  });
});
