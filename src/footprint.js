// Local, deliberately narrow footprint exchange. XY coordinates are returned in
// metres around the bounding-box centre. No handles, addresses or text survive.
const metres = new Map([['mm', .001], ['cm', .01], ['m', 1], ['ft', .3048]]);
const insunits = new Map([[2, 'ft'], [4, 'mm'], [5, 'cm'], [6, 'm']]);
const maxBytes = 8 * 1024 ** 2;
const maxVertices = 512;
const tolerance = 1e-6; // one micrometre in the centred plane

function check(valid, message) {
  if (!valid) throw new Error(message);
}
const cross = ([x, y], [u, v], [a, b]) => (u - x) * (b - y) - (v - y) * (a - x);
const distance = ([x, y], [u, v]) => Math.hypot(x - u, y - v);

function side(a, b, p) {
  const det = cross(a, b, p);
  return Math.abs(det) <= tolerance * distance(a, b) ? 0 : Math.sign(det);
}

function within(a, b, p) {
  return p.every((v, i) => v >= Math.min(a[i], b[i]) - tolerance && v <= Math.max(a[i], b[i]) + tolerance);
}

function intersects(a, b, c, d) {
  const ac = side(a, b, c), ad = side(a, b, d);
  const ca = side(c, d, a), cb = side(c, d, b);
  return (ac * ad < 0 && ca * cb < 0) ||
    (!ac && within(a, b, c)) || (!ad && within(a, b, d)) ||
    (!ca && within(c, d, a)) || (!cb && within(c, d, b));
}

// JSON is one explicitly ordered boundary. A repeated final point, if present,
// is just the closing delimiter. No points are inferred from a bounding box.
export function polygon(input, units = 'm') {
  check(metres.has(units), 'Choose mm, cm, m or ft as drawing units.');
  const scale = metres.get(units);
  check(Array.isArray(input) && input.length >= 3 && input.length <= maxVertices + 1,
    'The footprint must have 3–512 vertices.');
  for (const p of input) {
    check(Array.isArray(p) && p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]),
      'Each footprint vertex must be a finite numeric XY pair.');
    check(p.every(v => Math.abs(v * scale) <= 1e8), 'Coordinate out of range. Check drawing units.');
  }
  const ring = distance(input[0], input.at(-1)) === 0 ? input.slice(0, -1) : input;
  const n = ring.length;
  check(n >= 3 && n <= maxVertices, 'The footprint must have 3–512 vertices.');
  const origin = [0, 1].map(i => {
    const axis = ring.map(p => p[i]);
    const min = Math.min(...axis), max = Math.max(...axis);
    check((max - min) * scale <= 10000, 'Footprint spans more than 10 km. Check drawing units.');
    return min + (max - min) / 2;
  });
  const points = ring.map(([x, y]) => [(x - origin[0]) * scale, (y - origin[1]) * scale]);
  let twiceArea = 0;
  for (let i = 0; i < n; i++) {
    const a = points[i], b = points[(i + 1) % n], prev = points[(i + n - 1) % n];
    for (let j = i + 1; j < n; j++) {
      const c = points[j], d = points[(j + 1) % n];
      check(distance(a, c) > tolerance, 'Duplicate or indistinguishable footprint vertices.');
      if (j === i + 1 || (i === 0 && j === n - 1)) continue;
      check(!intersects(a, b, c, d), 'Footprint self-intersects or touches itself.');
    }
    check(side(prev, a, b) || within(prev, b, a), 'Footprint edges overlap or backtrack.');
    twiceArea += a[0] * b[1] - b[0] * a[1];
  }
  check(Math.abs(twiceArea) > 2e-6, 'Footprint area is too small or degenerate.');
  if (twiceArea < 0) points.reverse();
  return {points, area: Math.abs(twiceArea) / 2, unit: units, warnings: []};
}

function real(value) {
  check(typeof value === 'string' && value.length <= 64 &&
    /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?$/.test(value), 'Invalid DXF number.');
  const n = Number(value);
  check(Number.isFinite(n) && (n !== 0 || !/[1-9]/.test(value.split(/[Ee]/)[0])), 'DXF number out of range.');
  return n;
}

function integer(value) {
  check(typeof value === 'string' && /^[+-]?\d{1,10}$/.test(value), 'Invalid DXF integer.');
  return Number(value);
}

// Values are consumed as name/value pairs even if an annotation contains "EOF",
// "SECTION", executable-looking text, or a number. Never evaluate CAD content.
function* pairs(text) {
  check(typeof text === 'string' && text.length <= maxBytes && new TextEncoder().encode(text).length <= maxBytes,
    'Export an ASCII DXF no larger than 8 MiB.');
  check(!text.includes('\0') && !text.includes('\uFFFD'), 'Binary or undecodable DXF. Export UTF-8 ASCII DXF.');
  const lines = text.replace(/^\uFEFF/, '').trimEnd().split(/\r\n|\n|\r/, 600001);
  check(lines.length <= 600000 && lines.length % 2 === 0, 'Malformed or oversized DXF group list.');
  for (let i = 0; i < lines.length; i += 2) {
    const code = lines[i].trim();
    check(/^\d{1,4}$/.test(code), 'Invalid DXF group code.');
    if (Number(code) !== 999) yield [Number(code), lines[i + 1].trim()];
  }
}

function one(tags, code, fallback) {
  const values = tags.get(code);
  if (!values) return fallback;
  check(values.length === 1, 'Duplicate DXF group ' + code + '.');
  return values[0];
}

