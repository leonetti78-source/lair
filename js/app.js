// LAIR — App PWA Principale (Vanilla JS, Zero dipendenze, Offline-First, Mobile One-Handed UX)
(function () {
  const Store = window.LAIR_STORE;
  const Coach = window.LAIR_COACH;
  const AudioFX = window.LAIR_AUDIO;
  const Charts = window.LAIR_CHARTS;
  const Enums = window.LAIR_ENUMS;

  let state = Store.loadState();

  // Stato UI effimero (non persistito tranne sessione attiva)
  const ui = {
    tab: 'home', // 'home' | 'library' | 'history' | 'settings'
    inWorkout: false,
    openedExerciseId: null,
    previewTemplateId: null,
    notePopoverOpen: false,

    // Libreria ricerca & filtri
    libSearch: '',
    libCategory: null,
    libEquipment: null,

    // Storico grafico selezionato
    historySelectedExercise: '',

    // Modali / Sheet attivi
    modal: null, // { type: 'guide'|'summary'|'bioSync'|'templateEditor'|'libEditor'|'libPicker'|'sessionDetail'|'shortcutGuide', payload }
    replaceOnImport: false,

    // Timer recupero & serie a tempo (in memoria)
    restEndMs: null,
    restTotalSec: 0,
    lastRestTickSec: -1,

    timedSetKey: null, // `${exId}:${setIdx}`
    timedStartMs: null,
    timedTargetSec: 0,
    timedSideSwitched: false,

    // Cache ObjectURL per media IndexedDB + stato play/pausa GIF al tocco
    mediaUrlCache: {},
    playingMediaKey: null
  };

  // --- Utilities ---

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return h > 0 ? `${h}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
  }

  function fmtDurShort(sec) {
    if (sec >= 60 && sec % 60 === 0) return `${sec / 60} min`;
    if (sec >= 60) return `${Math.floor(sec / 60)}m ${sec % 60}s`;
    return `${sec}"`;
  }

  function fmtEstMin(sec) {
    if (sec <= 0) return '0 min';
    return `~${Math.ceil(sec / 60)} min`;
  }

  function targetSummary(ex) {
    const sets = ex.setsCount || (ex.sets ? ex.sets.length : 1);
    if (ex.metricMode === 'duration') {
      const d = fmtDurShort(ex.durationSeconds || ex.targetDurationSeconds || 0);
      return `${sets} × ${ex.isUnilateral ? d + '/' + d : d}`;
    }
    const r = ex.targetReps || 0;
    return `${sets} × ${ex.isUnilateral ? r + '/' + r : r}`;
  }

  function estimateExerciseRemainingSec(exLog) {
    const remSets = (exLog.sets || []).filter((s) => !s.isCompleted).length;
    if (remSets <= 0) return 0;
    let work = 0;
    if (exLog.metricMode === 'duration') {
      const d = exLog.targetDurationSeconds || 30;
      work = exLog.isUnilateral ? d * 2 + 6 : d;
    } else {
      const raw = Math.max(15, (exLog.targetReps || 8) * 4);
      work = exLog.isUnilateral ? raw * 2 + 8 : raw;
    }
    const rests = Math.max(0, remSets - 1) * (exLog.restSeconds || 0);
    return remSets * work + rests + 15;
  }

  function estimateTemplateMinutes(tpl) {
    let total = 0;
    (tpl.blocks || []).forEach((b) => {
      (b.exercises || []).forEach((e) => {
        const work = e.metricMode === 'duration'
          ? (e.durationSeconds || 30) * (e.isUnilateral ? 2 : 1)
          : Math.max(15, (e.targetReps || 8) * 4) * (e.isUnilateral ? 2 : 1);
        total += (e.setsCount || 1) * work + Math.max(0, (e.setsCount || 1) - 1) * (e.restSeconds || 0) + 25;
      });
    });
    return Math.max(1, Math.ceil(total / 60));
  }

  function showToast(msg) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    root.innerHTML = `<div class="toast">${esc(msg)}</div>`;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => { root.innerHTML = ''; }, 3200);
  }

  function findPreviousExLog(exerciseName) {
    const key = (exerciseName || '').toLowerCase();
    const sorted = [...state.sessions].sort((a, b) => new Date(b.startDate) - new Date(a.startDate));
    for (const s of sorted) {
      const found = (s.exerciseLogs || []).find(
        (e) => e.exerciseName.toLowerCase() === key && (e.sets || []).some((st) => st.isCompleted)
      );
      if (found) return found;
    }
    return null;
  }

  function previousPerfText(exLog) {
    const prev = findPreviousExLog(exLog.exerciseName);
    if (!prev) return 'Ultima volta: Prima sessione';
    const done = prev.sets.filter((s) => s.isCompleted);
    const best = done.reduce((a, b) => ((b.weightKg || 0) > (a.weightKg || 0) ? b : a), done[0]);
    if (prev.metricMode === 'duration') {
      const d = fmtDurShort(best.durationCompletedSeconds || prev.targetDurationSeconds);
      return `Ultima volta: ${done.length} × ${prev.isUnilateral ? d + '/' + d : d}`;
    }
    const r = prev.isUnilateral ? `${best.repsCompleted}/${best.repsCompleted}` : `${best.repsCompleted}`;
    return best.weightKg > 0 ? `Ultima volta: ${Coach.formatKg(best.weightKg)} × ${r}` : `Ultima volta: Corpo libero × ${r}`;
  }

  function getRestRemaining() {
    if (!ui.restEndMs) return 0;
    return Math.max(0, Math.ceil((ui.restEndMs - Date.now()) / 1000));
  }

  // --- Intercettazione URL Apple Comandi Rapidi (#sync?hrv=...&rhr=...&sleep=...&kcal=...&hrAvg=...&hrMax=...&dur=...) ---

  function handleShortcutSyncFromURL() {
    const hash = window.location.hash || '';
    const search = window.location.search || '';
    let queryStr = '';
    if (hash.startsWith('#sync?')) queryStr = hash.slice(6);
    else if (search.includes('hrv=') || search.includes('rhr=') || search.includes('kcal=') || search.includes('sleep=')) queryStr = search.slice(1);
    if (!queryStr) return;

    const params = new URLSearchParams(queryStr);
    const num = (k) => {
      const v = params.get(k);
      if (v == null || v === '') return null;
      const parsed = parseFloat(String(v).replace(',', '.'));
      return Number.isFinite(parsed) ? parsed : null;
    };

    const hrv = num('hrv');
    const hrv7 = num('hrv7');
    const rhr = num('rhr');
    const rhr7 = num('rhr7');
    const sleep = num('sleep');
    const kcal = num('kcal');
    const hrAvg = num('hrAvg');
    const hrMax = num('hrMax');
    const dur = num('dur');

    const bio = state.biometrics;
    if (hrv != null) {
      bio.latestHRVms = hrv;
      const todayKey = new Date().toISOString().slice(0, 10);
      bio.hrvHistory = (bio.hrvHistory || []).filter((p) => p.dateISO !== todayKey);
      bio.hrvHistory.push({ dateISO: todayKey, value: hrv });
      bio.hrvHistory = bio.hrvHistory.slice(-14);
      if (hrv7 == null && bio.hrvHistory.length >= 2) {
        bio.baseline7dHRVms = bio.hrvHistory.slice(-7).reduce((a, b) => a + b.value, 0) / Math.min(7, bio.hrvHistory.length);
      }
    }
    if (hrv7 != null) bio.baseline7dHRVms = hrv7;
    if (rhr != null) bio.latestRHRbpm = rhr;
    if (rhr7 != null) bio.baseline7dRHRbpm = rhr7;
    if (sleep != null) bio.lastNightSleepHours = sleep;
    if (kcal != null || hrAvg != null || hrMax != null || dur != null) {
      bio.lastWorkoutWatch = {
        activeCalories: kcal,
        avgHeartRate: hrAvg,
        maxHeartRate: hrMax,
        durationSeconds: dur,
        syncedAt: new Date().toISOString()
      };
      // Collega subito all'ultima sessione se svolta oggi e non ancora collegata
      if (state.sessions.length > 0) {
        const latest = state.sessions[0];
        const ageHours = (Date.now() - new Date(latest.startDate).getTime()) / 3600000;
        if (ageHours < 12) {
          latest.watchMetrics = Object.assign({}, bio.lastWorkoutWatch);
        }
      }
    }
    bio.syncedAt = new Date().toISOString();
    Store.saveState(state);

    // Pulisce l'URL
    history.replaceState(null, '', window.location.pathname);
    showToast('Dati Apple Salute / Watch sincronizzati in LAIR');
  }

  function posterUrlFor(assetName) {
    if (!assetName) return '';
    const base = assetName.replace(/\.(gif|mp4|mov|m4v|png|jpg|jpeg)$/i, '');
    return `./gifs/${encodeURIComponent(base + '.png')}`;
  }

  function gifUrlFor(assetName) {
    if (!assetName) return '';
    return `./gifs/${encodeURIComponent(assetName)}`;
  }

  function renderExerciseThumb(assetName, badgeText, badgeColor, isDone) {
    const poster = posterUrlFor(assetName);
    return `
      <div class="ex-thumb-wrap">
        ${poster ? `<img src="${poster}" alt="" loading="lazy" onerror="this.style.display='none'" />` : ''}
        <span class="ex-thumb-pill" style="color:${isDone ? 'var(--success)' : badgeColor};">${esc(badgeText)}</span>
        ${isDone ? '<span class="ex-thumb-done-check">✓</span>' : ''}
      </div>
    `;
  }

  function renderHeroMediaBox(mediaKey, assetName, heightPx) {
    const isPlaying = ui.playingMediaKey === mediaKey;
    const poster = posterUrlFor(assetName);
    const gifUrl = gifUrlFor(assetName);
    const src = isPlaying ? gifUrl : poster;
    const styleH = heightPx ? `style="height:${heightPx}px;"` : '';
    return `
      <div class="media-box ${isPlaying ? 'playing' : ''}" ${styleH} data-action="toggle-media-play" data-media-key="${esc(mediaKey)}" data-asset-name="${esc(assetName)}">
        <div class="media-slot" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;">
          ${src ? `
            <img src="${src}" alt="${esc(assetName)}" onerror="this.parentElement.innerHTML='<div class=\\'media-fallback\\'><div style=\\'font-size:14px;font-weight:800;\\'>Figura pronta</div><span class=\\'media-filename-pill\\'>${esc(assetName || 'esercizio.gif')}</span><div style=\\'font-size:11px;color:var(--text-muted);\\'>Tocca + Media per associare una GIF o foto</div></div>'" />
          ` : `
            <div class="media-fallback">
              <div style="font-size:14px;font-weight:800;">Figura pronta</div>
              <span class="media-filename-pill">${esc(assetName || 'esercizio.gif')}</span>
              <div style="font-size:11px;color:var(--text-muted);">Tocca «+ Media» per associare una GIF o foto</div>
            </div>
          `}
        </div>
        ${src ? `<span class="media-play-pill ${isPlaying ? 'live' : ''}">${isPlaying ? '⏸ Ferma GIF' : '▶ Tocca per GIF'}</span>` : ''}
        <label class="media-upload-btn" onclick="event.stopPropagation()">
          + Media
          <input type="file" accept="image/*,video/*" hidden data-upload-media="${esc(mediaKey)}" />
        </label>
      </div>
    `;
  }

  // --- Media Loader (sovrascrive solo se l'utente ha caricato un media custom in IndexedDB) ---

  async function hydrateMediaElements() {
    const els = document.querySelectorAll('[data-media-key]');
    for (const box of els) {
      const key = box.getAttribute('data-media-key');
      const loaded = await Store.getCustomMedia(key);
      if (loaded && loaded.blob) {
        if (!ui.mediaUrlCache[key]) {
          ui.mediaUrlCache[key] = URL.createObjectURL(loaded.blob);
        }
        const url = ui.mediaUrlCache[key];
        const isVideo = (loaded.mimeType || '').startsWith('video/');
        const slot = box.querySelector('.media-slot');
        if (slot) {
          slot.innerHTML = isVideo
            ? `<video src="${url}" autoplay loop muted playsinline></video>`
            : `<img src="${url}" alt="Esecuzione" />`;
        }
      }
    }
  }

  // --- Avvio / Gestione Sessione Attiva ---

  function startSession(templateId) {
    AudioFX.unlock();
    const tpl = state.templates.find((t) => t.id === templateId);
    if (!tpl) return;

    const exerciseLogs = [];
    let order = 0;
    (tpl.blocks || []).forEach((block) => {
      (block.exercises || []).forEach((ex) => {
        const prev = findPreviousExLog(ex.name);
        const prevMaxKg = prev ? prev.sets.filter((s) => s.isCompleted).reduce((m, s) => Math.max(m, s.weightKg || 0), 0) : 0;
        const initKg = prevMaxKg > 0 ? prevMaxKg : (ex.defaultWeightKg || 0);

        const sets = [];
        for (let i = 0; i < (ex.setsCount || 1); i++) {
          const prevSetKg = prev && prev.sets[i] && prev.sets[i].weightKg > 0 ? prev.sets[i].weightKg : initKg;
          sets.push({
            setNumber: i + 1,
            label: (ex.roundLabels && ex.roundLabels[i]) ? ex.roundLabels[i] : null,
            weightKg: prevSetKg,
            repsCompleted: ex.targetReps || 0,
            durationCompletedSeconds: ex.durationSeconds || 0,
            isCompleted: false
          });
        }

        exerciseLogs.push({
          id: Store.uid('exlog'),
          templateExId: ex.id,
          libraryItemId: ex.libraryItemId || null,
          exerciseName: ex.name,
          blockName: block.name,
          blockType: block.blockType,
          blockRounds: block.rounds || 1,
          sortOrder: order++,
          metricMode: ex.metricMode,
          targetReps: ex.targetReps,
          isUnilateral: !!ex.isUnilateral,
          targetDurationSeconds: ex.durationSeconds || 0,
          restSeconds: ex.restSeconds || 0,
          personalNotes: ex.personalNotes || '',
          guidePosture: ex.guidePosture || '',
          guideTrajectory: ex.guideTrajectory || '',
          guideBreathing: ex.guideBreathing || '',
          guideCommonMistakes: ex.guideCommonMistakes || '',
          mediaAssetName: ex.mediaAssetName || '',
          sets
        });
      });
    });

    state.activeSession = {
      id: Store.uid('ses'),
      templateId: tpl.id,
      templateName: tpl.name,
      startDate: new Date().toISOString(),
      trainingGoal: state.settings.trainingGoal,
      exerciseLogs
    };
    ui.inWorkout = true;
    ui.openedExerciseId = null;
    ui.restEndMs = null;
    ui.timedSetKey = null;
    Store.saveState(state);
    render();
  }

  function startRestTimer(seconds) {
    if (!seconds || seconds <= 0) return;
    ui.restTotalSec = seconds;
    ui.restEndMs = Date.now() + seconds * 1000;
    ui.lastRestTickSec = -1;
    render();
  }

  function adjustRestTimer(delta) {
    if (!ui.restEndMs) {
      if (delta > 0) startRestTimer(delta);
      return;
    }
    const newEnd = ui.restEndMs + delta * 1000;
    const rem = Math.ceil((newEnd - Date.now()) / 1000);
    if (rem <= 0) {
      ui.restEndMs = null;
      ui.restTotalSec = 0;
    } else {
      ui.restEndMs = newEnd;
      ui.restTotalSec = Math.max(ui.restTotalSec, rem);
    }
    render();
  }

  function finishSession() {
    const ses = state.activeSession;
    if (!ses) return;

    const endMs = Date.now();
    const elapsedSec = Math.max(1, Math.floor((endMs - new Date(ses.startDate).getTime()) / 1000));
    const bio = state.biometrics;
    const recs = [];

    let totalVolume = 0;
    ses.exerciseLogs.forEach((ex) => {
      const done = ex.sets.filter((s) => s.isCompleted);
      const side = ex.isUnilateral ? 2 : 1;
      done.forEach((s) => {
        totalVolume += (Number(s.weightKg) || 0) * (Number(s.repsCompleted) || 0) * side;
      });
      if (done.length > 0) {
        const prev = findPreviousExLog(ex.exerciseName);
        const rec = Coach.recommendationForExercise(ex, prev, bio, ses.trainingGoal);
        ex.coachSummaryNote = `${rec.badgeTitle} — ${rec.numericRationale}`;
        recs.push(rec);
      }
    });

    // Collega ultimo workout Apple Watch se sincronizzato nelle ultime 3 ore
    let watchMetrics = null;
    if (bio.lastWorkoutWatch && bio.lastWorkoutWatch.syncedAt) {
      const diffH = (Date.now() - new Date(bio.lastWorkoutWatch.syncedAt).getTime()) / 3600000;
      if (diffH < 3) watchMetrics = Object.assign({}, bio.lastWorkoutWatch);
    }

    const finished = {
      id: ses.id,
      templateId: ses.templateId,
      templateName: ses.templateName,
      startDate: ses.startDate,
      endDate: new Date(endMs).toISOString(),
      elapsedSeconds: elapsedSec,
      trainingGoal: ses.trainingGoal,
      totalVolumeKg: Math.round(totalVolume),
      watchMetrics,
      biometricsSnapshot: {
        latestHRVms: bio.latestHRVms,
        baseline7dHRVms: bio.baseline7dHRVms,
        latestRHRbpm: bio.latestRHRbpm,
        baseline7dRHRbpm: bio.baseline7dRHRbpm,
        lastNightSleepHours: bio.lastNightSleepHours
      },
      exerciseLogs: ses.exerciseLogs
    };

    state.sessions.unshift(finished);
    state.activeSession = null;
    ui.inWorkout = false;
    ui.openedExerciseId = null;
    ui.restEndMs = null;
    ui.timedSetKey = null;
    Store.saveState(state);

    ui.modal = { type: 'summary', payload: { session: finished, recommendations: recs } };
    render();
  }

  // --- Ticker 1 Hz per Cronometro, Recupero e Serie a Tempo ---

  setInterval(() => {
    if (!state.activeSession && !ui.restEndMs) return;

    // Aggiorna cronometro live senza rifare render completo (fluidità 60fps!)
    const swEl = document.getElementById('live-stopwatch');
    if (swEl && state.activeSession) {
      const elapsed = Math.floor((Date.now() - new Date(state.activeSession.startDate).getTime()) / 1000);
      swEl.textContent = fmtTime(elapsed);
    }

    // Controlla timer recupero
    if (ui.restEndMs) {
      const rem = Math.ceil((ui.restEndMs - Date.now()) / 1000);
      if (rem <= 0) {
        ui.restEndMs = null;
        ui.restTotalSec = 0;
        AudioFX.restFinished(state.settings.restSoundEnabled);
        showToast('Recupero terminato — pronto per la prossima serie');
        render();
      } else {
        if (rem <= 3 && rem !== ui.lastRestTickSec) {
          ui.lastRestTickSec = rem;
          AudioFX.countdownTick(state.settings.restSoundEnabled);
        }
        const clockEl = document.getElementById('rest-clock-val');
        const fillEl = document.getElementById('rest-progress-fill');
        if (clockEl) {
          clockEl.textContent = fmtTime(rem);
          clockEl.style.color = rem <= 5 ? 'var(--amber)' : 'var(--text)';
        }
        if (fillEl && ui.restTotalSec > 0) {
          fillEl.style.width = `${Math.min(100, (rem / ui.restTotalSec) * 100)}%`;
        }
      }
    }

    // Controlla timer serie a tempo
    if (ui.timedSetKey && ui.timedStartMs && state.activeSession) {
      const elapsed = Math.floor((Date.now() - ui.timedStartMs) / 1000);
      const rem = ui.timedTargetSec - elapsed;
      const [exId, setIdxStr] = ui.timedSetKey.split(':');
      const setIdx = parseInt(setIdxStr, 10);
      const exLog = state.activeSession.exerciseLogs.find((e) => e.id === exId);

      if (rem <= 0) {
        ui.timedSetKey = null;
        ui.timedStartMs = null;
        if (exLog && exLog.sets[setIdx] && !exLog.sets[setIdx].isCompleted) {
          exLog.sets[setIdx].isCompleted = true;
          AudioFX.setCompleted(state.settings.restSoundEnabled);
          if (exLog.restSeconds > 0) startRestTimer(exLog.restSeconds);
          Store.saveState(state);
        }
        render();
      } else {
        if (!ui.timedSideSwitched && exLog && exLog.isUnilateral && rem <= ui.timedTargetSec / 2) {
          ui.timedSideSwitched = true;
          AudioFX.sideSwitch(state.settings.restSoundEnabled);
          showToast('CAMBIO LATO!');
          render();
        }
        const tEl = document.getElementById('timed-set-clock');
        if (tEl) tEl.textContent = `Ferma ${fmtTime(rem)}`;
      }
    }
  }, 500);

  // --- Rendering Principale ---

  function render() {
    const app = document.getElementById('app');
    if (ui.inWorkout && state.activeSession) {
      if (ui.openedExerciseId) {
        app.innerHTML = renderExerciseExecution();
      } else {
        app.innerHTML = renderWorkoutDashboard();
      }
    } else if (ui.previewTemplateId) {
      app.innerHTML = renderTemplatePreview();
    } else {
      let body = '';
      if (ui.tab === 'home') body = renderHome();
      else if (ui.tab === 'library') body = renderLibrary();
      else if (ui.tab === 'history') body = renderHistory();
      else body = renderSettings();
      app.innerHTML = body + renderTabBar();
    }

    renderModal();
    hydrateMediaElements();
  }

  // --- TAB 1: HOME ---

  function renderHome() {
    const goal = state.settings.trainingGoal;
    const goalObj = Enums.TRAINING_GOALS.find((g) => g.id === goal) || Enums.TRAINING_GOALS[1];
    const readiness = Coach.evaluateReadiness(state.biometrics, goal);
    const bio = state.biometrics;
    const hPct = Coach.hrvDeltaPct(bio);
    const rDelta = Coach.rhrDeltaBpm(bio);

    const resumeBanner = state.activeSession ? `
      <button class="card" data-action="resume-workout" style="border:1.5px solid var(--accent);background:var(--surface-elev);display:flex;align-items:center;justify-content:space-between;text-align:left;width:100%;">
        <div>
          <div class="section-kicker" style="color:var(--accent);">SESSIONE IN CORSO</div>
          <div style="font-size:16px;font-weight:800;margin-top:2px;">${esc(state.activeSession.templateName)}</div>
        </div>
        <span class="pill-btn accent">RIPRENDI</span>
      </button>
    ` : '';

    const templatesHTML = state.templates.map((tpl) => {
      const totalEx = (tpl.blocks || []).reduce((a, b) => a + (b.exercises || []).length, 0);
      const mins = estimateTemplateMinutes(tpl);
      const pills = (tpl.blocks || []).map((b) => {
        const bt = Enums.BLOCK_TYPES[b.blockType] || Enums.BLOCK_TYPES.strength;
        return `<span class="block-pill" style="background:${bt.color}22;color:${bt.color};">${esc(b.name)}${b.rounds > 1 ? ` (${b.rounds}x)` : ''}</span>`;
      }).join('');

      return `
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
            <button style="flex:1;text-align:left;" data-action="preview-template" data-id="${esc(tpl.id)}">
              <div style="font-size:20px;font-weight:900;">${esc(tpl.name)}</div>
              ${tpl.subtitle ? `<div style="font-size:12px;color:var(--text-2);margin-top:3px;">${esc(tpl.subtitle)}</div>` : ''}
            </button>
            <button class="icon-circle-btn" data-action="edit-template" data-id="${esc(tpl.id)}" title="Modifica scheda">✎</button>
          </div>
          <div class="block-pills" style="margin:12px 0;" data-action="preview-template" data-id="${esc(tpl.id)}">${pills}</div>
          <div style="font-size:12px;color:var(--text-2);margin-bottom:12px;display:flex;gap:14px;">
            <span>${totalEx} esercizi</span>
            <span>~${mins} min</span>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1.45fr;gap:8px;">
            <button class="btn-secondary" data-action="preview-template" data-id="${esc(tpl.id)}" style="min-height:54px;">Visualizza</button>
            <button class="btn-primary" data-action="start-session" data-id="${esc(tpl.id)}" style="min-height:54px;">▶ AVVIA</button>
          </div>
        </div>
      `;
    }).join('');

    return `
      <header class="top-bar">
        <div class="brand-lockup">
          <img src="./icons/apple-touch-icon.png" alt="LAIR" class="brand-icon" />
          <span class="brand-name">LAIR</span>
        </div>
        <button class="pill-btn cyan" data-action="open-bio-sync">♥ Apple Salute</button>
      </header>
      <main class="main-content">
        ${resumeBanner}

        <section class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span class="section-kicker">OBIETTIVO SMART COACH</span>
            <span style="font-size:12px;font-weight:800;color:${goalObj.color};">${esc(goalObj.name)}</span>
          </div>
          <div class="goal-grid">
            ${Enums.TRAINING_GOALS.map((g) => `
              <button class="goal-tile ${g.id === goal ? 'active' : ''}" data-action="set-goal" data-goal="${g.id}" style="${g.id === goal ? `background:${g.color};` : ''}">
                <span>${esc(g.short)}</span>
              </button>
            `).join('')}
          </div>
          <div style="font-size:12px;color:var(--text-2);">${esc(goalObj.subtitle)}</div>
        </section>

        <section class="card" style="border-color:${readiness.color}55;">
          <div class="readiness-head">
            <div>
              <div class="section-kicker">PRONTI AL CARICO • WATCH ULTRA 3</div>
              <div style="font-size:15px;font-weight:800;margin-top:4px;line-height:1.25;">${esc(readiness.headline)}</div>
            </div>
            <div class="score-ring" style="border-color:${readiness.color};color:${readiness.color};">${readiness.score}</div>
          </div>

          <div class="bio-grid">
            <div class="bio-chip">
              <div class="bio-chip-label">HRV</div>
              <div class="bio-chip-val">${bio.latestHRVms != null ? Math.round(bio.latestHRVms) + ' ms' : '--'}${hPct != null ? `<span class="bio-chip-delta">${hPct >= 0 ? '+' : ''}${Math.round(hPct)}%</span>` : ''}</div>
            </div>
            <div class="bio-chip">
              <div class="bio-chip-label">FC Riposo</div>
              <div class="bio-chip-val">${bio.latestRHRbpm != null ? Math.round(bio.latestRHRbpm) + ' bpm' : '--'}${rDelta != null ? `<span class="bio-chip-delta">${rDelta >= 0 ? '+' : ''}${Math.round(rDelta)}</span>` : ''}</div>
            </div>
            <div class="bio-chip">
              <div class="bio-chip-label">Sonno</div>
              <div class="bio-chip-val">${bio.lastNightSleepHours != null ? Number(bio.lastNightSleepHours).toFixed(1) + 'h' : '--'}</div>
            </div>
          </div>

          <div style="font-size:12px;color:var(--text-2);line-height:1.4;">${esc(readiness.numericExplanation)}</div>
          <div style="font-size:12px;font-weight:600;color:${goalObj.color};margin-top:6px;line-height:1.4;">${esc(readiness.goalGuidance)}</div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px;">
            <button class="btn-secondary cyan" data-action="run-apple-shortcut">↻ Sincronizza Watch</button>
            <button class="btn-secondary" data-action="open-bio-sync">✎ Inserisci / Guida</button>
          </div>
        </section>

        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;">
          <span class="section-kicker">LE TUE SCHEDE</span>
          <button class="pill-btn accent" data-action="new-template">+ Nuova Scheda</button>
        </div>

        ${templatesHTML}
      </main>
    `;
  }

  // --- ANTEPRIMA SESSIONE (SENZA AVVIARE L'ALLENAMENTO) ---

  function renderTemplatePreview() {
    const tpl = state.templates.find((t) => t.id === ui.previewTemplateId);
    if (!tpl) { ui.previewTemplateId = null; return renderHome(); }

    const totalEx = (tpl.blocks || []).reduce((a, b) => a + (b.exercises || []).length, 0);
    const mins = estimateTemplateMinutes(tpl);

    const blocksHTML = (tpl.blocks || []).map((b, bIdx) => {
      const bt = Enums.BLOCK_TYPES[b.blockType] || Enums.BLOCK_TYPES.strength;
      const cards = (b.exercises || []).map((ex, eIdx) => {
        const prev = findPreviousExLog(ex.name);
        const prevMaxKg = prev ? prev.sets.filter((s) => s.isCompleted).reduce((m, s) => Math.max(m, s.weightKg || 0), 0) : 0;
        const shownKg = prevMaxKg > 0 ? prevMaxKg : (ex.defaultWeightKg || 0);

        return `
          <button class="ex-compact-card" data-action="preview-exercise" data-b="${bIdx}" data-e="${eIdx}">
            ${renderExerciseThumb(ex.mediaAssetName, `${ex.setsCount || 1}×`, bt.color, false)}
            <div style="flex:1;min-width:0;">
              <div class="ex-card-name">${esc(ex.name)} ${ex.personalNotes ? '<span style="color:var(--amber);font-size:12px;">●</span>' : ''}</div>
              <div class="ex-card-meta">
                <span>${esc(targetSummary(ex))}</span>
                ${ex.restSeconds > 0 ? `<span>⏱ ${ex.restSeconds}s</span>` : ''}
                ${shownKg > 0 ? `<span style="color:var(--accent);font-weight:700;">${Coach.formatKg(shownKg)}</span>` : ''}
              </div>
            </div>
            <span style="color:var(--text-muted);font-weight:800;">›</span>
          </button>
        `;
      }).join('');

      return `
        <div>
          <div class="block-header-row">
            <div class="block-title" style="color:${bt.color};">
              <span>${esc(b.name)}</span>
              ${b.rounds > 1 ? `<span class="rounds-badge" style="background:${bt.color};">${b.rounds} GIRI</span>` : ''}
            </div>
            <span style="font-size:12px;color:var(--text-muted);font-weight:700;">${(b.exercises || []).length} es.</span>
          </div>
          ${cards}
        </div>
      `;
    }).join('');

    return `
      <header class="top-bar">
        <button class="pill-btn" data-action="close-preview">‹ Schede</button>
        <span class="top-title">${esc(tpl.name)}</span>
        <button class="pill-btn" data-action="edit-template" data-id="${esc(tpl.id)}">✎ Modifica</button>
      </header>

      <main class="main-content no-tabbar">
        <div class="card" style="padding:13px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span class="section-kicker" style="color:var(--cyan);">ANTEPRIMA SCHEDA • TIMER FERMO</span>
            <span style="font-size:12px;color:var(--text-2);font-weight:700;">${totalEx} es. • ~${mins} min</span>
          </div>
          ${tpl.subtitle ? `<div style="font-size:13px;color:var(--text-2);margin-top:5px;">${esc(tpl.subtitle)}</div>` : ''}
          <div style="font-size:11px;color:var(--text-muted);margin-top:6px;">Tocca qualsiasi esercizio per vedere la GIF dimostrativa, la guida e le note senza iniziare l'allenamento.</div>
        </div>

        ${blocksHTML}

        <button class="btn-primary" data-action="start-session" data-id="${esc(tpl.id)}" style="margin-top:6px;">▶ AVVIA ${esc(tpl.name.toUpperCase())}</button>
      </main>
    `;
  }

  // --- WORKOUT DASHBOARD (NON SEQUENZIALE) ---

  function renderWorkoutDashboard() {
    const ses = state.activeSession;
    const elapsed = Math.floor((Date.now() - new Date(ses.startDate).getTime()) / 1000);
    const totalCount = ses.exerciseLogs.length;
    const completedCount = ses.exerciseLogs.filter((e) => e.sets.length > 0 && e.sets.every((s) => s.isCompleted)).length;
    const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
    const restRem = getRestRemaining();
    const estRemSec = ses.exerciseLogs.reduce((a, e) => a + estimateExerciseRemainingSec(e), 0) + restRem;

    // Raggruppa per blocco mantenendo ordine
    const groups = [];
    const groupMap = {};
    ses.exerciseLogs.forEach((ex) => {
      const k = `${ex.blockType}|${ex.blockName}|${ex.blockRounds}`;
      if (!groupMap[k]) {
        groupMap[k] = { key: k, name: ex.blockName, type: ex.blockType, rounds: ex.blockRounds, items: [] };
        groups.push(groupMap[k]);
      }
      groupMap[k].items.push(ex);
    });

    const blocksHTML = groups.map((g) => {
      const bt = Enums.BLOCK_TYPES[g.type] || Enums.BLOCK_TYPES.strength;
      let list = [...g.items];
      if (state.settings.moveCompletedToBottom) {
        list.sort((a, b) => {
          const aDone = a.sets.every((s) => s.isCompleted);
          const bDone = b.sets.every((s) => s.isCompleted);
          if (aDone !== bDone) return aDone ? 1 : -1;
          return a.sortOrder - b.sortOrder;
        });
      }
      const doneInBlock = list.filter((e) => e.sets.every((s) => s.isCompleted)).length;

      const cards = list.map((ex) => {
        const doneSets = ex.sets.filter((s) => s.isCompleted).length;
        const isDone = ex.sets.length > 0 && doneSets === ex.sets.length;
        const maxKg = ex.sets.filter((s) => s.isCompleted).reduce((m, s) => Math.max(m, s.weightKg || 0), 0);

        return `
          <button class="ex-compact-card ${isDone ? 'completed' : ''}" data-action="open-exercise" data-id="${esc(ex.id)}">
            ${renderExerciseThumb(ex.mediaAssetName, `${doneSets}/${ex.sets.length}`, bt.color, isDone)}
            <div style="flex:1;min-width:0;">
              <div class="ex-card-name">${esc(ex.exerciseName)} ${ex.personalNotes ? '<span style="color:var(--amber);font-size:12px;">●</span>' : ''}</div>
              <div class="ex-card-meta">
                <span>${esc(targetSummary(ex))}</span>
                ${ex.restSeconds > 0 ? `<span>⏱ ${ex.restSeconds}s</span>` : ''}
                ${maxKg > 0 ? `<span style="color:var(--accent);font-weight:700;">${Coach.formatKg(maxKg)}</span>` : ''}
              </div>
            </div>
            <span style="color:var(--text-muted);font-weight:800;">›</span>
          </button>
        `;
      }).join('');

      return `
        <div>
          <div class="block-header-row">
            <div class="block-title" style="color:${bt.color};">
              <span>${esc(g.name)}</span>
              ${g.rounds > 1 ? `<span class="rounds-badge" style="background:${bt.color};">${g.rounds} GIRI</span>` : ''}
            </div>
            <span style="font-size:12px;color:var(--text-muted);font-weight:700;">${doneInBlock}/${list.length}</span>
          </div>
          ${cards}
        </div>
      `;
    }).join('');

    return `
      <header class="workout-sticky-header">
        <div class="workout-nav-row">
          <button class="pill-btn" data-action="minimize-workout">↓ Riduci</button>
          <span style="font-size:15px;font-weight:900;">${esc(ses.templateName)}</span>
          <button class="pill-btn accent" data-action="confirm-finish">Fine</button>
        </div>
        <div class="kpi-row">
          <div>
            <div class="kpi-label">TRASCORSO</div>
            <div class="kpi-val" id="live-stopwatch">${fmtTime(elapsed)}</div>
          </div>
          <div style="text-align:center;">
            <div class="kpi-label">RESIDUO STIMATO</div>
            <div class="kpi-val" style="color:var(--cyan);">${fmtEstMin(estRemSec)}</div>
          </div>
          <div style="text-align:right;">
            <div class="kpi-label">COMPLETATI</div>
            <div class="kpi-val" style="color:var(--accent);">${completedCount}/${totalCount}</div>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-2);font-weight:700;">
          <span>${completedCount}/${totalCount} esercizi completati</span>
          <span style="color:var(--accent);">${pct}%</span>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%;"></div></div>
      </header>

      <main class="main-content no-tabbar">
        ${restRem > 0 ? renderRestBanner(restRem) : ''}

        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <span style="font-size:12px;color:var(--text-2);">Ordine libero: tocca qualsiasi esercizio</span>
          <button class="pill-btn ${state.settings.moveCompletedToBottom ? 'accent' : ''}" data-action="toggle-move-bottom">
            ${state.settings.moveCompletedToBottom ? '↓ Completati giù' : 'Ordine scheda'}
          </button>
        </div>

        ${blocksHTML}

        <div style="display:flex;flex-direction:column;gap:10px;margin-top:8px;">
          <button class="btn-primary success" data-action="confirm-finish">✓ TERMINA E SALVA SESSIONE</button>
          <button class="btn-secondary coral" data-action="discard-session">Annulla sessione senza salvare</button>
        </div>
      </main>
    `;
  }

  function renderRestBanner(rem) {
    const pct = ui.restTotalSec > 0 ? Math.min(100, (rem / ui.restTotalSec) * 100) : 0;
    return `
      <div class="rest-banner">
        <div class="rest-top">
          <div>
            <div class="section-kicker" style="color:var(--cyan);">RECUPERO IN CORSO</div>
            <div style="font-size:11px;color:var(--text-muted);margin-top:2px;">Avviso audio automatico a fine recupero</div>
          </div>
          <div class="rest-clock" id="rest-clock-val" style="color:${rem <= 5 ? 'var(--amber)' : 'var(--text)'};">${fmtTime(rem)}</div>
        </div>
        <div class="progress-track" style="margin-top:10px;">
          <div class="progress-fill" id="rest-progress-fill" style="width:${pct}%;background:var(--cyan);"></div>
        </div>
        <div class="rest-actions">
          <button class="rest-btn" data-action="rest-adjust" data-delta="-15">-15s</button>
          <button class="rest-btn plus" data-action="rest-adjust" data-delta="15">+15s</button>
          <button class="rest-btn skip" data-action="rest-skip">Salta</button>
        </div>
      </div>
    `;
  }

  // --- VISUALIZZAZIONE SINGOLO ESERCIZIO ---

  function renderExerciseExecution() {
    const ses = state.activeSession;
    const ex = ses.exerciseLogs.find((e) => e.id === ui.openedExerciseId);
    if (!ex) { ui.openedExerciseId = null; return renderWorkoutDashboard(); }

    const bt = Enums.BLOCK_TYPES[ex.blockType] || Enums.BLOCK_TYPES.strength;
    const elapsed = Math.floor((Date.now() - new Date(ses.startDate).getTime()) / 1000);
    const restRem = getRestRemaining();
    const mediaKey = ex.libraryItemId || ex.templateExId || ex.id;
    const prev = findPreviousExLog(ex.exerciseName);
    const hint = prev ? Coach.recommendationForExercise(prev, null, state.biometrics, ses.trainingGoal) : null;
    const allDone = ex.sets.length > 0 && ex.sets.every((s) => s.isCompleted);

    const setsHTML = ex.sets.map((st, idx) => {
      const setTitle = st.label || `Serie ${st.setNumber}`;
      const tKey = `${ex.id}:${idx}`;
      const isRunning = ui.timedSetKey === tKey;
      const timedRem = isRunning ? Math.max(0, ui.timedTargetSec - Math.floor((Date.now() - ui.timedStartMs) / 1000)) : 0;

      const controls = ex.metricMode === 'reps' ? `
        <div class="stepper-box">
          <span class="stepper-label">CARICO (KG)</span>
          <div class="stepper-row">
            <button class="step-btn" data-action="step-weight" data-idx="${idx}" data-dir="-1">−</button>
            <input class="step-val-input" type="number" step="0.5" inputmode="decimal" value="${st.weightKg}" data-input="weight" data-idx="${idx}" />
            <button class="step-btn plus" data-action="step-weight" data-idx="${idx}" data-dir="1">+</button>
          </div>
        </div>
        <div class="stepper-box">
          <span class="stepper-label">${ex.isUnilateral ? 'REPS / LATO' : 'RIPETIZIONI'}</span>
          <div class="stepper-row">
            <button class="step-btn" data-action="step-reps" data-idx="${idx}" data-dir="-1">−</button>
            <input class="step-val-input" type="number" inputmode="numeric" value="${st.repsCompleted}" data-input="reps" data-idx="${idx}" />
            <button class="step-btn plus" data-action="step-reps" data-idx="${idx}" data-dir="1">+</button>
          </div>
        </div>
      ` : `
        <div class="stepper-box">
          <span class="stepper-label">${ex.isUnilateral ? 'SECONDI / LATO' : 'DURATA (SEC)'}</span>
          <div class="stepper-row">
            <button class="step-btn" data-action="step-dur" data-idx="${idx}" data-dir="-1">−</button>
            <input class="step-val-input" type="number" inputmode="numeric" value="${st.durationCompletedSeconds}" data-input="dur" data-idx="${idx}" />
            <button class="step-btn plus" data-action="step-dur" data-idx="${idx}" data-dir="1">+</button>
          </div>
        </div>
      `;

      return `
        <div class="set-card ${st.isCompleted ? 'completed' : ''}">
          <div class="set-card-head">
            <span class="section-kicker" style="color:${st.isCompleted ? 'var(--success)' : 'var(--text-2)'};">${esc(setTitle)}</span>
            ${st.isCompleted
              ? '<span style="font-size:12px;font-weight:800;color:var(--success);">✓ Completata</span>'
              : (ex.metricMode === 'duration'
                ? `<button class="pill-btn" id="${isRunning ? 'timed-set-clock' : ''}" data-action="toggle-timed-set" data-idx="${idx}" style="background:${isRunning ? 'var(--amber)' : 'var(--cyan)'};color:#000;border:none;">
                    ${isRunning ? `Ferma ${fmtTime(timedRem)}` : '▶ Avvia Timer'}
                  </button>`
                : '')
            }
          </div>
          ${isRunning && ex.isUnilateral ? `<div style="font-size:11px;font-weight:800;color:var(--amber);margin-bottom:8px;">${ui.timedSideSwitched ? 'LATO 2 IN CORSO' : 'LATO 1 IN CORSO (avviso cambio a metà)'}</div>` : ''}
          <div class="set-controls-row">
            ${controls}
            <button class="check-set-btn ${st.isCompleted ? 'done' : ''}" data-action="toggle-set" data-idx="${idx}">
              <span style="font-size:20px;line-height:1;">✓</span>
              <span>${st.isCompleted ? 'FATTO' : 'SPUNTA'}</span>
            </button>
          </div>
        </div>
      `;
    }).join('');

    return `
      <header class="top-bar">
        <button class="pill-btn" data-action="back-to-dashboard">‹ Esercizi</button>
        <span style="font-size:12px;font-weight:800;color:${bt.color};text-transform:uppercase;letter-spacing:0.08em;">${esc(ex.blockName)}</span>
        <span id="live-stopwatch" style="font-size:13px;font-weight:800;font-variant-numeric:tabular-nums;color:var(--text-2);">${fmtTime(elapsed)}</span>
      </header>

      <main class="main-content no-tabbar">
        <!-- 1. Grande Figura Statica + Tocca per avviare GIF -->
        ${renderHeroMediaBox(mediaKey, ex.mediaAssetName)}

        <!-- 2. Titolo + Note Callout a scomparsa + Guida "? Esecuzione" -->
        <div>
          <div style="display:flex;align-items:flex-start;gap:8px;">
            <div style="flex:1;">
              <h1 style="margin:0;font-size:22px;font-weight:900;line-height:1.18;">${esc(ex.exerciseName)}</h1>
              <div style="font-size:13px;color:var(--text-2);margin-top:5px;">
                ${esc(targetSummary(ex))}${ex.restSeconds > 0 ? ` • Rec ${ex.restSeconds}s` : ''}
              </div>
            </div>
            <button class="icon-circle-btn ${ex.personalNotes ? 'has-note' : ''}" data-action="toggle-note-callout" title="Note personali">
              ✎${ex.personalNotes ? '<span class="note-dot"></span>' : ''}
            </button>
            <button class="pill-btn" data-action="open-guide" style="background:var(--cyan);color:#000;border:none;height:44px;padding:0 14px;font-size:13px;">
              ? Esecuzione
            </button>
          </div>

          ${ui.notePopoverOpen ? `
            <div class="note-callout">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                <span class="section-kicker" style="color:var(--amber);">NOTE PERSONALI / ISTRUTTORE</span>
                <button class="pill-btn accent" data-action="save-note-callout" style="padding:4px 10px;">Salva</button>
              </div>
              <textarea id="note-callout-input" class="field-textarea" placeholder="Scrivi una nota rapida...">${esc(ex.personalNotes)}</textarea>
            </div>
          ` : ''}
        </div>

        <!-- 3. Riferimento Storico + Smart Coach -->
        <div class="card" style="padding:13px;">
          <div style="font-size:13px;font-weight:800;">⏱ ${esc(previousPerfText(ex))}</div>
          ${hint ? `
            <div style="margin-top:8px;padding:10px;border-radius:12px;background:rgba(232,122,36,0.12);border:1px solid rgba(232,122,36,0.3);">
              <div style="font-size:12px;font-weight:800;color:var(--accent);">✦ Smart Coach: ${esc(hint.badgeTitle)}</div>
              <div style="font-size:11px;color:var(--text-2);margin-top:3px;line-height:1.4;">${esc(hint.numericRationale)}</div>
            </div>
          ` : ''}
        </div>

        <!-- 4. Timer Recupero se attivo -->
        ${restRem > 0 ? renderRestBanner(restRem) : ''}

        <!-- 5. Serie -->
        <div style="display:flex;flex-direction:column;gap:10px;">${setsHTML}</div>

        <!-- 6. Azioni inferiori -->
        <div style="display:grid;grid-template-columns:${ex.restSeconds > 0 && restRem <= 0 ? '1fr 1fr' : '1fr'};gap:10px;margin-top:6px;">
          ${ex.restSeconds > 0 && restRem <= 0 ? `<button class="btn-secondary cyan" data-action="start-manual-rest" data-sec="${ex.restSeconds}">⏱ Rec ${ex.restSeconds}s</button>` : ''}
          <button class="btn-primary ${allDone ? 'success' : 'neutral'}" data-action="back-to-dashboard">← Torna agli esercizi</button>
        </div>
      </main>
    `;
  }

  // --- TAB 2: LIBRERIA ESERCIZI RICERCABILE ---

  function renderLibrary() {
    const q = ui.libSearch.trim().toLowerCase();
    const filtered = state.library
      .filter((item) => {
        if (ui.libCategory && item.category !== ui.libCategory) return false;
        if (ui.libEquipment && item.equipment !== ui.libEquipment) return false;
        if (!q) return true;
        const cat = (Enums.CATEGORIES.find((c) => c.id === item.category) || {}).label || '';
        const eq = (Enums.EQUIPMENT.find((e) => e.id === item.equipment) || {}).label || '';
        return item.name.toLowerCase().includes(q)
          || cat.toLowerCase().includes(q)
          || eq.toLowerCase().includes(q)
          || (item.personalNotes || '').toLowerCase().includes(q);
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'it'));

    const rows = filtered.map((item) => {
      const cat = Enums.CATEGORIES.find((c) => c.id === item.category) || { short: '' };
      const eq = Enums.EQUIPMENT.find((e) => e.id === item.equipment) || { label: '' };
      return `
        <button class="ex-compact-card" data-action="edit-lib-item" data-id="${esc(item.id)}">
          ${renderExerciseThumb(item.mediaAssetName, cat.short, 'var(--accent)', false)}
          <div style="flex:1;min-width:0;">
            <div class="ex-card-name">${esc(item.name)}</div>
            <div class="ex-card-meta">
              <span style="color:var(--accent);font-weight:700;">${esc(cat.short)}</span>
              <span style="color:var(--cyan);">${esc(eq.label)}</span>
              <span>${esc(targetSummary(item))}</span>
            </div>
          </div>
          <span style="color:var(--text-muted);font-weight:800;">›</span>
        </button>
      `;
    }).join('');

    return `
      <header class="top-bar">
        <span class="top-title">Libreria (${filtered.length})</span>
        <button class="pill-btn accent" data-action="new-lib-item">+ Nuovo</button>
      </header>
      <main class="main-content">
        <input id="lib-search-input" class="search-input" type="search" placeholder="Cerca esercizio, attrezzo o gruppo..." value="${esc(ui.libSearch)}" />

        <div class="chip-strip">
          <button class="filter-chip ${!ui.libCategory ? 'active' : ''}" data-action="lib-filter-cat" data-val="">Tutte</button>
          ${Enums.CATEGORIES.map((c) => `
            <button class="filter-chip ${ui.libCategory === c.id ? 'active' : ''}" data-action="lib-filter-cat" data-val="${c.id}">${esc(c.short)}</button>
          `).join('')}
        </div>

        <div class="chip-strip">
          ${ui.libEquipment ? `<button class="filter-chip" data-action="lib-filter-eq" data-val="" style="color:var(--coral);">✕ Tutti attrezzi</button>` : ''}
          ${Enums.EQUIPMENT.map((e) => `
            <button class="filter-chip ${ui.libEquipment === e.id ? 'active-cyan' : ''}" data-action="lib-filter-eq" data-val="${e.id}">${esc(e.label)}</button>
          `).join('')}
        </div>

        <div>${rows || '<div class="card" style="text-align:center;color:var(--text-2);">Nessun esercizio trovato.</div>'}</div>
      </main>
    `;
  }

  // --- TAB 3: STORICO & GRAFICI ---

  function renderHistory() {
    const weightedNames = Array.from(new Set(
      state.sessions.flatMap((s) => (s.exerciseLogs || [])
        .filter((e) => (e.sets || []).some((st) => st.isCompleted && (st.weightKg || 0) > 0))
        .map((e) => e.exerciseName))
    )).sort();

    if (!ui.historySelectedExercise && weightedNames.length) {
      ui.historySelectedExercise = weightedNames[0];
    }

    const loadPoints = [...state.sessions].reverse().reduce((acc, s) => {
      const ex = (s.exerciseLogs || []).find((e) => e.exerciseName === ui.historySelectedExercise);
      if (!ex) return acc;
      const maxKg = ex.sets.filter((st) => st.isCompleted).reduce((m, st) => Math.max(m, Number(st.weightKg) || 0), 0);
      if (maxKg > 0) {
        const d = new Date(s.startDate);
        acc.push({ label: `${d.getDate()}/${d.getMonth() + 1}`, value: maxKg });
      }
      return acc;
    }, []);

    // Volume settimanale
    const weekBuckets = {};
    state.sessions.forEach((s) => {
      const d = new Date(s.startDate);
      const day = (d.getDay() + 6) % 7;
      const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - day);
      const key = monday.toISOString().slice(0, 10);
      weekBuckets[key] = (weekBuckets[key] || 0) + (s.totalVolumeKg || 0);
    });
    const weekPoints = Object.keys(weekBuckets).sort().slice(-8).map((k) => {
      const parts = k.split('-');
      return { label: `${parts[2]}/${parts[1]}`, value: weekBuckets[k] };
    });

    const hrvPoints = (state.biometrics.hrvHistory || []).slice(-7).map((h) => {
      const parts = h.dateISO.split('-');
      return { label: `${parts[2]}/${parts[1]}`, value: h.value };
    });

    const sessionList = state.sessions.map((s) => {
      const dt = new Date(s.startDate).toLocaleString('it-IT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
      const wm = s.watchMetrics;
      return `
        <button class="ex-compact-card" data-action="open-session-detail" data-id="${esc(s.id)}">
          <div style="flex:1;min-width:0;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="ex-card-name">${esc(s.templateName)}</span>
              <span style="font-size:11px;color:var(--text-2);">${esc(dt)}</span>
            </div>
            <div class="ex-card-meta">
              <span>⏱ ${fmtTime(s.elapsedSeconds || 0)}</span>
              <span>⚖ ${s.totalVolumeKg || 0} kg</span>
              ${wm && wm.activeCalories ? `<span style="color:var(--amber);">🔥 ${Math.round(wm.activeCalories)} kcal</span>` : ''}
              ${wm && wm.avgHeartRate ? `<span style="color:var(--coral);">♥ ${Math.round(wm.avgHeartRate)} bpm</span>` : ''}
            </div>
          </div>
          <span style="color:var(--text-muted);font-weight:800;">›</span>
        </button>
      `;
    }).join('');

    return `
      <header class="top-bar">
        <span class="top-title">Storico & Grafici</span>
        <span style="font-size:12px;color:var(--text-2);font-weight:700;">${state.sessions.length} sedute</span>
      </header>
      <main class="main-content">
        <section class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
            <span class="section-kicker" style="color:var(--accent);">PROGRESSIONE CARICHI</span>
            ${weightedNames.length ? `
              <select class="field-select" style="width:auto;padding:6px 10px;font-size:12px;" data-change="history-ex-select">
                ${weightedNames.map((n) => `<option value="${esc(n)}" ${n === ui.historySelectedExercise ? 'selected' : ''}>${esc(n)}</option>`).join('')}
              </select>
            ` : ''}
          </div>
          ${Charts.renderLineChart(loadPoints, { color: '#E87A24', unit: 'kg' })}
        </section>

        <section class="card">
          <div class="section-kicker" style="color:var(--cyan);margin-bottom:10px;">VOLUME SETTIMANALE (KG)</div>
          ${Charts.renderBarChart(weekPoints, { color: '#58B4D1' })}
        </section>

        ${hrvPoints.length ? `
          <section class="card">
            <div class="section-kicker" style="color:var(--success);margin-bottom:10px;">TREND HRV 7 GIORNI (MS)</div>
            ${Charts.renderLineChart(hrvPoints, { color: '#2EC47A', unit: 'ms', height: 140 })}
          </section>
        ` : ''}

        <div>
          <div class="section-kicker" style="margin-bottom:10px;">SESSIONI REGISTRATE</div>
          ${sessionList || '<div class="card" style="text-align:center;color:var(--text-2);">Completa la tua prima sessione per vedere lo storico e i grafici.</div>'}
        </div>
      </main>
    `;
  }

  // --- TAB 4: COACH & DATI (IMPOSTAZIONI + SHORTCUTS + BACKUP JSON) ---

  function renderSettings() {
    const goal = state.settings.trainingGoal;
    const ruleText = goal === 'athletic'
      ? '• Massima sensibilità a HRV e freschezza neurale.\n• Progressioni di carico (+1/+2 kg) a ripetizioni costanti senza cedimento.\n• Con HRV sotto la media (-10%/-18%) propone +30s di recupero o scarico -5%.'
      : goal === 'hypertrophy'
      ? '• Doppia progressione: consolida prima +1 rep (eccentrica 2–3s), poi aumenta +1/+2 kg.\n• Difende il volume settimanale anche con lievi cali di HRV.\n• Estende il recupero di +30s se calano le ripetizioni o con fatica marcata.'
      : '• Bilancia forza sui fondamentali e tenuta metabolica nel circuito.\n• Suggerisce +1/+2 kg o +1 rep a serie target completate e parametri nella norma.';

    return `
      <header class="top-bar">
        <span class="top-title">Coach & Dati</span>
      </header>
      <main class="main-content">
        <section class="card">
          <div class="section-kicker">OBIETTIVO SMART COACH (ATLETICA VS MASSA)</div>
          <div class="goal-grid">
            ${Enums.TRAINING_GOALS.map((g) => `
              <button class="goal-tile ${g.id === goal ? 'active' : ''}" data-action="set-goal" data-goal="${g.id}" style="${g.id === goal ? `background:${g.color};` : ''}">
                <span>${esc(g.short)}</span>
              </button>
            `).join('')}
          </div>
          <div style="font-size:12px;color:var(--text-2);white-space:pre-line;line-height:1.45;">${esc(ruleText)}</div>
        </section>

        <section class="card">
          <div class="section-kicker" style="color:var(--cyan);">APPLE SALUTE & WATCH ULTRA 3 (0 € VIA COMANDI RAPIDI)</div>
          <p style="font-size:12px;color:var(--text-2);line-height:1.45;margin:8px 0 12px;">
            Usa un Comando Rapido iOS (gratuito e ufficiale Apple) per leggere HRV, FC a riposo, Sonno e ultimo allenamento dall'Apple Watch Ultra 3 e inviarli a LAIR con un solo tocco.
          </p>
          <div style="display:flex;flex-direction:column;gap:8px;">
            <button class="btn-secondary cyan" data-action="run-apple-shortcut">↻ Avvia Comando Rapido «Sincronizza LAIR»</button>
            <button class="btn-secondary" data-action="open-bio-sync">✎ Inserimento manuale HRV / FC / Sonno</button>
            <button class="btn-secondary" data-action="open-shortcut-guide">? Come creare il Comando Rapido (2 minuti)</button>
          </div>
        </section>

        <section class="card">
          <div class="section-kicker" style="margin-bottom:8px;">ALLENAMENTO & TIMER</div>
          <div class="toggle-row">
            <span style="font-size:14px;font-weight:600;">Suono + vibrazione a fine recupero</span>
            <button class="switch ${state.settings.restSoundEnabled ? 'on' : ''}" data-action="toggle-sound"></button>
          </div>
          <div class="toggle-row">
            <span style="font-size:14px;font-weight:600;">Sposta esercizi completati in fondo</span>
            <button class="switch ${state.settings.moveCompletedToBottom ? 'on' : ''}" data-action="toggle-move-bottom"></button>
          </div>
        </section>

        <section class="card">
          <div class="section-kicker" style="margin-bottom:10px;">BACKUP & SICUREZZA DATI (JSON)</div>
          <div style="display:flex;flex-direction:column;gap:8px;">
            <button class="btn-primary" data-action="export-json">↑ Esporta Backup JSON (Schede, Libreria & Storico)</button>
            <div class="toggle-row">
              <span style="font-size:13px;color:var(--text-2);">Sovrascrivi dati esistenti all'importazione</span>
              <button class="switch ${ui.replaceOnImport ? 'on' : ''}" data-action="toggle-replace-import"></button>
            </div>
            <label class="btn-secondary cyan" style="cursor:pointer;">
              ↓ Importa Backup JSON
              <input type="file" accept=".json,application/json" hidden id="import-json-input" />
            </label>
          </div>
        </section>

        <section class="card">
          <div class="section-kicker" style="margin-bottom:10px;">SCHEDE DI DEFAULT</div>
          <button class="btn-secondary" data-action="restore-defaults" style="color:var(--amber);">↺ Ripristina Sessione 1 & Sessione 2 di default</button>
        </section>
      </main>
    `;
  }

  function renderTabBar() {
    const items = [
      { id: 'home', label: 'Schede', icon: '▣' },
      { id: 'library', label: 'Libreria', icon: '☰' },
      { id: 'history', label: 'Storico', icon: '∿' },
      { id: 'settings', label: 'Coach & Dati', icon: '⚙' }
    ];
    return `
      <nav class="tab-bar">
        ${items.map((t) => `
          <button class="tab-item ${ui.tab === t.id ? 'active' : ''}" data-action="switch-tab" data-tab="${t.id}">
            <span style="font-size:18px;line-height:1;">${t.icon}</span>
            <span>${t.label}</span>
          </button>
        `).join('')}
      </nav>
    `;
  }

  // --- MODALI & BOTTOM SHEETS ---

  function renderModal() {
    const root = document.getElementById('modal-root');
    if (!ui.modal) { root.innerHTML = ''; return; }
    const { type, payload } = ui.modal;
    let html = '';

    if (type === 'exPreview') {
      const { ex, blockName } = payload;
      const mediaKey = ex.libraryItemId || ex.id;
      const prevText = previousPerfText({ exerciseName: ex.name });
      html = sheetWrap(blockName || 'Anteprima Esercizio', ex.name, `
        ${renderHeroMediaBox(mediaKey, ex.mediaAssetName, 268)}

        <div class="card-elev" style="display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;font-size:13px;font-weight:700;">
          <span>Target: <strong style="color:var(--accent);">${esc(targetSummary(ex))}</strong></span>
          ${ex.restSeconds > 0 ? `<span>Recupero: <strong style="color:var(--cyan);">${ex.restSeconds}s</strong></span>` : ''}
          ${ex.defaultWeightKg > 0 ? `<span>Default: <strong>${Coach.formatKg(ex.defaultWeightKg)}</strong></span>` : ''}
        </div>
        <div style="font-size:12px;color:var(--text-2);font-weight:700;">⏱ ${esc(prevText)}</div>

        ${ex.roundLabels && ex.roundLabels.length ? `
          <div class="card-elev" style="font-size:12px;line-height:1.5;">
            <div class="section-kicker" style="color:var(--amber);margin-bottom:4px;">ROTAZIONE GIRI</div>
            ${ex.roundLabels.map((l) => `<div>• ${esc(l)}</div>`).join('')}
          </div>
        ` : ''}

        ${ex.personalNotes ? `
          <div class="card-elev" style="border:1px solid rgba(229,169,59,0.45);">
            <div class="section-kicker" style="color:var(--amber);margin-bottom:4px;">NOTE PERSONALI</div>
            <div style="font-size:13px;line-height:1.4;">${esc(ex.personalNotes)}</div>
          </div>
        ` : ''}

        <div class="section-kicker" style="margin-top:4px;">COME FARLO BENE</div>
        <div class="guide-card" style="border-color:var(--cyan);">
          <div class="guide-card-title" style="color:var(--cyan);">Postura & Setup</div>
          <div class="guide-card-body">${esc(ex.guidePosture || 'Non ancora compilata.')}</div>
        </div>
        <div class="guide-card" style="border-color:var(--accent);">
          <div class="guide-card-title" style="color:var(--accent);">Traiettoria & Controllo</div>
          <div class="guide-card-body">${esc(ex.guideTrajectory || 'Non ancora compilata.')}</div>
        </div>
        <div class="guide-card" style="border-color:var(--success);">
          <div class="guide-card-title" style="color:var(--success);">Respirazione</div>
          <div class="guide-card-body">${esc(ex.guideBreathing || 'Non ancora compilata.')}</div>
        </div>
        <div class="guide-card" style="border-color:var(--coral);">
          <div class="guide-card-title" style="color:var(--coral);">Errori Comuni da Evitare</div>
          <div class="guide-card-body">${esc(ex.guideCommonMistakes || 'Non ancora compilata.')}</div>
        </div>
      `);
    } else if (type === 'guide') {
      const ex = payload;
      html = sheetWrap('Come farlo bene', ex.exerciseName || ex.name, `
        <div class="guide-card" style="border-color:var(--cyan);">
          <div class="guide-card-title" style="color:var(--cyan);">Postura & Setup</div>
          <div class="guide-card-body">${esc(ex.guidePosture || 'Non ancora compilata.')}</div>
        </div>
        <div class="guide-card" style="border-color:var(--accent);">
          <div class="guide-card-title" style="color:var(--accent);">Traiettoria & Controllo</div>
          <div class="guide-card-body">${esc(ex.guideTrajectory || 'Non ancora compilata.')}</div>
        </div>
        <div class="guide-card" style="border-color:var(--success);">
          <div class="guide-card-title" style="color:var(--success);">Respirazione</div>
          <div class="guide-card-body">${esc(ex.guideBreathing || 'Non ancora compilata.')}</div>
        </div>
        <div class="guide-card" style="border-color:var(--coral);">
          <div class="guide-card-title" style="color:var(--coral);">Errori Comuni da Evitare</div>
          <div class="guide-card-body">${esc(ex.guideCommonMistakes || 'Non ancora compilata.')}</div>
        </div>
      `);
    } else if (type === 'bioSync') {
      const b = state.biometrics;
      const wm = b.lastWorkoutWatch || {};
      html = sheetWrap('Dati Apple Salute / Watch', 'Biometria & Ultimo Workout', `
        <p style="font-size:12px;color:var(--text-2);margin:0;">Inserisci o aggiorna i valori letti dal tuo Apple Watch Ultra 3 (oppure usa il Comando Rapido automatico).</p>
        <div class="grid-2">
          <div class="field-group"><label class="field-label">HRV oggi (ms)</label><input id="bio-hrv" class="field-input" type="number" step="0.1" value="${b.latestHRVms ?? ''}" /></div>
          <div class="field-group"><label class="field-label">HRV media 7gg (ms)</label><input id="bio-hrv7" class="field-input" type="number" step="0.1" value="${b.baseline7dHRVms ?? ''}" /></div>
          <div class="field-group"><label class="field-label">FC riposo oggi (bpm)</label><input id="bio-rhr" class="field-input" type="number" step="1" value="${b.latestRHRbpm ?? ''}" /></div>
          <div class="field-group"><label class="field-label">FC riposo media 7gg</label><input id="bio-rhr7" class="field-input" type="number" step="1" value="${b.baseline7dRHRbpm ?? ''}" /></div>
        </div>
        <div class="field-group"><label class="field-label">Sonno ultima notte (ore, es. 7.4)</label><input id="bio-sleep" class="field-input" type="number" step="0.1" value="${b.lastNightSleepHours ?? ''}" /></div>
        <div class="section-kicker" style="margin-top:4px;">ULTIMO WORKOUT WATCH (OPZIONALE)</div>
        <div class="grid-2">
          <div class="field-group"><label class="field-label">Kcal attive</label><input id="bio-kcal" class="field-input" type="number" value="${wm.activeCalories ?? ''}" /></div>
          <div class="field-group"><label class="field-label">FC Media (bpm)</label><input id="bio-hravg" class="field-input" type="number" value="${wm.avgHeartRate ?? ''}" /></div>
          <div class="field-group"><label class="field-label">FC Max (bpm)</label><input id="bio-hrmax" class="field-input" type="number" value="${wm.maxHeartRate ?? ''}" /></div>
          <div class="field-group"><label class="field-label">Durata (min)</label><input id="bio-durmin" class="field-input" type="number" value="${wm.durationSeconds ? Math.round(wm.durationSeconds / 60) : ''}" /></div>
        </div>
        <button class="btn-primary" data-action="save-bio-sync">SALVA BIOMETRIA & AGGIORNA COACH</button>
      `);
    } else if (type === 'shortcutGuide') {
      const baseUrl = window.location.origin + window.location.pathname;
      html = sheetWrap('Comando Rapido iOS', 'Sincronizza Apple Salute a 0 €', `
        <p style="font-size:13px;color:var(--text-2);margin:0;line-height:1.45;">
          Crea un Comando Rapido chiamato esattamente <strong style="color:var(--accent);">Sincronizza LAIR</strong> sull'app <em>Comandi</em> dell'iPhone (6 azioni, 2 minuti una tantum):
        </p>
        <div class="card-elev" style="font-size:12px;line-height:1.55;">
          1. <strong>Trova campioni Salute</strong> → Tipo: <em>Variabilità battito cardiaco</em>, ultimi 1 giorni, ordina per Data fine (più recente), Limite 1.<br/>
          2. <strong>Trova campioni Salute</strong> → Tipo: <em>Frequenza cardiaca a riposo</em>, ultimi 1 giorni, Limite 1.<br/>
          3. <strong>Trova campioni Salute</strong> → Tipo: <em>Analisi sonno</em>, ultimi 1 giorni.<br/>
          4. <strong>Trova campioni Salute</strong> → Tipo: <em>Energia attiva</em> / ultimo workout.<br/>
          5. <strong>Apri URL</strong> → inserisci:<br/>
          <code style="display:block;margin-top:6px;padding:8px;background:#0B0C0E;border-radius:8px;word-break:break-all;color:var(--cyan);">${esc(baseUrl)}#sync?hrv=[HRV]&rhr=[FC]&sleep=[Sonno]&kcal=[Kcal]</code>
        </div>
        <p style="font-size:12px;color:var(--text-2);margin:0;line-height:1.45;">
          Puoi aggiungere il Comando Rapido anche come widget sulla schermata di blocco o al <strong>Tasto Azione</strong> dell'Apple Watch Ultra 3!
        </p>
      `);
    } else if (type === 'summary') {
      const { session, recommendations } = payload;
      const wm = session.watchMetrics;
      const recsHTML = recommendations.length ? recommendations.map((r) => {
        const col = r.type === 'progress' ? 'var(--accent)' : r.type === 'deload' ? 'var(--coral)' : r.type === 'rest' ? 'var(--amber)' : 'var(--cyan)';
        return `
          <div class="card" style="border-color:${col}55;padding:13px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
              <strong style="font-size:14px;">${esc(r.exerciseName)}</strong>
              <span class="rounds-badge" style="background:${col};">${esc(r.badgeTitle)}</span>
            </div>
            <div style="font-size:12px;color:var(--text-2);line-height:1.4;">${esc(r.numericRationale)}</div>
          </div>
        `;
      }).join('') : '<div class="card" style="font-size:13px;color:var(--text-2);">Completa almeno una serie per ottenere i consigli numerici.</div>';

      html = sheetWrap('Sessione Completata', session.templateName, `
        <div class="bio-grid">
          <div class="bio-chip"><div class="bio-chip-label">Durata</div><div class="bio-chip-val">${fmtTime(session.elapsedSeconds)}</div></div>
          <div class="bio-chip"><div class="bio-chip-label">Volume</div><div class="bio-chip-val" style="color:var(--cyan);">${session.totalVolumeKg} kg</div></div>
          <div class="bio-chip"><div class="bio-chip-label">Kcal Watch</div><div class="bio-chip-val" style="color:var(--amber);">${wm && wm.activeCalories ? Math.round(wm.activeCalories) : '--'}</div></div>
        </div>
        ${wm && (wm.avgHeartRate || wm.maxHeartRate) ? `
          <div class="card-elev" style="font-size:12px;display:flex;gap:14px;">
            <span style="color:var(--coral);font-weight:700;">♥ FC Media: ${wm.avgHeartRate ? Math.round(wm.avgHeartRate) : '--'} bpm</span>
            <span style="color:var(--coral);font-weight:700;">⚡ FC Max: ${wm.maxHeartRate ? Math.round(wm.maxHeartRate) : '--'} bpm</span>
          </div>
        ` : `<button class="btn-secondary cyan" data-action="run-apple-shortcut">↻ Collega workout Apple Watch via Comando Rapido</button>`}
        <div class="section-kicker" style="color:var(--accent);">SMART COACH • PROSSIMA SEDUTA</div>
        ${recsHTML}
        <button class="btn-primary" data-action="close-modal">CHIUDI RIEPILOGO</button>
      `);
    } else if (type === 'sessionDetail') {
      const s = payload;
      const exList = (s.exerciseLogs || []).map((ex) => {
        const done = (ex.sets || []).filter((st) => st.isCompleted);
        return `
          <div class="card" style="padding:12px;">
            <div style="display:flex;justify-content:space-between;font-size:14px;font-weight:800;">
              <span>${esc(ex.exerciseName)}</span>
              <span style="color:var(--success);font-size:12px;">${done.length}/${ex.sets.length}</span>
            </div>
            ${done.map((st) => `
              <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-2);margin-top:4px;">
                <span>${esc(st.label || `Serie ${st.setNumber}`)}</span>
                <strong style="color:var(--text);">${ex.metricMode === 'duration' ? `${st.durationCompletedSeconds}s` : `${Coach.formatKg(st.weightKg)} × ${st.repsCompleted}${ex.isUnilateral ? '/' + st.repsCompleted : ''}`}</strong>
              </div>
            `).join('')}
            ${ex.coachSummaryNote ? `<div style="font-size:11px;color:var(--accent);margin-top:6px;">Smart Coach: ${esc(ex.coachSummaryNote)}</div>` : ''}
          </div>
        `;
      }).join('');
      html = sheetWrap('Dettaglio Sessione', s.templateName, exList);
    } else if (type === 'libEditor') {
      const { item, isNew } = payload;
      html = sheetWrap(isNew ? 'Nuovo in Libreria' : 'Modifica Esercizio Libreria', item.name || 'Nuovo esercizio', `
        <div class="field-group"><label class="field-label">Nome esercizio</label><input id="le-name" class="field-input" value="${esc(item.name)}" /></div>
        <div class="grid-2">
          <div class="field-group">
            <label class="field-label">Categoria</label>
            <select id="le-cat" class="field-select">${Enums.CATEGORIES.map((c) => `<option value="${c.id}" ${item.category === c.id ? 'selected' : ''}>${esc(c.label)}</option>`).join('')}</select>
          </div>
          <div class="field-group">
            <label class="field-label">Attrezzo</label>
            <select id="le-eq" class="field-select">${Enums.EQUIPMENT.map((e) => `<option value="${e.id}" ${item.equipment === e.id ? 'selected' : ''}>${esc(e.label)}</option>`).join('')}</select>
          </div>
        </div>
        <div class="grid-2">
          <div class="field-group"><label class="field-label">Serie</label><input id="le-sets" class="field-input" type="number" min="1" value="${item.setsCount}" /></div>
          <div class="field-group">
            <label class="field-label">Modalità</label>
            <select id="le-mode" class="field-select">
              <option value="reps" ${item.metricMode === 'reps' ? 'selected' : ''}>Ripetizioni</option>
              <option value="duration" ${item.metricMode === 'duration' ? 'selected' : ''}>Tempo (sec)</option>
            </select>
          </div>
          <div class="field-group"><label class="field-label">Reps target</label><input id="le-reps" class="field-input" type="number" min="0" value="${item.targetReps}" /></div>
          <div class="field-group"><label class="field-label">Durata (sec)</label><input id="le-dur" class="field-input" type="number" min="0" value="${item.durationSeconds}" /></div>
          <div class="field-group"><label class="field-label">Carico default (kg)</label><input id="le-kg" class="field-input" type="number" step="0.5" min="0" value="${item.defaultWeightKg}" /></div>
          <div class="field-group"><label class="field-label">Recupero (sec)</label><input id="le-rest" class="field-input" type="number" step="5" min="0" value="${item.restSeconds}" /></div>
        </div>
        <div class="toggle-row">
          <span style="font-size:13px;font-weight:700;">Unilaterale (es. 8/8 o 20"/20")</span>
          <input id="le-uni" type="checkbox" ${item.isUnilateral ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--accent);" />
        </div>
        <div class="field-group"><label class="field-label">Nome file GIF in /gifs</label><input id="le-gif" class="field-input" value="${esc(item.mediaAssetName)}" placeholder="es. facepull.gif" /></div>
        ${!isNew ? `
          <div class="media-box" style="height:150px;" data-media-key="${esc(item.id)}" data-asset-name="${esc(item.mediaAssetName)}">
            <div class="media-slot" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;">
              <span class="media-filename-pill">${esc(item.mediaAssetName || 'nessuna GIF')}</span>
            </div>
            <label class="media-upload-btn">+ Media<input type="file" accept="image/*,video/*" hidden data-upload-media="${esc(item.id)}" /></label>
          </div>
        ` : ''}
        <div class="field-group"><label class="field-label">Etichette giri opzionali (1 per riga)</label><textarea id="le-rounds" class="field-textarea">${esc((item.roundLabels || []).join('\n'))}</textarea></div>
        <div class="field-group"><label class="field-label">Note personali</label><textarea id="le-notes" class="field-textarea">${esc(item.personalNotes)}</textarea></div>
        <div class="field-group"><label class="field-label">Guida — Postura & Setup</label><textarea id="le-posture" class="field-textarea">${esc(item.guidePosture)}</textarea></div>
        <div class="field-group"><label class="field-label">Guida — Traiettoria</label><textarea id="le-traj" class="field-textarea">${esc(item.guideTrajectory)}</textarea></div>
        <div class="field-group"><label class="field-label">Guida — Respirazione</label><textarea id="le-breath" class="field-textarea">${esc(item.guideBreathing)}</textarea></div>
        <div class="field-group"><label class="field-label">Guida — Errori comuni</label><textarea id="le-mistakes" class="field-textarea">${esc(item.guideCommonMistakes)}</textarea></div>
        <button class="btn-primary" data-action="save-lib-item">SALVA IN LIBRERIA</button>
        ${!isNew ? `<button class="btn-secondary coral" data-action="delete-lib-item" data-id="${esc(item.id)}">Elimina dalla Libreria</button>` : ''}
      `);
    } else if (type === 'templateEditor') {
      const tpl = payload.template;
      const blocksHTML = (tpl.blocks || []).map((b, bIdx) => {
        const bt = Enums.BLOCK_TYPES[b.blockType] || Enums.BLOCK_TYPES.strength;
        const exRows = (b.exercises || []).map((e, eIdx) => `
          <div style="display:flex;align-items:center;gap:8px;padding:8px 10px;background:var(--surface-elev);border-radius:10px;margin-bottom:6px;">
            <div style="flex:1;min-width:0;">
              <div style="font-size:13px;font-weight:700;">${esc(e.name)}</div>
              <div style="font-size:11px;color:var(--text-2);">${esc(targetSummary(e))} • Rec ${e.restSeconds}s</div>
            </div>
            <button class="pill-btn" data-action="move-tpl-ex" data-b="${bIdx}" data-e="${eIdx}" data-dir="-1">↑</button>
            <button class="pill-btn" data-action="edit-tpl-ex" data-b="${bIdx}" data-e="${eIdx}">✎</button>
            <button class="pill-btn" data-action="del-tpl-ex" data-b="${bIdx}" data-e="${eIdx}" style="color:var(--coral);">✕</button>
          </div>
        `).join('');

        return `
          <div class="card" style="padding:12px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:8px;">
              <strong style="color:${bt.color};font-size:13px;">${esc(b.name)} ${b.rounds > 1 ? `(${b.rounds}x)` : ''}</strong>
              <div style="display:flex;gap:5px;">
                <button class="pill-btn" data-action="move-tpl-block" data-b="${bIdx}" data-dir="-1">↑</button>
                <button class="pill-btn" data-action="move-tpl-block" data-b="${bIdx}" data-dir="1">↓</button>
                <button class="pill-btn" data-action="del-tpl-block" data-b="${bIdx}" style="color:var(--coral);">✕</button>
              </div>
            </div>
            ${exRows}
            <button class="btn-secondary cyan" data-action="open-lib-picker" data-b="${bIdx}" style="min-height:40px;font-size:12px;margin-top:6px;">+ Aggiungi esercizio da Libreria</button>
          </div>
        `;
      }).join('');

      html = sheetWrap(payload.isNew ? 'Nuova Scheda' : 'Modifica Scheda', tpl.name || 'Scheda', `
        <div class="field-group"><label class="field-label">Nome scheda</label><input id="te-name" class="field-input" value="${esc(tpl.name)}" /></div>
        <div class="field-group"><label class="field-label">Descrizione breve</label><input id="te-sub" class="field-input" value="${esc(tpl.subtitle)}" /></div>
        <div class="section-kicker">BLOCCHI & ESERCIZI</div>
        ${blocksHTML}
        <div class="card-elev">
          <div class="section-kicker" style="margin-bottom:8px;">AGGIUNGI NUOVO BLOCCO</div>
          <div class="grid-2">
            <select id="new-block-type" class="field-select">
              ${Object.entries(Enums.BLOCK_TYPES).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('')}
            </select>
            <input id="new-block-rounds" class="field-input" type="number" min="1" max="10" value="1" placeholder="Giri" />
          </div>
          <button class="btn-secondary" data-action="add-tpl-block" style="margin-top:8px;">+ Inserisci Blocco</button>
        </div>
        <button class="btn-primary" data-action="save-template">SALVA SCHEDA</button>
        ${!payload.isNew ? `<button class="btn-secondary coral" data-action="delete-template" data-id="${esc(tpl.id)}">Elimina intera scheda</button>` : ''}
      `);
    } else if (type === 'libPicker') {
      const { bIdx, search = '' } = payload;
      const q = search.trim().toLowerCase();
      const items = state.library.filter((i) => !q || i.name.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name, 'it'));
      html = sheetWrap('Scegli dalla Libreria', 'Aggiungi al blocco', `
        <input id="picker-search-input" class="search-input" type="search" placeholder="Cerca esercizio..." value="${esc(search)}" />
        <button class="btn-secondary cyan" data-action="picker-create-new" data-b="${bIdx}">+ Crea nuovo esercizio (e salvalo in Libreria)</button>
        <div>
          ${items.map((i) => `
            <button class="ex-compact-card" data-action="pick-lib-ex" data-b="${bIdx}" data-libid="${esc(i.id)}">
              <div style="flex:1;">
                <div class="ex-card-name">${esc(i.name)}</div>
                <div class="ex-card-meta"><span>${esc(targetSummary(i))}</span><span>Rec ${i.restSeconds}s</span></div>
              </div>
              <span style="color:var(--accent);font-size:20px;font-weight:900;">+</span>
            </button>
          `).join('')}
        </div>
      `);
    } else if (type === 'tplExEditor') {
      const { ex } = payload;
      html = sheetWrap('Modifica Esercizio nella Scheda', ex.name, `
        <div class="field-group"><label class="field-label">Nome</label><input id="tx-name" class="field-input" value="${esc(ex.name)}" /></div>
        <div class="grid-2">
          <div class="field-group"><label class="field-label">Serie</label><input id="tx-sets" class="field-input" type="number" min="1" value="${ex.setsCount}" /></div>
          <div class="field-group"><label class="field-label">Modalità</label>
            <select id="tx-mode" class="field-select">
              <option value="reps" ${ex.metricMode === 'reps' ? 'selected' : ''}>Ripetizioni</option>
              <option value="duration" ${ex.metricMode === 'duration' ? 'selected' : ''}>Tempo (sec)</option>
            </select>
          </div>
          <div class="field-group"><label class="field-label">Reps</label><input id="tx-reps" class="field-input" type="number" value="${ex.targetReps}" /></div>
          <div class="field-group"><label class="field-label">Durata (sec)</label><input id="tx-dur" class="field-input" type="number" value="${ex.durationSeconds}" /></div>
          <div class="field-group"><label class="field-label">Carico (kg)</label><input id="tx-kg" class="field-input" type="number" step="0.5" value="${ex.defaultWeightKg}" /></div>
          <div class="field-group"><label class="field-label">Recupero (sec)</label><input id="tx-rest" class="field-input" type="number" step="5" value="${ex.restSeconds}" /></div>
        </div>
        <div class="toggle-row">
          <span style="font-size:13px;font-weight:700;">Unilaterale (es. 8/8)</span>
          <input id="tx-uni" type="checkbox" ${ex.isUnilateral ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--accent);" />
        </div>
        <div class="field-group"><label class="field-label">Note personali</label><textarea id="tx-notes" class="field-textarea">${esc(ex.personalNotes)}</textarea></div>
        <div class="field-group"><label class="field-label">Nome file GIF</label><input id="tx-gif" class="field-input" value="${esc(ex.mediaAssetName)}" /></div>
        <button class="btn-primary" data-action="save-tpl-ex">APPLICA MODIFICHE</button>
      `);
    }

    root.innerHTML = html;
  }

  function sheetWrap(kicker, title, bodyHTML) {
    return `
      <div class="sheet-backdrop" data-action="backdrop-close">
        <div class="sheet-panel">
          <div class="sheet-header">
            <div>
              <div class="section-kicker" style="color:var(--accent);">${esc(kicker)}</div>
              <div style="font-size:16px;font-weight:900;margin-top:2px;">${esc(title)}</div>
            </div>
            <button class="pill-btn" data-action="close-modal">Chiudi</button>
          </div>
          <div class="sheet-body">${bodyHTML}</div>
        </div>
      </div>
    `;
  }

  // --- Event Delegation Globale ---

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    AudioFX.unlock();

    const action = btn.getAttribute('data-action');

    if (action === 'switch-tab') {
      ui.tab = btn.getAttribute('data-tab');
      render();
    } else if (action === 'set-goal') {
      state.settings.trainingGoal = btn.getAttribute('data-goal');
      Store.saveState(state);
      render();
    } else if (action === 'start-session') {
      ui.previewTemplateId = null;
      startSession(btn.getAttribute('data-id'));
    } else if (action === 'preview-template') {
      ui.previewTemplateId = btn.getAttribute('data-id');
      render();
    } else if (action === 'close-preview') {
      ui.previewTemplateId = null;
      render();
    } else if (action === 'preview-exercise') {
      const tpl = state.templates.find((t) => t.id === ui.previewTemplateId);
      const bIdx = parseInt(btn.getAttribute('data-b'), 10);
      const eIdx = parseInt(btn.getAttribute('data-e'), 10);
      if (tpl && tpl.blocks[bIdx] && tpl.blocks[bIdx].exercises[eIdx]) {
        ui.playingMediaKey = null;
        ui.modal = {
          type: 'exPreview',
          payload: {
            ex: tpl.blocks[bIdx].exercises[eIdx],
            blockName: tpl.blocks[bIdx].name
          }
        };
        render();
      }
    } else if (action === 'resume-workout') {
      ui.inWorkout = true;
      render();
    } else if (action === 'minimize-workout') {
      ui.inWorkout = false;
      render();
    } else if (action === 'toggle-media-play') {
      const key = btn.getAttribute('data-media-key');
      ui.playingMediaKey = (ui.playingMediaKey === key) ? null : key;
      render();
    } else if (action === 'open-exercise') {
      ui.openedExerciseId = btn.getAttribute('data-id');
      ui.playingMediaKey = null;
      ui.notePopoverOpen = false;
      render();
    } else if (action === 'back-to-dashboard') {
      ui.openedExerciseId = null;
      ui.notePopoverOpen = false;
      render();
    } else if (action === 'toggle-move-bottom') {
      state.settings.moveCompletedToBottom = !state.settings.moveCompletedToBottom;
      Store.saveState(state);
      render();
    } else if (action === 'toggle-sound') {
      state.settings.restSoundEnabled = !state.settings.restSoundEnabled;
      Store.saveState(state);
      render();
    } else if (action === 'toggle-replace-import') {
      ui.replaceOnImport = !ui.replaceOnImport;
      render();
    } else if (action === 'toggle-note-callout') {
      ui.notePopoverOpen = !ui.notePopoverOpen;
      render();
    } else if (action === 'save-note-callout') {
      const val = (document.getElementById('note-callout-input') || {}).value || '';
      const ex = state.activeSession.exerciseLogs.find((x) => x.id === ui.openedExerciseId);
      if (ex) {
        ex.personalNotes = val;
        // Persisti anche nel template per le prossime sedute
        state.templates.forEach((t) => t.blocks.forEach((b) => b.exercises.forEach((te) => {
          if (te.id === ex.templateExId) te.personalNotes = val;
        })));
        Store.saveState(state);
      }
      ui.notePopoverOpen = false;
      showToast('Nota salvata nella scheda');
      render();
    } else if (action === 'open-guide') {
      const ex = state.activeSession.exerciseLogs.find((x) => x.id === ui.openedExerciseId);
      if (ex) { ui.modal = { type: 'guide', payload: ex }; render(); }
    } else if (action === 'step-weight' || action === 'step-reps' || action === 'step-dur') {
      const idx = parseInt(btn.getAttribute('data-idx'), 10);
      const dir = parseInt(btn.getAttribute('data-dir'), 10);
      const ex = state.activeSession.exerciseLogs.find((x) => x.id === ui.openedExerciseId);
      if (!ex || !ex.sets[idx]) return;
      const st = ex.sets[idx];
      if (action === 'step-weight') {
        const step = st.weightKg >= 20 ? 2 : 1;
        st.weightKg = Math.max(0, +(st.weightKg + dir * step).toFixed(1));
      } else if (action === 'step-reps') {
        st.repsCompleted = Math.max(0, (st.repsCompleted || 0) + dir);
      } else {
        const delta = st.durationCompletedSeconds >= 60 ? 15 : 5;
        st.durationCompletedSeconds = Math.max(5, (st.durationCompletedSeconds || 0) + dir * delta);
      }
      Store.saveState(state);
      render();
    } else if (action === 'toggle-set') {
      const idx = parseInt(btn.getAttribute('data-idx'), 10);
      const ex = state.activeSession.exerciseLogs.find((x) => x.id === ui.openedExerciseId);
      if (!ex || !ex.sets[idx]) return;
      const st = ex.sets[idx];
      st.isCompleted = !st.isCompleted;
      if (st.isCompleted) {
        AudioFX.setCompleted(state.settings.restSoundEnabled);
        if (ui.timedSetKey === `${ex.id}:${idx}`) { ui.timedSetKey = null; ui.timedStartMs = null; }
        if (st.weightKg > 0) {
          state.templates.forEach((t) => t.blocks.forEach((b) => b.exercises.forEach((te) => {
            if (te.id === ex.templateExId) te.defaultWeightKg = st.weightKg;
          })));
        }
        if (ex.restSeconds > 0) startRestTimer(ex.restSeconds);
      }
      Store.saveState(state);
      render();
    } else if (action === 'toggle-timed-set') {
      const idx = parseInt(btn.getAttribute('data-idx'), 10);
      const ex = state.activeSession.exerciseLogs.find((x) => x.id === ui.openedExerciseId);
      if (!ex || !ex.sets[idx]) return;
      const key = `${ex.id}:${idx}`;
      if (ui.timedSetKey === key) {
        ui.timedSetKey = null; ui.timedStartMs = null;
      } else {
        const d = ex.sets[idx].durationCompletedSeconds || ex.targetDurationSeconds || 30;
        ui.timedSetKey = key;
        ui.timedStartMs = Date.now();
        ui.timedTargetSec = ex.isUnilateral ? d * 2 : d;
        ui.timedSideSwitched = false;
      }
      render();
    } else if (action === 'start-manual-rest') {
      startRestTimer(parseInt(btn.getAttribute('data-sec'), 10));
    } else if (action === 'rest-adjust') {
      adjustRestTimer(parseInt(btn.getAttribute('data-delta'), 10));
    } else if (action === 'rest-skip') {
      ui.restEndMs = null; ui.restTotalSec = 0; render();
    } else if (action === 'confirm-finish') {
      if (confirm('Terminare e salvare la sessione con il riepilogo Smart Coach?')) {
        finishSession();
      }
    } else if (action === 'discard-session') {
      if (confirm('Eliminare la sessione in corso senza salvare?')) {
        state.activeSession = null;
        ui.inWorkout = false;
        ui.openedExerciseId = null;
        ui.restEndMs = null;
        Store.saveState(state);
        render();
      }
    } else if (action === 'open-bio-sync') {
      ui.modal = { type: 'bioSync' }; render();
    } else if (action === 'open-shortcut-guide') {
      ui.modal = { type: 'shortcutGuide' }; render();
    } else if (action === 'run-apple-shortcut') {
      window.location.href = 'shortcuts://run-shortcut?name=Sincronizza%20LAIR';
    } else if (action === 'save-bio-sync') {
      const readNum = (id) => {
        const v = (document.getElementById(id) || {}).value;
        if (v == null || v === '') return null;
        const n = parseFloat(v);
        return Number.isFinite(n) ? n : null;
      };
      const b = state.biometrics;
      b.latestHRVms = readNum('bio-hrv');
      b.baseline7dHRVms = readNum('bio-hrv7');
      b.latestRHRbpm = readNum('bio-rhr');
      b.baseline7dRHRbpm = readNum('bio-rhr7');
      b.lastNightSleepHours = readNum('bio-sleep');
      if (b.latestHRVms != null) {
        const today = new Date().toISOString().slice(0, 10);
        b.hrvHistory = (b.hrvHistory || []).filter((p) => p.dateISO !== today);
        b.hrvHistory.push({ dateISO: today, value: b.latestHRVms });
      }
      const kcal = readNum('bio-kcal');
      const hrAvg = readNum('bio-hravg');
      const hrMax = readNum('bio-hrmax');
      const durMin = readNum('bio-durmin');
      if (kcal != null || hrAvg != null || hrMax != null || durMin != null) {
        b.lastWorkoutWatch = {
          activeCalories: kcal,
          avgHeartRate: hrAvg,
          maxHeartRate: hrMax,
          durationSeconds: durMin != null ? durMin * 60 : null,
          syncedAt: new Date().toISOString()
        };
      }
      b.syncedAt = new Date().toISOString();
      Store.saveState(state);
      ui.modal = null;
      showToast('Biometria salvata • Smart Coach aggiornato');
      render();
    } else if (action === 'lib-filter-cat') {
      const v = btn.getAttribute('data-val');
      ui.libCategory = v || null;
      render();
    } else if (action === 'lib-filter-eq') {
      const v = btn.getAttribute('data-val');
      ui.libEquipment = v || null;
      render();
    } else if (action === 'new-lib-item') {
      ui.modal = {
        type: 'libEditor',
        payload: {
          isNew: true,
          item: {
            id: Store.uid('lib'), name: '', category: 'legs', equipment: 'dumbbell',
            setsCount: 3, metricMode: 'reps', targetReps: 10, isUnilateral: false,
            durationSeconds: 0, defaultWeightKg: 0, restSeconds: 60, roundLabels: [],
            guidePosture: '', guideTrajectory: '', guideBreathing: '', guideCommonMistakes: '',
            personalNotes: '', mediaAssetName: ''
          }
        }
      };
      render();
    } else if (action === 'edit-lib-item') {
      const item = state.library.find((i) => i.id === btn.getAttribute('data-id'));
      if (item) { ui.modal = { type: 'libEditor', payload: { isNew: false, item } }; render(); }
    } else if (action === 'save-lib-item') {
      const { item, isNew } = ui.modal.payload;
      const name = (document.getElementById('le-name').value || '').trim();
      if (!name) { showToast('Inserisci il nome dell\'esercizio'); return; }
      item.name = name;
      item.category = document.getElementById('le-cat').value;
      item.equipment = document.getElementById('le-eq').value;
      item.setsCount = Math.max(1, parseInt(document.getElementById('le-sets').value, 10) || 1);
      item.metricMode = document.getElementById('le-mode').value;
      item.targetReps = Math.max(0, parseInt(document.getElementById('le-reps').value, 10) || 0);
      item.durationSeconds = Math.max(0, parseInt(document.getElementById('le-dur').value, 10) || 0);
      item.defaultWeightKg = Math.max(0, parseFloat(document.getElementById('le-kg').value) || 0);
      item.restSeconds = Math.max(0, parseInt(document.getElementById('le-rest').value, 10) || 0);
      item.isUnilateral = document.getElementById('le-uni').checked;
      item.mediaAssetName = (document.getElementById('le-gif').value || '').trim();
      item.roundLabels = (document.getElementById('le-rounds').value || '').split('\n').map((s) => s.trim()).filter(Boolean);
      item.personalNotes = document.getElementById('le-notes').value || '';
      item.guidePosture = document.getElementById('le-posture').value || '';
      item.guideTrajectory = document.getElementById('le-traj').value || '';
      item.guideBreathing = document.getElementById('le-breath').value || '';
      item.guideCommonMistakes = document.getElementById('le-mistakes').value || '';

      if (isNew) {
        state.library.push(item);
      } else {
        // Sincronizza guida e GIF nelle schede collegate
        state.templates.forEach((t) => t.blocks.forEach((b) => b.exercises.forEach((te) => {
          if (te.libraryItemId === item.id) {
            te.guidePosture = item.guidePosture;
            te.guideTrajectory = item.guideTrajectory;
            te.guideBreathing = item.guideBreathing;
            te.guideCommonMistakes = item.guideCommonMistakes;
            te.mediaAssetName = item.mediaAssetName;
          }
        })));
      }
      Store.saveState(state);
      ui.modal = null;
      showToast('Esercizio salvato in Libreria');
      render();
    } else if (action === 'delete-lib-item') {
      const id = btn.getAttribute('data-id');
      if (confirm('Eliminare questo esercizio dalla Libreria?')) {
        state.library = state.library.filter((i) => i.id !== id);
        Store.saveState(state);
        ui.modal = null;
        render();
      }
    } else if (action === 'new-template') {
      const tpl = { id: Store.uid('tpl'), name: 'Nuova Sessione', subtitle: 'Scheda personalizzata', blocks: [] };
      ui.modal = { type: 'templateEditor', payload: { isNew: true, template: tpl } };
      render();
    } else if (action === 'edit-template') {
      const orig = state.templates.find((t) => t.id === btn.getAttribute('data-id'));
      if (orig) {
        ui.modal = { type: 'templateEditor', payload: { isNew: false, template: JSON.parse(JSON.stringify(orig)) } };
        render();
      }
    } else if (action === 'add-tpl-block') {
      const tpl = ui.modal.payload.template;
      tpl.name = document.getElementById('te-name').value || tpl.name;
      tpl.subtitle = document.getElementById('te-sub').value || '';
      const bType = document.getElementById('new-block-type').value;
      const rounds = Math.max(1, parseInt(document.getElementById('new-block-rounds').value, 10) || 1);
      const label = (Enums.BLOCK_TYPES[bType] || {}).label || 'Blocco';
      tpl.blocks.push({ id: Store.uid('blk'), name: label, blockType: bType, rounds, exercises: [] });
      render();
    } else if (action === 'move-tpl-block') {
      const tpl = ui.modal.payload.template;
      const b = parseInt(btn.getAttribute('data-b'), 10);
      const dir = parseInt(btn.getAttribute('data-dir'), 10);
      const target = b + dir;
      if (target >= 0 && target < tpl.blocks.length) {
        [tpl.blocks[b], tpl.blocks[target]] = [tpl.blocks[target], tpl.blocks[b]];
        render();
      }
    } else if (action === 'del-tpl-block') {
      const tpl = ui.modal.payload.template;
      tpl.blocks.splice(parseInt(btn.getAttribute('data-b'), 10), 1);
      render();
    } else if (action === 'open-lib-picker') {
      const tplPayload = ui.modal.payload;
      tplPayload.template.name = document.getElementById('te-name').value || tplPayload.template.name;
      tplPayload.template.subtitle = document.getElementById('te-sub').value || '';
      ui.modal = {
        type: 'libPicker',
        payload: { bIdx: parseInt(btn.getAttribute('data-b'), 10), search: '', returnTo: tplPayload }
      };
      render();
    } else if (action === 'pick-lib-ex') {
      const { bIdx, returnTo } = ui.modal.payload;
      const lib = state.library.find((i) => i.id === btn.getAttribute('data-libid'));
      if (lib) {
        const blk = returnTo.template.blocks[bIdx];
        blk.exercises.push({
          id: Store.uid('ex'),
          libraryItemId: lib.id,
          name: lib.name,
          setsCount: blk.rounds > 1 ? blk.rounds : lib.setsCount,
          metricMode: lib.metricMode,
          targetReps: lib.targetReps,
          isUnilateral: lib.isUnilateral,
          durationSeconds: lib.durationSeconds,
          defaultWeightKg: lib.defaultWeightKg,
          restSeconds: lib.restSeconds,
          roundLabels: [...(lib.roundLabels || [])],
          guidePosture: lib.guidePosture,
          guideTrajectory: lib.guideTrajectory,
          guideBreathing: lib.guideBreathing,
          guideCommonMistakes: lib.guideCommonMistakes,
          personalNotes: lib.personalNotes,
          mediaAssetName: lib.mediaAssetName
        });
      }
      ui.modal = { type: 'templateEditor', payload: returnTo };
      render();
    } else if (action === 'picker-create-new') {
      const { bIdx, returnTo } = ui.modal.payload;
      const blk = returnTo.template.blocks[bIdx];
      const newLib = {
        id: Store.uid('lib'), name: 'Nuovo Esercizio', category: 'legs', equipment: 'dumbbell',
        setsCount: blk.rounds > 1 ? blk.rounds : 3, metricMode: 'reps', targetReps: 10,
        isUnilateral: false, durationSeconds: 0, defaultWeightKg: 0, restSeconds: 60,
        roundLabels: [], guidePosture: '', guideTrajectory: '', guideBreathing: '',
        guideCommonMistakes: '', personalNotes: '', mediaAssetName: ''
      };
      state.library.push(newLib);
      Store.saveState(state);
      const exObj = Object.assign({ id: Store.uid('ex'), libraryItemId: newLib.id }, newLib);
      blk.exercises.push(exObj);
      ui.modal = { type: 'tplExEditor', payload: { ex: exObj, returnTo } };
      render();
    } else if (action === 'move-tpl-ex') {
      const tpl = ui.modal.payload.template;
      const b = parseInt(btn.getAttribute('data-b'), 10);
      const exi = parseInt(btn.getAttribute('data-e'), 10);
      if (exi > 0) {
        const arr = tpl.blocks[b].exercises;
        [arr[exi], arr[exi - 1]] = [arr[exi - 1], arr[exi]];
        render();
      }
    } else if (action === 'del-tpl-ex') {
      const tpl = ui.modal.payload.template;
      tpl.blocks[parseInt(btn.getAttribute('data-b'), 10)].exercises.splice(parseInt(btn.getAttribute('data-e'), 10), 1);
      render();
    } else if (action === 'edit-tpl-ex') {
      const tplPayload = ui.modal.payload;
      const ex = tplPayload.template.blocks[parseInt(btn.getAttribute('data-b'), 10)].exercises[parseInt(btn.getAttribute('data-e'), 10)];
      ui.modal = { type: 'tplExEditor', payload: { ex, returnTo: tplPayload } };
      render();
    } else if (action === 'save-tpl-ex') {
      const { ex, returnTo } = ui.modal.payload;
      ex.name = (document.getElementById('tx-name').value || '').trim() || ex.name;
      ex.setsCount = Math.max(1, parseInt(document.getElementById('tx-sets').value, 10) || 1);
      ex.metricMode = document.getElementById('tx-mode').value;
      ex.targetReps = Math.max(0, parseInt(document.getElementById('tx-reps').value, 10) || 0);
      ex.durationSeconds = Math.max(0, parseInt(document.getElementById('tx-dur').value, 10) || 0);
      ex.defaultWeightKg = Math.max(0, parseFloat(document.getElementById('tx-kg').value) || 0);
      ex.restSeconds = Math.max(0, parseInt(document.getElementById('tx-rest').value, 10) || 0);
      ex.isUnilateral = document.getElementById('tx-uni').checked;
      ex.personalNotes = document.getElementById('tx-notes').value || '';
      ex.mediaAssetName = (document.getElementById('tx-gif').value || '').trim();
      if (ex.libraryItemId) {
        const lib = state.library.find((i) => i.id === ex.libraryItemId);
        if (lib && lib.name === 'Nuovo Esercizio') {
          Object.assign(lib, {
            name: ex.name, setsCount: ex.setsCount, metricMode: ex.metricMode,
            targetReps: ex.targetReps, durationSeconds: ex.durationSeconds,
            defaultWeightKg: ex.defaultWeightKg, restSeconds: ex.restSeconds,
            isUnilateral: ex.isUnilateral, personalNotes: ex.personalNotes, mediaAssetName: ex.mediaAssetName
          });
          Store.saveState(state);
        }
      }
      ui.modal = { type: 'templateEditor', payload: returnTo };
      render();
    } else if (action === 'save-template') {
      const { template, isNew } = ui.modal.payload;
      template.name = (document.getElementById('te-name').value || '').trim() || 'Scheda';
      template.subtitle = document.getElementById('te-sub').value || '';
      if (isNew) {
        state.templates.push(template);
      } else {
        const idx = state.templates.findIndex((t) => t.id === template.id);
        if (idx >= 0) state.templates[idx] = template;
      }
      Store.saveState(state);
      ui.modal = null;
      showToast('Scheda salvata');
      render();
    } else if (action === 'delete-template') {
      const id = btn.getAttribute('data-id');
      if (confirm('Eliminare definitivamente questa scheda?')) {
        state.templates = state.templates.filter((t) => t.id !== id);
        Store.saveState(state);
        ui.modal = null;
        render();
      }
    } else if (action === 'open-session-detail') {
      const s = state.sessions.find((x) => x.id === btn.getAttribute('data-id'));
      if (s) { ui.modal = { type: 'sessionDetail', payload: s }; render(); }
    } else if (action === 'export-json') {
      const json = Store.exportBackupJSON(state);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `LAIR_Backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast('Backup JSON esportato');
    } else if (action === 'restore-defaults') {
      if (confirm('Aggiungere nuovamente Sessione 1 e Sessione 2 di default?')) {
        const lib = window.LAIR_SEED.buildLibrary();
        const defaults = window.LAIR_SEED.buildTemplates(lib);
        defaults.forEach((d) => {
          d.id = Store.uid('tpl');
          state.templates.push(d);
        });
        Store.saveState(state);
        showToast('Sessione 1 e Sessione 2 ripristinate');
        render();
      }
    } else if (action === 'close-modal' || action === 'backdrop-close') {
      if (action === 'backdrop-close' && e.target !== btn) return;
      if (ui.modal && ui.modal.type === 'libPicker' && ui.modal.payload.returnTo) {
        ui.modal = { type: 'templateEditor', payload: ui.modal.payload.returnTo };
      } else if (ui.modal && ui.modal.type === 'tplExEditor' && ui.modal.payload.returnTo) {
        ui.modal = { type: 'templateEditor', payload: ui.modal.payload.returnTo };
      } else {
        ui.modal = null;
      }
      render();
    }
  });

  // Gestione input live (ricerca libreria, campi kg/reps, upload GIF/foto, import JSON)
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'lib-search-input') {
      const pos = t.selectionStart;
      ui.libSearch = t.value;
      render();
      const restored = document.getElementById('lib-search-input');
      if (restored) { restored.focus(); restored.setSelectionRange(pos, pos); }
    } else if (t.id === 'picker-search-input' && ui.modal && ui.modal.type === 'libPicker') {
      const pos = t.selectionStart;
      ui.modal.payload.search = t.value;
      render();
      const restored = document.getElementById('picker-search-input');
      if (restored) { restored.focus(); restored.setSelectionRange(pos, pos); }
    } else if (t.hasAttribute('data-input')) {
      const kind = t.getAttribute('data-input');
      const idx = parseInt(t.getAttribute('data-idx'), 10);
      const ex = state.activeSession && state.activeSession.exerciseLogs.find((x) => x.id === ui.openedExerciseId);
      if (!ex || !ex.sets[idx]) return;
      const val = parseFloat(t.value);
      if (!Number.isFinite(val)) return;
      if (kind === 'weight') ex.sets[idx].weightKg = Math.max(0, val);
      else if (kind === 'reps') ex.sets[idx].repsCompleted = Math.max(0, Math.round(val));
      else if (kind === 'dur') ex.sets[idx].durationCompletedSeconds = Math.max(0, Math.round(val));
      Store.saveState(state);
    }
  });

  document.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.getAttribute('data-change') === 'history-ex-select') {
      ui.historySelectedExercise = t.value;
      render();
    } else if (t.hasAttribute('data-upload-media')) {
      const file = t.files && t.files[0];
      if (!file) return;
      const key = t.getAttribute('data-upload-media');
      try {
        await Store.saveCustomMedia(key, file, file.type);
        if (ui.mediaUrlCache[key]) {
          URL.revokeObjectURL(ui.mediaUrlCache[key]);
          delete ui.mediaUrlCache[key];
        }
        showToast('GIF / Media salvato in LAIR');
        render();
      } catch {
        showToast('Errore salvataggio media');
      }
    } else if (t.id === 'import-json-input') {
      const file = t.files && t.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const res = Store.importBackupJSON(text, state, ui.replaceOnImport);
        showToast(`Importati: ${res.templates} schede, ${res.library} libreria, ${res.sessions} sessioni`);
        render();
      } catch (err) {
        showToast(`Errore JSON: ${err.message}`);
      }
    }
  });

  // Boot
  handleShortcutSyncFromURL();
  if (state.activeSession) {
    // Rimani su Home col banner "Sessione in corso" così non sorprende al riavvio
    ui.inWorkout = false;
  }
  render();
})();
