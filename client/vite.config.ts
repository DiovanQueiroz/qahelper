import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const SERVIDOR = process.env.BOZO_SERVER ?? 'http://localhost:8787';

export default defineConfig({
  plugins: [react()],
  server: {
    host: true, // acessivel pelo celular na mesma rede
    port: 5173,
    proxy: {
      '/ws': { target: SERVIDOR, ws: true },
      '/saude': { target: SERVIDOR },
    },
  },
  build: {
    target: 'es2020',
    sourcemap: true,
  },
});
