import { useCallback, useEffect, useRef, useState } from 'react';
import {
  chooseCategory,
  createGame,
  decideBotAction,
  isGameOver,
  rollDice,
  setHold,
  toggleHold,
  type CategoryId,
  type GameState,
  type PlayerSeed,
} from '@bozo/shared';
import type { Controlador } from './tipos.ts';
import { idLocal, vibrar } from '../lib/util.ts';

/** Ritmo das jogadas da CPU, para dar tempo de acompanhar. */
const PAUSA_BOT_MS = 700;

export interface ConfigLocal {
  modo: 'solo' | 'local';
  jogadores: PlayerSeed[];
}

/** Partida no proprio aparelho: solo contra a CPU ou passa-e-joga. */
export function useJogoLocal(config: ConfigLocal): Controlador {
  const criar = useCallback(
    () => createGame({ id: idLocal('jogo'), mode: config.modo, players: config.jogadores }),
    [config.modo, config.jogadores],
  );

  const [jogo, setJogo] = useState<GameState>(criar);
  const [erro, setErro] = useState<string | null>(null);
  const timer = useRef<number | null>(null);

  const proteger = useCallback((acao: (atual: GameState) => GameState) => {
    setJogo((atual) => {
      try {
        setErro(null);
        return acao(atual);
      } catch (e) {
        setErro(e instanceof Error ? e.message : 'Jogada inválida.');
        return atual;
      }
    });
  }, []);

  const daVez = jogo.players[jogo.turn];
  const ehBot = daVez?.bot === true;

  // A CPU joga sozinha, uma acao por vez.
  useEffect(() => {
    if (!ehBot || isGameOver(jogo) || !daVez) return undefined;
    timer.current = window.setTimeout(() => {
      setJogo((atual) => {
        const vez = atual.players[atual.turn];
        if (!vez?.bot || isGameOver(atual)) return atual;
        const acao = decideBotAction(atual);
        switch (acao.type) {
          case 'roll':
            return rollDice(atual, vez.id);
          case 'hold':
            return setHold(atual, vez.id, acao.held);
          case 'score':
            return chooseCategory(atual, vez.id, acao.category);
        }
      });
    }, PAUSA_BOT_MS);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [ehBot, daVez, jogo]);

  const lancar = useCallback(() => {
    vibrar(15);
    proteger((atual) => rollDice(atual, atual.players[atual.turn]!.id));
  }, [proteger]);

  const guardar = useCallback(
    (indice: number) => {
      vibrar(8);
      proteger((atual) => toggleHold(atual, atual.players[atual.turn]!.id, indice));
    },
    [proteger],
  );

  const marcar = useCallback(
    (categoria: CategoryId) => {
      vibrar([10, 40, 10]);
      proteger((atual) => chooseCategory(atual, atual.players[atual.turn]!.id, categoria));
    },
    [proteger],
  );

  const revanche = useCallback(() => {
    setErro(null);
    setJogo(criar());
  }, [criar]);

  return {
    jogo,
    ativoId: ehBot || isGameOver(jogo) ? null : (daVez?.id ?? null),
    aguardando: ehBot,
    erro,
    limparErro: () => setErro(null),
    lancar,
    guardar,
    marcar,
    revanche,
  };
}
