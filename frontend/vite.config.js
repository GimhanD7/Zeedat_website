import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// The PHP API during development (see docs/api.md). Production serves both from one origin.
const API = 'http://127.0.0.1:8000';
const proxy = { '/api': API, '/media': API };

export default defineConfig(({ mode }) => {
  const { VITE_DATA_SOURCE: source = 'api' } = { ...loadEnv(mode, process.cwd(), 'VITE_'), ...process.env };
  if (!['api', 'sample'].includes(source)) throw new Error(`VITE_DATA_SOURCE must be "api" or "sample", not "${source}".`);
  return {
    plugins: [react(), tailwindcss()],
    define: { __SAMPLE_DATA__: JSON.stringify(source === 'sample') },
    build: {
      rollupOptions: {
        // Sample records have no side effects, so an API build leaves them out completely.
        treeshake: { moduleSideEffects: id => !/[\\/]src[\\/]mocks[\\/]/.test(id) },
      },
    },
    server: { port: 5173, strictPort: true, proxy },
    preview: { proxy },
  };
});
