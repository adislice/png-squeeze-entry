# png-squeeze-entry

Entry for the make.fun bounty
[Squeeze screenshots into the smallest PNG, 27 November 2026](https://make.fun/bounty/png-squeeze-01-run-20261127).

`main.ts` (Node 22, JavaScript/TypeScript only, nothing installed) reads each
instance's stored PNG at `/input/<id>/image.png` and writes the same image,
losslessly, as the smallest PNG it can find at `/output/<id>/image.png`:

1. **Screen** every colour-type form (palette by count and by luminance, grey,
   grey+alpha, RGB, RGBA, including the single-transparent-key tRNS forms) and
   every filter scheme (fixed 0–4, minimum-sum, fewest-pairs, and per-row
   brute force with a 32 KiB dictionary context), each weighed by zlib at
   level 6 — the same weights the contest's scale compressor uses.
2. **Final-deflate** the three lightest candidates with harder settings:
   zlib level 9 across strategies (default, filtered, RLE, fixed,
   Huffman-only) and memLevels 7–9, keeping the smallest stream.

Deterministic: identical choices in identical order every run, no time-based
branching, so the two required executions write the same bytes.

Built on make.fun's own MIT codec and screener (`png.mjs`, `scale.mjs`);
attribution in [NOTICE](NOTICE), licence in [LICENSE](LICENSE).

Local run on the practice set:

```sh
mkdir -p out && MAKEFUN_INPUT_DIR=practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
```
