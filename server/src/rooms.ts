import { randomInt, randomUUID } from 'node:crypto';
import {
  MAX_PLAYERS,
  MIN_PLAYERS,
  bestAvailableCategory,
  chooseCategory,
  createGame,
  decideBotAction,
  generateRoomCode,
  isGameOver,
  rollDice,
  setHold,
  type BotLevel,
  type CategoryId,
  type GameState,
  type RoomSummary,
  type ServerMessage,
} from '@bozo/shared';

/** RNG do servidor: nao previsivel pelos clientes. */
const secureRng = () => randomInt(0, 2 ** 30) / 2 ** 30;

/** Pausa entre as acoes do bot, para dar ritmo a jogada. */
const BOT_DELAY_MS = 750;
/** Tempo ate o servidor jogar pelo jogador desconectado. */
const AUSENTE_TIMEOUT_MS = 20_000;
/** Sala vazia e descartada depois disso. */
const SALA_TTL_MS = 10 * 60_000;

export interface Member {
  playerId: string;
  nome: string;
  bot: boolean;
  botLevel?: BotLevel;
  conectado: boolean;
  send?: (msg: ServerMessage) => void;
}

export class Room {
  readonly code: string;
  hostId: string;
  membros: Member[] = [];
  jogo: GameState | null = null;
  criadaEm = Date.now();
  vaziaDesde: number | null = null;
  private timer: NodeJS.Timeout | null = null;

  constructor(code: string, private readonly onChange: (room: Room) => void) {
    this.code = code;
    this.hostId = '';
  }

  get status(): RoomSummary['status'] {
    if (!this.jogo) return 'lobby';
    return isGameOver(this.jogo) ? 'encerrado' : 'jogando';
  }

  resumo(): RoomSummary {
    return {
      code: this.code,
      hostId: this.hostId,
      maxPlayers: MAX_PLAYERS,
      status: this.status,
      players: this.membros.map((m) => ({
        id: m.playerId,
        name: m.nome,
        connected: m.conectado,
        bot: m.bot,
      })),
    };
  }

  encontrar(playerId: string): Member | undefined {
    return this.membros.find((m) => m.playerId === playerId);
  }

  entrar(playerId: string, nome: string, send: (msg: ServerMessage) => void): void {
    const existente = this.encontrar(playerId);
    if (existente) {
      // Reconexao: mantem a cartela e volta para a partida em andamento.
      existente.conectado = true;
      existente.nome = nome || existente.nome;
      existente.send = send;
      this.sincronizarConexoes();
      this.vaziaDesde = null;
      this.agendarBot();
      return;
    }
    if (this.jogo) throw new Error('A partida já começou nesta sala.');
    if (this.membros.length >= MAX_PLAYERS) throw new Error('Sala cheia.');
    this.membros.push({ playerId, nome, bot: false, conectado: true, send });
    if (!this.hostId) this.hostId = playerId;
    this.vaziaDesde = null;
  }

  adicionarBot(nivel: BotLevel): void {
    if (this.jogo) throw new Error('A partida já começou.');
    if (this.membros.length >= MAX_PLAYERS) throw new Error('Sala cheia.');
    const numero = this.membros.filter((m) => m.bot).length + 1;
    this.membros.push({
      playerId: `bot-${randomUUID().slice(0, 8)}`,
      nome: `CPU ${numero}`,
      bot: true,
      botLevel: nivel,
      conectado: true,
    });
  }

  remover(playerId: string): void {
    const membro = this.encontrar(playerId);
    if (!membro) return;
    if (this.jogo && !isGameOver(this.jogo) && !membro.bot) {
      // Em partida, o lugar fica guardado para reconexao.
      membro.conectado = false;
      membro.send = undefined;
      this.sincronizarConexoes();
    } else {
      this.membros = this.membros.filter((m) => m.playerId !== playerId);
      if (this.hostId === playerId) this.hostId = this.membros.find((m) => !m.bot)?.playerId ?? '';
    }
    if (this.membros.every((m) => m.bot || !m.conectado)) this.vaziaDesde = Date.now();
    this.agendarBot();
  }

  comecar(playerId: string): void {
    if (playerId !== this.hostId) throw new Error('Só o anfitrião pode começar a partida.');
    if (this.jogo && !isGameOver(this.jogo)) throw new Error('A partida já está em andamento.');
    if (this.membros.length < MIN_PLAYERS) throw new Error(`Precisa de ${MIN_PLAYERS} jogadores.`);
    this.jogo = createGame({
      id: this.code,
      mode: 'online',
      players: this.membros.map((m) => ({
        id: m.playerId,
        name: m.nome,
        bot: m.bot,
        ...(m.botLevel ? { botLevel: m.botLevel } : {}),
      })),
    });
    this.sincronizarConexoes();
    this.agendarBot();
  }

