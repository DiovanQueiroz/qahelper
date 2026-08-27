import { useEffect, useState } from 'react';
import { MIN_PLAYERS, ROOM_CODE_LENGTH, normalizeRoomCode } from '@bozo/shared';
import { useJogoOnline } from '../hooks/useJogoOnline.ts';
import { convidar, nomeSalvo, salvarNome } from '../lib/util.ts';
import { TelaJogo } from './TelaJogo.tsx';

const ROTULO_CONEXAO = {
  conectando: 'Conectando...',
  conectado: '',
  offline: 'Sem conexão com o servidor. Tentando de novo...',
} as const;

export function Online({ onVoltar }: { onVoltar: () => void }) {
  const online = useJogoOnline();
  const [nome, setNome] = useState(() => nomeSalvo() || 'Jogador');
  const [codigo, setCodigo] = useState('');
  const [aviso, setAviso] = useState<string | null>(null);

  const { sala, jogo, conexao, erro, restaurando } = online;

  useEffect(() => {
    if (!erro) return undefined;
    const t = setTimeout(online.limparErro, 3000);
    return () => clearTimeout(t);
  }, [erro, online]);

  const sairDeTudo = () => {
    online.sair();
    onVoltar();
  };

  if (jogo) {
    return (
      <TelaJogo
        ctrl={online}
        titulo={`Sala ${sala?.code ?? ''}`}
        podeRevanche={online.souAnfitriao}
        onSair={sairDeTudo}
        rodape={
          conexao !== 'conectado' ? <p className="aviso">{ROTULO_CONEXAO[conexao]}</p> : null
        }
      />
    );
  }

  // Recarregou a pagina no meio da partida: espera o servidor devolver a sala.
  if (restaurando) {
    return (
      <div className="tela">
        <div className="marca">
          <h1 className="marca__nome">BOZÓ</h1>
          <p className="marca__sub">Voltando para a sua sala...</p>
        </div>
        <div className="rodape-tela">
          <p className="aviso">{erro ?? ROTULO_CONEXAO[conexao]}</p>
          <button type="button" className="botao botao--fantasma" onClick={sairDeTudo}>
            Cancelar
          </button>
        </div>
      </div>
    );
  }

  if (sala) {
    const podeComecar = online.souAnfitriao && sala.players.length >= MIN_PLAYERS;
    return (
      <div className="tela">
        <header className="cabecalho">
          <button type="button" className="voltar" onClick={sairDeTudo} aria-label="Sair da sala">
            &#8249;
          </button>
          <h1>Sala de espera</h1>
        </header>

        <div className="cartao">
          <div className="codigo-sala">
            <p className="dica">Código da sala</p>
            <p className="codigo-sala__valor">{sala.code}</p>
          </div>
          <p className="dica" style={{ textAlign: 'center' }}>
            Passe o código para quem vai jogar. Até {sala.maxPlayers} jogadores.
          </p>
          <button
            type="button"
            className="botao"
            onClick={async () => {
              const resultado = await convidar(sala.code);
              setAviso(
                resultado === 'copiado'
                  ? 'Convite copiado!'
                  : resultado === 'falhou'
                    ? 'Não deu para compartilhar. Passe o código na mão.'
                    : null,
              );
              setTimeout(() => setAviso(null), 2500);
            }}
          >
            Compartilhar convite
          </button>
        </div>

        <div className="cartao">
          <h2>
            Jogadores ({sala.players.length}/{sala.maxPlayers})
          </h2>
          <ul className="lista-jogadores">
            {sala.players.map((jogador) => (
              <li key={jogador.id}>
                <span>{jogador.name}</span>
                {jogador.id === sala.hostId && <span className="etiqueta">Anfitrião</span>}
                {jogador.bot && <span className="etiqueta">CPU</span>}
                {!jogador.connected && !jogador.bot && (
                  <i className="ponto-offline" aria-label="Desconectado" />
                )}
                {online.souAnfitriao && jogador.id !== sala.hostId && (
                  <button
                    type="button"
                    className="remover"
                    onClick={() => online.removerJogador(jogador.id)}
                    aria-label={`Remover ${jogador.name}`}
                  >
                    &times;
                  </button>
                )}
              </li>
            ))}
          </ul>
          {online.souAnfitriao && sala.players.length < sala.maxPlayers && (
            <div className="opcoes">
              <button type="button" className="opcao" onClick={() => online.adicionarBot('facil')}>
                + CPU fácil
              </button>
              <button type="button" className="opcao" onClick={() => online.adicionarBot('medio')}>
                + CPU média
              </button>
              <button type="button" className="opcao" onClick={() => online.adicionarBot('dificil')}>
                + CPU difícil
              </button>
            </div>
          )}
        </div>

        <div className="rodape-tela">
          <p className="aviso">{erro ?? ROTULO_CONEXAO[conexao]}</p>
          {online.souAnfitriao ? (
            <button
              type="button"
              className="botao botao--principal"
              disabled={!podeComecar}
              onClick={online.comecar}
            >
              {podeComecar ? 'Começar partida' : `Faltam jogadores (min. ${MIN_PLAYERS})`}
            </button>
          ) : (
            <button type="button" className="botao" disabled>
              Aguardando o anfitrião começar...
            </button>
          )}
        </div>
        {aviso && <div className="torrada">{aviso}</div>}
      </div>
    );
  }

  const entrar = () => {
    const limpo = nome.trim() || 'Jogador';
    salvarNome(limpo);
    online.entrarSala(codigo, limpo);
  };

  const criar = () => {
    const limpo = nome.trim() || 'Jogador';
    salvarNome(limpo);
    online.criarSala(limpo);
  };

  return (
    <div className="tela">
      <header className="cabecalho">
        <button type="button" className="voltar" onClick={onVoltar} aria-label="Voltar">
          &#8249;
        </button>
        <h1>Jogar online</h1>
      </header>

      <div className="cartao">
        <div className="campo">
          <label htmlFor="nome-online">Seu nome</label>
          <input
            id="nome-online"
            value={nome}
            maxLength={16}
            onChange={(e) => setNome(e.target.value)}
            autoComplete="nickname"
          />
        </div>
        <button
          type="button"
          className="botao botao--principal"
          onClick={criar}
          disabled={conexao !== 'conectado'}
        >
          Criar sala
        </button>
      </div>

      <div className="cartao">
        <h2>Entrar numa sala</h2>
        <div className="campo campo--codigo">
          <label htmlFor="codigo">Código</label>
          <input
            id="codigo"
            value={codigo}
            inputMode="text"
            autoCapitalize="characters"
            autoComplete="off"
            maxLength={ROOM_CODE_LENGTH}
            placeholder="ABCD"
            onChange={(e) => setCodigo(normalizeRoomCode(e.target.value))}
          />
        </div>
        <button
          type="button"
          className="botao"
          onClick={entrar}
          disabled={codigo.length < ROOM_CODE_LENGTH || conexao !== 'conectado'}
        >
          Entrar
        </button>
      </div>

      <div className="rodape-tela">
        <p className="aviso">{erro ?? ROTULO_CONEXAO[conexao]}</p>
      </div>
    </div>
  );
}
