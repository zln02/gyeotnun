// 로컬 검증 전용. dist를 시작할 때 한 번 읽고 요청 경로를 디스크나 프록시에 전달하지 않는다.
import { spawn } from 'node:child_process'
import { constants, closeSync, fstatSync, openSync, readFileSync, readdirSync, realpathSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const { values } = parseArgs({
  options: { port: { type: 'string', default: '4317' }, open: { type: 'boolean' } }
})
const port = Number(values.port)
if (!/^[1-9]\d{3,4}$/.test(values.port) || port < 1024 || port > 65535) {
  console.error('포트 번호는 1024~65535 범위의 정수로 지정하세요.')
  process.exit(1)
}
const host = '127.0.0.1'
const authority = host + ':' + port
const base = '/gyeotnun/'
const address = 'http://' + authority + base
const dist = fileURLToPath(new URL('../dist', import.meta.url))
const mime = {
  '.mjs':'text/javascript; charset=utf-8','.onnx':'application/octet-stream',
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.gz': 'application/gzip',
  '.mp4': 'video/mp4', '.vtt': 'text/vtt; charset=utf-8'
}

// 허용된 파일만 메모리에 보관한다. OCR의 .gz는 워커가 직접 풀므로 Content-Encoding을 붙이지 않는다.
const files = new Map()
let total = 0
function snapshot(dir, url) {
  if (realpathSync(dir) !== dir) throw new Error('linked directory')
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const name = entry.name
    if (!/^[\w-][\w.-]*$/.test(name) || entry.isSymbolicLink()) continue
    const path = join(dir, name)
    if (entry.isDirectory()) {
      if (dir !== dist || ['assets', 'licenses', 'ocr', 'media'].includes(name)) {
        snapshot(path, url + name + '/')
      }
      continue
    }
    const type = mime[extname(name)]
    if (!entry.isFile() || !type || name === 'sw.js') continue
    if (realpathSync(path) !== path) throw new Error('linked file')
    const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW)
    try {
      const info = fstatSync(fd)
      if (!info.isFile() || info.nlink !== 1) continue
      total += info.size
      if (total > 96 * 1024 * 1024) throw new Error('oversized build')
      files.set(url + name, { type, body: readFileSync(fd) })
    } finally {
      closeSync(fd)
    }
  }
}

try {
  snapshot(dist, base)
  // Vite의 일반 API 빌드는 루트 경로를 쓰며 정적 확인 화면(reader)을 포함하지 않는다.
  const html = files.get(base + 'index.html')?.body.toString()
  const entry = html?.match(/<script\b[^>]*\bsrc="(\/gyeotnun\/assets\/index-[\w-]+\.js)"/)?.[1]
  const main = files.get(entry)?.body.toString()
  const reader = main?.match(/\bassets\/reader-[\w-]+\.js\b/)?.[0]
  if (!reader || !files.get(base + reader)?.body.length) throw new Error('not a static build')
} catch {
  console.error('곁눈 정적 검증본을 확인하지 못했습니다. web 폴더에서 npm run build:local 후 다시 실행하세요.')
  process.exit(1)
}

const csp = [
  "default-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
  "script-src 'self' 'wasm-unsafe-eval'", "worker-src 'self'", "manifest-src 'self'", "connect-src 'self'",
  "style-src 'self' 'unsafe-inline'", "font-src 'self'", "img-src 'self' data: blob:", "media-src 'self'"
].join('; ')

const server = createServer((request, response) => {
  response.setHeader('Cache-Control', 'no-store')
  response.setHeader('Referrer-Policy', 'no-referrer')
  response.setHeader('X-Content-Type-Options', 'nosniff')
  response.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  response.setHeader('Content-Security-Policy', csp)
  if (request.headers.host !== authority) return response.writeHead(403).end()
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return response.writeHead(405, { Allow: 'GET, HEAD' }).end()
  }
  const path = request.url.split('?', 1)[0]
  if (path === '/' || path === '/gyeotnun') return response.writeHead(302, { Location: base }).end()
  const file = files.get(path === base ? base + 'index.html' : path)
  if (!file) return response.writeHead(404).end()
  response.writeHead(200, { 'Content-Type': file.type, 'Content-Length': file.body.length })
  response.end(request.method === 'HEAD' ? undefined : file.body)
})

server.on('error', error => {
  console.error(error.code === 'EADDRINUSE'
    ? '포트 ' + port + '이 이미 사용 중입니다. 기존 창에서 서버를 종료한 뒤 다시 실행하세요.'
    : '곁눈 로컬 서버를 시작하지 못했습니다. ' + error.code)
  process.exitCode = 1
})
server.listen({ host, port, exclusive: true }, () => {
  console.log('곁눈 검증본  ' + address + '\n종료하려면 이 창에서 Ctrl+C를 누르세요.')
  if (values.open && process.platform === 'darwin' && process.stdin.isTTY && process.stdout.isTTY) {
    const browser = spawn('/usr/bin/open', [address], { stdio: 'ignore' })
    browser.on('error', () => console.error('위 주소를 브라우저에서 직접 열어 주세요.'))
  }
})
