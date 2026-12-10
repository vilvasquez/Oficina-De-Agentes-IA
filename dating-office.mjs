import fs from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');
const MEMORY_FILE = path.join(DATA_DIR, 'dating-memory.json');

export const OFFICES = [
  { id: 'dating-co', name: 'dating.co', role: 'Chat en vivo, fidelización y actividad humana en dating.com', active: true },
  { id: 'fidelizacion', name: 'Fidelización', role: 'Seguimiento de usuarios VIP, gustos y contexto histórico', active: true },
  { id: 'operaciones', name: 'Operaciones', role: 'Control de 6 perfiles Chrome, turnos y rotación de mood/mingle', active: true },
  { id: 'calidad', name: 'Calidad & Anti-Bot', role: 'Validación de velocidad humana, pausas naturales y cumplimiento', active: true }
];

const DEFAULT_PROFILES = Array.from({ length: 6 }, (_, i) => ({
  id: `profile-${i + 1}`,
  name: `Modelo ${i + 1}`,
  chromeProfileDir: `Profile ${i + 1}`,
  platform: 'dating.com',
  mood: ['happy', 'flirty', 'romantic', 'playful', 'curious', 'chill'][i % 6],
  letsMingle: true,
  humanSpeedWpm: 38 + (i * 3),
  status: 'ready',
  lastActivityAt: null
}));

function loadState() {
  try {
    return JSON.parse(fs.readFileSync(MEMORY_FILE, 'utf8'));
  } catch {
    return { offices: OFFICES, profiles: DEFAULT_PROFILES, contacts: {} };
  }
}

function saveState(state) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(MEMORY_FILE, JSON.stringify(state, null, 2));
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
