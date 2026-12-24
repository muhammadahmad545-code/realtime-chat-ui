import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * Tells the browser to run only this site's own scripts and to talk only to the chat
 * server. If someone ever finds a way to put code into a page, it cannot run or send
 * the sign-in token anywhere. Left out while developing, where Vite needs more freedom.
 */
function contentSecurityPolicy(apiUrl: string): Plugin {
  const api = new URL(apiUrl).origin;
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' blob: data: ${api}`,
    `media-src blob: ${api}`,
    `connect-src 'self' ${api} ${api.replace(/^http/, 'ws')}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
  ].join('; ');
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
        injectTo: 'head-prepend',
      },
    ],
  };
}

export default defineConfig(({ command, mode }) => {
  const { VITE_API_URL } = loadEnv(mode, process.cwd());
  if (command === 'build' && !VITE_API_URL) {
    // The finished site would look for the server on the computer of each visitor.
    throw new Error(
      'Set VITE_API_URL to the address of the chat server, for example VITE_API_URL=https://chat-api.example.com npm run build',
    );
  }
  return {
    plugins: [
      react(),
      tailwindcss(),
      contentSecurityPolicy(VITE_API_URL || 'http://localhost:3000'),
    ],
    // The API allows this address by default.
    server: { port: 3001 },
    preview: { port: 3001 },
    test: { include: ['src/**/*.test.ts'] },
  };
});