  revanche(playerId: string): void {
    if (playerId !== this.hostId) throw new Error('Só o anfitrião pode pedir revanche.');
    if (this.jogo && !isGameOver(this.jogo)) throw new Error('A partida ainda está rolando.');
    // Quem saiu no fim da partida nao volta para a revanche.
    this.membros = this.membros.filter((m) => m.conectado || m.bot);
    this.jogo = null;
    this.comecar(playerId);
  }

  private exigirJogo(): GameState {
    if (!this.jogo) throw new Error('A partida ainda não começou.');
    if (isGameOver(this.jogo)) throw new Error('A partida já terminou.');
    return this.jogo;
  }

  lancar(playerId: string): void {
    this.jogo = rollDice(this.exigirJogo(), playerId, secureRng);
    this.agendarBot();
  }

  travar(playerId: string, held: boolean[]): void {
    this.jogo = setHold(this.exigirJogo(), playerId, held);
  }

  marcar(playerId: string, categoria: CategoryId): void {
    this.jogo = chooseCategory(this.exigirJogo(), playerId, categoria);
    this.agendarBot();
  }

  /** Reflete no estado do jogo quem esta online, para a UI mostrar. */
  private sincronizarConexoes(): void {
    if (!this.jogo) return;
    this.jogo = {
      ...this.jogo,
      players: this.jogo.players.map((p) => ({
        ...p,
        connected: this.encontrar(p.id)?.conectado ?? false,
      })),
    };
  }

  /** Programa a proxima acao automatica: jogada de bot ou de jogador ausente. */
  agendarBot(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    const jogo = this.jogo;
    if (!jogo || isGameOver(jogo)) return;

    const vez = jogo.players[jogo.turn];
    if (!vez) return;
    const membro = this.encontrar(vez.id);
    const ausente = !membro || (!membro.bot && !membro.conectado);
    if (!vez.bot && !ausente) return;

    const atraso = vez.bot ? BOT_DELAY_MS : AUSENTE_TIMEOUT_MS;
    this.timer = setTimeout(() => {
      this.timer = null;
      try {
        this.jogadaAutomatica(vez.id, vez.bot);
      } catch {
        // Estado mudou no meio do caminho: reavalia na proxima mudanca.
      }
      this.onChange(this);
      this.agendarBot();
    }, atraso);
    this.timer.unref?.();
  }

  private jogadaAutomatica(playerId: string, bot: boolean): void {
    const jogo = this.exigirJogo();
    if (jogo.players[jogo.turn]?.id !== playerId) return;

    if (!bot) {
      // Jogador ausente: lanca uma vez e marca a melhor linha, sem travar a mesa.
      const lancado = jogo.rollsUsed === 0 ? rollDice(jogo, playerId, secureRng) : jogo;
      this.jogo = chooseCategory(lancado, playerId, bestAvailableCategory(lancado, playerId));
      return;
    }

    const acao = decideBotAction(jogo, secureRng);
    switch (acao.type) {
      case 'roll':
        this.jogo = rollDice(jogo, playerId, secureRng);
        break;
      case 'hold':
        this.jogo = setHold(jogo, playerId, acao.held);
        break;
      case 'score':
        this.jogo = chooseCategory(jogo, playerId, acao.category);
        break;
    }
  }

  expirada(agora = Date.now()): boolean {
    if (this.membros.length === 0) return agora - this.criadaEm > SALA_TTL_MS;
    return this.vaziaDesde !== null && agora - this.vaziaDesde > SALA_TTL_MS;
  }

  destruir(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}

export class RoomManager {
  private salas = new Map<string, Room>();

  constructor(private readonly onChange: (room: Room) => void) {
    const limpeza = setInterval(() => this.limpar(), 60_000);
    limpeza.unref?.();
  }

  criar(): Room {
    let code = generateRoomCode(secureRng);
    while (this.salas.has(code)) code = generateRoomCode(secureRng);
    const sala = new Room(code, this.onChange);
    this.salas.set(code, sala);
    return sala;
  }

  obter(code: string): Room | undefined {
    return this.salas.get(code);
  }

  get total(): number {
    return this.salas.size;
  }

  private limpar(): void {
    for (const [code, sala] of this.salas) {
      if (sala.expirada()) {
        sala.destruir();
        this.salas.delete(code);
      }
    }
  }
}
