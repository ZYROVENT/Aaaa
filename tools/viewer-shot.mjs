import WebSocket from 'ws';
import fs from 'node:fs';

const BASE = 'http://127.0.0.1:9222';
const TARGET = process.env.URL || 'http://localhost:3001/viewer.html';

const target = await (await fetch(`${BASE}/json/new?${encodeURIComponent(TARGET)}`, { method: 'PUT' })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl, { perMessageDeflate: false, maxPayload: 512 * 1024 * 1024 });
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

const logs = [];
listeners.set('Runtime.consoleAPICalled', [(p) => { if (p.type === 'error' || p.type === 'warning') logs.push(`[${p.type}] ${p.args.map((a) => a.value ?? a.description).join(' ')}`); }]);
listeners.set('Runtime.exceptionThrown', [(p) => logs.push(`[exception] ${p.exceptionDetails?.text} ${p.exceptionDetails?.exception?.description ?? ''}`)]);

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: TARGET });
await new Promise((r) => setTimeout(r, 16000));

console.log('STATS:', await ev(`(() => { const s = document.querySelector('span'); return s ? s.textContent : 'no-stat'; })()`));
console.log('CANVAS:', await ev(`(() => { const c = document.querySelector('canvas'); return c ? c.width + 'x' + c.height : 'none'; })()`));

const shot = await send('Page.captureScreenshot', { format: 'png' });
fs.writeFileSync('tools/viewer-shot.png', Buffer.from(shot.data, 'base64'));
console.log('LOGS:', logs.length ? logs.slice(0, 10).join(' | ') : 'none');
ws.close();
