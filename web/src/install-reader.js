// Only the built GitHub Pages reader owns this manifest and service worker.
export function installReader() {
  const base = '/gyeotnun/'
  if (!import.meta.env.PROD || import.meta.env.VITE_STATIC_DEMO !== '1' ||
      import.meta.env.BASE_URL !== base || !window.isSecureContext ||
      ![base, base + 'index.html'].includes(location.pathname) ||
      new URLSearchParams(location.search).has('legacy')) return

  const icon = document.querySelector('link[rel="apple-touch-icon"]')
  if (icon) icon.href = base + 'reader-192.png'
  if (!document.querySelector('link[rel="manifest"]')) {
    const manifest = document.createElement('link')
    manifest.rel = 'manifest'
    manifest.href = base + 'reader.webmanifest'
    document.head.appendChild(manifest)
  }
  if ('serviceWorker' in navigator) {
    // Storage may be disabled. Keep the online experience usable in that case.
    return navigator.serviceWorker.register(base + 'reader-sw.js', {
      scope: base, updateViaCache: 'none'
    }).catch(() => undefined)
  }
}
