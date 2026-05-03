import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const tunnelHost = process.env.CLOUDFLARE_TUNNEL_HOST;

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    allowedHosts: tunnelHost ? [tunnelHost] : [],
    proxy: {
      '/api': 'http://localhost:8787',
    },
  },
});
