import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base so the same build works on GitHub Pages sub-path (/CBT/)
// and in local dev (root).
export default defineConfig({
  plugins: [react()],
  base: './',
});
