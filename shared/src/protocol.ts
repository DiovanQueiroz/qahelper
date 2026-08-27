import type { BotLevel, CategoryId, GameState } from './types.js';

/** Versao do protocolo: cliente e servidor precisam bater. */
export const PROTOCOL_VERSION = 1;

export interface RoomSummary {
  code: string;
  hostId: string;
  players: { id: string; name: string; connected: boolean; bot: boolean }[];
  status: 'lobby' | 'jogando' | 'encerrado';
  maxPlayers: number;
}

/** Mensagens do cliente para o servidor. */
export type ClientMessage =
  | { t: 'criar'; nome: string; playerId: string; maxPlayers?: number }
  | { t: 'entrar'; codigo: string; nome: string; playerId: string }
  | { t: 'sair' }
  | { t: 'addBot'; nivel: BotLevel }
  | { t: 'removerJogador'; playerId: string }
  | { t: 'comecar' }
  | { t: 'lancar' }
  | { t: 'travar'; held: boolean[] }
  | { t: 'marcar'; categoria: CategoryId }
  | { t: 'revanche' }
  | { t: 'ping' };

/** Mensagens do servidor para o cliente. */
export type ServerMessage =
  | { t: 'bemvindo'; versao: number }
  | { t: 'sala'; sala: RoomSummary }
  | { t: 'estado'; jogo: GameState; sala: RoomSummary }
  | { t: 'erro'; mensagem: string; codigo?: string }
  | { t: 'pong' };

export const MAX_PLAYERS = 4;
export const MIN_PLAYERS = 2;
export const ROOM_CODE_LENGTH = 4;

/** Codigos legiveis, sem caracteres ambiguos (0/O, 1/I). */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(random: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
    code += ALPHABET[Math.floor(random() * ALPHABET.length)];
  }
  return code;
}

export function normalizeRoomCode(input: string): string {
  return input.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, ROOM_CODE_LENGTH);
}
