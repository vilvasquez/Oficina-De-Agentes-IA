import fs from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');
const MEMORY_FILE = path.join(DATA_DIR, 'dating-memory.json');
const CHATS_DIR = path.join(process.cwd(), 'brain', '10-Dating', 'chats');

export const AGENCY_NAME = 'Agencia Vásquez';

export const OFFICES = [
  { id: 'dating-co', name: 'Operadoras Dating.com', role: '6 operadoras 24h en dating.com: chat humano, latido 1/min, mood y Let\'s Mingle', active: true },
  { id: 'contenido-ia', name: 'Contenido IA & Micro-Dramas', role: 'Reels, micro-dramas y clonación de formatos virales monetizables', active: false },
  { id: 'clipperos', name: 'Clipperos Virales', role: 'Búsqueda global (China, Rusia, etc.) y clips evergreen monetizables', active: false },
  { id: 'marketing-intl', name: 'Marketing Internacional', role: 'Clientes en USA, Canadá, Europa, Francia, NZ, Suiza; ingresos en USD/EUR/GBP', active: false },
  { id: 'oportunidades', name: 'Oportunidades & Empleo Remoto', role: 'Aplicación automática a empleos remotos en español pagados en divisa fuerte', active: false },
  { id: 'desarrollo-ia', name: 'Desarrollo IA & Automatizaciones', role: 'Software, agentes IA, automatizaciones y nuevas líneas de monetización', active: false },
  { id: 'ciberseguridad', name: 'Ciberseguridad & Auditoría', role: 'Seguridad defensiva, hardening, monitoreo de amenazas y cumplimiento', active: false },
  { id: 'trading', name: 'Trading Algorítmico', role: '8 agentes expertos en scalping, copytrading y trading algorítmico', active: false },
  { id: 'finanzas', name: 'Finanzas & Contabilidad Colombia', role: 'Control de ingresos en divisas, conversión a COP y contabilidad al día', active: false }
];

const DEFAULT_PROFILES = [
  { id: 'nasly', name: 'Nasly', chromeProfileDir: 'NASLY', platform: 'dating.com', mood: 'happy', letsMingle: true, humanSpeedWpm: 40, heartbeatSec: 60, status: 'offline', lastActivityAt: null },
  { id: 'daniela', name: 'Daniela', chromeProfileDir: 'DANIELA', platform: 'dating.com', mood: 'flirty', letsMingle: true, humanSpeedWpm: 43, heartbeatSec: 60, status: 'offline', lastActivityAt: null },
  { id: 'idenia', name: 'Idenia', chromeProfileDir: 'idenia', platform: 'dating.com', mood: 'romantic', letsMingle: true, humanSpeedWpm: 45, heartbeatSec: 60, status: 'offline', lastActivityAt: null },
  { id: 'monica', name: 'Monica', chromeProfileDir: 'MONICA', platform: 'dating.com', mood: 'playful', letsMingle: true, humanSpeedWpm: 42, heartbeatSec: 60, status: 'offline', lastActivityAt: null },
  { id: 'tiffany', name: 'Tiffany', chromeProfileDir: 'TIFFANY', platform: 'dating.com', mood: 'curious', letsMingle: true, humanSpeedWpm: 46, heartbeatSec: 60, status: 'offline', lastActivityAt: null },
  { id: 'angy', name: 'Angy', chromeProfileDir: 'ANGY', platform: 'dating.com', mood: 'chill', letsMingle: true, humanSpeedWpm: 44, heartbeatSec: 60, status: 'offline', lastActivityAt: null }
];

function loadState() {
  try {
    return JSON.parse(fs.readFileSync(MEMORY_FILE, 'utf8'));
  } catch {
    return { agency: AGENCY_NAME, offices: OFFICES, profiles: DEFAULT_PROFILES, contacts: {} };
  }
}

function saveState(state) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(MEMORY_FILE, JSON.stringify(state, null, 2));
}

function appendChatMarkdown(profileId, contactId, contact) {
  fs.mkdirSync(CHATS_DIR, { recursive: true });
  const safeName = `${profileId}-${contactId}`.replace(/[^a-zA-Z0-9_-]/g, '_');
  const mdPath = path.join(CHATS_DIR, `${safeName}.md`);
  const likesLine = contact.likes.length ? contact.likes.join(', ') : 'Sin registrar aún';
  const lines = [
    `# Chat: ${contact.name} (${contactId})`,
    `- **Operadora**: ${profileId}`,
    `- **Gustos / Intereses**: ${likesLine}`,
    '',
    '## Historial reciente',
    ...contact.history.map(m => `- **[${m.at}] (${m.direction === 'out' ? 'Operadora' : contact.name})**: ${m.text}`)
  ];
  fs.writeFileSync(mdPath, lines.join('\n') + '\n');
}

export function getDatingState() {
  return loadState();
}

export function recordContactContext(profileId, contactId, { name, likes = [], message, direction = 'in' }) {
  const state = loadState();
  const key = `${profileId}:${contactId}`;
  const prev = state.contacts[key] || { profileId, contactId, name: name || contactId, likes: [], history: [] };
  if (name) prev.name = name;
  if (likes.length) prev.likes = Array.from(new Set([...prev.likes, ...likes])).slice(0, 20);
  if (message) prev.history.push({ at: new Date().toISOString(), direction, text: String(message).slice(0, 500) });
  prev.history = prev.history.slice(-30);
  state.contacts[key] = prev;
  const prof = state.profiles.find(p => p.id === profileId);
  if (prof) prof.lastActivityAt = new Date().toISOString();
  saveState(state);
  appendChatMarkdown(profileId, contactId, prev);
  return prev;
}

export function updateProfileState(profileId, patch) {
  const state = loadState();
  const prof = state.profiles.find(p => p.id === profileId);
  if (!prof) return null;
  Object.assign(prof, patch, { lastActivityAt: new Date().toISOString() });
  saveState(state);
  return prof;
}
