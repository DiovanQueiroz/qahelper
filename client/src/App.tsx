import { useState } from 'react';
import type { PlayerSeed } from '@bozo/shared';
import { salaSalva } from './lib/util.ts';
import { useJogoLocal } from './hooks/useJogoLocal.ts';
import { ConfigPartida } from './screens/ConfigPartida.tsx';
import { Inicio } from './screens/Inicio.tsx';
import { Online } from './screens/Online.tsx';
import { Regras } from './screens/Regras.tsx';
import { TelaJogo } from './screens/TelaJogo.tsx';

type Tela =
  | { nome: 'inicio' }
  | { nome: 'regras' }
  | { nome: 'config'; modo: 'solo' | 'local' }
  | { nome: 'jogo'; modo: 'solo' | 'local'; jogadores: PlayerSeed[] }
  | { nome: 'online' };

export default function App() {
  // Recarregar a pagina durante uma partida online volta direto para a sala.
  const [tela, setTela] = useState<Tela>(() =>
    salaSalva() ? { nome: 'online' } : { nome: 'inicio' },
  );
  const inicio = () => setTela({ nome: 'inicio' });

  switch (tela.nome) {
    case 'regras':
      return <Regras onVoltar={inicio} />;

    case 'config':
      return (
        <ConfigPartida
          modo={tela.modo}
          onVoltar={inicio}
          onComecar={(jogadores) => setTela({ nome: 'jogo', modo: tela.modo, jogadores })}
        />
      );

    case 'jogo':
      return <PartidaLocal modo={tela.modo} jogadores={tela.jogadores} onSair={inicio} />;

    case 'online':
      return <Online onVoltar={inicio} />;

    default:
      return (
        <Inicio
          onSolo={() => setTela({ nome: 'config', modo: 'solo' })}
          onLocal={() => setTela({ nome: 'config', modo: 'local' })}
          onOnline={() => setTela({ nome: 'online' })}
          onRegras={() => setTela({ nome: 'regras' })}
        />
      );
  }
}

interface PartidaLocalProps {
  modo: 'solo' | 'local';
  jogadores: PlayerSeed[];
  onSair: () => void;
}

function PartidaLocal({ modo, jogadores, onSair }: PartidaLocalProps) {
  const ctrl = useJogoLocal({ modo, jogadores });
  return (
    <TelaJogo
      ctrl={ctrl}
      titulo={modo === 'solo' ? 'Você x CPU' : 'Passa e joga'}
      passeDeCelular={modo === 'local' && jogadores.length > 1}
      onSair={onSair}
    />
  );
}
