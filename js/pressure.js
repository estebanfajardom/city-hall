// Qué tan mal va la partida: 0 = todo tranquilo · 1 = me está llevando el demonio.
// Lo usan la música (ui.js → music.setStress) y el mercado de crédito (v0.4): cuando la partida va
// bien llegan ofertas tentadoras con trampa en la letra pequeña; cuando va muy mal aparece el plan
// de salvamento del Ministerio. Sin DOM.
import { computeBalance } from './economy.js';
import { debtIndicators } from './banking.js';

export function pressure(s) {
  const b = computeBalance(s);
  const target = s.rules.electionTarget;
  let v = 0;
  v += Math.max(0, (target - s.approval) / 35);
  // En rojo pesa más entre más cerca esté la intervención (quiebra)
  if (s.money < 0) v += 0.35 + 0.5 * Math.min(1, s.money / s.rules.bankruptcy);
  else if (s.money < 30000) v += 0.15;
  if (b.net < 0) v += 0.1;
  v += b.blackout * 1.5 + b.overflowRatio;
  v += Math.max(0, (s.pollution - 40) / 60);
  const light = debtIndicators(s).light;
  if (light === 'amarillo') v += 0.1;
  if (light === 'rojo') v += 0.3;
  if (s.month > s.maxMonths - 3 && s.approval < target) v += 0.15;
  return Math.max(0, Math.min(1, v));
}
