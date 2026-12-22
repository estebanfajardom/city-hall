// Preferencias del jugador (se guardan aparte de la partida).
const KEY = 'city-hall.settings.v1';

export const DEFAULT_SETTINGS = {
  music: true,
  sfx: true,
  musicVolume: 0.6,
  sfxVolume: 0.8,
  textScale: 1, // 0.9 | 1 | 1.15 | 1.3
  reduceMotion: false,
  emergencyTimer: true, // reloj en el despacho de cuadrillas de las emergencias (v0.7)
  tutorialDone: false, // ya hizo (o saltó) el recorrido guiado alguna vez
  lang: null, // 'es' | 'en'; null = todavía no eligió (se toma el idioma del navegador)
  seenVersion: null, // última versión cuya Gaceta de novedades vio (null = jugaba antes de la v0.4)
};

export function loadSettings() {
  try {
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(localStorage.getItem(KEY)) || {}) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* sin almacenamiento: no pasa nada */
  }
}
