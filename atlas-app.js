'use strict';

const byId = id => document.getElementById(id);
const { grid, scenes, colors, breaks, places } = window.ATLAS;
const layout = byId('maps');
const rangeLabels = ['Below −3 °C', '−3 to below 0 °C', '0 to below 3 °C',
  '3 to below 5 °C', '5 to below 8 °C', '8 °C and above'];
const bounds = { min: 1, max: 8 };
const state = {
  mode: 'fixed', layout: 'three', left: 0, right: 2, zones: true,
  center: { x: grid.width / 2, y: grid.height / 2 }, zoom: 1, point: null,
};
const images = new Map();
const panels = [];
const formatTemp = value => value.toFixed(2) + ' °C';
const signed = value => (value >= 0 ? '+' : '−') + Math.abs(value).toFixed(2) + ' °C';
const roundPercent = value => (100 * value).toFixed(1) + '%';
const clamp = (value, lower, upper) => Math.min(upper, Math.max(lower, value));
let drag, pendingRender, samplePromise;

function showError(error) {
  console.error(error);
  byId('error').hidden = false;
  byId('error').textContent = 'A map resource could not be opened. Keep the assets folder beside index.html and reload the page.';
}

function readImage(file) {
  const image = new Image();
  const load = new Promise((resolve, reject) => {
    image.onload = () => { scheduleDraw(); resolve(image); };
    image.onerror = () => reject(new Error('Unable to open ' + file));
  });
  images.set(file, image);
  image.src = 'assets/' + file;
  return load;
}

function visibleYears() {
  if (state.layout === 'three') return [0, 1, 2];
  if (state.layout === 'two') return [state.left, state.right];
  return [state.left];
}

function makeElement(name, className, text) {
  const node = document.createElement(name);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function makePanel(scene, index) {
  const figure = makeElement('figure', 'map-panel');
  const header = makeElement('div', 'map-header');
  const time = makeElement('time', '', scene.date);
  time.dateTime = scene.iso;
  header.append(makeElement('strong', '', String(scene.year)), time);
  const wrap = makeElement('div', 'map-wrap');
  const canvas = makeElement('canvas', 'map-canvas');
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label',
    `Surface heat map for ${scene.date}. Use arrow keys to pan when zoomed, plus and minus to zoom, Enter to sample the center, Escape to clear, and Home to reset.`);
  canvas.setAttribute('aria-describedby', 'map-help');
  const chip = makeElement('div', 'sample-chip interact');
  chip.setAttribute('aria-hidden', 'true');
  chip.hidden = true;
  wrap.append(canvas, chip);
  const footer = makeElement('figcaption', 'map-footer');
  const sensor = makeElement('span', '', scene.sensor);
  const metric = makeElement('span', '');
  footer.append(sensor, metric);
  figure.dataset.year = scene.year;
  figure.append(header, wrap, footer);
  wireMap(canvas, index);
  return { figure, canvas, metric, chip, index };
}

function updatePanels() {
  const active = visibleYears();
  const focusWasMap = layout.contains(document.activeElement);
  const next = active.map(i => panels[i].figure);
  if (Array.from(layout.children).some((node, i) => node !== next[i]) || layout.children.length !== next.length) {
    layout.replaceChildren(...next);
    if (focusWasMap) panels[active[0]].canvas.focus();
  }
  layout.dataset.layout = state.layout;
  for (const panel of panels) {
    const s = scenes[panel.index][state.mode];
    const term = makeElement('i', '', 'mean contrast');
    const value = makeElement('strong', '', signed(s.contrast));
    panel.metric.setAttribute('title', `Urban mean ${formatTemp(s.urbanMean)}. Suburban reference ${formatTemp(s.baseline)}.`);
    panel.metric.replaceChildren(value, term);
  }
  const fixed = scenes[0].fixed;
  byId('coverage-line').textContent = state.mode === 'fixed'
    ? `Fixed 2024 footprints · ${roundPercent(fixed.urbanShare)} of urban cells valid on all dates`
    : 'Original coursework footprints · boundary and valid coverage vary by scene';
  byId('year-tools').hidden = state.layout === 'three';
  byId('second-year-label').hidden = state.layout !== 'two';
  byId('first-year-label').firstChild.textContent = state.layout === 'two' ? 'Left ' : 'Year ';
  byId('year-a').value = state.left;
  byId('year-b').value = state.right;
  document.querySelectorAll('[data-layout][aria-pressed]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.layout === state.layout));
  });
  updateBars();
  updateStatistics();
  updateSample();
  scheduleDraw();
}

