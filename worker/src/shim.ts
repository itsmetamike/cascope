// The browser build of @ton/crypto-primitives reaches for window.crypto. Workers have WebCrypto
// on globalThis and no window, so alias it. Must be the first import of the entry module.
;(globalThis as { window?: unknown }).window ??= globalThis
export {}
