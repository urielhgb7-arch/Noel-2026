/**
 * @file crypto.mjs
 * @brief Module WebCrypto partage (navigateur et Node) pour chiffrer/dechiffrer
 * les cartes en AES-256-GCM avec AAD lie a l'identifiant aleatoire de la carte.
 */

export const ENVELOPE_VERSION = 0x01;
export const IV_BYTES = 12;
export const KEY_BYTES = 32;
export const CARD_ID_BYTES = 18;
export const TAG_BYTES = 16;

const CARD_ID_PATTERN = /^[A-Za-z0-9_-]{22,64}$/;
const KEY_B64_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
const ALLOWED_TYPES = new Set(['public', 'special']);
export const ALLOWED_STYLES = new Set([
  'rouge',
  'neige',
  'nuit',
  'signature',
  'papillon',
  'rose-velours',
  'minimal-atelier',
  'mode-africaine',
  'bleu-multivers',
  'byuna-violet',
  'nuit-enneigee',
]);
const MAX_SLIDES = 4;
const MAX_BANDEAU_LENGTH = 160;
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });

/**
 * @brief Encode un tableau d'octets en Base64URL sans remplissage (=).
 * @param {Uint8Array} bytes Octets a encoder.
 * @return {string} Chaine Base64URL.
 */
