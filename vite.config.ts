import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'
import vue from '@vitejs/plugin-vue'

// The public site uses hashed, cacheable assets and lazy views.
// Standalone is a separate export of the same source for offline visual review.
export default defineConfig(({ mode }) => ({
  plugins: [vue(), ...(mode === "standalone" ? [] : [{ name: "install-game", transformIndexHtml: (html: string) => html.replace("</head>", '<link rel="manifest" href="./app.webmanifest"><link rel="apple-touch-icon" href="./icon-192.png"></head>') }])],
  base: './',
  define: { 'import.meta.env.VITE_GAME_VERSION': JSON.stringify(JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version) },
  build: mode === 'standalone'
    ? { outDir: '.standalone-dist', assetsInlineLimit: Number.MAX_SAFE_INTEGER, rollupOptions: { output: { inlineDynamicImports: true } } }
    : { assetsInlineLimit: 0, manifest: true },
}))