function updateStatistics() {
  byId('statistics-caption').textContent = state.mode === 'fixed'
    ? 'Common area with the same screened cells on all three dates.'
    : 'Scene-specific footprints and valid pixels from the coursework.';
  byId('statistics-rows').replaceChildren(...scenes.map(scene => {
    const s = scene[state.mode];
    const row = document.createElement('tr');
    const year = makeElement('th', '', String(scene.year));
    year.scope = 'row';
    const values = [formatTemp(s.urbanMean), formatTemp(s.baseline), signed(s.contrast),
      s.cells.toLocaleString('en'), s.referenceCells.toLocaleString('en')];
    row.append(year, ...values.map(value => makeElement('td', '', value)));
    return row;
  }));
}

function updateBars() {
  const rows = scenes.map(scene => {
    const s = scene[state.mode];
    const high = (s.counts[4] + s.counts[5]) / s.cells;
    const row = makeElement('div', 'bar-row');
    const bar = makeElement('div', 'bar');
    bar.setAttribute('role', 'img');
    bar.setAttribute('aria-label', s.counts.map((n, i) => rangeLabels[i] + ': ' + roundPercent(n / s.cells)).join(', '));
    bar.title = bar.getAttribute('aria-label');
    s.counts.forEach((n, i) => {
      const segment = document.createElement('span');
      segment.style.flexBasis = 100 * n / s.cells + '%';
      segment.style.backgroundColor = colors[i];
      bar.append(segment);
    });
    row.append(makeElement('span', '', String(scene.year)), bar, makeElement('strong', '', Math.round(100 * high) + '%'));
    return row;
  });
  byId('bars').replaceChildren(...rows);
  const later = scenes[2][state.mode];
  const earlier = scenes[0][state.mode];
  const highShare = s => Math.round(100 * (s.counts[4] + s.counts[5]) / s.cells);
  byId('finding-text').textContent = state.mode === 'fixed'
    ? `Cooler patches trace parts of the Gan River. In the common area, the share at least 5 °C warmer than the reference was ${highShare(earlier)}% in 2023 and ${highShare(later)}% in 2025.`
    : `The share at least 5 °C warmer than the reference was ${highShare(earlier)}% in 2023 and ${highShare(later)}% in 2025. Each scene uses a different urban footprint and suburban sample.`;
}

function getTransform(canvas) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const scale = Math.min(width / grid.width, height / grid.height) * state.zoom;
  return { width, height, scale, left: width / 2 - state.center.x * scale,
    top: height / 2 - state.center.y * scale };
}

function pixelAt(canvas, offsetX, offsetY) {
  const t = getTransform(canvas);
  return { x: (offsetX - t.left) / t.scale, y: (offsetY - t.top) / t.scale };
}

function scheduleDraw() {
  if (pendingRender) return;
  pendingRender = requestAnimationFrame(() => {
    pendingRender = null;
    for (const index of visibleYears()) drawMap(panels[index]);
    layout.dataset.zoomed = String(state.zoom > bounds.min);
    byId('zoom-level').textContent = Number(state.zoom.toFixed(1)) + '×';
    byId('zoom-in').disabled = state.zoom >= bounds.max;
    byId('zoom-out').disabled = state.zoom <= bounds.min;
  });
}

