import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const local = loadEnv(mode, process.cwd(), '');
  const port = Number(process.env.CLIENT_PORT || local.CLIENT_PORT || 5174);
  const proxy = { '/api': `http://127.0.0.1:${process.env.PORT || local.PORT || 5051}` };
  return {
    plugins: [react(), tailwindcss()],
    optimizeDeps: { include: ['axios', 'react-router-dom', 'lucide-react'] },
    build: { rollupOptions: { input: { app: 'index.html', privacy: 'privacy.html' } } },
    server: { port, proxy, strictPort: true, watch: { ignored: ['**/server/**', '**/tests/**', '**/docs/**', '**/test-results/**'] } },
    preview: { port, proxy, strictPort: true },
  };
});
