import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The API allows this address by default.
  server: { port: 3001 },
  preview: { port: 3001 },
  test: { include: ['src/**/*.test.ts'] },
});
