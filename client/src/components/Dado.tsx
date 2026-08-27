import type { DieValue } from '@bozo/shared';
import { classes } from '../lib/util.ts';

/** Posicao de cada pinta na grade 3x3, por valor da face. */
const PINTAS: Record<DieValue, [number, number][]> = {
  1: [[2, 2]],
  2: [[1, 1], [3, 3]],
  3: [[1, 1], [2, 2], [3, 3]],
  4: [[1, 1], [1, 3], [3, 1], [3, 3]],
  5: [[1, 1], [1, 3], [2, 2], [3, 1], [3, 3]],
  6: [[1, 1], [1, 3], [2, 1], [2, 3], [3, 1], [3, 3]],
};

interface Props {
  valor: DieValue;
  guardado?: boolean;
  rolando?: boolean;
  vazio?: boolean;
  onClick?: () => void;
  disabled?: boolean;
}

export function Dado({ valor, guardado = false, rolando = false, vazio = false, onClick, disabled }: Props) {
  return (
    <button
      type="button"
      className={classes(
        'dado',
        guardado && 'dado--guardado',
        rolando && 'dado--rolando',
        vazio && 'dado--vazio',
      )}
      onClick={onClick}
      disabled={disabled || !onClick}
      aria-pressed={guardado}
      aria-label={`Dado ${valor}${guardado ? ', guardado' : ''}`}
    >
      {PINTAS[valor].map(([linha, coluna]) => (
        <i
          key={`${linha}-${coluna}`}
          className="pinta"
          style={{ gridRow: linha, gridColumn: coluna }}
          aria-hidden="true"
        />
      ))}
    </button>
  );
}
