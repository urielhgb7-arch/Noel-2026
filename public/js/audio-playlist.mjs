/**
 * @file audio-playlist.mjs
 * @brief Validation stricte du manifeste audio, formatage des titres et rendu DOM
 * securise (zero innerHTML) de la playlist de classiques de Noel.
 */

export const SAFE_AUDIO_FILE_RE = /^[a-zA-Z0-9._ -]+\.(mp3|m4a|ogg)$/i;
export const AMBIENCE_RESERVED_STEMS = new Set(['cheminee', 'boite-a-musique']);

const LOWER_TITLE_WORDS = new Set([
  'of', 'the', 'a', 'an', 'and', 'or', 'in', 'on', 'at', 'to', 'for',
  'de', 'du', 'des', 'la', 'le', 'les', 'et', 'en', 'au', 'aux',
]);

/**
 * @brief Verifie qu'un nom de fichier audio est strictement sur (zero traversee).
 * @param {unknown} name Nom de fichier brut.
 * @return {boolean} True si le nom respecte le motif autorise.
 */
export function isSafeAudioFile(name) {
  if (typeof name !== 'string' || name.length === 0 || name.length > 160) return false;
  if (name.startsWith('.') || name.includes('..') || name.includes('/') || name.includes('\\')) {
    return false;
  }
  return SAFE_AUDIO_FILE_RE.test(name);
}

/**
 * @brief Formate proprement un titre lisible depuis un nom de fichier audio.
 * @param {string} fileName Nom de fichier valide (ex. feliz-navidad.mp3).
 * @return {string} Titre formate (ex. Feliz Navidad).
 */