function centerInBounds() {
  const inset = 1 / state.zoom;
  state.center.x = clamp(state.center.x, grid.width * inset / 2, grid.width * (1 - inset / 2));
  state.center.y = clamp(state.center.y, grid.height * inset / 2, grid.height * (1 - inset / 2));
}

function zoomTo(factor, canvas, x, y) {
  const zoom = clamp(state.zoom * factor, bounds.min, bounds.max);
  if (canvas && zoom !== state.zoom) {
    const anchor = pixelAt(canvas, x, y);
    state.center.x = anchor.x + (state.center.x - anchor.x) * state.zoom / zoom;
    state.center.y = anchor.y + (state.center.y - anchor.y) * state.zoom / zoom;
  }
  state.zoom = zoom;
  centerInBounds();
  scheduleDraw();
}

function resetView() {
  state.center = { x: grid.width / 2, y: grid.height / 2 };
  state.zoom = 1;
  scheduleDraw();
}

function wireMap(canvas) {
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag) return;
    canvas.focus({ preventScroll: true });
    drag = { id: event.pointerId, canvas, x: event.clientX, y: event.clientY, center: { ...state.center }, moved: false };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId || drag.canvas !== canvas) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    canvas.classList.add('dragging');
    const { scale } = getTransform(canvas);
    state.center = { x: drag.center.x - dx / scale, y: drag.center.y - dy / scale };
    centerInBounds();
    scheduleDraw();
  });
  const endDrag = event => {
    if (drag?.id !== event.pointerId || drag.canvas !== canvas) return;
    if (!drag.moved && event.type === 'pointerup') {
      const rect = canvas.getBoundingClientRect();
      setSample(pixelAt(canvas, event.clientX - rect.left, event.clientY - rect.top));
    }
    drag = null;
    canvas.classList.remove('dragging');
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('lostpointercapture', endDrag);
  canvas.addEventListener('wheel', event => {
    if (!event.altKey) return;
    event.preventDefault();
    zoomTo(Math.exp(clamp(-event.deltaY * .0035, -.65, .65)), canvas, event.offsetX, event.offsetY);
  }, { passive: false });
  canvas.addEventListener('keydown', event => {
    const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (direction[event.key]) {
      const [dx, dy] = direction[event.key];
      state.center.x += grid.width * dx / (8 * state.zoom);
      state.center.y += grid.height * dy / (8 * state.zoom);
      centerInBounds();
      scheduleDraw();
    } else if (event.key === '+' || event.key === '=') zoomTo(1.45);
    else if (event.key === '-') zoomTo(1 / 1.45);
    else if (event.key === 'Home') resetView();
    else if (event.key === 'Enter' || event.key === ' ') setSample(state.center);
    else if (event.key === 'Escape') clearSample();
    else return;
    event.preventDefault();
  });
}

function drawImage(ctx, name, t, smooth) {
  const asset = images.get(name);
  if (!asset?.complete || !asset.naturalWidth) return;
  ctx.imageSmoothingEnabled = smooth;
  ctx.drawImage(asset, t.left, t.top, grid.width * t.scale, grid.height * t.scale);
}

function drawGrid(ctx, t) {
  const step = state.zoom >= 3 ? 5000 : 10000;
  ctx.lineWidth = .7;
  ctx.font = '9px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(255,255,244,.35)';
  ctx.fillStyle = '#33483f';
  ctx.beginPath();
  for (let e = Math.ceil(grid.west / step) * step; e < grid.west + grid.width * grid.cell; e += step) {
    const x = t.left + (e - grid.west) / grid.cell * t.scale;
    if (x <= 26 || x >= t.width - 26) continue;
    ctx.moveTo(x, 15); ctx.lineTo(x, t.height);
    ctx.fillText(e / 1000 + 'E', x, 11);
  }
  for (let n = Math.floor(grid.north / step) * step; n > grid.north - grid.height * grid.cell; n -= step) {
    const y = t.top + (grid.north - n) / grid.cell * t.scale;
    if (y <= 18 || y >= t.height - 32) continue;
    ctx.moveTo(33, y); ctx.lineTo(t.width, y);
    ctx.textAlign = 'left';
    ctx.fillText(n / 1000 + 'N', 4, y + 3);
  }
  ctx.stroke();
}

