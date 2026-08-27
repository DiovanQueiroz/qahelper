// Sobe o servidor de partidas e o cliente juntos, com um Ctrl+C so.
import { spawn } from 'node:child_process';

const processos = [
  { nome: 'servidor', cmd: 'npm', args: ['run', 'dev', '--workspace=server'] },
  { nome: 'cliente', cmd: 'npm', args: ['run', 'dev', '--workspace=client'] },
].map(({ nome, cmd, args }) => {
  const filho = spawn(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' });
  filho.on('exit', (codigo) => {
    console.log(`[${nome}] encerrou (${codigo})`);
    encerrar();
  });
  return filho;
});

let encerrando = false;
function encerrar() {
  if (encerrando) return;
  encerrando = true;
  for (const filho of processos) filho.kill('SIGTERM');
}

process.on('SIGINT', encerrar);
process.on('SIGTERM', encerrar);
