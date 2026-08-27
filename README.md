# Bozó

O jogo de dados brasileiro, feito **mobile first**: dá para jogar sozinho contra a CPU,
passando o celular de mão em mão, ou online com a galera usando um código de sala.

É um PWA — abre no navegador do celular e pode ser instalado na tela de início.

## Modos de jogo

| Modo | Como funciona |
| --- | --- |
| **Jogar sozinho** | Você contra a CPU, em três níveis (fácil, médio, difícil). |
| **Passa e joga** | Até 4 pessoas no mesmo aparelho, com tela de "passe o celular" entre as vezes. |
| **Jogar online** | Sala com código de 4 letras, até 4 jogadores, com bots opcionais. Reconecta sozinho se a página cair. |

## Regras usadas

- 5 dados, 3 lançamentos por rodada (o primeiro e mais dois relançamentos).
- 10 rodadas: toda rodada termina marcando uma linha da cartela, mesmo que valha zero.
- Ordem livre — você escolhe qual linha marcar.

| Linha | Pontos |
| --- | --- |
| Um … Seis | soma dos dados daquela face |
| Full (trinca + par) | 15 |
| Sequência (1-2-3-4-5 ou 2-3-4-5-6) | 20 |
| Quadra (4 iguais) | 30 |
| Quina (5 iguais) | 40 |
| **Bônus** | +35 se a soma das linhas de números chegar a 35 |

Uma quina também fecha Full e Quadra. Os valores ficam todos em `shared/src/rules.ts`:
mude ali se a sua mesa joga com outra tabela.

## Como rodar

```bash
npm install
npm run dev:all      # servidor (8787) + cliente (5173) juntos
```

Abra `http://localhost:5173`. O Vite escuta em toda a rede, então dá para abrir no
celular pelo IP da máquina — que é a melhor forma de testar o layout.

Outros comandos:

```bash
npm run dev          # só o cliente
npm run dev:server   # só o servidor de partidas
npm test             # testes das regras, do fluxo da partida e do bot
npm run typecheck    # TypeScript em todos os pacotes
npm run build        # build de produção do cliente em client/dist
npm start            # servidor servindo o build + WebSocket (produção)
```

Em produção um processo só resolve: `npm run build && npm start` sobe o servidor na
porta `PORT` (padrão 8787) servindo o app e o WebSocket em `/ws`.

## Estrutura

```
shared/   regras do Bozó, máquina de estados da partida, bot e protocolo (TS puro, testado)
server/   salas online por WebSocket, autoritativas, com bots e reconexão
client/   PWA em React + Vite, mobile first
scripts/  utilitários (gerador dos ícones do PWA, runner de dev)
```

O pacote `shared` é a única fonte de verdade das regras: cliente e servidor importam
as mesmas funções, então uma partida local e uma online pontuam exatamente igual.

### Como o bot joga

O bot avalia as 32 combinações de dados que dá para guardar e simula os
relançamentos restantes (Monte Carlo), escolhendo a que rende mais em média. Na hora
de marcar, desconta o "custo de oportunidade" de cada linha — por isso ele prefere
queimar a Quina a torrar o Seis numa mão fraca. O nível muda o número de simulações e
quanto ruído entra na decisão (`shared/src/ai.ts`).

### Online

O servidor é autoritativo: os dados são sorteados lá, com `crypto.randomInt`, e o
cliente só manda intenções (`lançar`, `travar`, `marcar`). Cada aparelho guarda um
`playerId` no `localStorage` e a sala no `sessionStorage`, então recarregar a página
no meio da partida volta para o jogo com a cartela intacta. Quem cai continua na mesa;
se demorar 20 s na vez, o servidor joga a melhor linha por ele para a partida não travar.

## Instalar como app

Abra no Chrome/Safari do celular e use "Adicionar à tela de início". O service worker
guarda o app shell, então os modos solo e passa-e-joga funcionam sem internet.
Para publicar nas lojas, dá para embrulhar o mesmo build com Capacitor.
