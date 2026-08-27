import {
  CATEGORIES,
  RULES,
  possibleScores,
  scoreCard,
  type CategoryId,
  type GameState,
} from '@bozo/shared';
import { classes } from '../lib/util.ts';

interface Props {
  jogo: GameState;
  /** Jogador que pode marcar agora (coluna interativa). */
  ativoId: string | null;
  selecionada: CategoryId | null;
  podeMarcar: boolean;
  onSelecionar: (categoria: CategoryId) => void;
}

const NUMEROS = CATEGORIES.filter((c) => c.section === 'numeros');
const COMBINACOES = CATEGORIES.filter((c) => c.section === 'combinacoes');

export function Cartela({ jogo, ativoId, selecionada, podeMarcar, onSelecionar }: Props) {
  const resumos = jogo.players.map((p) => scoreCard(p.card));
  const previas = jogo.players.map((p) => (p.id === ativoId ? possibleScores(p.card, jogo.dice) : null));

  const linha = (categoria: (typeof CATEGORIES)[number]) => (
    <tr
      key={categoria.id}
      className={classes('cartela__linha', selecionada === categoria.id && 'cartela__linha--escolhida')}
    >
      <td className="cartela__rotulo">
        <strong>{categoria.label}</strong>
        <span>{categoria.hint}</span>
      </td>
      {jogo.players.map((jogador, i) => {
        const marcado = jogador.card[categoria.id];
        if (marcado !== null) {
          return (
            <td key={jogador.id} className="cartela__valor">
              {marcado}
            </td>
          );
        }
        const previa = previas[i]?.[categoria.id] ?? null;
        const interativa = podeMarcar && jogador.id === ativoId && previa !== null;
        return (
          <td key={jogador.id}>
            {previa === null ? (
              <span className="cartela__previa" aria-hidden="true">
                -
              </span>
            ) : (
              <button
                type="button"
                className={classes(
                  'cartela__previa',
                  previa > 0 ? 'cartela__previa--ganha' : 'cartela__previa--zero',
                )}
                onClick={() => onSelecionar(categoria.id)}
                disabled={!interativa}
                aria-label={`${categoria.label}: ${previa} pontos`}
              >
                {previa}
              </button>
            )}
          </td>
        );
      })}
    </tr>
  );

  return (
    <div className="cartela">
      <table className="cartela__grade">
        <thead className="cartela__cabeca">
          <tr>
            <th scope="col">Cartela</th>
            {jogo.players.map((jogador) => (
              <th key={jogador.id} scope="col">
                {jogador.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr className="cartela__secao">
            <td colSpan={jogo.players.length + 1}>Números</td>
          </tr>
          {NUMEROS.map(linha)}
          <tr className="cartela__linha cartela__total">
            <td className="cartela__rotulo">
              <strong>Bônus</strong>
              <span>{`${RULES.bonusMinimo}+ nos números = ${RULES.bonusPontos} pts`}</span>
            </td>
            {resumos.map((resumo, i) => (
              <td key={jogo.players[i]!.id} className="cartela__valor">
                {resumo.bonus > 0 ? `+${resumo.bonus}` : `${resumo.numeros}/${RULES.bonusMinimo}`}
              </td>
            ))}
          </tr>
          <tr className="cartela__secao">
            <td colSpan={jogo.players.length + 1}>Combinações</td>
          </tr>
          {COMBINACOES.map(linha)}
          <tr className="cartela__linha cartela__total">
            <td className="cartela__rotulo">
              <strong>Total</strong>
            </td>
            {resumos.map((resumo, i) => (
              <td key={jogo.players[i]!.id} className="cartela__valor">
                {resumo.total}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