export function base64UrlEncode(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

/**
 * @brief Decode une chaine Base64URL sans remplissage en Uint8Array.
 * @param {string} value Chaine Base64URL.
 * @return {Uint8Array} Octets decodes.
 * @throws {Error} Si la chaine contient des caracteres invalides.
 */
export function base64UrlDecode(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) {
    throw new Error('Encodage Base64URL invalide');
  }
  const padded = value.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat((4 - (value.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

/**
 * @brief Genere un identifiant aleatoire non devinable (18 octets -> 24 car. base64url).
 * @return {string} Identifiant sur pour nom de fichier et fragment URL.
 */
export function generateCardId() {
  const bytes = new Uint8Array(CARD_ID_BYTES);
  globalThis.crypto.getRandomValues(bytes);
  return base64UrlEncode(bytes);
}

/**
 * @brief Genere une cle symetrique AES-256 aleatoire (32 octets).
 * @return {Uint8Array} Cle brute de 32 octets.
 */
export function generateKeyBytes() {
  const bytes = new Uint8Array(KEY_BYTES);
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}

/**
 * @brief Construit les donnees authentifiees additionnelles (AAD) liees a cardId.
 * Empêche le remplacement d'un fichier .enc par celui d'une autre carte.
 * @param {string} cardId Identifiant de carte.
 * @return {Uint8Array} Octets UTF-8 de l'AAD.
 */
function buildAad(cardId) {
  return encoder.encode(`noel-2026:v1:${cardId}`);
}

/**
 * @brief Valide et normalise un tableau de chapitres Wrapped personnalises (1 a 4 slides).
 * @param {unknown} rawSlides Valeur brute du champ slides.
 * @return {Array<{ etiquette: string, titre: string, texte: string }>}
 * @throws {Error} Si le format, le nombre d'elements ou les longueurs depassent les bornes.
 */
function validateSlides(rawSlides) {
  if (!Array.isArray(rawSlides) || rawSlides.length < 1 || rawSlides.length > MAX_SLIDES) {
    throw new Error('Slides Wrapped invalides');
  }
  return rawSlides.map((entry) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new Error('Entree de slide invalide');
    }
    const item = /** @type {Record<string, unknown>} */ (entry);
    const etiquette = typeof item.etiquette === 'string' ? item.etiquette.trim() : '';
    const titre = typeof item.titre === 'string' ? item.titre.trim() : '';
    const texte = typeof item.texte === 'string' ? item.texte.trim() : '';
    if (etiquette.length < 1 || etiquette.length > 60) {
      throw new Error('Etiquette de slide invalide');
    }
    if (titre.length < 1 || titre.length > 100) {
      throw new Error('Titre de slide invalide');
    }
    if (texte.length < 1 || texte.length > 400) {
      throw new Error('Texte de slide invalide');
    }
    return { etiquette, titre, texte };
  });
}

/**
 * @brief Valide et normalise le contenu metier d'une carte avant chiffrement ou affichage.
 * @param {unknown} raw Donnees brutes de carte.
 * @return {{ v: number, prenom: string, couleur: string, type: 'public'|'special', texte: string, style?: string, signature?: string, bandeau?: string, slides?: Array<{ etiquette: string, titre: string, texte: string }> }}
 * @throws {Error} Si un champ est manquant ou hors bornes.
 */
export function validateCardPayload(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Structure de carte invalide');
  }
  const source = /** @type {Record<string, unknown>} */ (raw);
  const rawPrenom = source.prenom ?? source['prénom'];
  const prenom = typeof rawPrenom === 'string' ? rawPrenom.trim() : '';
  const couleur = typeof source.couleur === 'string' ? source.couleur.trim().toUpperCase() : '';
  const type = typeof source.type === 'string' ? source.type.trim() : '';
  const texte = typeof source.texte === 'string' ? source.texte.trim() : '';

  if (!ALLOWED_TYPES.has(type)) {
    throw new Error('Type de carte invalide');
  }
  if ((type === 'special' && prenom.length < 1) || prenom.length > 80) {
    throw new Error('Prenom invalide');
  }
  if (!HEX_COLOR_PATTERN.test(couleur)) {
    throw new Error('Couleur hexadecimale invalide');
  }
  if (texte.length < 1 || texte.length > 1600) {
    throw new Error('Texte de carte invalide');
  }

  /** @type {{ v: number, prenom: string, couleur: string, type: 'public'|'special', texte: string, style?: string, signature?: string, bandeau?: string, slides?: Array<{ etiquette: string, titre: string, texte: string }> }} */
  const clean = {
    v: ENVELOPE_VERSION,
    prenom,
    couleur,
    type: /** @type {'public'|'special'} */ (type),
    texte,
  };

  if (source.style !== undefined && source.style !== null) {
    if (typeof source.style !== 'string') {
      throw new Error('Style de carte invalide');
    }
    const normalizedStyle = source.style.trim().toLowerCase();
    if (normalizedStyle.length > 0) {
      if (!ALLOWED_STYLES.has(normalizedStyle)) {
        throw new Error('Style de carte invalide');
      }
      clean.style = normalizedStyle;
    }
  }

  if (typeof source.signature === 'string') {
    const sig = source.signature.trim();
    if (sig.length > 80) {
      throw new Error('Signature trop longue');
    }
    if (sig.length > 0) {
      clean.signature = sig;
    }
  }
  if (source.bandeau !== undefined && source.bandeau !== null) {
    if (typeof source.bandeau !== 'string') {
      throw new Error('Bandeau invalide');
    }
    const bandeau = source.bandeau.trim();
    if (bandeau.length > MAX_BANDEAU_LENGTH) {
      throw new Error('Bandeau trop long');
    }
    if (bandeau.length > 0) {
      clean.bandeau = bandeau;
    }
  }
  if (source.slides !== undefined && source.slides !== null) {
    clean.slides = validateSlides(source.slides);
  }
  return clean;
}

/**
 * @brief Importe une cle AES-GCM brute non extractible dans WebCrypto.
 * @param {Uint8Array} keyBytes Cle brute de 32 octets.
 * @param {'encrypt'|'decrypt'} usage Usage exclusif autorise.
 * @return {Promise<CryptoKey>} Cle CryptoKey prete.
 * @throws {Error} Si la longueur n'est pas de 32 octets.
 */
async function importAesKey(keyBytes, usage) {
  if (!(keyBytes instanceof Uint8Array) || keyBytes.byteLength !== KEY_BYTES) {
    throw new Error('Longueur de cle invalide');
  }
  return globalThis.crypto.subtle.importKey('raw', keyBytes, { name: 'AES-GCM' }, false, [usage]);
}

/**
 * @brief Chiffre une carte au format binaire [version(1) | iv(12) | ciphertext+tag].
 * @param {unknown} payload Donnees de carte (prenom, couleur, type, texte).
 * @param {string} cardId Identifiant aleatoire Base64URL du fichier.
 * @param {Uint8Array} keyBytes Cle AES-256 brute.
 * @return {Promise<Uint8Array>} Enveloppe chiffree prete a ecrire en .enc.
 * @throws {Error} Si les entrees sont invalides.
 */
export async function encryptCardPayload(payload, cardId, keyBytes) {
  if (!CARD_ID_PATTERN.test(cardId)) {
    throw new Error('Identifiant de carte invalide');
  }
  const clean = validateCardPayload(payload);
  const cryptoKey = await importAesKey(keyBytes, 'encrypt');
  const iv = new Uint8Array(IV_BYTES);
  globalThis.crypto.getRandomValues(iv);
  const plaintext = encoder.encode(JSON.stringify(clean));

  const cipherBuffer = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: buildAad(cardId), tagLength: 128 },
    cryptoKey,
    plaintext
  );
  const cipherBytes = new Uint8Array(cipherBuffer);
  const envelope = new Uint8Array(1 + IV_BYTES + cipherBytes.length);
  envelope[0] = ENVELOPE_VERSION;
  envelope.set(iv, 1);
  envelope.set(cipherBytes, 1 + IV_BYTES);
  return envelope;
}