function drawLabels(ctx, t) {
  for (const p of places) {
    if (p.kind === 'bookmark') continue;
    const x = t.left + p.x * t.scale;
    const y = t.top + p.y * t.scale;
    if (x < 24 || y < 26 || x > t.width - 24 || y > t.height - 28) continue;
    const hydro = p.kind === 'water';
    const labelSize = t.width < 280 ? 9.5 : 11;
    ctx.font = hydro ? `italic ${labelSize + 1}px Georgia, serif` : `600 ${labelSize}px "Segoe UI", sans-serif`;
    const width = ctx.measureText(p.name).width;
    const tx = clamp(x + p.dx - (p.dx < 0 ? width : 0), 29, t.width - width - 5);
    const ty = y + p.dy;
    if (!hydro) {
      ctx.beginPath(); ctx.arc(x, y, 2.5, 0, 2 * Math.PI);
      ctx.fillStyle = '#213a32'; ctx.fill();
      ctx.strokeStyle = '#fff6e7'; ctx.lineWidth = 1; ctx.stroke();
    }
    ctx.textAlign = 'left';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = '#f8f7e9';
    ctx.strokeText(p.name, tx, ty);
    ctx.fillStyle = hydro ? '#264b57' : '#1d342d';
    ctx.fillText(p.name, tx, ty);
  }
}

function drawFurniture(ctx, t) {
  const x = t.width - 18;
  const y = 26;
  ctx.fillStyle = '#243d33';
  ctx.strokeStyle = '#f7f7e8';
  ctx.lineWidth = 1.7;
  ctx.textAlign = 'center';
  ctx.font = '600 8px "Segoe UI", sans-serif';
  ctx.strokeText('GN', x, y - 3); ctx.fillText('GN', x, y - 3);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 5, y + 15);
  ctx.lineTo(x, y + 11); ctx.lineTo(x - 5, y + 15); ctx.closePath();
  ctx.stroke(); ctx.fill();
  const meters = [20000, 10000, 5000, 2000, 1000, 500, 200].find(n => n / grid.cell * t.scale <= t.width * .23) || 200;
  const px = meters / grid.cell * t.scale;
  const sx = 10, sy = t.height - 12;
  ctx.fillStyle = '#f7f6ed';
  ctx.fillRect(sx - 4, sy - 14, px + 22, 22);
  ctx.fillStyle = '#243d33';
  ctx.textAlign = 'left';
  ctx.font = '9px "Segoe UI", sans-serif';
  ctx.fillText('0', sx, sy - 5);
  ctx.textAlign = 'right';
  ctx.fillText(meters >= 1000 ? meters / 1000 + ' km' : meters + ' m', sx + px + 12, sy - 5);
  ctx.fillRect(sx, sy, px, 3);
  ctx.fillStyle = '#f7f6ed';
  ctx.fillRect(sx + px / 2, sy + 1, Math.max(0, px / 2 - 1), 1);
}

function drawMap(panel) {
  const c = panel.canvas;
  const t = getTransform(c);
  if (!t.width || !t.height) return;
  const ratio = Math.max(1.85, window.devicePixelRatio || 1);
  const width = Math.round(t.width * ratio), height = Math.round(t.height * ratio);
  if (c.width !== width || c.height !== height) { c.width = width; c.height = height; }
  const ctx = c.getContext('2d');
  ctx.setTransform(width / t.width, 0, 0, height / t.height, 0, 0);
  ctx.fillStyle = '#e8ebe2';
  ctx.fillRect(0, 0, t.width, t.height);
  const year = scenes[panel.index].year;
  drawImage(ctx, 'context.webp', t, true);
  drawImage(ctx, `${state.mode}-${year}.png`, t, t.scale < .7);
  if (state.zones) drawImage(ctx, state.mode === 'fixed' ? 'zone-fixed.png' : `zone-${year}.png`, t, true);
  drawGrid(ctx, t);
  drawLabels(ctx, t);
  drawFurniture(ctx, t);
  if (state.point) {
    const x = t.left + state.point.x * t.scale;
    const y = t.top + state.point.y * t.scale;
    ctx.beginPath(); ctx.arc(x, y, 7, 0, 2 * Math.PI);
    ctx.moveTo(x-11, y); ctx.lineTo(x+11, y);
    ctx.moveTo(x, y-11); ctx.lineTo(x, y+11);
    ctx.lineWidth = 3.8; ctx.strokeStyle = '#fff9df'; ctx.stroke();
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#17352d'; ctx.stroke();
  }
}

