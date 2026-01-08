import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    server: {
      port: 3000,
      host: '0.0.0.0',
      proxy: {
        // Route courier check/proxy to PHP endpoint
        '/api/courier/proxy': {
          target: 'http://localhost/testt/courier-proxy.php',
          changeOrigin: true,
          secure: false,
          rewrite: () => ''
        },
        '/api/courier/check': {
          target: 'http://localhost/testt/courier-proxy.php',
          changeOrigin: true,
          secure: false,
          rewrite: () => ''
        },
        // All other /api requests go to Node.js backend
        '/api': {
          target: 'http://localhost:3001',
          changeOrigin: true,
          secure: false,
        }
      }
    },
    plugins: [react()],
    define: {
      'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      }
    }
  };
});