export function formatTrackTitle(fileName) {
  const base = String(fileName)
    .replace(/\.(mp3|m4a|ogg)$/i, '')
    .replace(/^\d{1,3}\s*[-_.]\s+/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!base) return 'Musique de Noël';
  const words = base.split(' ');
  return words
    .map((word, idx) => {
      const lower = word.toLowerCase();
      if (idx > 0 && idx < words.length - 1 && LOWER_TITLE_WORDS.has(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

/**
 * @brief Valide et assainit les entrees de manifest.json.
 * @param {unknown} data Objet JSON brut issu du manifeste.
 * @return {{ files: Set<string>, playlist: Array<{ file: string, title: string }> }}
 */
export function parseAudioManifest(data) {
  const raw = /** @type {any} */ (data);
  const rawFiles = Array.isArray(raw?.files) ? raw.files : [];
  const files = new Set(rawFiles.filter((f) => isSafeAudioFile(f)));
  const rawPlaylist = Array.isArray(raw?.playlist) ? raw.playlist : [];
  const seen = new Set();
  const playlist = [];
  for (const entry of rawPlaylist) {
    const file = entry && typeof entry.file === 'string' ? entry.file : '';
    if (!isSafeAudioFile(file) || seen.has(file)) continue;
    seen.add(file);
    files.add(file);
    const title = typeof entry.title === 'string' ? entry.title.trim().slice(0, 80) : '';
    playlist.push({ file, title: title || formatTrackTitle(file) });
  }
  return { files, playlist };
}

/**
 * @brief Cree le controleur UI du menu son et de la playlist (zero innerHTML).
 * @param {{
 *   btnMute?: HTMLElement|null,
 *   btnToggle: HTMLElement|null,
 *   currentLabel: HTMLElement|null,
 *   soundButtons: HTMLElement[],
 *   playlistSection: HTMLElement|null,
 *   playlistList: HTMLElement|null,
 *   btnNext: HTMLElement|null,
 *   btnDing?: HTMLElement|null,
 *   modeNames: Record<string, string>,
 *   onSelectTrack: (index: number, title: string) => Promise<void>,
 *   onNextTrack: () => Promise<void>,
 *   onToggleDing?: () => void
 * }} ui References DOM et callbacks.
 * @return {{ sync: (state: { mode: string, track: { file: string, title: string }|null, index: number }) => void, syncDing: (enabled: boolean) => void, render: (playlist: Array<{ file: string, title: string }>) => void }}
 */
export function createSoundPlaylistUi(ui) {
  /**
   * @brief Met a jour l'etat actif du bouton son, du bouton muet et des pistes affichees.
   * @param {{ mode: string, track: { file: string, title: string }|null, index: number }} state
   * @return {void}
   */
  function sync(state) {
    const mode = state?.mode ?? 'coupe';
    const isMuted = mode === 'coupe';
    const label = mode === 'noel' && state?.track ? state.track.title : (ui.modeNames[mode] ?? 'Playlist');
    for (const item of ui.soundButtons) {
      item.setAttribute('aria-pressed', String(item.getAttribute('data-sound') === mode));
    }
    if (ui.playlistList) {
      for (const btn of ui.playlistList.querySelectorAll('[data-track-index]')) {
        const active = mode === 'noel' && Number(btn.getAttribute('data-track-index')) === state.index;
        btn.setAttribute('aria-pressed', String(active));
      }
    }
    if (ui.currentLabel) ui.currentLabel.textContent = isMuted ? 'Playlist' : label;
    if (ui.btnToggle) {
      ui.btnToggle.dataset.active = String(!isMuted);
      ui.btnToggle.setAttribute('aria-label', `Playlist et ambiances : ${label}`);
    }
    if (ui.btnMute) {
      ui.btnMute.dataset.muted = String(isMuted);
      ui.btnMute.setAttribute('aria-pressed', String(isMuted));
      ui.btnMute.setAttribute('aria-label', isMuted ? 'Réactiver le son' : 'Couper le son');
    }
  }

  /**
   * @brief Construit les boutons de classiques de Noel via createElement et textContent.
   * @param {Array<{ file: string, title: string }>} playlist Liste des morceaux valides.
   * @return {void}
   */
  function render(playlist) {
    if (!ui.playlistSection || !ui.playlistList) return;
    ui.playlistList.replaceChildren();
    if (!playlist.length) {
      ui.playlistSection.hidden = true;
      return;
    }
    playlist.forEach((track, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sound-btn sound-track-btn';
      btn.dataset.trackIndex = String(index);
      btn.setAttribute('aria-pressed', 'false');
      btn.textContent = track.title;
      btn.addEventListener('click', () => {
        ui.onSelectTrack(index, track.title);
      });
      ui.playlistList.appendChild(btn);
    });
    ui.playlistSection.hidden = false;
  }

  ui.btnNext?.addEventListener('click', () => {
    ui.onNextTrack();
  });

  ui.btnDing?.addEventListener('click', () => {
    ui.onToggleDing?.();
  });

  /**
   * @brief Met a jour l'etat visuel ARIA de l'option ding cristallin par seconde.
   * @param {boolean} enabled Etat actif du ding.
   * @return {void}
   */
  function syncDing(enabled) {
    if (!ui.btnDing) return;
    ui.btnDing.setAttribute('aria-pressed', String(Boolean(enabled)));
  }

  return { sync, syncDing, render };
}

/**
 * @brief Cree le controleur UI du jukebox vinyle dans le salon (DOM pur, zero innerHTML).
 * @param {{
 *   panel: HTMLElement|null,
 *   list: HTMLElement|null,
 *   btnPlayPause: HTMLElement|null,
 *   btnNext: HTMLElement|null,
 *   ambienceButtons: HTMLElement[],
 *   onSelectTrack: (index: number, title: string) => Promise<void>,
 *   onTogglePlay: () => Promise<void>,
 *   onNextTrack: () => Promise<void>,
 *   onSelectAmbience: (mode: 'boite'|'cheminee'|'coupe') => Promise<void>
 * }} ui References DOM et callbacks.
 * @return {{ render: (playlist: Array<{ file: string, title: string }>) => void, sync: (state: { mode: string, track: { file: string, title: string }|null, index: number }) => void, setVisible: (visible: boolean) => void }}
 */
export function createVinylJukeboxUi(ui) {
  /**
   * @brief Met a jour l'etat actif des pistes, des ambiances et de la lecture du jukebox.
   * @param {{ mode: string, track: { file: string, title: string }|null, index: number }} state Etat audio courant.
   * @return {void}
   */
  function sync(state) {
    const mode = state?.mode ?? 'coupe';
    const isPlaying = mode !== 'coupe';
    if (ui.panel) ui.panel.dataset.playing = String(isPlaying);
    if (ui.list) {
      for (const btn of ui.list.querySelectorAll('[data-jukebox-track]')) {
        const active = mode === 'noel' && Number(btn.getAttribute('data-jukebox-track')) === state.index;
        btn.setAttribute('aria-pressed', String(active));
      }
    }
    for (const btn of ui.ambienceButtons) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-jukebox-sound') === mode));
    }
    if (ui.btnPlayPause) {
      ui.btnPlayPause.setAttribute('aria-pressed', String(isPlaying));
      ui.btnPlayPause.setAttribute('aria-label', isPlaying ? 'Mettre en pause' : 'Lire la musique');
    }
  }

  /**
   * @brief Reconstruit la liste scrollable des disques disponibles via createElement + textContent.
   * @param {Array<{ file: string, title: string }>} playlist Liste des pistes.
   * @return {void}
   */
  function render(playlist) {
    if (!ui.list) return;
    ui.list.replaceChildren();
    playlist.forEach((track, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sound-btn sound-track-btn jukebox-track-btn';
      btn.dataset.jukeboxTrack = String(index);
      btn.setAttribute('aria-pressed', 'false');
      btn.textContent = track.title;
      btn.addEventListener('click', () => {
        ui.onSelectTrack(index, track.title);
      });
      ui.list.appendChild(btn);
    });
  }

  /**
   * @brief Affiche ou masque le panneau jukebox vinyle.
   * @param {boolean} visible Visibilite souhaitee.
   * @return {void}
   */
  function setVisible(visible) {
    if (ui.panel) ui.panel.hidden = !visible;
  }

  ui.btnPlayPause?.addEventListener('click', () => {
    ui.onTogglePlay();
  });
  ui.btnNext?.addEventListener('click', () => {
    ui.onNextTrack();
  });
  for (const btn of ui.ambienceButtons) {
    btn.addEventListener('click', () => {
      const mode = /** @type {'boite'|'cheminee'|'coupe'} */ (btn.getAttribute('data-jukebox-sound') ?? 'coupe');
      ui.onSelectAmbience(mode);
    });
  }

  return { render, sync, setVisible };
}
