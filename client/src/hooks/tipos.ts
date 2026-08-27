import type { CategoryId, GameState, RoomSummary } from '@bozo/shared';

/** Interface que a tela de jogo usa, seja a partida local ou online. */
export interface Controlador {
  jogo: GameState | null;
  /** Jogador que pode agir neste aparelho agora (null = aguardando outro). */
  ativoId: string | null;
  /** Alguem esta jogando e nao somos nos (bot pensando, adversario online). */
  aguardando: boolean;
  erro: string | null;
  limparErro: () => void;
  lancar: () => void;
  guardar: (indice: number) => void;
  marcar: (categoria: CategoryId) => void;
  revanche: () => void;
  sala?: RoomSummary | null;
}
