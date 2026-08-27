import { useState } from 'react';
import { MAX_PLAYERS, type BotLevel, type PlayerSeed } from '@bozo/shared';
import { idLocal, nomeSalvo, salvarNome } from '../lib/util.ts';

const NIVEIS: { id: BotLevel; nome: string }[] = [
  { id: 'facil', nome: 'Fácil' },
  { id: 'medio', nome: 'Médio' },
  { id: 'dificil', nome: 'Difícil' },
];

interface Props {
  modo: 'solo' | 'local';
  onVoltar: () => void;
  onComecar: (jogadores: PlayerSeed[]) => void;
}

/** Configuracao das partidas no proprio aparelho. */
export function ConfigPartida({ modo, onVoltar, onComecar }: Props) {
  const [nome, setNome] = useState(() => nomeSalvo() || 'Você');
  const [nivel, setNivel] = useState<BotLevel>('medio');
  const [nomes, setNomes] = useState<string[]>(['Jogador 1', 'Jogador 2']);

  const comecarSolo = () => {
    const meuNome = nome.trim() || 'Você';
    salvarNome(meuNome);
    onComecar([
      { id: idLocal('eu'), name: meuNome },
      { id: idLocal('cpu'), name: `CPU (${NIVEIS.find((n) => n.id === nivel)?.nome})`, bot: true, botLevel: nivel },
    ]);
  };

  const comecarLocal = () => {
    onComecar(
      nomes.map((n, i) => ({ id: idLocal(`j${i}`), name: n.trim() || `Jogador ${i + 1}` })),
    );
  };

  return (
    <div className="tela">
      <header className="cabecalho">
        <button type="button" className="voltar" onClick={onVoltar} aria-label="Voltar">
          &#8249;
        </button>
        <h1>{modo === 'solo' ? 'Jogar sozinho' : 'Passa e joga'}</h1>
      </header>

      {modo === 'solo' ? (
        <div className="cartao">
          <div className="campo">
            <label htmlFor="nome">Seu nome</label>
            <input
              id="nome"
              value={nome}
              maxLength={16}
              onChange={(e) => setNome(e.target.value)}
              autoComplete="nickname"
            />
          </div>
          <div className="campo">
            <label>Dificuldade da CPU</label>
            <div className="opcoes">
              {NIVEIS.map((opcao) => (
                <button
                  key={opcao.id}
                  type="button"
                  className="opcao"
                  aria-pressed={nivel === opcao.id}
                  onClick={() => setNivel(opcao.id)}
                >
                  {opcao.nome}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="cartao">
          <h2>Jogadores</h2>
          {nomes.map((valor, i) => (
            <div className="campo" key={i}>
              <label htmlFor={`jogador-${i}`}>Jogador {i + 1}</label>
              <input
                id={`jogador-${i}`}
                value={valor}
                maxLength={16}
                onChange={(e) => setNomes(nomes.map((n, j) => (j === i ? e.target.value : n)))}
              />
            </div>
          ))}
          <div className="opcoes">
            <button
              type="button"
              className="opcao"
              onClick={() => setNomes([...nomes, `Jogador ${nomes.length + 1}`])}
              disabled={nomes.length >= MAX_PLAYERS}
            >
              + Adicionar
            </button>
            <button
              type="button"
              className="opcao"
              onClick={() => setNomes(nomes.slice(0, -1))}
              disabled={nomes.length <= 2}
            >
              - Remover
            </button>
          </div>
          <p className="dica">O celular passa de mão em mão a cada rodada.</p>
        </div>
      )}

      <div className="rodape-tela">
        <button
          type="button"
          className="botao botao--principal"
          onClick={modo === 'solo' ? comecarSolo : comecarLocal}
        >
          Começar partida
        </button>
      </div>
    </div>
  );
}
