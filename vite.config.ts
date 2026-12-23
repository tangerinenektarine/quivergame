import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The build is one self-contained HTML file, docs/index.html, which GitHub Pages serves.
// The empty public/.nojekyll is copied beside it.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: { outDir: 'docs', target: 'es2021', minify: false },
});
