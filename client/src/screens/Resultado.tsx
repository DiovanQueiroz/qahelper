import { standings, type GameState } from '@bozo/shared';
import { classes } from '../lib/util.ts';

interface Props {
  jogo: GameState;
  podeRevanche: boolean;
  onRevanche: () => void;
  onSair: () => void;
}

export function Resultado({ jogo, podeRevanche, onRevanche, onSair }: Props) {
  const tabela = standings(jogo);
  const campeao = tabela[0];

  return (
    <div className="tela">
      <div className="marca">
        <h1 className="marca__nome">FIM</h1>
        <p className="marca__sub">
          {campeao ? `${campeao.player.name} venceu com ${campeao.total} pontos` : 'Partida encerrada'}
        </p>
      </div>

      <div className="resultado">
        {tabela.map((linha) => (
          <div
            key={linha.player.id}
            className={classes('resultado__linha', linha.position === 1 && 'resultado__linha--campeao')}
          >
            <span className="resultado__pos">{linha.position}</span>
            <span className="resultado__nome">{linha.player.name}</span>
            <span className="resultado__pontos">{linha.total}</span>
          </div>
        ))}
      </div>

      <div className="rodape-tela">
        {podeRevanche && (
          <button type="button" className="botao botao--principal" onClick={onRevanche}>
            Revanche
          </button>
        )}
        <button type="button" className="botao" onClick={onSair}>
          Voltar ao início
        </button>
      </div>
    </div>
  );
}
