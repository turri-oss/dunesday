import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Relative paths, so the build works under any sub-path such as /dunesday/ on GitHub Pages.
  base: './',
  plugins: [react()],
});