/**
 * @brief Dechiffre une enveloppe binaire .enc avec verification d'integrite GCM et d'AAD.
 * @param {ArrayBuffer|Uint8Array} input Octets bruts lus depuis /cards/<cardId>.enc.
 * @param {string} cardId Identifiant extrait du fragment URL.
 * @param {Uint8Array} keyBytes Cle brute extraite du fragment URL.
 * @return {Promise<{ v: number, prenom: string, couleur: string, type: 'public'|'special', texte: string, style?: string, signature?: string, bandeau?: string, slides?: Array<{ etiquette: string, titre: string, texte: string }> }>}
 * @throws {Error} Message neutre si la cle, l'identifiant ou le fichier sont invalides.
 */
export async function decryptCardPayload(input, cardId, keyBytes) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (!CARD_ID_PATTERN.test(cardId) || bytes.length < 1 + IV_BYTES + TAG_BYTES + 2) {
    throw new Error('Carte illisible');
  }
  if (bytes[0] !== ENVELOPE_VERSION) {
    throw new Error('Carte illisible');
  }
  try {
    const cryptoKey = await importAesKey(keyBytes, 'decrypt');
    const iv = bytes.slice(1, 1 + IV_BYTES);
    const ciphertext = bytes.slice(1 + IV_BYTES);
    const plainBuffer = await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: buildAad(cardId), tagLength: 128 },
      cryptoKey,
      ciphertext
    );
    const parsed = JSON.parse(decoder.decode(new Uint8Array(plainBuffer)));
    return validateCardPayload(parsed);
  } catch {
    throw new Error('Carte illisible');
  }
}

/**
 * @brief Extrait et valide un lien personnel depuis window.location.hash (#c=<id>.<cle>).
 * @param {string} hashString Chaine de fragment (ex: "#c=abc...xyz").
 * @return {null | { invalid: true } | { invalid: false, cardId: string, keyB64: string, keyBytes: Uint8Array }}
 */
export function parseFragmentLink(hashString) {
  const trimmed = typeof hashString === 'string' ? hashString.trim() : '';
  if (!trimmed || trimmed === '#') {
    return null;
  }
  const body = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;
  if (!body.startsWith('c=')) {
    return null;
  }
  const token = body.slice(2);
  const parts = token.split('.');
  if (parts.length !== 2) {
    return { invalid: true };
  }
  const [cardId, keyB64] = parts;
  if (!CARD_ID_PATTERN.test(cardId) || !KEY_B64_PATTERN.test(keyB64)) {
    return { invalid: true };
  }
  try {
    const keyBytes = base64UrlDecode(keyB64);
    if (keyBytes.byteLength !== KEY_BYTES) {
      return { invalid: true };
    }
    return { invalid: false, cardId, keyB64, keyBytes };
  } catch {
    return { invalid: true };
  }
}

/**
 * @brief Retourne une couleur hexadecimale sure, repliee sur le vert sapin si invalide.
 * @param {string} hex Couleur candidate.
 * @return {string} Couleur hexadecimale #RRGGBB valide.
 */
export function safeHexColor(hex) {
  return typeof hex === 'string' && HEX_COLOR_PATTERN.test(hex.trim())
    ? hex.trim().toUpperCase()
    : '#1D4237';
}

/**
 * @brief Convertit une couleur hexadecimale #RRGGBB valide en triplet RGB [0..255].
 * @param {string} hex Couleur hexadecimale.
 * @return {[number, number, number]} Canaux rouge, vert, bleu.
 */