function selected(entity, layer) {
  const {tags, type} = entity;
  if (!tags.get(8)?.some(name => name.toUpperCase() === layer)) return false;
  one(tags, 8);
  const explicit = one(tags, 67);
  const space = explicit === undefined ? undefined : integer(explicit);
  const layout = one(tags, 410)?.toUpperCase();
  check(space === undefined || space === 0 || space === 1, 'Invalid DXF space code.');
  const modelTab = layout === 'MODEL' || layout === '*MODEL_SPACE';
  if (layout && space !== undefined) check(modelTab === (space === 0), 'Conflicting DXF layout and space.');
  if (space === 1 || (layout && !modelTab)) return false;
  check(type === 'LWPOLYLINE', 'Use a dedicated layer containing only one closed model-space LWPOLYLINE.');
  return true;
}

function boundary({tags, xy}) {
  const flags = integer(one(tags, 70, '0'));
  check(flags === 1 || flags === 129, 'Use the DXF Closed flag on a simple LWPOLYLINE.');
  const count = integer(one(tags, 90));
  check(count >= 3 && count <= maxVertices && xy.length === 2 * count, 'Invalid DXF vertex count (3–512).');
  check(!tags.has(30) && real(one(tags, 38, '0')) === 0 && real(one(tags, 39, '0')) === 0,
    'Flatten the outline to XY with zero elevation and thickness.');
  check(real(one(tags, 210, '0')) === 0 && real(one(tags, 220, '0')) === 0 && real(one(tags, 230, '1')) === 1,
    'Only the positive world Z extrusion axis is supported.');
  for (const code of [40, 41, 42, 43]) {
    check((tags.get(code) || []).every(v => real(v) === 0),
      'Curves, bulges and variable or constant widths are unsupported. Supply a straight zero-width outline.');
  }
  const points = [];
  for (let i = 0; i < xy.length; i += 2) {
    check(xy[i][0] === 10 && xy[i + 1][0] === 20, 'Unpaired DXF vertex coordinates.');
    points.push([real(xy[i][1]), real(xy[i + 1][1])]);
  }
  check(distance(points[0], points.at(-1)) !== 0, 'Remove the repeated closing DXF vertex and keep the Closed flag.');
  return points;
}

// Only ENTITIES is scanned. No blocks, XREF resolution, proxies, UCS transforms,
// paper annotations, holes, automatic contour selection or height inference.
export function footprint(dxfString, {layer = 'MF-OUTLINE', units = 'auto'} = {}) {
  check(typeof layer === 'string' && layer.trim() && layer.length <= 255 && !/[\u0000-\u001f]/.test(layer),
    'Choose a dedicated outline layer.');
  const target = layer.trim().toUpperCase();
  const sections = new Set();
  let section, entity, outline, needSection = false, eof = false, variable, unitCode;
  let ignored = false;
  function finish() {
    if (!entity) return;
    if (selected(entity, target)) {
      check(!outline, 'Multiple outlines on the selected layer. Courtyards and multiple buildings require separate modelling.');
      outline = boundary(entity);
    } else ignored = true;
    entity = undefined;
  }
  for (const [code, value] of pairs(dxfString)) {
    check(!eof, 'Unexpected content after DXF EOF.');
    if (needSection) {
      section = value.toUpperCase();
      check(code === 2 && section && !sections.has(section), 'Missing or duplicate DXF section.');
      sections.add(section);
      needSection = false;
    } else if (code === 0) {
      finish();
      const marker = value.toUpperCase();
      check(marker, 'Empty DXF record.');
      if (marker === 'SECTION') {
        check(!section, 'Nested DXF section.');
        needSection = true;
      } else if (marker === 'ENDSEC') {
        check(section, 'Unexpected ENDSEC.');
        if (variable === '$INSUNITS') check(unitCode !== undefined, 'Missing INSUNITS value.');
        section = undefined;
        variable = undefined;
      } else if (marker === 'EOF') {
        check(!section, 'Unclosed DXF section.');
        eof = true;
      } else {
        check(section && section !== 'HEADER', 'Unexpected DXF record.');
        if (section === 'ENTITIES') entity = {type:marker, tags:new Map(), xy:[]};
      }
    } else if (section === 'HEADER') {
      if (code === 9) {
        if (variable === '$INSUNITS') check(unitCode !== undefined, 'Missing INSUNITS value.');
        variable = value.toUpperCase();
        if (variable === '$INSUNITS') check(unitCode === undefined, 'Duplicate INSUNITS variable.');
      } else if (variable === '$INSUNITS') {
        check(code === 70 && unitCode === undefined, 'Invalid INSUNITS value.');
        unitCode = integer(value);
      }
    } else if (section === 'ENTITIES') {
      check(entity, 'DXF group without entity.');
      if ([8, 30, 38, 39, 40, 41, 42, 43, 67, 70, 90, 210, 220, 230, 410].includes(code)) {
        if (!entity.tags.has(code)) entity.tags.set(code, []);
        entity.tags.get(code).push(value);
      }
      if (code === 10 || code === 20) entity.xy.push([code, value]);
    } else check(section, 'DXF group outside a section.');
  }
  check(eof && sections.has('ENTITIES'), 'A complete ASCII DXF with ENTITIES and EOF is required.');
  check(outline, 'No closed model-space LWPOLYLINE on the requested layer.');
  const header = insunits.get(unitCode);
  check(!unitCode || header, 'Unsupported INSUNITS. Convert the drawing to mm, cm, m or ft before export.');
  check(header || units !== 'auto', 'Missing or unitless INSUNITS. Specify mm, cm, m or ft explicitly.');
  check(!header || units === 'auto' || header === units, 'Explicit units conflict with DXF INSUNITS.');
  const result = polygon(outline, header ?? units);
  if (!header) result.warnings.push('Drawing units were supplied manually. Confirm scale against a known dimension.');
  if (ignored) result.warnings.push('Only the selected model-space layer was used. Other entities were ignored.');
  return result;
}