function loadSamples() {
  if (!samplePromise) {
    samplePromise = new Promise((resolve, reject) => {
      const asset = document.createElement('script');
      asset.onload = () => {
        resolve(window.SAMPLES);
        delete window.SAMPLES;
        asset.remove();
      };
      asset.onerror = () => {
        asset.remove();
        reject(new Error('Unable to open samples.js'));
      };
      asset.src = 'assets/samples.js';
      document.head.append(asset);
    }).then(async encoded => {
      const raw = Uint8Array.fromBase64
        ? Uint8Array.fromBase64(encoded)
        : Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
      const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'));
      const buffer = await new Response(stream).arrayBuffer();
      if (buffer.byteLength !== grid.width * grid.height * 7) throw new Error('Unexpected sample grid size');
      return new DataView(buffer);
    }).catch(error => {
      samplePromise = null;
      throw error;
    });
  }
  return samplePromise;
}

function setSample(point, name) {
  const x = Math.floor(point.x), y = Math.floor(point.y);
  if (x < 0 || y < 0 || x >= grid.width || y >= grid.height) return;
  state.point = { x: x + .5, y: y + .5, index: y * grid.width + x, name };
  updateSample();
  scheduleDraw();
}

function clearSample() {
  state.point = null;
  updateSample();
  scheduleDraw();
}

function setChip(panel, title, value, color = '#829588') {
  panel.chip.hidden = false;
  panel.chip.style.setProperty('--sample-color', color);
  panel.chip.replaceChildren(makeElement('span', '', title), makeElement('strong', '', value));
}

async function updateSample() {
  const point = state.point, mode = state.mode;
  const target = byId('point-results');
  const rounding = byId('sample-rounding');
  rounding.hidden = true;
  byId('clear-sample').hidden = !point;
  document.querySelectorAll('[data-bookmark]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.bookmark === point?.name));
  });
  if (!point) {
    for (const panel of panels) panel.chip.hidden = true;
    byId('sample-location').textContent = 'Select any location on a map or try a landmark.';
    target.replaceChildren();
    return;
  }
  const east = grid.west + grid.cell * point.x, north = grid.north - grid.cell * point.y;
  const coordinate = `${east.toLocaleString('en')} m E, ${north.toLocaleString('en')} m N`;
  byId('sample-location').textContent = point.name ? point.name + ' · ' + coordinate : coordinate;
  target.replaceChildren(makeElement('p', '', 'Reading the three observations…'));
  for (const panel of panels) setChip(panel, point.name || 'Selected cell', 'Reading…');
  try {
    const data = await loadSamples();
    if (point !== state.point || mode !== state.mode) return;
    const cells = grid.width * grid.height;
    const flag = data.getUint8(cells * 6 + point.index);
    target.replaceChildren(...scenes.map((scene, i) => {
      const panel = makeElement('div', 'sample-value');
      const dn = data.getUint16(2 * (i * cells + point.index), true);
      const temperature = Math.fround(Math.fround(dn * Math.fround(.00341802)) - Math.fround(124.15));
      const inside = Boolean(flag & (1 << (mode === 'fixed' ? 1 : i)));
      const valid = dn !== 0 && (mode !== 'fixed' || Boolean(flag & 8));
      panel.append(makeElement('span', '', String(scene.year)));
      if (!inside || !valid) {
        const status = !inside ? 'Outside urban footprint' : (mode === 'fixed' ? 'Excluded from common sample' : 'Screened out');
        panel.append(makeElement('strong', '', status));
        setChip(panels[i], point.name || 'Selected cell', status);
      } else {
        const baseline = scene[mode].baseline;
        const value = signed(temperature - baseline) + ' ΔT';
        const classValue = Math.fround(temperature - Math.fround(baseline));
        const colorIndex = breaks.filter(boundary => classValue >= boundary).length;
        panel.append(makeElement('strong', '', value),
          makeElement('span', '', formatTemp(temperature) + ' surface temperature'),
          makeElement('span', '', formatTemp(baseline) + ' suburban reference'));
        setChip(panels[i], point.name || 'Selected cell', value, colors[colorIndex]);
        rounding.hidden = false;
      }
      return panel;
    }));
  } catch (error) {
    console.error(error);
    if (point !== state.point || mode !== state.mode) return;
    target.replaceChildren(makeElement('p', '', 'Sample unavailable. Select the cell again to retry.'));
    for (const panel of panels) setChip(panel, point.name || 'Selected cell', 'Sample unavailable');
  }
}

