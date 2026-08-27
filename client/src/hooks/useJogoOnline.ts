import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  normalizeRoomCode,
  type BotLevel,
  type CategoryId,
  type ClientMessage,
  type GameState,
  type RoomSummary,
  type ServerMessage,
} from '@bozo/shared';
import { limparSala, meuPlayerId, salaSalva, salvarSala, vibrar } from '../lib/util.ts';
import type { Controlador } from './tipos.ts';

export type Conexao = 'conectando' | 'conectado' | 'offline';

function enderecoWs(): string {
  const url = new URL(import.meta.env.VITE_BOZO_WS ?? '/ws', window.location.href);
  url.protocol = url.protocol.replace('http', 'ws');
  return url.toString();
}

export interface JogoOnline extends Controlador {
  conexao: Conexao;
  /** Voltando para uma sala salva depois de recarregar a pagina. */
  restaurando: boolean;
  sala: RoomSummary | null;
  souAnfitriao: boolean;
  criarSala: (nome: string) => void;
  entrarSala: (codigo: string, nome: string) => void;
  adicionarBot: (nivel: BotLevel) => void;
  removerJogador: (playerId: string) => void;
  comecar: () => void;
  sair: () => void;
}

/** Ligacao com o servidor de partidas: reconecta sozinha e reentra na sala. */
export function useJogoOnline(): JogoOnline {
  const playerId = useMemo(meuPlayerId, []);
  const [conexao, setConexao] = useState<Conexao>('conectando');
  const [sala, setSala] = useState<RoomSummary | null>(null);
  const [jogo, setJogo] = useState<GameState | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  // Sessao anterior desta aba: permite voltar para a sala depois de recarregar.
  const [restaurando, setRestaurando] = useState(() => salaSalva() !== null);
  // Espelho em ref: o soquete e criado uma vez so e nao pode depender do estado.
  const restaurandoRef = useRef(restaurando);

  const ws = useRef<WebSocket | null>(null);
  const fila = useRef<ClientMessage[]>([]);
  const tentativas = useRef(0);
  const reconectar = useRef<number | null>(null);
  /** Guarda a sala atual para reentrar depois de uma queda. */
  const sessao = useRef<{ codigo: string; nome: string } | null>(salaSalva());
  const ativo = useRef(true);

  const enviar = useCallback((msg: ClientMessage) => {
    const soquete = ws.current;
    if (soquete && soquete.readyState === WebSocket.OPEN) soquete.send(JSON.stringify(msg));
    else fila.current.push(msg);
  }, []);

  const lembrarSala = useCallback((codigo: string) => {
    const nome = sessao.current?.nome ?? '';
    sessao.current = { codigo, nome };
    salvarSala({ codigo, nome });
    restaurandoRef.current = false;
    setRestaurando(false);
  }, []);

  const esquecerSala = useCallback(() => {
    sessao.current = null;
    limparSala();
    restaurandoRef.current = false;
    setRestaurando(false);
  }, []);

  const conectar = useCallback(() => {
    if (!ativo.current) return;
    setConexao((atual) => (atual === 'conectado' ? atual : 'conectando'));
    const soquete = new WebSocket(enderecoWs());
    ws.current = soquete;

    soquete.onopen = () => {
      tentativas.current = 0;
      setConexao('conectado');
      // Volta para a sala em que estavamos antes da queda.
      const anterior = sessao.current;
      if (anterior) enviar({ t: 'entrar', codigo: anterior.codigo, nome: anterior.nome, playerId });
      const pendentes = fila.current;
      fila.current = [];
      for (const msg of pendentes) enviar(msg);
    };

    soquete.onmessage = (evento) => {
      let msg: ServerMessage;
      try {
        msg = JSON.parse(String(evento.data)) as ServerMessage;
      } catch {
        return;
      }
      switch (msg.t) {
        case 'sala':
          setSala(msg.sala);
          lembrarSala(msg.sala.code);
          if (msg.sala.status === 'lobby') setJogo(null);
          break;
        case 'estado':
          setSala(msg.sala);
          setJogo(msg.jogo);
          lembrarSala(msg.sala.code);
          break;
        case 'erro':
          setErro(msg.mensagem);
          // A sala guardada nao existe mais: volta para o menu em vez de insistir.
          if (restaurandoRef.current) esquecerSala();
          break;
        default:
          break;
      }
    };

    soquete.onclose = () => {
      if (!ativo.current) return;
      setConexao('offline');
      tentativas.current += 1;
      const espera = Math.min(1000 * 2 ** (tentativas.current - 1), 10_000);
      reconectar.current = window.setTimeout(conectar, espera);
    };

    soquete.onerror = () => soquete.close();
  }, [enviar, esquecerSala, lembrarSala, playerId]);

  useEffect(() => {
    ativo.current = true;
    conectar();
    return () => {
      ativo.current = false;
      if (reconectar.current) window.clearTimeout(reconectar.current);
      ws.current?.close();
    };
  }, [conectar]);

  const criarSala = useCallback(
    (nome: string) => {
      setErro(null);
      sessao.current = { codigo: '', nome };
      enviar({ t: 'criar', nome, playerId });
    },
    [enviar, playerId],
  );

  const entrarSala = useCallback(
    (codigo: string, nome: string) => {
      setErro(null);
      const limpo = normalizeRoomCode(codigo);
      sessao.current = { codigo: limpo, nome };
      enviar({ t: 'entrar', codigo: limpo, nome, playerId });
    },
    [enviar, playerId],
  );

  const sair = useCallback(() => {
    esquecerSala();
    setSala(null);
    setJogo(null);
    setErro(null);
    enviar({ t: 'sair' });
  }, [enviar, esquecerSala]);

  const daVez = jogo?.players[jogo.turn] ?? null;
  const minhaVez = daVez?.id === playerId && jogo?.status === 'jogando';

  const guardar = useCallback(
    (indice: number) => {
      if (!jogo) return;
      vibrar(8);
      const held = jogo.held.map((v, i) => (i === indice ? !v : v));
      // Resposta imediata na tela; o servidor confirma logo em seguida.
      setJogo({ ...jogo, held });
      enviar({ t: 'travar', held });
    },
    [enviar, jogo],
  );

  return {
    jogo,
    sala,
    conexao,
    restaurando,
    erro,
    limparErro: () => setErro(null),
    souAnfitriao: sala?.hostId === playerId,
    ativoId: minhaVez ? playerId : null,
    aguardando: !!jogo && jogo.status === 'jogando' && !minhaVez,
    criarSala,
    entrarSala,
    adicionarBot: (nivel: BotLevel) => enviar({ t: 'addBot', nivel }),
    removerJogador: (id: string) => enviar({ t: 'removerJogador', playerId: id }),
    comecar: () => enviar({ t: 'comecar' }),
    lancar: () => {
      vibrar(15);
      enviar({ t: 'lancar' });
    },
    guardar,
    marcar: (categoria: CategoryId) => {
      vibrar([10, 40, 10]);
      enviar({ t: 'marcar', categoria });
    },
    revanche: () => enviar({ t: 'revanche' }),
    sair,
  };
}
