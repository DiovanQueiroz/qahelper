interface Props {
  onSolo: () => void;
  onLocal: () => void;
  onOnline: () => void;
  onRegras: () => void;
}

export function Inicio({ onSolo, onLocal, onOnline, onRegras }: Props) {
  return (
    <div className="tela">
      <div className="marca">
        <h1 className="marca__nome">BOZÓ</h1>
        <p className="marca__sub">O jogo de dados brasileiro</p>
      </div>

      <nav className="menu">
        <button type="button" className="botao botao--principal" onClick={onSolo}>
          Jogar sozinho
          <span className="botao__legenda">Você contra a CPU</span>
        </button>
        <button type="button" className="botao" onClick={onLocal}>
          Passa e joga
          <span className="botao__legenda">Até 4 pessoas no mesmo celular</span>
        </button>
        <button type="button" className="botao" onClick={onOnline}>
          Jogar online
          <span className="botao__legenda">Crie uma sala e chame a galera</span>
        </button>
      </nav>

      <div className="rodape-tela">
        <button type="button" className="botao botao--fantasma" onClick={onRegras}>
          Como se joga
        </button>
      </div>
    </div>
  );
}
