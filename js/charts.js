// Grafici SVG nitidi a zero dipendenze (offline-ready) per Storico LAIR:
// 1) Progressione carico (kg max) per singolo esercizio
// 2) Volume settimanale totale (kg sollevati)
// 3) Trend HRV ultimi 7 giorni

window.LAIR_CHARTS = (function () {
  function renderLineChart(points, options) {
    const { color = '#E87A24', unit = 'kg', height = 165 } = options || {};
    if (!points || !points.length) {
      return '<div class="chart-empty">Registra almeno 1 sessione con dati per visualizzare la curva.</div>';
    }

    const width = 340;
    const padL = 38, padR = 14, padT = 16, padB = 26;
    const innerW = width - padL - padR;
    const innerH = height - padT - padB;

    const vals = points.map((p) => p.value);
    const rawMin = Math.min(...vals);
    const rawMax = Math.max(...vals);
    const minVal = Math.max(0, Math.floor(rawMin * 0.9));
    const maxVal = rawMax === minVal ? rawMax + 5 : Math.ceil(rawMax * 1.08);
    const span = Math.max(1, maxVal - minVal);

    const coords = points.map((p, i) => {
      const x = points.length === 1
        ? padL + innerW / 2
        : padL + (i / (points.length - 1)) * innerW;
      const y = padT + innerH - ((p.value - minVal) / span) * innerH;
      return { x, y, label: p.label, value: p.value };
    });

    const lineD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
    const areaD = coords.length > 1
      ? `${lineD} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
      : '';

    const gridLines = [0, 0.5, 1].map((t) => {
      const y = padT + innerH * (1 - t);
      const v = Math.round(minVal + span * t);
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${width - padR}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,0.08)" stroke-dasharray="3 3" />
        <text x="${padL - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#8A8F99" font-size="10" font-family="ui-monospace, monospace">${v}</text>
      `;
    }).join('');

    const dots = coords.map((c) => `
      <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4" fill="${color}" stroke="#0B0C0E" stroke-width="2" />
      <text x="${c.x.toFixed(1)}" y="${(c.y - 8).toFixed(1)}" text-anchor="middle" fill="#EAECEF" font-size="10" font-weight="700" font-family="ui-monospace, monospace">${Number.isInteger(c.value) ? c.value : c.value.toFixed(1)}</text>
    `).join('');

    const xLabels = coords.filter((_, idx) => {
      if (coords.length <= 5) return true;
      return idx === 0 || idx === coords.length - 1 || idx === Math.floor(coords.length / 2);
    }).map((c) => `
      <text x="${c.x.toFixed(1)}" y="${height - 6}" text-anchor="middle" fill="#8A8F99" font-size="9.5">${c.label}</text>
    `).join('');

    return `
      <svg viewBox="0 0 ${width} ${height}" class="chart-svg" role="img" aria-label="Grafico ${unit}">
        ${gridLines}
        ${areaD ? `<path d="${areaD}" fill="${color}" fill-opacity="0.14" />` : ''}
        ${coords.length > 1 ? `<path d="${lineD}" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />` : ''}
        ${dots}
        ${xLabels}
      </svg>
    `;
  }

  function renderBarChart(points, options) {
    const { color = '#58B4D1', height = 165 } = options || {};
    if (!points || !points.length) {
      return '<div class="chart-empty">Nessun volume settimanale ancora registrato.</div>';
    }

    const width = 340;
    const padL = 42, padR = 12, padT = 18, padB = 26;
    const innerW = width - padL - padR;
    const innerH = height - padT - padB;
    const maxVal = Math.max(100, Math.ceil(Math.max(...points.map((p) => p.value)) * 1.12));

    const slotW = innerW / points.length;
    const barW = Math.min(34, Math.max(14, slotW * 0.58));

    const gridLines = [0, 0.5, 1].map((t) => {
      const y = padT + innerH * (1 - t);
      const v = Math.round(maxVal * t);
      const lbl = v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${v}`;
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${width - padR}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,0.08)" stroke-dasharray="3 3" />
        <text x="${padL - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#8A8F99" font-size="10" font-family="ui-monospace, monospace">${lbl}</text>
      `;
    }).join('');

    const bars = points.map((p, i) => {
      const cx = padL + slotW * i + slotW / 2;
      const h = Math.max(3, (p.value / maxVal) * innerH);
      const y = padT + innerH - h;
      const valLbl = p.value >= 1000 ? `${(p.value / 1000).toFixed(1)}k` : `${Math.round(p.value)}`;
      return `
        <rect x="${(cx - barW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="5" fill="${color}" />
        <text x="${cx.toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" fill="#EAECEF" font-size="9.5" font-weight="700" font-family="ui-monospace, monospace">${valLbl}</text>
        <text x="${cx.toFixed(1)}" y="${height - 6}" text-anchor="middle" fill="#8A8F99" font-size="9.5">${p.label}</text>
      `;
    }).join('');

    return `
      <svg viewBox="0 0 ${width} ${height}" class="chart-svg" role="img" aria-label="Grafico volume settimanale">
        ${gridLines}
        ${bars}
      </svg>
    `;
  }

  return { renderLineChart, renderBarChart };
})();
