// png-squeeze-01 entry: screen every form/filter choice at zlib level 6 (the
// scale compressor's own weights), then re-deflate the two lightest candidates
// with harder zlib settings (level 9 across strategies and memLevels) and keep
// the smallest stream. The expensive per-row brute-force filter search runs
// only for the form that won the cheap screen, since brute force refines a
// form's own row choice and rarely rescues a losing colour type. Deterministic:
// the same choices run in the same order on every execution, no time-based
// branching.
//
// Built on make.fun's own MIT codec and screener (png.mjs, scale.mjs from the
// contest kit, generator/subject/); see NOTICE.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { constants, deflateSync } from 'node:zlib';
import { decodePng } from './png.mjs';
import { formsOf, filtered, pngOfForm, SCREEN } from './scale.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The hard settings the winner's filtered data is deflated with, in order. */
const TRIALS_WINNER = [
  { level: 9, memLevel: 9, strategy: constants.Z_DEFAULT_STRATEGY },
  { level: 9, memLevel: 9, strategy: constants.Z_FILTERED },
  { level: 9, memLevel: 8, strategy: constants.Z_DEFAULT_STRATEGY },
  { level: 9, memLevel: 8, strategy: constants.Z_FILTERED },
  { level: 9, memLevel: 7, strategy: constants.Z_DEFAULT_STRATEGY },
  { level: 9, memLevel: 9, strategy: constants.Z_RLE },
  { level: 9, memLevel: 9, strategy: constants.Z_FIXED },
];
/** The runner-up only gets the three settings that most often win. */
const TRIALS_RUNNER_UP = [
  { level: 9, memLevel: 9, strategy: constants.Z_DEFAULT_STRATEGY },
  { level: 9, memLevel: 9, strategy: constants.Z_FILTERED },
  { level: 9, memLevel: 9, strategy: constants.Z_RLE },
];

const chunkBytesOf = (form) =>
  (form.plte === null ? 0 : 12 + form.plte.length) + (form.trns === null ? 0 : 12 + form.trns.length);

for (const id of readdirSync(I).sort()) {
  const image = decodePng(new Uint8Array(readFileSync(join(I, id, 'image.png'))));
  if (!image.ok) throw new Error(`${id}/image.png: ${image.why}`);
  const { rgba, width, height } = image;

  // Pass A: cheap screen, every form, every choice but brute force.
  const cheap = [];
  for (const form of formsOf(rgba)) {
    const chunks = chunkBytesOf(form);
    for (const choice of form.filters) {
      if (choice === 'brute') continue;
      const data = filtered(form.samples, width, height, form.bpp, choice);
      const zlib = deflateSync(data, SCREEN);
      cheap.push({ form, data, choice, weight: zlib.length + chunks, chunks, screened: zlib });
    }
  }
  cheap.sort((a, b) => a.weight - b.weight);

  // Pass B: brute force refines the cheap screen's winning form only.
  const bestForm = cheap[0].form;
  const bruteFilters = bestForm.filters.includes('brute');
  const candidates = [...cheap];
  if (bruteFilters) {
    const data = filtered(bestForm.samples, width, height, bestForm.bpp, 'brute');
    const zlib = deflateSync(data, SCREEN);
    candidates.push({
      form: bestForm, data, choice: 'brute',
      weight: zlib.length + chunkBytesOf(bestForm),
      chunks: chunkBytesOf(bestForm), screened: zlib,
    });
  }
  candidates.sort((a, b) => a.weight - b.weight);

  // Final: hard deflation for the two lightest candidates.
  let best = null;
  for (let r = 0; r < Math.min(2, candidates.length); r++) {
    const t = candidates[r];
    let minBytes = t.screened.length + t.chunks;
    let minIdat = t.screened;
    for (const trial of r === 0 ? TRIALS_WINNER : TRIALS_RUNNER_UP) {
      const z = deflateSync(t.data, trial);
      if (z.length < minBytes) {
        minBytes = z.length + t.chunks;
        minIdat = z;
      }
    }
    if (best === null || minBytes < best.bytes) best = { bytes: minBytes, idat: minIdat, form: t.form };
  }
  const out = pngOfForm(width, height, best.form, best.idat);
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'image.png'), out);
}
