import { CATEGORIES, MAX_ROLLS, ROUNDS, RULES } from '@bozo/shared';

export function Regras({ onVoltar }: { onVoltar: () => void }) {
  return (
    <div className="tela">
      <header className="cabecalho">
        <button type="button" className="voltar" onClick={onVoltar} aria-label="Voltar">
          &#8249;
        </button>
        <h1>Como se joga</h1>
      </header>

      <div className="regras">
        <section>
          <h3>A rodada</h3>
          <p>
            Você tem {MAX_ROLLS} lançamentos com 5 dados. Depois do primeiro, toque nos dados que quiser
            guardar e relance o resto. No fim da rodada é obrigatório marcar uma linha da cartela — mesmo
            que valha zero.
          </p>
        </section>

        <section>
          <h3>A cartela</h3>
          <ul>
            {CATEGORIES.map((categoria) => (
              <li key={categoria.id}>
                <strong>{categoria.label}</strong>: {categoria.hint}
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h3>Bônus</h3>
          <p>
            Somando {RULES.bonusMinimo} ou mais nas linhas de números, você ganha {RULES.bonusPontos} pontos
            de bônus.
          </p>
        </section>

        <section>
          <h3>Fim de jogo</h3>
          <p>
            São {ROUNDS} rodadas, uma para cada linha. Quando todas as cartelas estiverem cheias, vence quem
            somar mais pontos.
          </p>
        </section>
      </div>

      <div className="rodape-tela">
        <button type="button" className="botao botao--principal" onClick={onVoltar}>
          Entendi
        </button>
      </div>
    </div>
  );
}
