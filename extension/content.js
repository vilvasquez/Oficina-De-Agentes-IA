(() => {
  const API = 'http://localhost:4520';
  const MOODS = ['Serio', 'Amigable', 'Romántico', 'Coqueto', 'Travieso'];
  const RAM_LIMIT_MB = 350;

  let enabled = false;
  let profileId = 'nasly';
  let moodIdx = 0;
  let lastMoodAt = 0;
  let lastHeartbeatAt = 0;
  let lastMingleAt = 0;
  let busy = false;
  const seenMsgs = new Set();

  // Consola tipo burbuja, legible y redimensionable
  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;bottom:14px;left:14px;z-index:999999;width:390px;min-width:320px;min-height:240px;resize:both;background:#0f172a;color:#f1f5f9;font:12px/1.4 system-ui,sans-serif;border-radius:16px;border:1px solid #334155;box-shadow:0 12px 32px rgba(0,0,0,.5);overflow:hidden;display:flex;flex-direction:column;';
  panel.innerHTML = `
    <div id="av-head" style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;background:#1e293b;cursor:pointer;user-select:none;">
      <span id="av-status" style="font-weight:600;font-size:12px;"><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:#ef4444;margin-right:7px;"></span>NASLY · PAUSADA</span>
      <span id="av-ram" style="color:#94a3b8;font-size:11px;">0 MB</span>
    </div>
    <div id="av-body" style="padding:10px;display:flex;flex-direction:column;flex:1;gap:8px;">
      <div style="display:flex;flex-wrap:wrap;gap:6px;">
        <button data-act="ping" style="flex:1;padding:6px 8px;background:#334155;color:#fff;border:0;border-radius:8px;cursor:pointer;font-size:11px;font-weight:600;">Ping API</button>
        <button data-act="heartbeat" style="flex:1;padding:6px 8px;background:#334155;color:#fff;border:0;border-radius:8px;cursor:pointer;font-size:11px;font-weight:600;">Latido</button>
        <button data-act="mood" style="flex:1;padding:6px 8px;background:#334155;color:#fff;border:0;border-radius:8px;cursor:pointer;font-size:11px;font-weight:600;">Mood</button>
        <button data-act="chat" style="flex:1;padding:6px 8px;background:#059669;color:#fff;border:0;border-radius:8px;cursor:pointer;font-size:11px;font-weight:600;">Chat</button>
        <button data-act="mingle" style="flex:1;padding:6px 8px;background:#334155;color:#fff;border:0;border-radius:8px;cursor:pointer;font-size:11px;font-weight:600;">Mingle</button>
      </div>
      <div id="av-logs" style="flex:1;min-height:140px;overflow-y:auto;background:#020617;padding:8px 10px;border-radius:10px;font:11px/1.45 Consolas,monospace;color:#cbd5e1;"></div>
    </div>`;
  document.body.appendChild(panel);

  const statusEl = panel.querySelector('#av-status');
  const ramEl = panel.querySelector('#av-ram');
  const logsEl = panel.querySelector('#av-logs');
  const bodyEl = panel.querySelector('#av-body');
  function speakEs(text) {
    try {
      if (!window.speechSynthesis) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'es-CO';
      u.rate = 1.02;
      window.speechSynthesis.speak(u);
    } catch {}
  }

  panel.querySelector('#av-head').onclick = () => {
    const collapsed = bodyEl.style.display === 'none';
    bodyEl.style.display = collapsed ? 'flex' : 'none';
    panel.style.width = collapsed ? '390px' : '210px';
    panel.style.minHeight = collapsed ? '240px' : 'auto';
    speakEs(`Hola, soy ${profileId}, operadora de Agencia Vásquez. Estoy ${enabled ? 'en línea' : 'pausada'} gestionando chats y fidelización en dating punto com para maximizar iteraciones.`);
  };

  function log(msg) {
    const t = new Date().toLocaleTimeString('es-CO', { hour12: false });
    const line = document.createElement('div');
    line.textContent = `[${t}] ${msg}`;
    logsEl.appendChild(line);
    while (logsEl.children.length > 35) logsEl.removeChild(logsEl.firstChild);
    logsEl.scrollTop = logsEl.scrollHeight;
  }

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

  function checkMemory() {
    if (!performance || !performance.memory) return { ok: true, mb: 0 };
    const mb = Math.round(performance.memory.usedJSHeapSize / 1048576);
    try { if (chrome?.runtime?.id) chrome.storage.local.set({ lastRamMb: mb }); } catch {}
    ramEl.textContent = `${mb} MB`;
    return { ok: mb < RAM_LIMIT_MB, mb };
  }

  function updateHeader(mb = 0) {
    statusEl.innerHTML = `<span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${enabled ? '#10b981' : '#ef4444'};margin-right:7px;"></span>${profileId.toUpperCase()} · ${enabled ? 'ONLINE' : 'PAUSADA'}`;
    if (mb) ramEl.textContent = `${mb} MB`;
  }

  function rememberMsg(key) {
    seenMsgs.add(key);
    if (seenMsgs.size > 100) seenMsgs.delete(seenMsgs.values().next().value);
  }

  async function reportActivity(lastAction) {
    fetch(`${API}/api/dating/context`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profileId, status: enabled ? 'online' : 'offline', lastAction })
    }).catch(() => {});
  }

  // Cursor visual humano para ver cada movimiento en pantalla
  const cursor = document.createElement('div');
  cursor.style.cssText = 'position:fixed;top:0;left:0;width:14px;height:14px;border-radius:50%;background:rgba(16,185,129,0.85);border:2px solid #fff;box-shadow:0 0 8px rgba(0,0,0,.5);pointer-events:none;z-index:9999999;transform:translate(-50%,-50%);transition:left 0.85s cubic-bezier(.22,1,.36,1),top 0.85s cubic-bezier(.22,1,.36,1);display:none;';
  document.body.appendChild(cursor);

  // Clic humano real con movimiento visual (1-2s por acción) + secuencia de eventos de ratón
  async function humanClick(el) {
    if (!el) return false;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    await sleep(rand(400, 700));
    const r = el.getBoundingClientRect();
    const x = Math.round(r.left + r.width / 2 + rand(-3, 3));
    const y = Math.round(r.top + r.height / 2 + rand(-3, 3));
    cursor.style.display = 'block';
    cursor.style.left = `${x}px`;
    cursor.style.top = `${y}px`;
    await sleep(rand(1000, 1800));
    const opts = { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y };
    el.dispatchEvent(new MouseEvent('mouseover', opts));
    el.dispatchEvent(new MouseEvent('mousemove', opts));
    await sleep(rand(90, 180));
    el.dispatchEvent(new MouseEvent('mousedown', opts));
    await sleep(rand(60, 130));
    el.dispatchEvent(new MouseEvent('mouseup', opts));
    el.click();
    return true;
  }

  async function humanType(el, text, wpm = 44) {
    if (!el || !text) return false;
    el.focus();
    const delayMs = Math.max(40, Math.round(60000 / (wpm * 5)));
    el.value = '';
    let count = 0;
    for (const ch of text) {
      el.value += ch;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      count++;
      if (count % rand(22, 36) === 0) await sleep(rand(260, 520));
      else await sleep(rand(Math.round(delayMs * 0.65), Math.round(delayMs * 1.45)));
    }
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }

  async function rotateMood() {
    const moodBtn = Array.from(document.querySelectorAll('header button, header a, nav button, [class*="mood"], button, a'))
      .find(el => el.offsetParent !== null && /^(serio|amigable|pen pal|romántico|coqueto|travieso)/i.test((el.textContent || '').trim()));
    if (!moodBtn) { log('Mood: botón superior no encontrado'); return; }
    log('Mood: abriendo menú "Hoy estoy"...');
    await humanClick(moodBtn);
    await sleep(rand(700, 1200));

    const popover = Array.from(document.querySelectorAll('div, section, ul'))
      .find(el => el.offsetParent !== null && /hoy estoy/i.test(el.textContent || ''));
    if (!popover) { log('Mood: no se abrió el menú "Hoy estoy"'); return; }

    moodIdx = (moodIdx + 1) % MOODS.length;
    const target = MOODS[moodIdx];
    const opt = Array.from(popover.querySelectorAll('button, div, span, label, li'))
      .find(el => el.offsetParent !== null && (el.textContent || '').trim().toLowerCase() === target.toLowerCase());
    if (opt) {
      await humanClick(opt);
      log(`Mood cambiado en interfaz a: ${target}`);
      reportActivity(`Mood cambiado a ${target}`);
    } else {
      log(`Mood: opción "${target}" no encontrada en el menú`);
    }
    lastMoodAt = Date.now();
  }

  async function heartbeat() {
    window.scrollBy({ top: rand(-70, 70), behavior: 'smooth' });
    lastHeartbeatAt = Date.now();
    log('Latido humano ejecutado');
    reportActivity('Latido humano en pestaña');
  }

  async function askReply(payload) {
    const res = await fetch(`${API}/api/dating/reply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profileId, ...payload })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  async function handleRealtimeDOM(force = false) {
    if ((!enabled && !force) || busy) return;
    const mem = checkMemory();
    if (!mem.ok) { log(`RAM alta (${mem.mb} MB), pausado`); return; }

    busy = true;
    try {
      const chatPopupBtn = Array.from(document.querySelectorAll('button, a'))
        .find(el => el.offsetParent !== null && (el.textContent || '').trim().toUpperCase() === 'CHAT');
      if (chatPopupBtn) {
        await humanClick(chatPopupBtn);
        log('Notificación CHAT abierta');
        reportActivity('Abriendo notificación de chat');
        await sleep(rand(800, 1400));
      }

      const input = document.querySelector('textarea[placeholder*="Escribe"], input[placeholder*="Escribe"], [contenteditable="true"]');
      const sendBtn = Array.from(document.querySelectorAll('button'))
        .find(el => el.offsetParent !== null && (el.textContent || '').trim().toUpperCase() === 'ENVIAR');
      if (!input || !sendBtn) {
        if (force) log('Chat: no hay cuadro de escritura abierto');
        return;
      }

      const chatHeader = input.closest('div[class*="chat"], section, main')?.parentElement;
      const rawName = (chatHeader?.querySelector('[class*="name"], [class*="title"], strong, b')?.textContent || 'Contacto').trim();
      const contactName = /hoy estoy/i.test(rawName) ? 'Contacto' : rawName.slice(0, 40);
      const bubbles = Array.from(document.querySelectorAll('[class*="message"], [class*="bubble"], p'))
        .map(el => (el.textContent || '').trim())
        .filter(t => t.length > 2 && t.length < 450);
      const lastText = bubbles[bubbles.length - 1];
      const key = `${contactName}:${lastText}`;
      if (!lastText || (!force && seenMsgs.has(key))) {
        if (force) log(`Chat (${contactName}): sin mensajes nuevos`);
        return;
      }
      rememberMsg(key);
      log(`Analizando contexto para ${contactName}...`);
      await sleep(rand(1200, 2200));
      const data = await askReply({ contactId: contactName, name: contactName, message: lastText, kind: 'chat' });
      if (data?.reply) {
        log(`Validador OK (${data.contextMode}): "${data.reply.slice(0, 45)}..."`);
        await humanType(input, data.reply, rand(39, 50));
        await sleep(rand(450, 900));
        await humanClick(sendBtn);
        log(`Enviado a ${contactName}`);
        reportActivity(`Respondió chat a ${contactName}`);
      }
    } catch (e) {
      log(`Error: ${e.message}`);
    } finally {
      busy = false;
    }
  }

  panel.querySelectorAll('button[data-act]').forEach(btn => {
    btn.onclick = async () => {
      const act = btn.dataset.act;
      if (act === 'ping') {
        try {
          const r = await fetch(`${API}/api/dating/state`);
          log(r.ok ? 'Ping API OK (localhost:4520)' : `Ping API HTTP ${r.status}`);
        } catch { log('Ping API FALLÓ (¿servidor apagado?)'); }
      } else if (act === 'heartbeat') await heartbeat();
      else if (act === 'mood') await rotateMood();
      else if (act === 'chat') await handleRealtimeDOM(true);
      else if (act === 'mingle') {
        const mingleBtn = Array.from(document.querySelectorAll('a, button, div[role="button"]'))
          .find(el => el.offsetParent !== null && /let'?s\s*mingle/i.test(el.textContent || ''));
        if (!mingleBtn) { log('Mingle: botón LET\'S MINGLE no encontrado'); return; }
        log('Mingle: abriendo LET\'S MINGLE en interfaz...');
        await humanClick(mingleBtn);
        await sleep(rand(900, 1400));
        const timerMatch = (document.body.innerText || '').match(/\b0?\d:\d{2}:\d{2}\b/);
        if (timerMatch) log(`Mingle activo · tiempo restante: ${timerMatch[0]}`);
        else log('Mingle: ventana abierta lista para enviar');
      }
    };
  });

  let domTimer = null;
  const observer = new MutationObserver(() => {
    if (!enabled) return;
    clearTimeout(domTimer);
    domTimer = setTimeout(() => handleRealtimeDOM(false), 900);
  });
  observer.observe(document.body, { childList: true, subtree: true });

  async function tick() {
    const mem = checkMemory();
    updateHeader(mem.mb);
    if (!enabled || busy || !mem.ok) return;
    busy = true;
    try {
      const now = Date.now();
      if (now - lastHeartbeatAt > rand(55000, 70000)) await heartbeat();
      if (now - lastMoodAt > rand(20 * 60000, 30 * 60000)) await rotateMood();
      if (now - lastMingleAt > 4 * 3600000) {
        lastMingleAt = now;
        await askReply({ type: 'mingle_check' }).catch(() => {});
        log('Ciclo Let\'s Mingle verificado');
      }
    } finally {
      busy = false;
    }
  }

  chrome.storage.local.get(['enabled', 'profileId'], data => {
    enabled = Boolean(data.enabled);
    if (data.profileId) profileId = data.profileId;
    updateHeader();
    log(`Consola lista (${profileId})`);
  });

  chrome.storage.onChanged.addListener(changes => {
    if (changes.enabled) enabled = Boolean(changes.enabled.newValue);
    if (changes.profileId) profileId = changes.profileId.newValue || 'nasly';
    updateHeader();
    log(`Estado: ${enabled ? 'ONLINE' : 'PAUSADA'} (${profileId})`);
  });

  setInterval(tick, 15000);
})();
