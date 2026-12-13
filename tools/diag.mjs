import WebSocket from 'ws';
import fs from 'node:fs';

const BASE = 'http://127.0.0.1:9222';
const URL_ = process.env.URL || 'http://localhost:3000';
const fetchJson = async (p, opts) => (await fetch(BASE + p, opts)).json();
let page = (await fetchJson('/json/list')).find((t) => t.type === 'page') ||
  (await fetchJson('/json/new?about:blank', { method: 'PUT' }));

const ws = new WebSocket(page.webSocketDebuggerUrl, { perMessageDeflate: false, maxPayload: 512 * 1024 * 1024 });
await new Promise((res, rej) => { ws.once('open', res); ws.once('error', rej); });
let id = 0; const pending = new Map(); const listeners = new Map();
ws.on('message', (raw) => {
  const m = JSON.parse(raw.toString());
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result); }
  else if (m.method) for (const fn of listeners.get(m.method) || []) fn(m.params);
});
const send = (method, params = {}) => new Promise((resolve, reject) => { const mid = ++id; pending.set(mid, { resolve, reject }); ws.send(JSON.stringify({ id: mid, method, params })); });
const ev = async (expression, awaitPromise = false) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true, userGesture: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};

await send('Page.enable'); await send('Runtime.enable'); await send('Profiler.enable');
await send('Page.navigate', { url: URL_ });
await new Promise((r) => setTimeout(r, 12000));

// start match
console.log('START:', await ev(`(() => { const b=[...document.querySelectorAll('button')].find(x=>/jug|play|entrar|iniciar/i.test(x.textContent||'')); if(!b) return 'no'; b.click(); return 'ok'; })()`));
await new Promise((r) => setTimeout(r, 8000));

// instrument GL draw calls
await ev(`(() => {
  if (window.__glStats) return 'already';
  const st = { frame: 0, calls: 0, tris: 0, perFrame: [] };
  window.__glStats = st;
  const proto = (window.WebGL2RenderingContext || window.WebGLRenderingContext).prototype;
  const wrap = (name, countIdx, mode) => {
    const orig = proto[name];
    if (!orig) return;
    proto[name] = function (...a) { st.calls++; try { st.tris += (a[countIdx]|0) / 3; } catch {} return orig.apply(this, a); };
  };
  wrap('drawElements', 1);
  wrap('drawArrays', 2);
  wrap('drawElementsInstanced', 1);
  wrap('drawArraysInstanced', 2);
  let last = performance.now();
  const tick = () => {
    const now = performance.now();
    st.perFrame.push({ ms: +(now - last).toFixed(1), calls: st.calls, tris: Math.round(st.tris) });
    last = now; st.calls = 0; st.tris = 0;
    st.frame++;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return 'instrumented';
})()`);
await new Promise((r) => setTimeout(r, 6000));
const stats = await ev(`(() => { const s = window.__glStats; const f = s.perFrame.slice(-60); const avg = (k) => +(f.reduce((a,b)=>a+b[k],0)/f.length).toFixed(0); return { frames: f.length, avgCalls: avg('calls'), avgTris: avg('tris'), sample: f.slice(-8) }; })()`);
console.log('GL:', JSON.stringify(stats));

// CPU profile while playing
await send('Profiler.start');
await new Promise((r) => setTimeout(r, 6000));
const prof = await send('Profiler.stop');
fs.writeFileSync('tools/cpu.cpuprofile', JSON.stringify(prof.profile));
const byId = new Map(prof.profile.nodes.map((n) => [n.id, n]));
const self = new Map();
for (const n of prof.profile.nodes) self.set(n.id, 0);
const samples = prof.profile.samples || [];
const deltas = prof.profile.timeDeltas || [];
for (let i = 0; i < samples.length; i++) self.set(samples[i], (self.get(samples[i]) || 0) + (deltas[i] || 0));
const total = [...self.values()].reduce((a, b) => a + b, 0);
const top = [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 22)
  .map(([nid, us]) => {
    const n = byId.get(nid);
    const u = n.callFrame.url.split('/').pop().slice(0, 28);
    return `${((us / total) * 100).toFixed(1)}% ${n.callFrame.functionName || '(anon)'} @ ${u}:${n.callFrame.lineNumber}`;
  });
console.log('CPU total ms:', (total / 1000).toFixed(0));
console.log(top.join('\n'));
ws.close();
