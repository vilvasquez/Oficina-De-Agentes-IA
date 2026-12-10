const sel = document.getElementById('profile');
const btn = document.getElementById('toggle');
const ramEl = document.getElementById('ram');

chrome.storage.local.get(['profileId', 'enabled', 'lastRamMb'], data => {
  if (data.profileId) sel.value = data.profileId;
  const on = Boolean(data.enabled);
  btn.textContent = on ? 'Pausar Operadora' : 'Activar Operadora';
  btn.className = on ? 'off' : '';
  if (data.lastRamMb) ramEl.textContent = `Memoria pestaña: ${data.lastRamMb} MB`;
});

sel.addEventListener('change', () => {
  chrome.storage.local.set({ profileId: sel.value });
});

btn.addEventListener('click', () => {
  chrome.storage.local.get(['enabled'], data => {
    const next = !data.enabled;
    chrome.storage.local.set({ enabled: next });
    btn.textContent = next ? 'Pausar Operadora' : 'Activar Operadora';
    btn.className = next ? 'off' : '';
  });
});
