import WebSocket from 'ws';
import fs from 'node:fs';

const BASE = process.env.CDP || 'http://127.0.0.1:9222';
const URL_ = process.env.URL || 'http://localhost:3000';

const fetchJson = async (p, opts) => (await fetch(BASE + p, opts)).json();

// reuse an existing page target or create one
let targets = await fetchJson('/json/list');
let page = targets.find((t) => t.type === 'page');
if (!page) {
  page = await fetchJson('/json/new?about:blank', { method: 'PUT' });
}

const ws = new WebSocket(page.webSocketDebuggerUrl, { perMessageDeflate: false, maxPayload: 512 * 1024 * 1024 });
await new Promise((res, rej) => {
  ws.once('open', res);
  ws.once('error', rej);
});

let id = 0;
const pending = new Map();
const listeners = new Map();
ws.on('message', (raw) => {
  const msg = JSON.parse(raw.toString());
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
  } else if (msg.method) {
    for (const fn of listeners.get(msg.method) || []) fn(msg.params);
  }
});

const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const mid = ++id;
    pending.set(mid, { resolve, reject });
    ws.send(JSON.stringify({ id: mid, method, params }));
  });

const logs = [];
listeners.set('Runtime.consoleAPICalled', [
  (p) => {
    if (p.type === 'error' || p.type === 'warning')
      logs.push(`[${p.type}] ${p.args.map((a) => a.value ?? a.description ?? a.type).join(' ')}`);
  },
]);
listeners.set('Runtime.exceptionThrown', [(p) => logs.push(`[exception] ${p.exceptionDetails?.text} ${p.exceptionDetails?.exception?.description ?? ''}`)]);

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });

const evaluate = async (expression, awaitPromise = false) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true, userGesture: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};

const loaded = new Promise((res) => listeners.set('Page.loadEventFired', [res]));
await send('Page.navigate', { url: URL_ });
await Promise.race([loaded, new Promise((r) => setTimeout(r, 30000))]);

const gpu = await evaluate(`(() => {
  const c = document.createElement('canvas');
  const gl = c.getContext('webgl2') || c.getContext('webgl');
  const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
  return {
    renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : (gl ? gl.getParameter(gl.RENDERER) : 'no-webgl'),
    dpr: window.devicePixelRatio,
    inner: innerWidth + 'x' + innerHeight,
  };
})()`);
console.log('GPU:', JSON.stringify(gpu));

const started = await evaluate(`(() => {
  const b = [...document.querySelectorAll('button')].find(x => /jug|play|entrar|iniciar|empezar/i.test(x.textContent || ''));
  if (!b) return 'no-button';
  b.click();
  return 'clicked: ' + b.textContent.trim().slice(0, 40);
})()`);
console.log('START:', started);

await new Promise((r) => setTimeout(r, Number(process.env.WAIT || 10000)));

const measure = () =>
  evaluate(
    `new Promise((resolve) => {
      const frames = []; let last = performance.now();
      const tick = (t) => {
        frames.push(t - last); last = t;
        if (frames.length < 360) requestAnimationFrame(tick);
        else {
          const d = frames.slice(5).sort((a,b) => a-b);
          const avg = d.reduce((a,b)=>a+b,0)/d.length;
          resolve({
            avgFps: +(1000/avg).toFixed(1),
            avgMs: +avg.toFixed(2),
            p50: +d[Math.floor(d.length*0.5)].toFixed(2),
            p95: +d[Math.floor(d.length*0.95)].toFixed(2),
            worst: +d[d.length-1].toFixed(2),
            canvases: [...document.querySelectorAll('canvas')].map(c => c.width + 'x' + c.height),
            dpr: devicePixelRatio,
          });
        }
      };
      requestAnimationFrame(tick);
    })`,
    true,
  );

console.log('LOADED IDLE:', JSON.stringify(await measure()));

await evaluate(`(() => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w', bubbles: true }));
  document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w', bubbles: true }));
  return true;
})()`);
await new Promise((r) => setTimeout(r, 2500));
console.log('MOVING:', JSON.stringify(await measure()));

const shot = await send('Page.captureScreenshot', { format: 'png' });
fs.writeFileSync('tools/perf-shot.png', Buffer.from(shot.data, 'base64'));
console.log('LOGS:', logs.length ? logs.slice(0, 15).join(' | ') : 'none');

ws.close();
