import { useEffect, useRef, useState } from 'react';
import { MAX_ROLLS, type DieValue } from '@bozo/shared';
import { Dado } from './Dado.tsx';

interface Props {
  dados: DieValue[];
  guardados: boolean[];
  lancamentos: number;
  podeGuardar: boolean;
  onGuardar: (indice: number) => void;
}

export function MesaDados({ dados, guardados, lancamentos, podeGuardar, onGuardar }: Props) {
  const [rolando, setRolando] = useState(false);
  const anterior = useRef(lancamentos);

  // Anima a jogada sempre que um novo lancamento acontece.
  useEffect(() => {
    if (lancamentos > anterior.current) {
      setRolando(true);
      const t = setTimeout(() => setRolando(false), 450);
      anterior.current = lancamentos;
      return () => clearTimeout(t);
    }
    anterior.current = lancamentos;
    return undefined;
  }, [lancamentos]);

  const naMesa = lancamentos > 0;
  const restantes = MAX_ROLLS - lancamentos;

  return (
    <div className="mesa">
      <div className="dados">
        {dados.map((valor, i) => (
          <Dado
            // A posicao do dado na mesa e a propria identidade dele.
            key={i}
            valor={valor}
            vazio={!naMesa}
            guardado={naMesa && guardados[i] === true}
            rolando={rolando && !guardados[i]}
            onClick={podeGuardar ? () => onGuardar(i) : undefined}
          />
        ))}
      </div>
      <p className="dados__legenda">
        {!naMesa
          ? 'Toque em Lançar para começar a rodada'
          : podeGuardar
            ? `Toque nos dados que você quer guardar — ${restantes} ${restantes === 1 ? 'relançamento' : 'relançamentos'}`
            : 'Último lançamento: escolha uma linha da cartela'}
      </p>
      <div className="lancamentos" aria-label={`Lançamento ${lancamentos} de ${MAX_ROLLS}`}>
        {Array.from({ length: MAX_ROLLS }, (_, i) => (
          <span key={i} className={i < lancamentos ? 'usado' : undefined} />
        ))}
      </div>
    </div>
  );
}
