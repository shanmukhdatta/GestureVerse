import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 3000,
    host: true,
    headers: {
      // Required for SharedArrayBuffer / MediaPipe WASM SIMD
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    }
  },
  build: {
    target: 'esnext',
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
        }
      }
    }
  },
  // FIX: Exclude mediapipe from pre-bundling (it must load from CDN as dynamic import)
  optimizeDeps: {
    exclude: ['@mediapipe/tasks-vision'],
  },
  // FIX: Allow dynamic import from external CDN
  plugins: []
});
