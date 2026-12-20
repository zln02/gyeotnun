// Unit tests for the adapter only. Browser decoding and OCR quality are tested separately.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readPhoto } from './photo.js'

const sample = (width = 1800, height = 3800) => {
  const header = new Uint8Array(24)
  header.set([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82])
  const view = new DataView(header.buffer)
  view.setUint32(16, width)
  view.setUint32(20, height)
  return new Blob([header], { type: 'image/png' })
}

function browser(t, { stall, failure, result = '  시험 문자\n' } = {}) {
  const previous = new Map()
  const override = (name, value) => {
    previous.set(name, Object.getOwnPropertyDescriptor(globalThis, name))
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
  }
  t.after(() => {
    for (const [name, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor)
      else delete globalThis[name]
    }
  })
  const events = { jobs: [], terminated: 0, decoded: 0, closed: 0 }
  override('location', { origin: 'https://test.invalid' })
  override('createImageBitmap', async () => {
    events.decoded++
    return { width: 1800, height: 3800, close() { events.closed++ } }
  })
  override('document', { createElement: () => ({
    getContext: () => ({ fillRect() {}, drawImage() {} }),
    toBlob(callback) {
      events.size = [this.width, this.height]
      callback(new Blob([new Uint8Array([7,8,9])]))
    }
  }) })
  override('Worker', class {
    constructor(url) { events.url = url }
    terminate() { events.terminated++ }
    postMessage(job) {
      events.jobs.push(job)
      const send = (status, data) => this.onmessage?.({ data: { jobId: job.jobId, status, data } })
      queueMicrotask(() => {
        send('progress', { progress: 0.5 })
        send('progress', { progress: 0 })
        if (job.action === stall) return
        if (job.action === failure) send('reject', 'DO_NOT_EXPOSE_INTERNAL_ERROR')
        else send('resolve', { text: result })
      })
    }
  })
  return events
}

test('wrong file, malformed header, over 8 MiB and excessive dimensions never start decoding or OCR', async t => {
  const events = browser(t)
  for (const input of [null, 'https://test.invalid/', new Blob(['not an image']),
    new Blob([new Uint8Array(50)], { type: 'image/png' }),
    new Blob([new Uint8Array(8 * 1024 * 1024 + 1)], { type: 'image/jpeg' }),
    sample(5000, 5000), sample(12001, 120), sample(5, 0)]) {
    await assert.rejects(readPhoto(input), /사진|해상도|8MB/)
  }
  assert.equal(events.decoded, 0)
  assert.equal(events.url, undefined)
})

test('same-origin only, no cache, resized pixels, text-only output and monotone progress', async t => {
  const events = browser(t)
  const progress = []
  const text = await readPhoto(sample(), { onProgress: n => progress.push(n) })
  assert.equal(text, '시험 문자')
  assert.equal(events.url, 'https://test.invalid/ocr/worker.min.js')
  assert.deepEqual(events.jobs.map(j => j.action), ['load','loadLanguage','initialize','recognize'])
  const [core, lang, init, recognition] = events.jobs.map(j => j.payload)
  assert.equal(core.options.corePath, 'https://test.invalid/ocr')
  assert.equal(lang.options.langPath, core.options.corePath)
  assert.equal(lang.options.cacheMethod, 'none')
  assert.equal(init.langs, 'kor+eng')
  assert.equal(init.oem, 1)
  assert.deepEqual(recognition.image, new Uint8Array([7,8,9]))
  assert.deepEqual(recognition.output, { text: true })
  assert.equal(Math.max(...events.size), 2600)
  assert.equal(events.closed, 1)
  assert.equal(events.terminated, 1)
  assert.deepEqual(progress, [...new Set(progress)].sort((a,b) => a-b))
  assert.equal(progress[0], 0)
  assert.equal(progress.at(-1), 1)
})

test('pre-abort and cancellation from the initial progress callback do not start a worker', async t => {
  const events = browser(t)
  const controller = new AbortController()
  await assert.rejects(readPhoto(sample(), {
    signal: controller.signal, onProgress: () => controller.abort()
  }), { name:'AbortError' })
  await assert.rejects(readPhoto(sample(), { signal:controller.signal }), { name:'AbortError' })
  assert.equal(events.decoded, 0)
  assert.equal(events.url, undefined)
})

for (const [stall, threshold] of [['load', 0.1], ['loadLanguage', 0.21], ['recognize', 0.47]]) {
  test('abort during ' + stall + ' terminates even if worker never replies', { timeout: 1000 }, async t => {
    const events = browser(t, { stall })
    const controller = new AbortController()
    await assert.rejects(readPhoto(sample(), {
      signal:controller.signal,
      onProgress(value) { if (value > threshold) controller.abort() },
    }), { name:'AbortError' })
    assert.equal(events.jobs.at(-1).action, stall)
    assert.equal(events.terminated, 1)
    assert.equal(events.closed, 1)
  })
}

test('setup errors have a Korean explanation and cannot expose raw worker errors', async t => {
  const events = browser(t, { failure: 'loadLanguage' })
  await assert.rejects(readPhoto(sample()), e => e.message.includes('준비') && !e.message.includes('INTERNAL'))
  assert.equal(events.terminated, 1)
})

test('an empty OCR result is not presented as success', async t => {
  const events = browser(t, { result: '   ' })
  await assert.rejects(readPhoto(sample()), /글자를 읽지/)
  assert.equal(events.terminated, 1)
})
