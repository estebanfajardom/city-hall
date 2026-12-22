// Eventos del juego para Google Analytics (GA4, ID en index.html).
// Solo datos anónimos de cómo se juega: nunca el nombre del municipio ni nada que escriba el jugador.
// Si Google Analytics no está cargado (en local, en Node o con bloqueador de anuncios) no hace nada.
//
// Eventos:
//   game_start      partida nueva: difficulty, months, lang, tutorial
//   game_resume     "Continuar" una partida guardada: difficulty, month
//   tutorial_end    recorrido guiado: result ('done' | 'skip'), step
//   month_end       cierre de mes: difficulty, month, approval
//   loan_taken      crédito: bank_type (tipo de banco | 'oferta' | 'rescate'), term, traps
//   bribe           sobre sin remitente (v0.5): kind, accepted
//   game_end        final: result ('win' | 'lose'), cause, difficulty, months, month
//                   cause: bankruptcy | recall | election_win | election_loss | removal | prison | prison_later
//   language_change idioma elegido: lang
export function track(name, params = {}) {
  try {
    if (typeof window !== 'undefined' && typeof window.gtag === 'function') window.gtag('event', name, params);
  } catch {
    /* la analítica nunca debe romper el juego */
  }
}

/** Por qué terminó la partida, a partir de state.status (las partidas v0.2 no guardaban la causa). */
export function endCause(state) {
  const s = state.status;
  if (!s) return null;
  if (s.cause) return s.cause;
  if (s.win) return 'election_win';
  if (state.money < state.rules.bankruptcy) return 'bankruptcy';
  if (state.month > state.maxMonths) return 'election_loss';
  return 'recall';
}
