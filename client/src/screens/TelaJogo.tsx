import { useEffect, useState, type ReactNode } from 'react';
import { MAX_ROLLS, getCategory, scoreFor, type CategoryId } from '@bozo/shared';
import { Cartela } from '../components/Cartela.tsx';
import { MesaDados } from '../components/MesaDados.tsx';
import { Placar } from '../components/Placar.tsx';
import type { Controlador } from '../hooks/tipos.ts';
import { Resultado } from './Resultado.tsx';

interface Props {
  ctrl: Controlador;
  titulo: string;
  /** Passa e joga: pede confirmacao antes de mostrar a vez do proximo. */
  passeDeCelular?: boolean;
  podeRevanche?: boolean;
  onSair: () => void;
  rodape?: ReactNode;
}

export function TelaJogo({ ctrl, titulo, passeDeCelular = false, podeRevanche = true, onSair, rodape }: Props) {
  const { jogo, ativoId, aguardando, erro } = ctrl;
  const [selecionada, setSelecionada] = useState<CategoryId | null>(null);
  const [liberado, setLiberado] = useState(!passeDeCelular);

  const turno = jogo?.turn ?? 0;
  const rodada = jogo?.round ?? 0;

  // Cada nova vez comeca sem linha escolhida e, no passa e joga, travada.
  useEffect(() => {
    setSelecionada(null);
    if (passeDeCelular) setLiberado(false);
  }, [turno, rodada, passeDeCelular]);

  // O aviso de erro some sozinho.
  useEffect(() => {
    if (!erro) return undefined;
    const t = setTimeout(ctrl.limparErro, 2800);
    return () => clearTimeout(t);
  }, [erro, ctrl]);

  if (!jogo) return null;

  if (jogo.status === 'encerrado') {
    return (
      <Resultado jogo={jogo} podeRevanche={podeRevanche} onRevanche={ctrl.revanche} onSair={onSair} />
    );
  }

  const daVez = jogo.players[jogo.turn]!;
  const minhaVez = ativoId !== null && ativoId === daVez.id && liberado;
  const podeLancar = minhaVez && jogo.rollsUsed < MAX_ROLLS;
  const podeMarcar = minhaVez && jogo.rollsUsed > 0;
  const pontosDaSelecao = selecionada ? scoreFor(selecionada, jogo.dice) : 0;

  if (passeDeCelular && !liberado) {
    return (
      <div className="tela">
        <div className="marca">
          <p className="marca__sub">Agora é a vez de</p>
          <h1 className="marca__nome" style={{ fontSize: '2.4rem' }}>
            {daVez.name}
          </h1>
        </div>
        <Placar jogo={jogo} />
        <div className="rodape-tela">
          <p className="dica" style={{ textAlign: 'center' }}>
            Passe o celular e toque para ver a cartela.
          </p>
          <button type="button" className="botao botao--principal" onClick={() => setLiberado(true)}>
            Estou pronto
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="tela tela--jogo">
      <header className="cabecalho">
        <button type="button" className="voltar" onClick={onSair} aria-label="Sair da partida">
          &#8249;
        </button>
        <h1>{titulo}</h1>
      </header>

      <Placar jogo={jogo} />

      <div className="jogo__corpo">
        <Cartela
          jogo={jogo}
          ativoId={podeMarcar ? daVez.id : null}
          selecionada={selecionada}
          podeMarcar={podeMarcar}
          onSelecionar={setSelecionada}
        />

        <div className="jogo__mesa">
          <MesaDados
            dados={jogo.dice}
            guardados={jogo.held}
            lancamentos={jogo.rollsUsed}
            podeGuardar={minhaVez && jogo.rollsUsed > 0 && jogo.rollsUsed < MAX_ROLLS}
            onGuardar={ctrl.guardar}
          />

          <div className="acoes">
            {!minhaVez ? (
              <button type="button" className="botao" disabled>
                {aguardando ? `Vez de ${daVez.name}...` : 'Aguarde'}
              </button>
            ) : (
              <>
                {podeLancar && (
                  <button type="button" className="botao botao--principal" onClick={ctrl.lancar}>
                    {jogo.rollsUsed === 0 ? 'Lançar dados' : `Relançar (${MAX_ROLLS - jogo.rollsUsed})`}
                  </button>
                )}
                {podeMarcar && (
                  <button
                    type="button"
                    className={`botao${podeLancar ? '' : ' botao--principal'}`}
                    disabled={!selecionada}
                    onClick={() => {
                      if (selecionada) ctrl.marcar(selecionada);
                    }}
                  >
                    {selecionada
                      ? `Marcar ${getCategory(selecionada).label}`
                      : 'Escolha uma linha'}
                    {selecionada && (
                      <span className="botao__legenda">
                        {pontosDaSelecao} {pontosDaSelecao === 1 ? 'ponto' : 'pontos'}
                      </span>
                    )}
                  </button>
                )}
              </>
            )}
          </div>
          {rodape}
        </div>
      </div>

      {erro && <div className="torrada">{erro}</div>}
    </div>
  );
}
