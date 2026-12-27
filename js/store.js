// Persistenza locale LAIR:
// - localStorage per schede, libreria, sessioni, biometria e sessione attiva
// - IndexedDB per salvare GIF/MP4/foto personalizzate dal rullino iPhone in modo permanente e offline.

window.LAIR_STORE = (function () {
  const STATE_KEY = 'lair_state_v1';
  const MEDIA_DB_NAME = 'lair_media_db_v1';
  const MEDIA_STORE_NAME = 'media_blobs';

  function uid(prefix = 'id') {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }

  function createInitialState() {
    const library = window.LAIR_SEED.buildLibrary();
    const templates = window.LAIR_SEED.buildTemplates(library);
    return {
      schemaVersion: 1,
      settings: {
        trainingGoal: 'balanced',
        restSoundEnabled: true,
        moveCompletedToBottom: false
      },
      biometrics: {
        latestHRVms: null,
        baseline7dHRVms: null,
        latestRHRbpm: null,
        baseline7dRHRbpm: null,
        lastNightSleepHours: null,
        lastWorkoutWatch: null, // { durationSeconds, activeCalories, avgHeartRate, maxHeartRate, syncedAt }
        syncedAt: null,
        hrvHistory: [] // [{ dateISO, value }]
      },
      library,
      templates,
      sessions: [],
      activeSession: null
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STATE_KEY);
      if (!raw) {
        const init = createInitialState();
        saveState(init);
        return init;
      }
      const parsed = JSON.parse(raw);
      if (!parsed.library || !parsed.templates) {
        const init = createInitialState();
        saveState(init);
        return init;
      }
      if (!parsed.settings) parsed.settings = { trainingGoal: 'balanced', restSoundEnabled: true, moveCompletedToBottom: false };
      if (!parsed.biometrics) parsed.biometrics = createInitialState().biometrics;
      if (!Array.isArray(parsed.biometrics.hrvHistory)) parsed.biometrics.hrvHistory = [];
      if (!Array.isArray(parsed.sessions)) parsed.sessions = [];
      return parsed;
    } catch (e) {
      const init = createInitialState();
      saveState(init);
      return init;
    }
  }

  function saveState(state) {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('Errore salvataggio localStorage:', err);
    }
  }

  function exportBackupJSON(state) {
    const payload = {
      app: 'LAIR',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      settings: state.settings,
      biometrics: state.biometrics,
      library: state.library,
      templates: state.templates,
      sessions: state.sessions
    };
    return JSON.stringify(payload, null, 2);
  }

  function importBackupJSON(jsonText, currentState, replaceExisting) {
    const parsed = JSON.parse(jsonText);
    if (!parsed || (!Array.isArray(parsed.templates) && !Array.isArray(parsed.library))) {
      throw new Error('File JSON non valido per LAIR.');
    }

    if (replaceExisting) {
      currentState.library = parsed.library || [];
      currentState.templates = parsed.templates || [];
      currentState.sessions = parsed.sessions || [];
      if (parsed.settings) currentState.settings = Object.assign({}, currentState.settings, parsed.settings);
      if (parsed.biometrics) currentState.biometrics = Object.assign({}, currentState.biometrics, parsed.biometrics);
      saveState(currentState);
      return { templates: currentState.templates.length, sessions: currentState.sessions.length, library: currentState.library.length };
    }

    // Merge senza duplicati
    const libIds = new Set(currentState.library.map((i) => i.id));
    let addedLib = 0;
    (parsed.library || []).forEach((item) => {
      if (!libIds.has(item.id)) { currentState.library.push(item); addedLib++; }
    });

    const tplIds = new Set(currentState.templates.map((t) => t.id));
    let addedTpl = 0;
    (parsed.templates || []).forEach((t) => {
      if (!tplIds.has(t.id)) { currentState.templates.push(t); addedTpl++; }
    });

    const sesIds = new Set(currentState.sessions.map((s) => s.id));
    let addedSes = 0;
    (parsed.sessions || []).forEach((s) => {
      if (!sesIds.has(s.id)) { currentState.sessions.push(s); addedSes++; }
    });

    saveState(currentState);
    return { templates: addedTpl, sessions: addedSes, library: addedLib };
  }

  // --- IndexedDB per GIF / Video / Foto Personalizzate ---

  function openMediaDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(MEDIA_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(MEDIA_STORE_NAME)) {
          db.createObjectStore(MEDIA_STORE_NAME, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveCustomMedia(mediaKey, fileBlob, mimeType) {
    const db = await openMediaDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(MEDIA_STORE_NAME, 'readwrite');
      tx.objectStore(MEDIA_STORE_NAME).put({
        key: mediaKey,
        blob: fileBlob,
        mimeType: mimeType || fileBlob.type || 'image/gif',
        updatedAt: Date.now()
      });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function getCustomMedia(mediaKey) {
    if (!mediaKey) return null;
    try {
      const db = await openMediaDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(MEDIA_STORE_NAME, 'readonly');
        const req = tx.objectStore(MEDIA_STORE_NAME).get(mediaKey);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return null;
    }
  }

  async function deleteCustomMedia(mediaKey) {
    if (!mediaKey) return;
    try {
      const db = await openMediaDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(MEDIA_STORE_NAME, 'readwrite');
        tx.objectStore(MEDIA_STORE_NAME).delete(mediaKey);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
      });
    } catch {}
  }

  return {
    uid,
    createInitialState,
    loadState,
    saveState,
    exportBackupJSON,
    importBackupJSON,
    saveCustomMedia,
    getCustomMedia,
    deleteCustomMedia
  };
})();
