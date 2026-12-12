import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {footprint, polygon} from '../src/footprint.js';

const sample = readFileSync(new URL('../examples/footprint.dxf', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const entity = sample.slice(sample.indexOf('0\nLWPOLYLINE'), sample.lastIndexOf('0\nENDSEC'));
const add = record => sample.replace(entity, () => record + entity);
const insert = tags => sample.replace('90\n6', tags + '\n90\n6');
const expected = [[-10, -7], [10, -7], [10, 1], [2, 1], [2, 7], [-10, 7]];

test('DXF preserves a real recess and metric scale, rather than a bounding rectangle', () => {
  assert.deepEqual(footprint(sample), {points:expected, area:232, unit:'mm', warnings:[]});
  const win = '\uFEFF' + sample.replaceAll('\n', '\r\n');
  assert.deepEqual(footprint(win, {layer:'mf-outline', units:'mm'}).points, expected);
  assert.equal(footprint(sample.replace('70\n1\n', '70\n129\n')).area, 232);
  assert.equal(footprint(sample.replace('20000', '2e+4')).area, 232);
  assert.throws(() => footprint(sample, {layer:'other'}));
});

test('JSON point rings require explicit numeric XY, preserve input and return centred CCW metric geometry', () => {
  const points = expected.map(([x, y]) => [x * 100 + 66000000, y * 100 + 422000000]).reverse();
  const original = structuredClone(points);
  assert.deepEqual(polygon(points,'cm').points, expected);
  assert.deepEqual(points, original);
  assert.deepEqual(polygon([...expected,expected[0]]).points, expected);
  assert.ok(Math.abs(polygon([[0,0],[0,10],[10,10],[10,0]],'ft').area - 9.290304) < 1e-8);
  for (const bad of [['5',0],[undefined,1],[1,2,3],null,[NaN,0],[Infinity,0],[100000001,3],[12000,1]]) {
    assert.throws(() => polygon([[0,0],bad,[0,1]]));
  }
  assert.throws(() => polygon(expected,'auto'));
  assert.throws(() => polygon(Array(514).fill([1,2])));
});

test('DXF units cannot be guessed, overridden in conflict, or reused across headers', () => {
  const missing = sample.replace('9\n$INSUNITS\n70\n4\n','');
  const unit = code => sample.replace('70\n4\n','70\n'+code+'\n');
  for (const input of [missing, unit(0)]) {
    assert.throws(() => footprint(input), /INSUNITS/);
    const r = footprint(input,{units:'mm'});
    assert.equal(r.area,232);
    assert.match(r.warnings.at(0), /manually/);
  }
  assert.throws(() => footprint(sample,{units:'m'}), /conflict/);
  assert.throws(() => footprint(unit(21),{units:'ft'}), /Unsupported/);
  assert.throws(() => footprint(unit('4\n9\n$INSUNITS\n70\n4')), /Duplicate/);
  assert.throws(() => footprint(sample.replace('70\n4\n', '')), /INSUNITS/);
  for (const [code, name] of [[2,'ft'],[4,'mm'],[5,'cm'],[6,'m']]) {
    const dxf = unit(code).replaceAll('20000','20').replaceAll('14000','14')
      .replaceAll('12000','12').replaceAll('8000','8');
    assert.equal(footprint(dxf).unit,name);
  }
});

test('Ignore paper views, blocks and other layers. Annotations have no authority.', () => {
  const paper = entity.replace('90\n6','67\n1\n410\nSheet A\n90\n6');
  const blocks = '0\nSECTION\n2\nBLOCKS\n'+entity+'0\nENDSEC\n';
  const annotation = '0\nTEXT\n8\nLABELS\n1\n<script>throw Error("do not execute")</script>\n' +
    '0\nTEXT\n8\nLABELS\n1\nENDSEC\n0\nTEXT\n8\nLABELS\n1\n$INSUNITS\n';
  const dxf = add(paper + annotation).replace('0\nSECTION\n2\nENTITIES',blocks+'0\nSECTION\n2\nENTITIES');
  const result = footprint(dxf);
  assert.equal(result.area,232);
  assert.equal(result.warnings.length,1);
  assert.ok(!JSON.stringify(result).includes('script'));
  assert.throws(() => footprint(sample.replace(entity,paper)), /model-space/);
  assert.throws(() => footprint(insert('67\n0\n410\nSheet A')), /Conflicting/);
  assert.equal(footprint(insert('67\n0\n410\nModel')).area,232);
  assert.throws(() => footprint(insert('67\n42')), /space/);
});

test('Reject incomplete data, mixed geometry, multiple outlines and unsupported DXF transforms', () => {
  for (const bad of [
    'AutoCAD Binary DXF\0', sample.replace('EOF',''), sample.replace('ENDSEC','MISSING'),
    sample + '0\nEOF\n', sample.replace('0\nLWPOLYLINE','0\nINSERT'),
    sample.replace('90\n6','90\n7'), sample.replace('70\n1\n','70\n0\n'),
    sample.replace('70\n1\n','70\n9\n'), sample.replace('10\n20000','20\n20000'),
    sample.replace('20000','Infinity'), sample.replace('20000','0xFF'),
    sample.replace('20000','1,200'), sample.replace('20000','1e999'),
    sample.replace('20\n14000\n0\nENDSEC','20\n0\n0\nENDSEC'),
    add(entity), add('0\nCIRCLE\n8\nMF-OUTLINE\n'), insert('8\nMF-OUTLINE'),
    insert('38\n4'), insert('30\n1'), insert('39\n0.01'), insert('230\n-1'),
    insert('210\n0.1'), insert('220\n0.3'), insert('42\n0.2'), insert('42\n1e-9999'),
    insert('40\n2'), insert('41\n1'), insert('43\n10')
  ]) assert.throws(() => footprint(bad));
  assert.equal(footprint(insert('210\n0\n220\n0\n230\n1\n42\n0')).area,232);
});

test('Reject crossings with nonzero signed area, tangencies, overlaps, duplicate points and degenerate rings', () => {
  const invalid = [
    [[0,0],[6,5],[0,4],[4,0]],
    [[0,0],[4,0],[4,4],[2,0],[0,4]],
    [[0,0],[4,0],[2,0],[2,4],[0,4]],
    [[0,0],[4,0],[4,4],[0,0],[0,4]],
    [[0,0],[0,0],[4,4],[0,4]],
    [[0,0],[4,0],[4,4],[0,4],[0,2],[0,3]],
    [[0,0],[4,0],[8,0]],
    [[0,0],[4,0],[0,0]],
    [[0,0],[4,0]],
    []
  ];
  for(const points of invalid)assert.throws(() => polygon(points));
  assert.equal(polygon([[0,0],[2,0],[4,0],[4,4],[0,4]]).area,16);
});

test('Experimental MFEXPORT has balanced forms and emits the example DXF structure (static check)', () => {
  // Inspect literals and field order only. This is not a substitute for a ZWCAD host test.
  const lsp = readFileSync(new URL('../adapters/zwcad/MFEXPORT.lsp', import.meta.url), 'utf8')
    .replaceAll('\r\n', '\n').replace(/^\s*;.*$/gm, '');
  let depth = 0;
  for (const mark of lsp.replace(/"(?:[^"\\]|\\.)*"/g, '').match(/[()"]/g)) {
    assert.notEqual(mark, '"', 'unclosed string');
    depth += mark === '(' ? 1 : -1;
    assert.ok(depth >= 0, 'unexpected closing parenthesis');
  }
  assert.equal(depth, 0);
  assert.doesNotMatch(lsp, /\((?:command|setvar|entmod|entdel|entmake|entmakex)\s/i);
  assert.match(lsp, /\(vl-file-rename scratch dest\)/);
  assert.doesNotMatch(lsp, /\(open dest/);
  const writer = lsp.slice(lsp.indexOf('(defun mf:write'), lsp.indexOf('(defun c:MFEXPORT'));
  const tokens = text => [...text.matchAll(/"([^"]+)"/g)].map(m => m[1]);
  const header = tokens(writer.slice(0, writer.indexOf('(foreach tag data'))
    .replace('(itoa units)', '"4"').replace('(itoa (cdr (assoc 90 data)))','"6"'));
  const fields = [...writer.matchAll(/\(write-line (.+?) stream\)/g)].map(m => m[1]);
  assert.deepEqual(fields, ['line','"10"','(mf:decimal (cadr tag))','"20"','(mf:decimal (caddr tag))','line']);
  const vertices = expected.flatMap(([x,y]) => ['10', String((x+10)*1000), '20', String((y+7)*1000)]);
  const footer = tokens(writer.slice(writer.lastIndexOf('(foreach line')));
  const example = [...header, ...vertices, ...footer].join('\n');
  assert.equal(example, sample.trimEnd());
  assert.equal(footprint(example).area,232);
});
