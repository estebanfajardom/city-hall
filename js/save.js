// Guardado automático en el navegador (localStorage).
const KEY = 'city-hall.save.v2';

export function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* almacenamiento lleno o bloqueado: no es grave */
  }
}

export function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    return s && s.version === 2 ? s : null;
  } catch {
    return null;
  }
}

export function clear() {
  localStorage.removeItem(KEY);
}
