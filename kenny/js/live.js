export function connect({ url, onMessage, onStatus }) {
  let ws, tries = 0, timer, stopped = false, open = false;
  const giveUp = setTimeout(() => { if (!open) onStatus(false); }, 6000);
  const token = () => { try { return localStorage.getItem('kenny-visitor') || ''; } catch { return ''; } };
  const dial = () => {
    clearTimeout(timer);
    if (stopped || document.hidden || (ws && ws.readyState < 2)) return;
    ws = new WebSocket(url);
    const slow = setTimeout(() => ws.close(), 8000);
    ws.onopen = () => ws.send(JSON.stringify({ type: 'hello', token: token() }));
    ws.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.type === 'hello') { clearTimeout(slow); clearTimeout(giveUp); open = true; tries = 0; try { localStorage.setItem('kenny-visitor', m.token); } catch {} onStatus(true); }
      onMessage(m);
    };
    ws.onclose = () => {
      clearTimeout(slow);
      if (open) { open = false; onStatus(false); }
      timer = setTimeout(dial, Math.min(15000 + 1500 * Math.min(tries, 30), 2000 * 1.7 ** tries++) * (.8 + Math.random() * .4));
    };
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !open) { tries = 0; dial(); } });
  dial();
  return { send: m => open && ws.readyState === 1 ? (ws.send(JSON.stringify(m)), true) : false, get online() { return open; }, stop() { stopped = true; ws?.close(); } };
}
