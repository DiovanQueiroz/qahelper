import { ROUNDS, totalScore, type GameState } from '@bozo/shared';
import { classes } from '../lib/util.ts';

export function Placar({ jogo }: { jogo: GameState }) {
  return (
    <>
      <div className="placar">
        {jogo.players.map((jogador, i) => (
          <div
            key={jogador.id}
            className={classes('placar__item', i === jogo.turn && 'placar__item--vez')}
          >
            <div className="placar__nome">
              {!jogador.connected && !jogador.bot && (
                <i className="ponto-offline" title="Desconectado" aria-label="Desconectado" />
              )}
              {jogador.name}
            </div>
            <div className="placar__total">{totalScore(jogador.card)}</div>
          </div>
        ))}
      </div>
      <div className="rodada">
        Rodada {Math.min(jogo.round, ROUNDS)} de {ROUNDS}
      </div>
    </>
  );
}
