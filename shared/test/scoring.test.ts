import { describe, expect, it } from 'vitest';
import {
  emptyCard,
  isCardComplete,
  numbersSubtotal,
  openCategories,
  possibleScores,
  RULES,
  scoreCard,
  scoreFor,
  totalScore,
} from '../src/index.js';
import type { DieValue, ScoreCard } from '../src/index.js';

const d = (...v: number[]) => v as DieValue[];

describe('linhas de numeros', () => {
  it('soma apenas os dados da face', () => {
    expect(scoreFor('um', d(1, 1, 3, 4, 1))).toBe(3);
    expect(scoreFor('tres', d(3, 3, 3, 4, 1))).toBe(9);
    expect(scoreFor('seis', d(6, 6, 6, 6, 6))).toBe(30);
  });

  it('vale zero quando a face nao aparece', () => {
    expect(scoreFor('cinco', d(1, 2, 3, 4, 6))).toBe(0);
  });
});

describe('full', () => {
  it('aceita trinca com par', () => {
    expect(scoreFor('full', d(2, 2, 2, 5, 5))).toBe(RULES.full);
  });

  it('aceita quina como full', () => {
    expect(scoreFor('full', d(4, 4, 4, 4, 4))).toBe(RULES.full);
  });

  it('recusa quadra com dado solto', () => {
    expect(scoreFor('full', d(2, 2, 2, 2, 5))).toBe(0);
  });

  it('recusa dois pares', () => {
    expect(scoreFor('full', d(2, 2, 3, 3, 5))).toBe(0);
  });
});

describe('sequencia', () => {
  it('aceita a sequencia baixa', () => {
    expect(scoreFor('sequencia', d(1, 2, 3, 4, 5))).toBe(RULES.sequencia);
  });

  it('aceita a sequencia alta fora de ordem', () => {
    expect(scoreFor('sequencia', d(6, 4, 2, 5, 3))).toBe(RULES.sequencia);
  });

  it('recusa sequencia quebrada', () => {
    expect(scoreFor('sequencia', d(1, 2, 3, 4, 6))).toBe(0);
  });
});

describe('quadra e quina', () => {
  it('quadra aceita quatro iguais', () => {
    expect(scoreFor('quadra', d(3, 3, 3, 3, 6))).toBe(RULES.quadra);
  });

  it('quina tambem fecha quadra', () => {
    expect(scoreFor('quadra', d(3, 3, 3, 3, 3))).toBe(RULES.quadra);
  });

  it('quina exige cinco iguais', () => {
    expect(scoreFor('quina', d(3, 3, 3, 3, 3))).toBe(RULES.quina);
    expect(scoreFor('quina', d(3, 3, 3, 3, 6))).toBe(0);
  });
});

describe('cartela', () => {
  const cheia = (valores: Partial<ScoreCard>): ScoreCard => ({ ...emptyCard(), ...valores }) as ScoreCard;

  it('comeca vazia', () => {
    const card = emptyCard();
    expect(openCategories(card)).toHaveLength(10);
    expect(isCardComplete(card)).toBe(false);
    expect(totalScore(card)).toBe(0);
  });

  it('paga o bonus ao atingir o minimo nos numeros', () => {
    const card = cheia({ um: 3, dois: 6, tres: 9, quatro: 8, cinco: 10, seis: 12 });
    expect(numbersSubtotal(card)).toBe(48);
    expect(scoreCard(card).bonus).toBe(RULES.bonusPontos);
    expect(scoreCard(card).faltaBonus).toBe(0);
  });

  it('nao paga bonus abaixo do minimo e informa quanto falta', () => {
    const card = cheia({ um: 1, dois: 2, tres: 3 });
    const resultado = scoreCard(card);
    expect(resultado.bonus).toBe(0);
    expect(resultado.faltaBonus).toBe(RULES.bonusMinimo - 6);
  });

  it('soma numeros, bonus e combinacoes', () => {
    const card = cheia({
      um: 3,
      dois: 6,
      tres: 9,
      quatro: 8,
      cinco: 10,
      seis: 12,
      full: RULES.full,
      sequencia: RULES.sequencia,
      quadra: RULES.quadra,
      quina: 0,
    });
    const resultado = scoreCard(card);
    expect(resultado.numeros).toBe(48);
    expect(resultado.combinacoes).toBe(65);
    expect(resultado.total).toBe(48 + RULES.bonusPontos + 65);
    expect(isCardComplete(card)).toBe(true);
  });

  it('previa so mostra as linhas abertas', () => {
    const card = cheia({ um: 3 });
    const previa = possibleScores(card, d(1, 1, 1, 1, 1));
    expect(previa.um).toBeNull();
    expect(previa.quina).toBe(RULES.quina);
  });
});
