/**
 * @file newyear-bridge.mjs
 * @brief Logique pure du decompte vers le 1er janvier 2027, du niveau de lueur
 * progressive du point de liaison lumineux et de la redirection anti-boucle.
 */

export const TARGET_NEW_YEAR_MS = new Date(2027, 0, 1, 0, 0, 0, 0).getTime();
export const NEW_YEAR_REDIRECT_URL = 'https://site-nouvel-an-2026-sooty.vercel.app/';

const ONE_MINUTE_MS = 60 * 1000;
const ONE_HOUR_MS = 60 * ONE_MINUTE_MS;
const TWO_DAYS_MS = 48 * ONE_HOUR_MS;

/**
 * @brief Formate un entier >= 0 sur deux chiffres.
 * @param {number} value Valeur entiere.
 * @return {string} Chaine zero-paddee.
 */
function pad2(value) {
  return String(Math.max(0, Math.floor(value))).padStart(2, '0');
}

/**
 * @brief Calcule l'etat complet du decompte Nouvel An 2027 et son intensite lumineuse.
 * @param {number} nowMs Horodatage courant en millisecondes (Date.now()).
 * @param {number} [targetMs=TARGET_NEW_YEAR_MS] Horodatage cible en millisecondes.
 * @return {{
 *   remainingMs: number,
 *   days: number,
 *   hours: number,
 *   minutes: number,
 *   seconds: number,
 *   phase: 'calm'|'approaching'|'imminent'|'midnight',
 *   urgency: number,
 *   eyebrow: string,
 *   label: string,
 *   ariaLabel: string,
 *   isMidnight: boolean
 * }}
 */
export function computeNewYearState(nowMs, targetMs = TARGET_NEW_YEAR_MS) {
  const remainingMs = Math.max(0, targetMs - nowMs);
  const isMidnight = remainingMs <= 0;
  const totalSec = Math.floor(remainingMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  let phase = /** @type {'calm'|'approaching'|'imminent'|'midnight'} */ ('calm');
  let urgency = 0.14;
  let eyebrow = 'CAP SUR 2027';
  let label = `${pad2(days)}j ${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;

  if (isMidnight) {
    phase = 'midnight';
    urgency = 1;
    eyebrow = 'BIENVENUE 2027';
    label = '00:00';
  } else if (remainingMs <= ONE_MINUTE_MS) {
    phase = 'imminent';
    urgency = 0.78 + (1 - remainingMs / ONE_MINUTE_MS) * 0.22;
    eyebrow = 'DERNIÈRE MINUTE';
    label = `00:${pad2(seconds)}`;
  } else if (remainingMs <= ONE_HOUR_MS) {
    phase = 'approaching';
    urgency = 0.36 + (1 - remainingMs / ONE_HOUR_MS) * 0.4;
    eyebrow = 'BIENTÔT 2027';
    label = `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
  } else {
    const windowRatio = Math.max(0, Math.min(1, 1 - remainingMs / TWO_DAYS_MS));
    urgency = 0.12 + windowRatio * 0.22;
    if (days === 0) {
      label = `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
    }
  }

  const ariaLabel = isMidnight
    ? 'Minuit atteint : ouverture du Nouvel An 2027'
    : `Nouvel An 2027 dans ${days > 0 ? `${days} jour${days > 1 ? 's' : ''} ` : ''}${hours} heures ${minutes} minutes et ${seconds} secondes`;

  return {
    remainingMs,
    days,
    hours,
    minutes,
    seconds,
    phase,
    urgency: Number(urgency.toFixed(3)),
    eyebrow,
    label,
    ariaLabel,
    isMidnight,
  };
}

/**
 * @brief Decide si la redirection automatique vers le site Nouvel An 2027 doit s'executer.
 * Verifie explicitement ?stay=1, l'unicite du declenchement et l'absence de boucle.
 * @param {{ isMidnight: boolean }} state Etat issu de computeNewYearState.
 * @param {{ stay: boolean, hasRedirected: boolean, currentHref: string, targetUrl?: string }} opts Contexte.
 * @return {boolean} True si la redirection doit partir maintenant.
 */
export function shouldAutoRedirect(state, opts) {
  if (!state?.isMidnight || opts.stay || opts.hasRedirected) return false;
  const targetUrl = opts.targetUrl ?? NEW_YEAR_REDIRECT_URL;
  try {
    const cur = new URL(opts.currentHref);
    const tgt = new URL(targetUrl);
    if (cur.origin === tgt.origin && cur.pathname === tgt.pathname) return false;
  } catch {
    return false;
  }
  return true;
}
