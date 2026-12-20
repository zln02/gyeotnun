(function worker({ base, shell, ocr }) {
  const origin = self.location.origin;
  if (self.registration.scope !== origin + base || self.location.pathname !== base + "reader-sw.js") {
    throw new Error("Invalid reader scope");
  }
  const shellPrefix = "gyeotnun-reader-shell-";
  const ocrPrefix = "gyeotnun-reader-ocr-";
  const app = shellPrefix + shell.version;
  const models = ocrPrefix + ocr.version;
  const home = base + "index.html";
  function asset(path, integrity) {
    // Reject cross-origin redirects, HTML error documents and partial deployments.
    return new Request(origin + path, {
      integrity,
      credentials: "omit",
      redirect: "error",
      cache: "no-store",
      referrerPolicy: "no-referrer",
    });
  }

  self.addEventListener("install", (event) => {
    // Atomic install. Let the old worker finish serving its open windows before activation.
    event.waitUntil(
      caches
        .open(app)
        .then((cache) =>
          cache.addAll(Object.entries(shell.resources).map(([path, hash]) => asset(path, hash))),
        ),
    );
  });
  self.addEventListener("activate", (event) => {
    event.waitUntil(
      (async () => {
        const obsolete = (await caches.keys()).filter(
          (key) =>
            (key.startsWith(shellPrefix) && key !== app) ||
            (key.startsWith(ocrPrefix) && key !== models),
        );
        await Promise.all(obsolete.map((key) => caches.delete(key)));
        await self.clients.claim();
      })(),
    );
  });

  async function cached(path, group, name) {
    const cache = await caches.open(name).catch(() => null);
    const hit = cache && (await cache.match(origin + path).catch(() => null));
    if (hit) return hit;
    const response = await fetch(asset(path, group.resources[path]));
    if (cache && response.ok) await cache.put(origin + path, response.clone()).catch(() => {});
    return response;
  }

  async function navigate(request) {
    try {
      const live = await fetch(request);
      if (live.status < 500) return live;
    } catch {
      // The offline fallback always uses the canonical home, never the navigation URL.
    }
    return cached(home, shell, app);
  }

  self.addEventListener("fetch", (event) => {
    const request = event.request;
    if (request.method !== "GET" || request.headers.has("range") || request.headers.has("authorization"))
      return;
    const url = new URL(request.url);
    const path = url.pathname;
    if (url.origin !== origin || !path.startsWith(base) || url.searchParams.has("legacy")) return;
    if (request.mode === "navigate" && (path === base || path === home)) {
      event.respondWith(navigate(request));
      return;
    }
    if (url.search || url.hash) return;
    if (Object.hasOwn(shell.resources, path)) event.respondWith(cached(path, shell, app));
    else if (Object.hasOwn(ocr.resources, path)) event.respondWith(cached(path, ocr, models));
  });
})({
  "base": "/gyeotnun/",
  "shell": {
    "version": "c50e6b98d3279ec08cfd",
    "resources": {
      "/gyeotnun/index.html": "sha256-9Ocw+fcpXpTbwVxcrMDoAT+doWEIIgC4x8FBGhtKAYQ=",
      "/gyeotnun/reader.webmanifest": "sha256-B1w8+ZOz9sPUwH32vNzZnbmIIgtDlyp9zcPlgyI+sT8=",
      "/gyeotnun/reader-192.png": "sha256-GWZhjSx+iHoR8mD18XuXyKkTwYaMRDxevw6azbTz0bY=",
      "/gyeotnun/reader-512.png": "sha256-t8/os7fcr556gpmXbFLE4zsmDWwZA9ixd2P9J10pxnY=",
      "/gyeotnun/eyes.svg": "sha256-kYcXlz9YT4oZQ42xeaXrJNS+/EQOa2v+Lo1Yv30MGL4=",
      "/gyeotnun/guide.svg": "sha256-H/w5NxctBpTlTu2LdkFphR8ShlP3qTP5X9aldnAr6R8=",
      "/gyeotnun/assets/index-Dcq2rPKP.js": "sha256-Vh14FStx9RQ3ZkxD4e1rYNF9x5xFPqaW479lEewTpYE=",
      "/gyeotnun/assets/client-Bh-W1TDz.js": "sha256-SuR+aQ5TxldvWWR2JIJ9q+KED0pm0F21u3jpIR5qD7o=",
      "/gyeotnun/assets/reader-D9SdGDVn.js": "sha256-QLCGDo0PoGmk/wRbI9uZo5aT2izw6X8NfoJ5bpqyBuI=",
      "/gyeotnun/assets/reader-DxkVPyhv.css": "sha256-gh2urbGI7xJXO3VWFQaapEs150JqNmfiCpJqVzOq/Uk=",
      "/gyeotnun/assets/photo-CLs_zmMX.js": "sha256-8whdW1g5DonqUTTlpwAtd4BtJANvJSyxZZxCP1NMsGA=",
      "/gyeotnun/assets/PretendardVariable-CJuje-Rk.woff2": "sha256-lZnxL9QvwLzhzVC0egwCLhCNeqZN0NG7DtRPMoLZALQ="
    }
  },
  "ocr": {
    "version": "088e0fe485fdc0084e2a",
    "resources": {
      "/gyeotnun/ocr/korean-worker.mjs": "sha256-t+tzomMU4qSdS8lteA3PYqFLJWO1vWYgjQYj3gsxSsQ=",
      "/gyeotnun/ocr/lines.mjs": "sha256-3maYwk/ty//mxrwtsxkmzuK757qcoDKGdxj0BYAM6Uo=",
      "/gyeotnun/ocr/ort.wasm.min.mjs": "sha256-aXUXIPYR430c4vo8brqoD5SQFHUmNsX4iHpj1A/q3Mc=",
      "/gyeotnun/ocr/ort-wasm-simd-threaded.mjs": "sha256-kKVX0VwCusRQTZW2f0MdhZRjXtKgpip/LNg9CQ/5HT4=",
      "/gyeotnun/ocr/ort-wasm-simd-threaded.wasm": "sha256-ReruJ3Ya2IN0Ko1Lj84VONYM5DtRrfFyb6/MxZuMGhU=",
      "/gyeotnun/ocr/korean-v5.txt": "sha256-qIBxxowBcHSJuqeevgQFt761zKIp9PyUzD75kjKIAtc=",
      "/gyeotnun/ocr/korean-v5.onnx": "sha256-Mi8UAVTIIPy4PD0kz+QsnscN0aGDQWMwanM4E25PHqo=",
      "/gyeotnun/ocr/worker.min.js": "sha256-V2t99+M5PhN+UYSTV8mttT/nrBu2m/oGzz1hUg8YLG0=",
      "/gyeotnun/ocr/kor.traineddata.gz": "sha256-eMISdqsUybtzTYO+EFXZ/lRppOfpd8Ua04W+VzfmESY=",
      "/gyeotnun/ocr/eng.traineddata.gz": "sha256-RbTLNGckrBd08cNvQvGCuIe82yjr5j5v/5CsQfP8/5E=",
      "/gyeotnun/ocr/tesseract-core-lstm.wasm.js": "sha256-7vX4svjiDhUGgLIK2uxKYLq6/uOtvoqUWDyB/uRuhoA=",
      "/gyeotnun/ocr/tesseract-core-simd-lstm.wasm.js": "sha256-xYtGpMeWwLivzPd1kdW4dbaJa0XUArvOjKpvU2JEezg=",
      "/gyeotnun/ocr/tesseract-core-relaxedsimd-lstm.wasm.js": "sha256-hhpTbPnvjmPLZE1XurOcOI8399a29gAkt0HF9rOaWbM="
    }
  }
})
