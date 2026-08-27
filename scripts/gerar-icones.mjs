// Gera os PNGs do PWA sem depender de biblioteca grafica:
// rasteriza o icone e escreve o PNG na mao (zlib + CRC32).
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SAIDA = fileURLToPath(new URL('../client/public/', import.meta.url));

const CORES = {
  fundo: [15, 36, 25],
  marfim: [247, 243, 232],
  ouro: [232, 181, 58],
  pinta: [15, 36, 25],
};

const crcTabela = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = crcTabela[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(tipo, dados) {
  const tamanho = Buffer.alloc(4);
  tamanho.writeUInt32BE(dados.length);
  const corpo = Buffer.concat([Buffer.from(tipo, 'ascii'), dados]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(corpo));
  return Buffer.concat([tamanho, corpo, crc]);
}

function png(largura, altura, rgb) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(largura, 0);
  ihdr.writeUInt32BE(altura, 4);
  ihdr[8] = 8; // bits por canal
  ihdr[9] = 2; // truecolor RGB
  const linhas = Buffer.alloc((largura * 3 + 1) * altura);
  for (let y = 0; y < altura; y += 1) {
    const inicio = y * (largura * 3 + 1);
    linhas[inicio] = 0; // filtro none
    rgb.copy(linhas, inicio + 1, y * largura * 3, (y + 1) * largura * 3);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(linhas, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Distancia assinada de um retangulo arredondado, para bordas suaves. */
function distanciaRetangulo(x, y, cx, cy, meioL, meioA, raio) {
  const dx = Math.abs(x - cx) - (meioL - raio);
  const dy = Math.abs(y - cy) - (meioA - raio);
  const fora = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  return fora + Math.min(Math.max(dx, dy), 0) - raio;
}

function mistura(destino, cor, alfa) {
  for (let i = 0; i < 3; i += 1) destino[i] = Math.round(destino[i] * (1 - alfa) + cor[i] * alfa);
}

/** Cobertura antialiasing: 1 dentro, 0 fora, suave na borda. */
function cobertura(distancia) {
  return Math.min(1, Math.max(0, 0.5 - distancia));
}

function desenhar(tamanho) {
  const buffer = Buffer.alloc(tamanho * tamanho * 3);
  const u = tamanho / 512; // desenho pensado em 512px
  const dados = [
    { cx: 196, cy: 214, meio: 100, raio: 40, cor: CORES.marfim, pintas: [[-44, -44], [0, 0], [44, 44]], r: 20 },
    { cx: 320, cy: 320, meio: 88, raio: 36, cor: CORES.ouro, pintas: [[-42, -42], [42, -42], [-42, 42], [42, 42]], r: 18 },
  ];

  for (let y = 0; y < tamanho; y += 1) {
    for (let x = 0; x < tamanho; x += 1) {
      const px = (x + 0.5) / u;
      const py = (y + 0.5) / u;
      const cor = [...CORES.fundo];

      for (const dado of dados) {
        const d = distanciaRetangulo(px, py, dado.cx, dado.cy, dado.meio, dado.meio, dado.raio);
        mistura(cor, dado.cor, cobertura(d));
        if (d < 0) {
          for (const [ox, oy] of dado.pintas) {
            const dp = Math.hypot(px - (dado.cx + ox), py - (dado.cy + oy)) - dado.r;
            mistura(cor, CORES.pinta, cobertura(dp));
          }
        }
      }

      const i = (y * tamanho + x) * 3;
      buffer[i] = cor[0];
      buffer[i + 1] = cor[1];
      buffer[i + 2] = cor[2];
    }
  }
  return png(tamanho, tamanho, buffer);
}

for (const tamanho of [192, 512]) {
  writeFileSync(`${SAIDA}icone-${tamanho}.png`, desenhar(tamanho));
  console.log(`icone-${tamanho}.png gerado`);
}
