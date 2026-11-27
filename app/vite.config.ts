// The SDK and the app use top-level await, so build for current engines.
// Relative base so the packaged .ehpk loads assets cleanly from any WebView path.
export default {
  base: './',
  build: { target: 'esnext' },
  esbuild: { target: 'esnext' },
  optimizeDeps: { esbuildOptions: { target: 'esnext' } },
}