function parseHexRgb(hex) {
  const clean = safeHexColor(hex).slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

/**
 * @brief Formate un triplet RGB [0..255] en chaine hexadecimale #RRGGBB.
 * @param {[number, number, number]} rgb Triplet RGB.
 * @return {string} Couleur #RRGGBB normalisee.
 */
function rgbToHex(rgb) {
  const hex = rgb
    .map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  return `#${hex}`;
}

/**
 * @brief Melange lineairement deux couleurs RGB.
 * @param {[number, number, number]} rgbA Premiere couleur.
 * @param {[number, number, number]} rgbB Deuxieme couleur.
 * @param {number} weightA Poids de la premiere couleur [0..1].
 * @return {[number, number, number]} Couleur melangee.
 */
function mixRgb(rgbA, rgbB, weightA) {
  const wB = 1 - weightA;
  return [
    Math.round(rgbA[0] * weightA + rgbB[0] * wB),
    Math.round(rgbA[1] * weightA + rgbB[1] * wB),
    Math.round(rgbA[2] * weightA + rgbB[2] * wB),
  ];
}

/**
 * @brief Calcule la luminance relative WCAG 2.1 d'une couleur #RRGGBB.
 * @param {string} hex Couleur hexadecimale.
 * @return {number} Luminance relative [0..1].
 */
export function relativeLuminance(hex) {
  const channels = parseHexRgb(hex).map((val) => {
    const s = val / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

/**
 * @brief Calcule le ratio de contraste WCAG 2.1 entre deux couleurs #RRGGBB.
 * @param {string} hexA Premiere couleur.
 * @param {string} hexB Seconde couleur.
 * @return {number} Ratio de contraste [1..21].
 */
export function contrastRatio(hexA, hexB) {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const bright = Math.max(lumA, lumB);
  const dark = Math.min(lumA, lumB);
  return (bright + 0.05) / (dark + 0.05);
}

/**
 * @brief Calcule une encre contrastee (WCAG AA >= 4.5:1) sur une couleur de fond.
 * Privilegie #F6EFE2 / #162033 et bascule sur #FFFFFF / #000000 pour les tons medians.
 * @param {string} hex Couleur de fond #RRGGBB.
 * @return {'#162033'|'#F6EFE2'|'#000000'|'#FFFFFF'} Encre lisible garantie >= 4.5:1.
 */
export function chooseReadableInk(hex) {
  const bg = safeHexColor(hex);
  const contrastIvory = contrastRatio(bg, '#F6EFE2');
  const contrastInk = contrastRatio(bg, '#162033');
  if (Math.max(contrastIvory, contrastInk) >= 4.5) {
    return contrastIvory >= contrastInk ? '#F6EFE2' : '#162033';
  }
  const contrastWhite = contrastRatio(bg, '#FFFFFF');
  const contrastBlack = contrastRatio(bg, '#000000');
  return contrastWhite >= contrastBlack ? '#FFFFFF' : '#000000';
}

/**
 * @brief Derive un theme sombre immersif pour l'ecran Wrapped depuis la couleur de l'ami,
 * en garantissant un contraste WCAG AA >= 4.5:1 pour tous les textes et accents.
 * @param {string} hex Couleur preferee #RRGGBB.
 * @return {{ accent: string, accentInk: string, bgTop: string, bgMid: string, bgBottom: string, accentOnDark: string, glowRgb: string }}
 */
export function computeWrappedTheme(hex) {
  const accent = safeHexColor(hex);
  const accentInk = chooseReadableInk(accent);
  const baseRgb = parseHexRgb(accent);
  const deepNight = /** @type {[number, number, number]} */ ([9, 16, 29]);
  const ivoryRgb = /** @type {[number, number, number]} */ ([246, 239, 226]);

  /** @type {(seed: [number, number, number], minContrast: number) => string} */
  const ensureDarkBg = (seed, minContrast) => {
    let rgb = seed;
    for (let step = 0; step <= 20; step += 1) {
      const candidate = rgbToHex(rgb);
      if (contrastRatio(candidate, '#F6EFE2') >= minContrast) {
        return candidate;
      }
      rgb = mixRgb([6, 10, 18], rgb, 0.2);
    }
    return '#09101D';
  };

  const bgTop = ensureDarkBg(mixRgb(baseRgb, deepNight, 0.18), 9.0);
  const bgMid = ensureDarkBg(mixRgb(baseRgb, [14, 23, 40], 0.26), 7.5);
  const bgBottom = ensureDarkBg(mixRgb(baseRgb, [21, 34, 56], 0.22), 7.5);

  let accentRgb = baseRgb;
  let accentOnDark = accent;
  for (let step = 0; step <= 24; step += 1) {
    accentOnDark = rgbToHex(accentRgb);
    if (contrastRatio(accentOnDark, bgMid) >= 4.8 && contrastRatio(accentOnDark, bgTop) >= 4.8) {
      break;
    }
    accentRgb = mixRgb(ivoryRgb, accentRgb, 0.16);
  }

  const glowRgb = parseHexRgb(accentOnDark).join(', ');
  return { accent, accentInk, bgTop, bgMid, bgBottom, accentOnDark, glowRgb };
}
