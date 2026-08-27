/** Valor de uma face do dado. */
export type DieValue = 1 | 2 | 3 | 4 | 5 | 6;

/** Mao de 5 dados. */
export type Dice = readonly DieValue[];

/** Identificador de cada linha da cartela do Bozo. */
export type CategoryId =
  | 'um'
  | 'dois'
  | 'tres'
  | 'quatro'
  | 'cinco'
  | 'seis'
  | 'full'
  | 'sequencia'
  | 'quadra'
  | 'quina';

export interface Category {
  id: CategoryId;
  /** Nome curto exibido na cartela. */
  label: string;
  /** Descricao das regras da linha. */
  hint: string;
  /** Secao da cartela: numeros contam para o bonus. */
  section: 'numeros' | 'combinacoes';
}

/** Cartela de um jogador: null = linha ainda em aberto. */
export type ScoreCard = Record<CategoryId, number | null>;

export interface Player {
  id: string;
  name: string;
  /** Bot controlado pela maquina. */
  bot: boolean;
  botLevel?: BotLevel;
  card: ScoreCard;
  /** Conexao ativa (multiplayer online). */
  connected: boolean;
}

export type BotLevel = 'facil' | 'medio' | 'dificil';

export type GameMode = 'solo' | 'local' | 'online';

export interface GameState {
  id: string;
  mode: GameMode;
  players: Player[];
  /** Indice do jogador da vez em `players`. */
  turn: number;
  dice: DieValue[];
  /** true = dado travado, nao sera relancado. */
  held: boolean[];
  /** Quantos lancamentos ja foram feitos na rodada (0..MAX_ROLLS). */
  rollsUsed: number;
  /** Numero da rodada, 1..10. */
  round: number;
  status: 'aguardando' | 'jogando' | 'encerrado';
  /** Ultima jogada registrada, para feedback na UI. */
  lastMove?: LastMove;
  createdAt: number;
  updatedAt: number;
}

export interface LastMove {
  playerId: string;
  category: CategoryId;
  points: number;
  dice: DieValue[];
}

export interface ScoreBreakdown {
  numeros: number;
  bonus: number;
  combinacoes: number;
  total: number;
  /** Quanto falta para o bonus (0 se ja garantido). */
  faltaBonus: number;
}
