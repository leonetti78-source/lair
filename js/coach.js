// Motore Smart Coach trasparente di LAIR:
// incrocia performance (carico, serie, reps) + biometria Apple Watch (HRV, FC riposo, sonno)
// + profilo obiettivo (Atletica & Forza vs Ibrido vs Massa Muscolare) con motivazione numerica esplicita.

window.LAIR_COACH = (function () {
  function formatKg(val) {
    const n = Number(val) || 0;
    return Number.isInteger(n) ? `${n} kg` : `${n.toFixed(1)} kg`;
  }

  function goalShort(goal) {
    if (goal === 'athletic') return 'Atletica';
    if (goal === 'hypertrophy') return 'Massa';
    return 'Ibrido';
  }

  function hrvDeltaPct(bio) {
    if (bio && bio.latestHRVms != null && bio.baseline7dHRVms != null && bio.baseline7dHRVms > 0) {
      return ((bio.latestHRVms - bio.baseline7dHRVms) / bio.baseline7dHRVms) * 100;
    }
    return null;
  }

  function rhrDeltaBpm(bio) {
    if (bio && bio.latestRHRbpm != null && bio.baseline7dRHRbpm != null) {
      return bio.latestRHRbpm - bio.baseline7dRHRbpm;
    }
    return null;
  }

  function buildPhysioSnippet(bio) {
    const parts = [];
    const hPct = hrvDeltaPct(bio);
    if (bio && bio.latestHRVms != null) {
      if (hPct != null) {
        const s = hPct >= 0 ? '+' : '';
        parts.push(`HRV ${Math.round(bio.latestHRVms)} ms (${s}${Math.round(hPct)}% vs 7gg ${Math.round(bio.baseline7dHRVms)})`);
      } else {
        parts.push(`HRV ${Math.round(bio.latestHRVms)} ms`);
      }
    }
    if (bio && bio.latestRHRbpm != null) {
      if (bio.baseline7dRHRbpm != null) {
        parts.push(`FC riposo ${Math.round(bio.latestRHRbpm)} bpm (media ${Math.round(bio.baseline7dRHRbpm)})`);
      } else {
        parts.push(`FC riposo ${Math.round(bio.latestRHRbpm)} bpm`);
      }
    }
    if (bio && bio.lastNightSleepHours != null) {
      parts.push(`Sonno ${Number(bio.lastNightSleepHours).toFixed(1)}h`);
    }
    return parts.length ? parts.join(', ') + '.' : 'Dati Apple Salute non ancora sincronizzati oggi.';
  }

  function evaluateReadiness(bio, goal) {
    let score = 78;
    const notes = [];
    const hPct = hrvDeltaPct(bio);
    const rDelta = rhrDeltaBpm(bio);

    if (bio && bio.latestHRVms != null && bio.baseline7dHRVms != null && hPct != null) {
      const s = hPct >= 0 ? '+' : '';
      notes.push(`HRV ${Math.round(bio.latestHRVms)} ms (${s}${Math.round(hPct)}% vs 7gg ${Math.round(bio.baseline7dHRVms)} ms)`);
      if (hPct >= 5) score += 12;
      else if (hPct >= -7) score += 2;
      else if (hPct >= -15) score -= 16;
      else score -= 28;
    } else if (bio && bio.latestHRVms != null) {
      notes.push(`HRV ${Math.round(bio.latestHRVms)} ms`);
    }

    if (bio && bio.latestRHRbpm != null && bio.baseline7dRHRbpm != null && rDelta != null) {
      const s = rDelta >= 0 ? '+' : '';
      notes.push(`FC riposo ${Math.round(bio.latestRHRbpm)} bpm (${s}${Math.round(rDelta)} bpm vs media ${Math.round(bio.baseline7dRHRbpm)})`);
      if (rDelta <= -1) score += 6;
      else if (rDelta >= 5) score -= 16;
      else if (rDelta >= 3) score -= 8;
    } else if (bio && bio.latestRHRbpm != null) {
      notes.push(`FC riposo ${Math.round(bio.latestRHRbpm)} bpm`);
    }

    if (bio && bio.lastNightSleepHours != null) {
      const sl = Number(bio.lastNightSleepHours);
      notes.push(`Sonno ${sl.toFixed(1)} h`);
      if (sl >= 7.5) score += 8;
      else if (sl < 6.0) score -= 15;
      else if (sl < 6.8) score -= 6;
    }

    if (goal === 'athletic' && hPct != null && hPct < -10) score -= 6;
    score = Math.min(100, Math.max(20, score));

    let level = 'normal', headline = 'Recupero nella norma: segui il piano target', color = '#58B4D1';
    if (score >= 82) {
      level = 'optimal'; headline = 'Prontezza alta: finestra ideale per progredire'; color = '#2EC47A';
    } else if (score >= 65) {
      level = 'normal'; headline = 'Recupero nella norma: segui il piano target'; color = '#58B4D1';
    } else if (score >= 48) {
      level = 'caution'; headline = 'Fatica rilevata: gestisci recuperi e qualità'; color = '#E5A93B';
    } else {
      level = 'recovery'; headline = 'Recupero basso: priorità tecnica e scarico'; color = '#E04F45';
    }

    let goalGuidance = '';
    if (goal === 'athletic') {
      goalGuidance = score >= 75
        ? 'Modalità Atletica: spingi con massima intenzione esplosiva e tecnica pulita; lascia 2 RIR per preservare freschezza neurale.'
        : 'Modalità Atletica: con HRV ridotta evita il cedimento; allunga i recuperi di +30s per mantenere alta la velocità del gesto.';
    } else if (goal === 'hypertrophy') {
      goalGuidance = score >= 65
        ? 'Modalità Massa: punta al sovraccarico progressivo (+1 rep o +2 kg) controllando 2–3s di eccentrica vicino al cedimento tecnico (1–2 RIR).'
        : 'Modalità Massa: difendi il volume settimanale mantenendo i carichi attuali, ma aggiungi +30s di recupero sui multiarticolari.';
    } else {
      goalGuidance = score >= 70
        ? 'Modalità Ibrida: progredisci sui fondamentali di forza quando completi tutte le serie pulite e tieni ritmo costante nel circuito.'
        : 'Modalità Ibrida: consolida i carichi odierni e privilegia esecuzione pulita con recuperi leggermente più ampi.';
    }

    return {
      score,
      level,
      color,
      headline,
      numericExplanation: notes.length
        ? notes.join(' • ') + '.'
        : 'Sincronizza Apple Salute (via Comando Rapido) o inserisci HRV/FC/Sonno per attivare le correzioni biometriche.',
      goalGuidance
    };
  }

  function recommendationForExercise(exLog, prevExLog, bio, goal) {
    const sets = exLog.sets || [];
    const completed = sets.filter((s) => s.isCompleted);
    const totalSets = sets.length;
    const targetReps = Number(exLog.targetReps) || 0;
    const maxWeight = completed.reduce((m, s) => Math.max(m, Number(s.weightKg) || 0), 0);

    const hPct = hrvDeltaPct(bio);
    const rDelta = rhrDeltaBpm(bio);
    const sleep = bio && bio.lastNightSleepHours != null ? Number(bio.lastNightSleepHours) : 7.5;
    const isFatigued = (hPct != null && hPct <= -10) || (rDelta != null && rDelta >= 4) || sleep < 5.8;
    const isSevere = (hPct != null && hPct <= -18) || (rDelta != null && rDelta >= 6);
    const physio = buildPhysioSnippet(bio);

    if (exLog.metricMode === 'duration') {
      const allMet = completed.length === totalSets && completed.every((s) => (s.durationCompletedSeconds || 0) >= (exLog.targetDurationSeconds || 0));
      if (allMet && !isFatigued) {
        const extra = (exLog.targetDurationSeconds || 0) <= 30 ? 5 : 15;
        return {
          exerciseName: exLog.exerciseName,
          type: 'progress',
          badgeTitle: `+${extra}" prossima volta`,
          numericRationale: `Completate ${completed.length}/${totalSets} serie da ${exLog.targetDurationSeconds}". ${physio} Obiettivo ${goalShort(goal)}: puoi aumentare la tenuta di +${extra}s o intensità.`
        };
      }
      return {
        exerciseName: exLog.exerciseName,
        type: 'maintain',
        badgeTitle: 'Mantieni durata',
        numericRationale: `Completate ${completed.length}/${totalSets} serie (target ${exLog.targetDurationSeconds}"). ${physio} Mantieni lo stesso tempo privilegiando controllo e respiro.`
      };
    }

    const allSetsDone = totalSets > 0 && completed.length === totalSets;
    const allTargetMet = allSetsDone && completed.every((s) => (s.repsCompleted || 0) >= targetReps);
    const avgReps = completed.length ? completed.reduce((a, s) => a + (Number(s.repsCompleted) || 0), 0) / completed.length : 0;

    let prevAvg = null;
    if (prevExLog && Array.isArray(prevExLog.sets)) {
      const pDone = prevExLog.sets.filter((s) => s.isCompleted);
      if (pDone.length) prevAvg = pDone.reduce((a, s) => a + (Number(s.repsCompleted) || 0), 0) / pDone.length;
    }
    const repsDroppedVsPrev = prevAvg != null && avgReps < prevAvg - 0.5;
    const repsDroppedInSession = completed.length >= 2 && (completed[completed.length - 1].repsCompleted <= completed[0].repsCompleted - 2);

    if (isSevere && (repsDroppedVsPrev || !allTargetMet)) {
      const newRest = (exLog.restSeconds || 60) + 30;
      if (goal === 'athletic') {
        return {
          exerciseName: exLog.exerciseName,
          type: 'deload',
          badgeTitle: 'Scarico -5% & +30s',
          numericRationale: `Media ${avgReps.toFixed(1)}/${targetReps} rip a ${formatKg(maxWeight)}. ${physio} Modalità Atletica: riduci il carico del 5% e porta il recupero a ${newRest}s (+30s) per preservare esplosività.`
        };
      }
      return {
        exerciseName: exLog.exerciseName,
        type: 'rest',
        badgeTitle: 'Mantieni kg • +30s rec',
        numericRationale: `Media ${avgReps.toFixed(1)}/${targetReps} rip a ${formatKg(maxWeight)}. ${physio} Mantieni ${formatKg(maxWeight)} e allunga il recupero da ${exLog.restSeconds}s a ${newRest}s (+30s).`
      };
    }

    if (isFatigued || repsDroppedVsPrev || repsDroppedInSession || !allTargetMet) {
      const newRest = (exLog.restSeconds || 60) + 30;
      let reason = 'Fatica rilevata dai parametri Apple Salute';
      if (repsDroppedVsPrev) reason = `Ripetizioni in calo (${avgReps.toFixed(1)} vs ${prevAvg.toFixed(1)} scorsa seduta)`;
      else if (repsDroppedInSession) reason = `Calo netto nella seduta (${completed[0].repsCompleted}→${completed[completed.length - 1].repsCompleted} rip)`;
      else if (!allTargetMet) reason = `Target non completo (media ${avgReps.toFixed(1)}/${targetReps} rip)`;
      return {
        exerciseName: exLog.exerciseName,
        type: 'rest',
        badgeTitle: 'Mantieni • Rec +30s',
        numericRationale: `${reason} a ${formatKg(maxWeight)}. ${physio} Obiettivo ${goalShort(goal)}: mantieni il carico attuale e porta il recupero a ${newRest}s (+30s).`
      };
    }

    if (maxWeight <= 0) {
      return {
        exerciseName: exLog.exerciseName,
        type: 'progress',
        badgeTitle: '+1 rep / variante',
        numericRationale: `Tutte le ${totalSets}×${targetReps}${exLog.isUnilateral ? '/' + targetReps : ''} completate. ${physio} Obiettivo ${goalShort(goal)}: aggiungi +1 rep per serie o usa una leva più impegnativa.`
      };
    }

    const stepKg = maxWeight >= 20 ? 2 : 1;
    const nextKg = maxWeight + stepKg;

    if (goal === 'athletic') {
      return {
        exerciseName: exLog.exerciseName,
        type: 'progress',
        badgeTitle: `+${formatKg(stepKg)} prossima`,
        numericRationale: `Completate ${totalSets}×${targetReps} a ${formatKg(maxWeight)}. ${physio} Modalità Atletica: passa a ${formatKg(nextKg)} (+${formatKg(stepKg)}) mantenendo ${targetReps} rip esplosive e controllo pulito.`
      };
    }
    if (goal === 'hypertrophy') {
      if (targetReps < 12 && (prevAvg == null || prevAvg < targetReps)) {
        return {
          exerciseName: exLog.exerciseName,
          type: 'progress',
          badgeTitle: `+1 rep (o +${formatKg(stepKg)})`,
          numericRationale: `Completate ${totalSets}×${targetReps} a ${formatKg(maxWeight)}. ${physio} Modalità Massa: consolida il volume aggiungendo +1 rep (target ${targetReps + 1}) con eccentrica 2–3s, oppure passa a ${formatKg(nextKg)}.`
        };
      }
      return {
        exerciseName: exLog.exerciseName,
        type: 'progress',
        badgeTitle: `+${formatKg(stepKg)} carico`,
        numericRationale: `Completate ${totalSets}×${targetReps} a ${formatKg(maxWeight)} con pieno controllo. ${physio} Modalità Massa: aumenta a ${formatKg(nextKg)} (+${formatKg(stepKg)}).`
      };
    }

    return {
      exerciseName: exLog.exerciseName,
      type: 'progress',
      badgeTitle: `+${formatKg(stepKg)} o +1 rep`,
      numericRationale: `Tutte le ${totalSets}×${targetReps} completate a ${formatKg(maxWeight)}. ${physio} Modalità Ibrida: sali a ${formatKg(nextKg)} oppure +1 rep mantenendo tecnica pulita.`
    };
  }

  return {
    formatKg,
    evaluateReadiness,
    recommendationForExercise,
    hrvDeltaPct,
    rhrDeltaBpm
  };
})();
