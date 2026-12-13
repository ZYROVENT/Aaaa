import WebSocket from 'ws';

const BASE = 'http://127.0.0.1:9222';
const fetchJson = async (p, opts) => (await fetch(BASE + p, opts)).json();
const page = (await fetchJson('/json/list')).find((t) => t.type === 'page');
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
await send('Page.enable'); await send('Runtime.enable');
await send('Page.navigate', { url: 'http://localhost:3000' });
await new Promise((r) => setTimeout(r, 14000));
console.log('START:', await ev(`(() => { const b=[...document.querySelectorAll('button')].find(x=>/jug|play|entrar|iniciar/i.test(x.textContent||'')); if(!b) return 'no'; b.click(); return 'ok'; })()`));
await new Promise((r) => setTimeout(r, 8000));

const report = await ev(`(() => {
  const g = window.__jrGame; if (!g) return 'no game';
  const scene = g.scene;
  const groups = new Map(); const byTop = new Map(); let meshes = 0, inst = 0, total = 0;
  const rootOf = (o) => { let p = o; while (p.parent && p.parent !== scene) p = p.parent; return p; };
  scene.traverse((o) => {
    total++;
    if (o.isInstancedMesh) inst++;
    if (!o.isMesh) return;
    meshes++;
    const key = o.material?.uuid || 'multi';
    groups.set(key, (groups.get(key) || 0) + 1);
    const r = rootOf(o);
    const name = r.name || r.type;
    byTop.set(name, (byTop.get(name) || 0) + 1);
  });
  const matCounts = [...groups.values()].sort((a,b)=>b-a);
  const topObjs = [...byTop.entries()].sort((a,b)=>b[1]-a[1]).slice(0, 18);
  return {
    totalObjects: total, meshes, instanced: inst, uniqueMaterials: groups.size,
    meshesPerMaterial: matCounts.slice(0, 12),
    topGroups: topObjs,
  };
})()`);
console.log(JSON.stringify(report, null, 1));

// Shadow toggle test
const noShadow = await ev(`(() => {
  const g = window.__jrGame; const r = g.renderer;
  r.shadowMap.enabled = false;
  return 'off';
})()`);
await new Promise((r) => setTimeout(r, 3000));
console.log('SHADOW OFF:', JSON.stringify(await ev(`new Promise(res => { const f=[]; let l=performance.now(); const t=(n)=>{f.push(n-l); l=n; if(f.length<180) requestAnimationFrame(t); else { const d=f.slice(4).sort((a,b)=>a-b); const a=d.reduce((x,y)=>x+y,0)/d.length; res({avgFps:+(1000/a).toFixed(1), avgMs:+a.toFixed(1), p95:+d[Math.floor(d.length*.95)].toFixed(1)}); }}; requestAnimationFrame(t); })`, true)));

ws.close();
