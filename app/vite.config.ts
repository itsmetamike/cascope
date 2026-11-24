// The SDK and the app use top-level await, so build for current engines.
export default {
  build: { target: 'esnext' },
  esbuild: { target: 'esnext' },
  optimizeDeps: { esbuildOptions: { target: 'esnext' } },
}
