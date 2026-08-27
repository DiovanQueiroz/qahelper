import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  PROTOCOL_VERSION,
  normalizeRoomCode,
  type ClientMessage,
  type ServerMessage,
} from '@bozo/shared';
import { Room, RoomManager } from './rooms.js';

const PORT = Number(process.env.PORT ?? 8787);
const HOST = process.env.HOST ?? '0.0.0.0';
const CLIENT_DIR = fileURLToPath(new URL('../../client/dist', import.meta.url));

interface Conexao {
  ws: WebSocket;
  playerId?: string;
  nome?: string;
  sala?: Room;
  vivo: boolean;
}

const conexoes = new Map<WebSocket, Conexao>();

const manager = new RoomManager((sala) => transmitirEstado(sala));

function enviar(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
}

function transmitirEstado(sala: Room): void {
  const resumo = sala.resumo();
  for (const membro of sala.membros) {
    if (!membro.send) continue;
    membro.send(sala.jogo ? { t: 'estado', jogo: sala.jogo, sala: resumo } : { t: 'sala', sala: resumo });
  }
}

const NOME_MAX = 16;

function limparTexto(valor: unknown, max: number): string {
  return typeof valor === 'string' ? valor.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

function tratar(conn: Conexao, msg: ClientMessage): void {
  switch (msg.t) {
    case 'ping':
      enviar(conn.ws, { t: 'pong' });
      return;

    case 'criar': {
      const nome = limparTexto(msg.nome, NOME_MAX) || 'Jogador';
      const playerId = limparTexto(msg.playerId, 64);
      if (!playerId) throw new Error('Identificação inválida.');
      sairDaSala(conn);
      const sala = manager.criar();
      conn.playerId = playerId;
      conn.nome = nome;
      conn.sala = sala;
      sala.entrar(playerId, nome, (m) => enviar(conn.ws, m));
      transmitirEstado(sala);
      return;
    }

    case 'entrar': {
      const codigo = normalizeRoomCode(msg.codigo ?? '');
      const sala = manager.obter(codigo);
      if (!sala) throw new Error('Sala não encontrada. Confira o código.');
      const nome = limparTexto(msg.nome, NOME_MAX) || 'Jogador';
      const playerId = limparTexto(msg.playerId, 64);
      if (!playerId) throw new Error('Identificação inválida.');
      sairDaSala(conn);
      conn.playerId = playerId;
      conn.nome = nome;
      conn.sala = sala;
      sala.entrar(playerId, nome, (m) => enviar(conn.ws, m));
      transmitirEstado(sala);
      return;
    }

    case 'sair':
      sairDaSala(conn);
      return;
  }

  const sala = conn.sala;
  const playerId = conn.playerId;
  if (!sala || !playerId) throw new Error('Entre numa sala primeiro.');

  switch (msg.t) {
    case 'addBot':
      sala.adicionarBot(msg.nivel ?? 'medio');
      break;
    case 'removerJogador':
      if (playerId !== sala.hostId) throw new Error('Só o anfitrião pode remover jogadores.');
      if (msg.playerId === sala.hostId) throw new Error('O anfitrião não pode se remover.');
      sala.remover(limparTexto(msg.playerId, 64));
      break;
    case 'comecar':
      sala.comecar(playerId);
      break;
    case 'lancar':
      sala.lancar(playerId);
      break;
    case 'travar':
      sala.travar(playerId, Array.isArray(msg.held) ? msg.held.map(Boolean) : []);
      break;
    case 'marcar':
      sala.marcar(playerId, msg.categoria);
      break;
    case 'revanche':
      sala.revanche(playerId);
      break;
    default:
      throw new Error('Comando desconhecido.');
  }

  transmitirEstado(sala);
}

function sairDaSala(conn: Conexao): void {
  const { sala, playerId } = conn;
  if (!sala || !playerId) return;
  sala.remover(playerId);
  conn.sala = undefined;
  transmitirEstado(sala);
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

/** Serve o build do cliente quando existir; util para publicar tudo num processo so. */
function servirEstatico(req: IncomingMessage, res: ServerResponse): void {
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (url.pathname === '/saude') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, salas: manager.total, versao: PROTOCOL_VERSION }));
    return;
  }

  if (!existsSync(CLIENT_DIR)) {
    res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Servidor Bozó no ar. Rode o cliente com "npm run dev".');
    return;
  }

  const relativo = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
  let arquivo = join(CLIENT_DIR, relativo);
  if (!arquivo.startsWith(CLIENT_DIR) || !existsSync(arquivo) || statSync(arquivo).isDirectory()) {
    arquivo = join(CLIENT_DIR, 'index.html'); // SPA fallback
  }
  res.writeHead(200, { 'content-type': MIME[extname(arquivo)] ?? 'application/octet-stream' });
  createReadStream(arquivo).pipe(res);
}

const http = createServer(servirEstatico);
const wss = new WebSocketServer({ server: http, path: '/ws' });

wss.on('connection', (ws) => {
  const conn: Conexao = { ws, vivo: true };
  conexoes.set(ws, conn);
  enviar(ws, { t: 'bemvindo', versao: PROTOCOL_VERSION });

  ws.on('message', (raw) => {
    let msg: ClientMessage;
    try {
      msg = JSON.parse(String(raw)) as ClientMessage;
    } catch {
      enviar(ws, { t: 'erro', mensagem: 'Mensagem inválida.' });
      return;
    }
    try {
      tratar(conn, msg);
    } catch (erro) {
      enviar(ws, { t: 'erro', mensagem: erro instanceof Error ? erro.message : 'Erro inesperado.' });
    }
  });

  ws.on('pong', () => {
    conn.vivo = true;
  });

  ws.on('close', () => {
    sairDaSala(conn);
    conexoes.delete(ws);
  });

  ws.on('error', () => ws.close());
});

// Derruba conexoes mortas para nao segurar lugar na sala.
const heartbeat = setInterval(() => {
  for (const [ws, conn] of conexoes) {
    if (!conn.vivo) {
      ws.terminate();
      continue;
    }
    conn.vivo = false;
    ws.ping();
  }
}, 30_000);
heartbeat.unref?.();

http.listen(PORT, HOST, () => {
  console.log(`Bozó no ar em http://${HOST}:${PORT} (ws em /ws)`);
});