function wireControls() {
  byId('mode').addEventListener('change', event => { state.mode = event.target.value; updatePanels(); });
  document.querySelectorAll('[data-layout][aria-pressed]').forEach(button => {
    button.addEventListener('click', () => { state.layout = button.dataset.layout; updatePanels(); });
  });
  function wireYear(id, side, opposite) {
    const control = byId(id);
    control.replaceChildren(...scenes.map((scene, i) => new Option(scene.year, i)));
    control.addEventListener('change', () => {
      const old = state[side];
      state[side] = Number(control.value);
      if (state[opposite] === state[side]) state[opposite] = old;
      updatePanels();
    });
  }
  wireYear('year-a', 'left', 'right');
  wireYear('year-b', 'right', 'left');
  byId('zoom-in').addEventListener('click', () => zoomTo(1.45));
  byId('zoom-out').addEventListener('click', () => zoomTo(1 / 1.45));
  byId('reset').addEventListener('click', resetView);
  byId('zones').addEventListener('change', event => { state.zones = event.target.checked; scheduleDraw(); });
  byId('clear-sample').addEventListener('click', () => {
    clearSample();
    document.querySelector('[data-bookmark]').focus();
  });
  document.querySelectorAll('[data-bookmark]').forEach(button => {
    button.addEventListener('click', () => {
      const point = places.find(p => p.kind === 'bookmark' && p.name === button.dataset.bookmark);
      state.center = { x: point.x, y: point.y };
      centerInBounds();
      setSample(point, point.name);
    });
  });
}

for (const [i, scene] of scenes.entries()) panels.push(makePanel(scene, i));
colors.forEach((color, i) => {
  const swatch = makeElement('span', '');
  swatch.style.backgroundColor = color;
  swatch.setAttribute('aria-label', rangeLabels[i]);
  swatch.setAttribute('role', 'img');
  swatch.title = rangeLabels[i];
  byId('swatches').append(swatch);
  byId('mobile-swatches').append(swatch.cloneNode());
});
scenes.forEach(scene => byId('scene-ids').append(makeElement('li', '', scene.product)));
byId('print-scenes').textContent = 'USGS scene IDs   ' + scenes.map(scene => scene.product).join('   /   ');
wireControls();
updatePanels();
new ResizeObserver(scheduleDraw).observe(layout);
window.addEventListener('resize', scheduleDraw);
const filenames = ['context.webp', 'zone-fixed.png', ...scenes.flatMap(s =>
  [`fixed-${s.year}.png`, `scene-${s.year}.png`, `zone-${s.year}.png`])];
Promise.all(filenames.map(readImage)).then(() => {
  document.documentElement.dataset.atlasReady = 'true';
}).catch(showError);
