# MBG — Conversion spec: single-file link → Next.js + manifest-driven media

- **Source analysed:** `~/workspace/mbg-github/index.html` — 3,592,468 B, 656 lines, single self-contained HTML file (Vanny style). Live at <https://mbg-confeccao.vercel.app/> (repo `Douglasmiguel2023/mbg-confeccao`, `index.html` commit `d8b2368`).
- **Client facts:** `~/memory/people/mbg.md` — MBG, `@mbg_jmtuqueres`, women's fashion, wholesale + retail, Brás–SP. WhatsApp `(11) 99420-4517` → `wa.me/5511994204517`.
- **Goal of the rebuild (per `~/memory/people/mbg.md`, "Sistema de troca de mídia", 2026-12-02):** Next.js + Vercel Blob + `/admin`, login só dele (password-only via env `ADMIN_PASSWORD`, to be set by him in Vercel). **1 video upload serves loader AND arch. Carousels: max 10 photos (5 top + 5 bottom). Leque: max 7 photos.** Public link URL stays the same; public page updates without republishing.
- **Scope of this spec:** pixel-identical rebuild of the public page, with media moved out of embedded data URIs into a manifest. Fonts and GSAP stay embedded/bundled (see §4). No build, deploy, or push was done here. Do NOT edit `~/workspace/mbg-github/index.html`.
- **How this spec was verified:** the file was parsed programmatically (data URIs replaced by placeholders, decoded, SHA-256-compared against the local source files in `~/workspace/mbg-fotos-480/`, `~/workspace/mbg-leque-480/`, `~/workspace/mbg-video-loader.mp4`, `~/workspace/mbg-video-arco.mp4`). Every decoded media blob is **byte-identical** to its local source file (hashes in §3/§7). Line numbers below are 1-based lines of `~/workspace/mbg-github/index.html`.

---

## 1. Full page structure (top to bottom, DOM order)

Head (lines 1–20): `<!doctype html>`, `<html lang="pt-BR">`, charset, viewport `width=device-width, initial-scale=1, viewport-fit=cover`, `color-scheme: dark`, meta description `MBG — Moda feminina, tendências e fabricação própria. Atacado & Varejo no Brás – SP.`, OG tags (`og:type website`, `og:title "MBG — Moda Feminina • Fabricação Própria"`, `og:description "Tendências e fabricação própria. Atacado & Varejo no Brás – SP."`, `og:url https://mbg-confeccao.vercel.app/`, `og:image https://mbg-confeccao.vercel.app/og-image.jpg`, 1200×630), twitter `summary_large_image` with same title/description/image, `<link rel="icon" href="data:,">` (empty icon), `<title>MBG — Moda Feminina • Fabricação Própria</title>`. **og-image is NOT embedded** — it is the separate file `~/workspace/mbg-github/og-image.jpg` (47,625 B, 1200×630) served from the repo root / Vercel; in Next.js it belongs in `public/og-image.jpg` with the same absolute URL.

### 1.1 Golden light beams — back layer (lines 344–347, CSS §5)
```html
<div class="beams beams-back" id="beamsBack" aria-hidden="true">
  <div class="sweep"></div>
  <div class="sweep s2"></div>
</div>
```
Fixed full-screen, `z-index:1`, `pointer-events:none`, behind content. The two `.sweep` divs are hardcoded in HTML; all falling beams/sparks are created by JS at runtime (see §2.4). The front layer is an **empty** div at the end of `<body>` (line 444): `<div class="beams beams-front" id="beamsFront" aria-hidden="true"></div>` (`z-index:60`, above content, below loader `z-index:100`).

### 1.2 Loader / abertura (lines 350–355)
```html
<div id="loader" role="dialog" aria-label="Abertura MBG">
  <video id="loaderVideo" src="data:video/mp4;base64,…" autoplay muted playsinline></video>
  <div class="veil"></div>
  <div class="loader-words"><div class="loader-word" id="loaderWord">Tendências</div></div>
  <button id="skip" type="button">Pular abertura</button>
</div>
```
- `#loader`: `position:fixed; inset:0; z-index:100; background:#000; display:flex; align-items:center; justify-content:center; transition:opacity .9s ease, visibility .9s`. Closing adds class `.sai` → `opacity:0; visibility:hidden; pointer-events:none`, then JS sets `display:none` after 1000 ms.
- Video: absolute, `inset:0; width:100%; height:100%; object-fit:cover`. Attributes: `autoplay muted playsinline`, **NO `loop`** (plays once). Source = loader cut, first 6 s of her video, 480×854, no audio (see §3.1).
- `.veil` overlay gradient: `linear-gradient(180deg, rgba(35,38,37,.5) 0%, rgba(122,89,56,.28) 45%, rgba(35,38,37,.86) 100%)`.
- Words: single element `#loaderWord` whose `textContent` is swapped by JS. Sequence (JS `palavras`, line 532): `["Tendências", "Fabricação Própria", "Atacado", "MBG"]`, one every **1180 ms**. Each word: fade/slide in via class `.on` (`opacity 0→1`, `translateY(16px)→0`, transition `.55s ease`); class is removed, a reflow forced (`void wordEl.offsetWidth`), then re-added. The last word (`MBG`, `idx === palavras.length - 1`) also gets class `.nome`: `font-weight:100; letter-spacing:.3em; font-size:clamp(30px,8.5vw,46px); color:var(--cinza); text-transform:uppercase`. Base `.loader-word`: Inter 100, `clamp(26px,7.8vw,54px)`, `letter-spacing:.08em`, `line-height:1.25`, text-shadow `0 2px 18px rgba(185,148,105,.35), 0 1px 6px rgba(0,0,0,.5)`. Initial HTML text is `Tendências` (JS rewrites it immediately anyway).
- Skip button `#skip`: label **"Pular abertura"**. `position:absolute; left:50%; transform:translateX(-50%); bottom:calc(26px + env(safe-area-inset-bottom)); min-height:48px; padding:12px 26px; border-radius:99px; border:1px solid var(--cinza); color:var(--preto); background:linear-gradient(90deg, var(--cinza), var(--off) 55%, var(--cinza)); box-shadow:0 12px 32px rgba(0,0,0,.55); font: Inter 800 13px, letter-spacing:.1em, uppercase`. `:active` scales to `.97` (keeping the `translateX(-50%)`).
- Timing / close conditions (JS §2.5): closes on **video `ended`**, on **skip click**, or on a **6600 ms hard timeout** — whichever first. The loader video is ~6 s, so `ended` and the 6600 ms timer race. `fechar()` is idempotent (`fechado` flag), clears word timers, pauses the video, adds `.sai`, hides after 1000 ms, and calls `revelar()`. Safety net: `setTimeout(revelar, 8000)` (line 651) reveals content even if the loader logic stalls.

### 1.3 Main content wrapper
`<main>` (line 357): `position:relative; z-index:2; max-width:440px; margin:0 auto; padding:34px 18px 10px`. Everything below lives inside it except the beams, loader and footer.

### 1.4 Header (lines 358–363)
```html
<header class="reveal">
  <h1 class="nome-topo">MBG</h1>
  <p class="sub-topo">Moda Feminina • Fabricação Própria • Brás – SP</p>
  <p class="frase">Tendências e fabricação própria ✨</p>
  <div class="divisor"><span>✦</span></div>
</header>
```
- `.nome-topo`: **Georgia, 'Times New Roman', serif** (NOT Playfair — see §4), 400, `clamp(21px,6vw,26px)`, `letter-spacing:.34em` + `text-indent:.34em` (re-centres the tracked text), uppercase, color `var(--off)`.
- `.sub-topo`: Inter 700, 11 px, `letter-spacing:.3em`, uppercase, `line-height:1.7`, color `var(--cinza)`.
- `.frase`: Georgia italic, 16.5 px, `line-height:1.45`, color `var(--off-dim)`, `max-width:320px`, centred.
- `.divisor`: 190 px wide flex row, 1 px gradient rules either side of a `✦` (13 px, `var(--cinza)`).

### 1.5 Arch + strips / faixas (lines 365–371)
```html
<div class="arco-wrap reveal">
  <div class="faixa faixa-tras" aria-hidden="true"><div class="track" data-marquee></div></div>
  <div class="arco">
    <video src="data:video/mp4;base64,…" autoplay muted loop playsinline></video>
  </div>
  <div class="faixa faixa-frente" aria-hidden="true"><div class="track" data-marquee></div></div>
</div>
```
- `.arco-wrap`: `position:relative; margin:40px auto 8px; width:min(168px,48vw)`.
- `.arco`: `width:100%; aspect-ratio:168/238; border-radius:999px 999px 20px 20px; overflow:hidden; border:2px solid #B99469; outline:1.5px solid rgba(233,211,172,.65); outline-offset:6px; box-shadow:0 24px 60px rgba(0,0,0,.7), 0 0 0 8px rgba(45,43,39,.5), 0 0 64px rgba(185,148,105,.18), inset 0 0 40px rgba(0,0,0,.35); background:var(--carvao)`. So: 168 px wide × ~238 px tall on desktop, double gold border (2 px solid + 1.5 px outline offset 6 px). `z-index:3`.
- Arch video: `width/height:100%; object-fit:cover; display:block`, `autoplay muted loop playsinline`. Source = arch cut, first 15 s of the same video, 480×854, no audio (see §3.1). `.arco::after` adds a top/bottom dark gradient overlay (`rgba(4,5,5,.10)` → transparent → `rgba(4,5,5,.42)`).
- Strips (`.faixa`): `position:absolute; left:50%; width:130vw; max-width:560px; overflow:hidden; white-space:nowrap; padding:8px 0; pointer-events:none`. Inner `.track` is `display:inline-flex; animation:marquee 20s linear infinite` with `@keyframes marquee { to { transform:translateX(-50%); } }`; each `<span>` is 12.5 px, 800, `letter-spacing:.3em`, uppercase, `padding-right:.4em`. Content is JS-filled (see §2.3): phrase `"Tendências ✦ Fabricação Própria ✦ Atacado ✦ Varejo ✦ MBG ✦ "` repeated 4× per `<span>`-set, then the whole set duplicated (`s + s` = 8 spans per track) so the −50% loop is seamless.
  - `.faixa-tras` (behind, `z-index:1`): `top:13%; transform:translateX(-50%) rotate(-6deg); background:linear-gradient(90deg, var(--carvao), #4A3A28 50%, var(--carvao)); border-top/bottom:1px solid rgba(185,148,105,.45); filter:blur(1.4px); opacity:.92`. Spans in `var(--cinza)`.
  - `.faixa-frente` (in front, `z-index:5`): `bottom:9%; transform:translateX(-50%) rotate(4.5deg); background:linear-gradient(90deg, var(--cinza), var(--off) 50%, var(--cinza)); box-shadow:0 10px 30px rgba(0,0,0,.55)`. Its track runs **reversed** (`animation-direction:reverse; animation-duration:24s`). Spans in `var(--preto)`.

### 1.6 Carousels c1 / c2 (lines 373–378)
```html
<section class="carrossel reveal" aria-label="Coleção em destaque">
  <div class="ctrack dir" id="c1"></div>
</section>
<section class="carrossel reveal" aria-label="Mais peças da coleção">
  <div class="ctrack esq" id="c2"></div>
</section>
```
- Both `.ctrack` divs start **empty in HTML** — JS `fill()` populates them (see §2.1).
- `.carrossel`: `overflow:hidden; margin:26px -18px 0; padding:6px 0` (the −18 px bleeds to the viewport edge past `<main>`'s padding); second one `margin-top:14px`. Edge fade mask: `-webkit-mask:linear-gradient(90deg,transparent,#000 7%,#000 93%,transparent)` (same for `mask:`).
- `.ctrack`: `display:flex; gap:12px; width:max-content; will-change:transform`. Images: `width:122px; aspect-ratio:3/4; object-fit:cover; border-radius:12px; border:1px solid rgba(185,148,105,.4); box-shadow:0 12px 28px rgba(0,0,0,.55)`.
- **Direction:** `#c1` has class `.dir` → `@keyframes moveDir { from { transform:translateX(-50%); } to { transform:translateX(0); } }` — the track moves **rightward** (starts shifted left, slides to 0). `#c2` has class `.esq` → `@keyframes moveEsq { from { transform:translateX(0); } to { transform:translateX(-50%); } }` — moves **leftward**. Both `30s linear infinite`.
- **Duplication for the loop:** `fill()` writes each photo array **twice** (`for r < 2`), so each track holds 10 `<img>` (5 photos × 2). The −50% keyframe then loops seamlessly because the second half is identical to the first. See §2.1 for exact code.

### 1.7 Buttons — 3, with FEIXE (lines 380–404)
`<nav class="botoes" aria-label="Links da MBG">` — `margin-top:34px; display:flex; flex-direction:column; gap:14px; position:relative; z-index:3`. **Not** `.reveal` (no entrance animation — visible as soon as the loader closes). Each button is preceded by a group title `<p class="grupo-titulo">…</p>` (`margin:16px 2px 0; font-size:11px; font-weight:800; letter-spacing:.42em; text-transform:uppercase; color:var(--cinza); display:flex; align-items:center; gap:12px`, with a `::after` 1 px gold gradient rule filling the rest of the line; first title `margin-top:0`).

| # | Group title | Label (`<strong>`) | Sub-label (`<small>`) | href (byte-exact) | Icon |
|---|---|---|---|---|---|
| 1 | `Pedidos` | `Pedidos no WhatsApp` | `Faça seu pedido — atacado e varejo` | `https://wa.me/5511994204517` | WhatsApp glyph (inline SVG `viewBox="0 0 24 24"`, path starting `M12.04 2C6.58 2…`) |
| 2 | `Visite` | `Localização — Rua da Juta, 301` | `Shopping Family • Brás – SP` | `https://www.google.com/maps/search/?api=1&query=Rua+da+Juta+301+S%C3%A3o+Paulo+SP` | Map pin SVG (`M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13…`) |
| 3 | `Redes` | `Instagram` | `Novidades e lançamentos toda semana` | `https://www.instagram.com/mbg_jmtuqueres` | Instagram glyph SVG (`M12 2.2c3.2 0 3.6 0 4.9.1…`) |

All three: `<a class="btn feixe" href="…" target="_blank" rel="noopener">`, structure `<span class="ic">[svg]</span><span class="tx"><strong>…</strong><small>…</small></span><span class="seta">›</span>`.
- `.btn`: `display:flex; align-items:center; gap:14px; min-height:62px; padding:13px 18px; border-radius:20px; background:linear-gradient(180deg, rgba(35,38,37,.9), rgba(4,5,5,.92)); backdrop-filter:blur(10px); box-shadow:0 14px 36px rgba(0,0,0,.5), inset 0 0 20px rgba(185,148,105,.05); transition:transform .25s ease, box-shadow .25s ease`. `:hover` lifts `translateY(-2px)` + stronger shadow; `:active` scales `.985`.
- `.ic`: 42×42 px, `border-radius:13px`, `background:linear-gradient(145deg, rgba(185,148,105,.28), rgba(45,43,39,.35)); border:1px solid rgba(185,148,105,.40)`; svg 21×21, `fill:var(--off)`.
- `.tx strong`: 15.5 px, 700; `.tx small`: 12 px, `var(--off-dim)`. `.seta`: `var(--cinza)`, 19 px, opacity .85.
- **FEIXE** (`.feixe::before`, the travelling gold light around the border): `position:absolute; inset:0; border-radius:inherit; padding:1.6px; background:conic-gradient(from var(--ang), var(--feixe-base) 0deg, var(--feixe-base) 228deg, var(--feixe-1) 268deg, var(--feixe-2) 300deg, var(--feixe-3) 330deg, var(--feixe-base) 360deg);` masked to the border ring only (`-webkit-mask:linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0); -webkit-mask-composite:xor; mask-composite:exclude`), `animation:gira 3.4s linear infinite`, `pointer-events:none; z-index:2`. It depends on `@property --ang { syntax:'<angle>'; initial-value:0deg; inherits:false; }` + `@keyframes gira { to { --ang:360deg; } }`. **This is the same FEIXE snippet as the other DSENG links** (`~/workspace/efeitos/botao-feixe-gradiente.css` in the shared library) — copy it verbatim; do not reimplement with a different angle/timing.

### 1.8 Leque — fan carousel (lines 406–433)
```html
<section class="fan-sec" aria-label="Mais novidades em carrossel">
  <div class="fan-head">
    <div class="fan-title"><h2>Mais novidades</h2><p>Toque num cartão lateral para ampliar</p></div>
    <div class="fan-counter" aria-live="polite"><span id="fanCur">01</span><span> / 07</span></div>
  </div>
  <div class="fan-stage"><div class="fan" id="fan" role="region" aria-label="Carrossel em leque de novidades">
    <!-- 7 × .fan-item, see below -->
  </div></div>
  <div class="fan-controls">
    <button class="nav-btn" id="fanPrev" type="button" aria-label="Cartão anterior">←</button>
    <div class="fan-progress" aria-hidden="true"><i id="fanBar"></i></div>
    <button class="nav-btn" id="fanNext" type="button" aria-label="Próximo cartão">→</button>
  </div>
  <p class="fan-hint">Arraste para girar o leque</p>
</section>
```
- Section: `.fan-sec { margin-top:44px; position:relative; z-index:3; }`. Title `Mais novidades` (Georgia 400, 22 px), subtitle `Toque num cartão lateral para ampliar` (12 px, `var(--off-dim)`).
- Counter: `.fan-counter` Georgia 27 px; `#fanCur` shows the active index zero-padded (`01`…`07`); the literal ` / 07` is a second `<span>` styled `color:#B99469; font-size:.62em`. **The `/ 07` is hardcoded in HTML** — if the leque ever holds fewer than 7 photos, this literal and the JS `N` must both change (see §6, open point).
- Stage: `.fan-stage { position:relative; height:472px; margin-top:6px; }`. `.fan { position:absolute; inset:0; overflow:hidden; touch-action:pan-y; cursor:grab; }` (`.dragging` → `grabbing`).
- Items: 7 ×
  ```html
  <div class="fan-item"><div class="fan-box"><img src="data:image/jpeg;base64,…" alt="Conjunto calça MBG" draggable="false" /><div class="fan-num">01</div><div class="fan-tag">Conjunto calça</div></div></div>
  ```
  Unlike the carousels, **leque photos are hardcoded inline in the HTML** (lines 417–423), one data URI per item — no JS array, no filename. Number (`01`–`07`) and tag label are also hardcoded per item (see table in §3.3).
- Item geometry (`.fan-item`): `--width:clamp(168px,54vw,224px); --height:calc(var(--width)*1.42); --spread:520%; --drop:170%; --x:calc(var(--active)*var(--spread)); --y:calc(var(--active)*var(--drop)); --rot:calc(var(--active)*120deg); --opacity:calc(.4 + var(--zIndex)/7*.6); position:absolute; top:50%; left:50%; width:var(--width); height:var(--height); margin:calc(var(--height)*-.5) 0 0 calc(var(--width)*-.5); border-radius:14px; overflow:hidden; background:var(--carvao); transform-origin:0% 100%; transform:translate(var(--x),var(--y)) rotate(var(--rot)); transition:transform .8s cubic-bezier(0,0.02,0,1); box-shadow:0 16px 44px rgba(0,0,0,.6), 0 0 0 1px rgba(185,148,105,.22); z-index:var(--zIndex)`. JS sets `--zIndex` and `--active` per item (see §2.6). **Note the hardcoded `/7` in `--opacity`** — it assumes exactly 7 items; with fewer items opacity still works (z ranges 1..N) but the top value changes.
- `.fan-box`: absolute inset 0, `opacity:var(--opacity)`, same .8 s transition; `::before` bottom/top dark gradient; `img { width:100%; height:100%; object-fit:cover; pointer-events:none; }`.
- `.fan-num`: Georgia 32 px, top 10 px / left 14 px, text-shadow. `.fan-tag`: Georgia 17 px, left 14 px / right 12 px / bottom 13 px. `.fan-item.is-front` (the active card): `outline:1px solid rgba(215,208,199,.55); outline-offset:-1px`.
- Controls: `.fan-controls { display:flex; align-items:center; gap:14px; margin-top:2px; }`. `.nav-btn`: 44×44 px circle, `border:1px solid rgba(185,148,105,.65); background:rgba(35,38,37,.55); color:var(--off); font-size:18px`; hover/focus `background:rgba(185,148,105,.35); border-color:#B99469`; `:disabled { opacity:.32; cursor:default; }`. Labels: `←` (prev, `aria-label="Cartão anterior"`) and `→` (next, `aria-label="Próximo cartão"`).
- Progress: `.fan-progress { flex:1; height:2px; background:rgba(185,148,105,.32); border-radius:2px; overflow:hidden; }`, inner `<i id="fanBar">` `background:#B99469; transform-origin:0 50%; transform:scaleX(0); transition:transform .8s cubic-bezier(0,0.02,0,1)`.
- Hint: `.fan-hint` — `Arraste para girar o leque` (11 px, `letter-spacing:.14em`, uppercase, `var(--off-dim)`, centred, `margin-top:10px`).
- **Interaction (JS §2.6):** drag (pointer), wheel, click on a side card, prev/next buttons, ArrowLeft/ArrowRight keys (only when the fan is in the viewport). **No wrapping** — prev is disabled at card 1, next at card 7. Initial state: `progress = 50` → `active = floor(50/100 × 6) = 3` → **card 04 is front on load**, counter `04`, bar at `3/6 = 50%`.

### 1.9 Footer (lines 435–442)
```html
<footer>
  <span class="f-nome">MBG</span>
  Rua da Juta, 301 — Shopping Family (entrada pela Rua Rodrigues dos Santos, 90)<br />
  Loja 247 e 248 no corredor • Banca subsolo 277 e 278<br />
  <span class="envio">Atacado &amp; Varejo • Pedidos (11) 99420-4517</span>
  <span class="politica">Entrega mín. 12 peças • Retirada mín. 6 peças • Na loja, 3 peças no atacado</span>
</footer>
```
`position:relative; z-index:2; text-align:center; padding:36px 24px calc(30px + env(safe-area-inset-bottom)); color:var(--off-dim); font-size:12.5px; line-height:1.75`. `.f-nome`: Georgia 14 px, `letter-spacing:.22em`, uppercase, `var(--cinza)`, block, `margin-bottom:6px`. `.envio`: `color:var(--off); font-weight:600`. `.politica`: block, `margin-top:10px`, 11.5 px, `rgba(215,208,199,.55)`.

### 1.10 "Como comprar" — DOES NOT EXIST
There is **no "Como comprar" section** in this file (grep for `Como comprar` returns nothing). The purchase policy lives only in the footer `.politica` line (min. 12 pcs delivery / 6 pcs pickup / 3 pcs in-store wholesale) and in button 1's sub-label. Do not invent a "Como comprar" section in the rebuild.

### 1.11 What is NOT on the page
No nav menu, no "Sobre", no product grid, no prices anywhere (per DSENG rules), no WhatsApp floating button, no form, no "Como comprar", no second video, no logo image (the wordmark is plain text `MBG`), no external images/fonts/scripts — everything except the OG image is embedded (see §7).

---

## 2. JS logic (inline `<script>`, lines 447–655)

Two scripts: (1) line 446 — GSAP 3.15.1 as an embedded `<script src="data:application/javascript;base64,…">` (see §4); (2) lines 447–655 — one IIFE `(function(){ "use strict"; … })();` containing all behaviour. Global flag first line: `var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;` — gates beams, GSAP reveal and (via CSS) most animations.

### 2.1 Carousels — `fill()` (lines 453–469)
```js
function fill(id, files, alts){
  var track = document.getElementById(id);
  var html = "";
  for (var r = 0; r < 2; r++){
    for (var i = 0; i < files.length; i++){
      html += '<img src="' + files[i] + '" alt="' + alts[i] + '" loading="lazy" />';
    }
  }
  track.innerHTML = html;
}
```
- Called twice, immediately on script run (before the loader closes — the tracks animate behind the loader). Each call writes the 5-photo array **twice** (10 `<img>` total per track) so the CSS `translateX(-50%)` loop is seamless. **There are NO literal filenames anywhere in the file** — `files[i]` is a full `data:image/jpeg;base64,…` string literal inside the array; the `src` is built only by string concatenation `'<img src="' + files[i] + …`. The `loading="lazy"` attribute is on every carousel `<img>`.
- `fill("c1", [ …5 data URIs… ], ["Modelo MBG de vestido frente única rosa","Modelo MBG de vestido frente única amarelo","Modelo MBG de vestido frente única verde-menta","Modelo MBG de vestido frente única azul","Modelo MBG de vestido frente única preto"])` — lines 463–466.
- `fill("c2", [ …5 data URIs… ], ["Peça da coleção MBG","Modelo vestindo MBG","Detalhe de look MBG","Novidade MBG","Look completo MBG"])` — lines 467–469.
- **Alt-text trap:** the c1 alts are colour-specific (rosa/amarelo/verde-menta/azul/preto, matching the 5 dress colours). If the admin swaps c1 photos, these alts become wrong. The manifest needs either generic alts or per-photo alt fields (see §6). The c2 alts are already generic.

### 2.2 Marquee strips (lines 471–477)
```js
var fraseFaixa = "Tendências ✦ Fabricação Própria ✦ Atacado ✦ Varejo ✦ MBG ✦ ";
document.querySelectorAll("[data-marquee]").forEach(function(t){
  var s = "";
  for (var i = 0; i < 4; i++) s += "<span>" + fraseFaixa + "</span>";
  t.innerHTML = s + s;
});
```
Both `.track[data-marquee]` elements get 8 identical `<span>`s. No media involved; copy verbatim.

### 2.3 Golden light beams (lines 479–527)
- `feixe(layer, frente, atraso)`: creates `<div class="beam-fall"><span class="beam"></span></div>`; random `left` (−4…98 vw), fall duration `(frente ? 7 : 10) + Math.random()*6` s, beam width front `2.5+rand*1.5` px / back `2+rand*2` px, height `130+rand*170` px, pulse duration `1.6+rand*2` s; if `atraso`, a negative `animation-delay` pre-advances it. On `animationend` the element removes itself.
- `brilho(layer, frente, atraso)`: same pattern for sparks (`<div class="spark-fall"><span class="spark"></span></div>`), duration front `9+rand*7` / back `12+rand*7` s, size front `7+rand*8` / back `5+rand*8` px, twinkle `1.2+rand*1.8` s.
- Seeding (runs immediately, **not** after the loader closes; skipped entirely if `reduced`):
  ```js
  for (i = 0; i < 5; i++) feixe(back, false, true);
  for (i = 0; i < 10; i++) brilho(back, false, true);
  for (i = 0; i < 3; i++) feixe(front, true, true);
  for (i = 0; i < 6; i++) brilho(front, true, true);
  ```
- Sustaining intervals (caps prevent unbounded growth): back beams every 1400 ms if `< 6` `.beam-fall`; back sparks every 900 ms if `< 12`; front beams every 1800 ms if `< 4`; front sparks every 1200 ms if `< 8`.
- CSS: `.sweep` — 180 px wide diagonal (`rotate(16deg)`) gold gradient band, `blur(6px)`, `animation:sweepMove 11s ease-in-out infinite alternate` (`left:-12%` → `88%`); `.s2` 90 px, 14 s, `delay:-6s`, opacity .7. `.beam-fall` falls `translate(14vh, 125vh)`; `.beam` is a vertical gradient pill with glow shadows, `beamPulse` opacity .45↔1. `.spark-fall` falls `translate(-6vh, 112vh)`; `.spark` radial gold dot, `twinkle` scale .7↔1.15 + rotate. Back layer beams/sparks are blurred (`blur(2.5px)` / `blur(.8px)`) and dimmer; front layer is sharp (`.beams-front .beam { opacity:.95 }`).
- In the Next.js port this logic can move into a `useEffect` unchanged (randomised, client-only). Keep the `prefers-reduced-motion` gate.

### 2.4 Loader timing (lines 529–557)
```js
var loader = document.getElementById("loader");
var wordEl = document.getElementById("loaderWord");
var video = document.getElementById("loaderVideo");
var palavras = ["Tendências", "Fabricação Própria", "Atacado", "MBG"];
var idx = 0, fechado = false, timers = [];
function mostrarPalavra(){
  if (fechado || idx >= palavras.length) return;
  wordEl.textContent = palavras[idx];
  wordEl.classList.toggle("nome", idx === palavras.length - 1);
  wordEl.classList.remove("on");
  void wordEl.offsetWidth;
  wordEl.classList.add("on");
  idx++;
  if (idx < palavras.length) timers.push(setTimeout(mostrarPalavra, 1180));
}
function fechar(){
  if (fechado) return;
  fechado = true;
  timers.forEach(clearTimeout);
  loader.classList.add("sai");
  try { video.pause(); } catch(e){}
  setTimeout(function(){ loader.style.display = "none"; }, 1000);
  revelar();
}
document.getElementById("skip").addEventListener("click", fechar);
if (video){ video.addEventListener("ended", fechar); }
timers.push(setTimeout(fechar, 6600));
mostrarPalavra();
```
Words at t≈0, 1180, 2360, 3540 ms; loader closes at video end (~6000 ms) or 6600 ms, whichever first. Note the word interval (1180 ms) is **not** synced to the video — it is a fixed timer chain.

### 2.5 Reveal-on-scroll / entrance (lines 559–577)
```js
var els = document.querySelectorAll(".reveal");
if (window.gsap && !reduced){
  gsap.set(els, { opacity:0, y:22 });
}
var revelado = false;
function revelar(){
  if (revelado) return;
  revelado = true;
  if (window.gsap && !reduced){
    gsap.to(els, { opacity:1, y:0, duration:.9, ease:"power3.out", stagger:.09, delay:.15, clearProps:"transform" });
    setTimeout(function(){ document.body.classList.add("no-anim"); }, 2000);
  } else {
    document.body.classList.add("no-anim");
  }
}
```
- **There is no scroll trigger and no IntersectionObserver.** `.reveal` is a misnomer: all four `.reveal` elements (header, arco-wrap, c1 section, c2 section) animate **once, together, when the loader closes** — staggered 0.09 s, 0.9 s, `power3.out`, starting y+22. The nav (`.botoes`) and fan section are NOT `.reveal` and appear instantly with the loader fade.
- **CSS trap:** there is NO base `.reveal { opacity:0 }` rule in the stylesheet. Hiding happens only via `gsap.set` at runtime. If GSAP fails to load, content stays visible (good fallback). After the animation, `body.no-anim` forces `.reveal { opacity:1 !important; transform:none !important; }` (line 330). Safety: `setTimeout(revelar, 8000)` (line 651).
- GSAP is used ONLY for this reveal (`gsap.set` / `gsap.to`). No `ScrollTrigger` API is called anywhere in the inline script (the string "ScrollTrigger" occurs only inside the embedded GSAP bundle itself).

### 2.6 Leque / fan carousel (lines 579–649)
```js
var fan = document.getElementById("fan");
var items = Array.prototype.slice.call(fan.querySelectorAll(".fan-item"));
var N = items.length;               // 7
var progress = 50, active = 0;
var speedWheel = 0.02, speedDrag = 0.14;
function getZ(index){
  return items.map(function(_, i){ return index === i ? N : N - Math.abs(index - i); });
}
function animateFan(){
  progress = Math.max(0, Math.min(progress, 100));
  active = Math.floor((progress / 100) * (N - 1));
  var zs = getZ(active);
  items.forEach(function(item, i){
    item.style.setProperty("--zIndex", zs[i]);
    item.style.setProperty("--active", (i - active) / N);
    item.classList.toggle("is-front", i === active);
  });
  fanCur.textContent = ("0" + (active + 1)).slice(-2);
  fanBar.style.transform = "scaleX(" + (active / (N - 1)) + ")";
  prevBtn.disabled = active === 0;
  nextBtn.disabled = active === N - 1;
}
function goTo(index){
  index = Math.max(0, Math.min(index, N - 1));
  progress = (index / (N - 1)) * 100;
  animateFan();
}
```
- Geometry comes from CSS custom properties (§1.8): `--active = (i - active)/N` drives `--x = --active × 520%`, `--y = --active × 170%`, `--rot = --active × 120deg`; `--zIndex` drives stacking and `--opacity = .4 + z/7 × .6`. The active card has `--active = 0` → centred, upright, topmost.
- Inputs: `wheel` on `.fan` (`preventDefault`, uses the larger of `deltaX`/`deltaY`, `progress += delta × 0.02`, `{ passive:false }`); `pointerdown` on `.fan` + `pointermove`/`pointerup`/`pointercancel` on `window` (`progress -= dx × 0.14`, `moved` accumulates `|x - startX|`); click on an item calls `goTo(i)` **only if `moved <= 8`** (distinguishes tap from drag); prev/next buttons call `goTo(active ∓ 1)`; `keydown` ArrowLeft/ArrowRight works **only when the fan's bounding rect intersects the viewport** (`r.bottom < 0 || r.top > innerHeight` → ignore).
- `animateFan()` runs once at init, so the initial `progress = 50` puts card **04** front (`active = 3`), counter `04`, bar `scaleX(0.5)`, prev enabled, next enabled.
- State: module-level `progress` (0–100, continuous float), `active` (derived int), `isDown/lastX/startX/moved`. No persistence, no URL state, no autoplay.

### 2.7 Other JS
- No fetch/XHR, no localStorage, no cookies, no analytics, no service worker. The page is fully static apart from the DOM construction above.

---

## 3. Every media reference (exact strings to replace)

**Critical fact: there are NO filenames in the file.** Grep for `foto_*.jpg` / `leque_*.jpg` returns nothing. Every photo/video is a full `data:…;base64,…` literal. Identification below is therefore by **line number + decoded SHA-256 + byte-size match against the local source files** (all verified byte-identical). The "exact strings to replace" are the entire data-URI literals on those lines, from `data:` up to the closing quote.

### 3.1 Videos (2 data URIs)

| Slot | Line | Tag / attrs | URI prefix (first 60 chars — the rest is base64, replace the WHOLE literal) | URI length | Decoded bytes | Local source file (byte-identical) |
|---|---|---|---|---|---|---|
| Loader | 351 | `<video id="loaderVideo" … autoplay muted playsinline>` (no loop) | `data:video/mp4;base64,AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAAI` | 633,186 | 474,871 | `~/workspace/mbg-video-loader.mp4` — first 6 s of her video, 480×854, no audio. SHA-256 (decoded) `1246b77b57d3…` |
| Arch | 368 | `<video … autoplay muted loop playsinline>` (inside `.arco`) | `data:video/mp4;base64,AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAAI` (same 60-char prefix — both are x264 `isom/avc1` files, distinguish ONLY by length/hash) | 1,459,274 | 1,094,439 | `~/workspace/mbg-video-arco.mp4` — first 15 s of her video, 480×854, no audio. SHA-256 (decoded) `19f4e3bc2869…` |

- Both videos come from the SAME source: her 29.67 s video (`~/workspace/user/media_library/video/0b/0b7ba1114886a88ac281e368a32b81f738534333a95428afe76227590284f2d8.mp4`, 716×1274, 5.4 MB, model in a one-shoulder ruffled dress in 5 colours). Loader = first 6 s, arch = first 15 s (per `~/memory/people/mbg.md`).
- **Replacement problem to solve (see §6.1):** the admin spec says ONE video upload serves both slots. The two current blobs are different cuts of one source. A single manifest `video` URL used as-is in both `<video>` tags changes behaviour: the loader would play a longer video (but still closes at 6600 ms / on `ended`, and `fechar()` pauses it — acceptable), while the arch would loop the FULL video instead of the first 15 s (visible behaviour change). Decide in the build: either (a) accept full-video loop in the arch, or (b) derive two cuts server-side at upload time and store `videoLoader` + `videoArco` (preferred for pixel-identical behaviour).

### 3.2 Carousel photos — JS arrays (10 refs, lines 464 + 467)

`fill("c1", […], […])` — line 464, single line, 196,144 chars. `fill("c2", […], […])` — line 467, 279,756 chars. Array order = display order (left→right in the first copy; the second copy is the loop duplicate).

**c1 (top, `#c1`, class `.dir` → moves right):**

| Index | URI length | Decoded | Local file (byte-identical) | Alt (hardcoded in the same call) |
|---|---|---|---|---|
| c1[0] | 39,499 | 29,607 | `mbg-fotos-480/foto_01.jpg` — video frame, pink dress | `Modelo MBG de vestido frente única rosa` |
| c1[1] | 36,751 | 27,546 | `foto_02.jpg` — yellow dress | `… amarelo` |
| c1[2] | 38,279 | 28,690 | `foto_03.jpg` — mint-green dress | `… verde-menta` |
| c1[3] | 46,107 | 34,562 | `foto_04.jpg` — blue dress | `… azul` |
| c1[4] | 35,487 | 26,598 | `foto_05.jpg` — black dress | `… preto` |

**c2 (bottom, `#c2`, class `.esq` → moves left):**

| Index | URI length | Decoded | Local file (byte-identical) | Alt |
|---|---|---|---|---|
| c2[0] | 49,819 | 37,345 | `foto_06.jpg` — winter trouser set (post DZA0U8QCUWc) | `Peça da coleção MBG` |
| c2[1] | 55,359 | 41,500 | `foto_07.jpg` — wool shirt (DWtzYM-EXkI) | `Modelo vestindo MBG` |
| c2[2] | 56,431 | 42,305 | `foto_08.jpg` — playsuit (DJfPYcGSAUa) | `Detalhe de look MBG` |
| c2[3] | 61,503 | 46,108 | `foto_09.jpg` — jumpsuit (DI9SXr0ucBL) | `Novidade MBG` |
| c2[4] | 56,623 | 42,450 | `foto_10.jpg` — midi dress (DI9j_JzSRRx) | `Look completo MBG` |

- **Overlap warning:** `c2[0..4]` are byte-identical to `leque[0..4]` (same files `foto_06–10.jpg` = `leque_01–05.jpg`). In the manifest they must be **separate slots** (`carrosselBottom[5]` vs `leque[7]`): changing a bottom-carousel photo must NOT change the leque, and vice versa. Seed the manifest with duplicated URLs if needed, but never with a shared reference.
- Template code to replace (lines 458, 463–469): `html += '<img src="' + files[i] + '" alt="' + alts[i] + '" loading="lazy" />';` and the two `fill("c1", […], […])` / `fill("c2", […], […])` calls. In Next.js this becomes a React `.map()` over `manifest.carrosselTop` / `manifest.carrosselBottom`, rendering each photo twice (or rendering once and duplicating the array with `[...photos, ...photos]`) — keep the `loading="lazy"` and the alt text.

### 3.3 Leque photos — hardcoded inline HTML (7 refs, lines 417–423)

One `<div class="fan-item">` per line; the `<img src="data:image/jpeg;base64,…">` is the whole media reference. Number, tag label and alt are hardcoded siblings in the same line (NOT derived from any filename).

| Line | Item | URI length | Decoded | Local file (byte-identical) | `alt` | `.fan-num` | `.fan-tag` |
|---|---|---|---|---|---|---|---|
| 417 | leque[0] | 49,819 | 37,345 | `mbg-leque-480/leque_01.jpg` (= `foto_06.jpg`) | `Conjunto calça MBG` | `01` | `Conjunto calça` |
| 418 | leque[1] | 55,359 | 41,500 | `leque_02.jpg` (= `foto_07.jpg`) | `Camisa lã batida MBG` | `02` | `Camisa lã batida` |
| 419 | leque[2] | 56,431 | 42,305 | `leque_03.jpg` (= `foto_08.jpg`) | `Macaquinho MBG` | `03` | `Macaquinho` |
| 420 | leque[3] | 61,503 | 46,108 | `leque_04.jpg` (= `foto_09.jpg`) | `Macacão MBG` | `04` | `Macacão` |
| 421 | leque[4] | 56,623 | 42,450 | `leque_05.jpg` (= `foto_10.jpg`) | `Vestido midi MBG` | `05` | `Vestido midi` |
| 422 | leque[5] | 99,023 | 74,250 | `leque_06.jpg` — best-selling dress (DXCaM3bEZ8l); **largest photo in the file**, NOT in either carousel | `Vestido mais vendido MBG` | `06` | `Vestido mais vendido` |
| 423 | leque[6] | 44,583 | 33,419 | `leque_07.jpg` — long dress (DJep0Q5Owf2) | `Vestido longo MBG` | `07` | `Vestido longo` |

- The 7 leque photos are the **swapped set** (2026-11-26 17:03, photos from her posts, superseding the original 7 video-frame moments at t=2,6,9,14,16,21,27). Do not "restore" the video frames.
- **Label trap:** `.fan-tag` / `alt` are per-photo text baked into the HTML. If the admin swaps a leque photo, the old label (e.g. `Vestido mais vendido`) stays unless the manifest also carries labels. The task's manifest fields (`leque[7]` URLs only) do not cover this — the build should add `lequeLabels[7]` / `lequeAlts[7]` (or derive a generic label) — see §6.4. Same for the c1 colour alts (§3.2).
- The `.fan-num` (`01`–`07`) is positional and can be generated (`String(i+1).padStart(2,'0')`); the counter's literal ` / 07` (§1.8) must become `/ ${String(N).padStart(2,'0')}`.

### 3.4 Non-media data URIs — DO NOT move to the manifest
- **Font** (line 24): `data:application/octet-stream;base64,…` — see §4, stays embedded.
- **GSAP** (line 446): `data:application/javascript;base64,…` — see §4, replace with the npm `gsap` package (same version) or keep bundled; never a CDN.
- **Favicon** (line 19): `<link rel="icon" href="data:,">` — empty, keep as-is (or a real icon in `public/`; do not invent a logo file).

---

## 4. Font embedding (must stay embedded in the new version)

- **Exactly ONE `@font-face`** (lines 22–26):
  ```css
  @font-face{
    font-family:'Inter';
    src:url('data:application/octet-stream;base64,d09GMgABAAAABV/wABMAAAANdbgAB…') format('woff2');
    font-weight:100 900; font-style:normal; font-display:swap;
  }
  ```
  URI length 469,693 chars; decoded **352,240 B**; magic bytes `wOF2` (WOFF2). SHA-256 of the decoded file: `693b77d4f32ee9b8bfc995589b5fad5e99adf2832738661f5402f9978429a8e3` — **byte-identical to `~/workspace/fonts/inter/InterVariable.woff2`** (same size, same hash). It is the Inter **variable** font, weight range 100–900, used for everything sans-serif (`body`, `.loader-word`, buttons, etc.). Keep it embedded as a data URI in the CSS, or serve the same file from `public/` / `next/font` with a local file — **never Google Fonts / any CDN** (DSENG rule: the user's phone WebView stalls on external font loads; this is why it was embedded in the first place).
- **There is NO Playfair Display in this file** (grep returns zero hits). The task brief's "Inter/Playfair" assumption is wrong for MBG: all serif text uses the system stack `Georgia,'Times New Roman',serif` — `.nome-topo`, `.frase`, `.fan-head h2`, `.fan-counter`, `.fan-num`, `.fan-tag`, `footer .f-nome` (7 occurrences of `Georgia`). Do NOT add Playfair; keep the Georgia stack verbatim, so serif rendering stays identical without any new font download.
- **GSAP** (line 446, embedded `<script src="data:application/javascript;base64,…">`): decoded **73,357 B**, header `/*! GSAP 3.15.1 https://gsap.com … @license Copyright 2026, GreenSock … @author: Jack Doyle */`. URI length 97,847 chars. Used ONLY for the reveal (`gsap.set`/`gsap.to`, §2.5). In Next.js, install `gsap@3.15.1` from npm and import it — do NOT load from a CDN, and do NOT import ScrollTrigger (nothing in the inline script calls it). If the build drops GSAP entirely, reimplement the reveal with CSS transitions keyed off the same timings (0.9 s, `power3.out` ≈ `cubic-bezier(0.215, 0.61, 0.355, 1)`, stagger 0.09 s, delay 0.15 s) and keep the no-GSAP fallback behaviour (content visible, `.no-anim` applied).

---

## 5. CSS that matters for pixel-identical rendering

The whole stylesheet is lines 21–339, single `<style>` block, no external CSS. Copy it verbatim into the Next.js page (global CSS or a CSS module with the same selectors) — the values below are the ones that will visibly break if changed. (Full text is in the source; only the load-bearing rules are listed here.)

### 5.1 Palette (`:root`, lines 27–37)
```css
--preto:#2D302F;      /* page background / dark text on light strips */
--carvao:#232625;     /* arch bg, fan card bg, dark strip */
--cinza:#D7D0C7;      /* light grey-beige text / accents */
--off:#D7D0C7;        /* main light text (same value as --cinza) */
--off-dim:rgba(215,208,199,.72);
--cinza-dim:rgba(185,148,105,.6);
--feixe-1:#7A5938;    /* RAW UMBER — FEIXE start */
--feixe-2:#B99469;    /* GOLD — FEIXE mid */
--feixe-3:#E9D3AC;    /* pale gold — FEIXE highlight */
--feixe-base:rgba(185,148,105,.18);
```
Hardcoded golds used outside the variables: `#B99469` (arch border, fan counter suffix, fan progress bar, nav-btn hover), `#E9D3C2`/`#F3E3C2` (beam/spark cores), `#4A3A28` (back strip centre). Background: `body { background:var(--preto); color:var(--off); }` plus a fixed `body::before` (z-index 0) with 4 radial gradients + `linear-gradient(180deg, #232625 0%, var(--preto) 34%, #1F2221 100%)`.

### 5.2 Layout / overflow
- `*{ box-sizing:border-box; -webkit-tap-highlight-color:transparent; }`, `html{ scroll-behavior:smooth; }`, `body{ overflow-x:hidden; min-height:100vh; }` — the `overflow-x:hidden` is load-bearing: `.faixa` is `130vw` wide and the carousels bleed `−18px`; without it the page scrolls horizontally.
- `main { max-width:440px; margin:0 auto; padding:34px 18px 10px; position:relative; z-index:2; }` — the 440 px column is the whole design width. Z-index stack: `body::before` 0 → `.beams-back` 1 → `main` 2 → `.beams-front` 60 → `#loader` 100.
- **No responsive breakpoints exist.** The only `@media` is `prefers-reduced-motion: reduce` (lines 333–338): hides `.beams-front`, kills `sweep/beam/spark` animations, kills `.ctrack`/`.faixa`/`.feixe::before` animations, sets fan/progress transitions to `.01s`, forces `.reveal` visible. Fluid sizing comes only from `clamp()`/`min()`/`vw` (arch `min(168px,48vw)`, loader words `clamp(26px,7.8vw,54px)`, fan card `clamp(168px,54vw,224px)`). Keep all of it; do not add breakpoints.

### 5.3 Component-critical rules (see §1 for full values)
- Loader: `#loader` fixed inset 0, `#loader.sai` fade `.9s`; `#skip` pill (see §1.2); `.loader-word` / `.nome`.
- Arch: `.arco-wrap` `width:min(168px,48vw)`; `.arco` `aspect-ratio:168/238`, `border-radius:999px 999px 20px 20px`, 2 px `#B99469` border + 1.5 px outline offset 6 px + the 4-part `box-shadow` (§1.5).
- Strips: `.faixa` 130vw / max 560 px; `.faixa-tras` rotate −6°, blur 1.4 px; `.faixa-frente` rotate 4.5°, reverse 24 s marquee; `.track` `marquee 20s linear infinite` → `translateX(-50%)`.
- Carousels: `.carrossel` bleed `margin:26px -18px 0` + edge-fade mask; `.ctrack.dir/.esq` 30 s; images 122 px, 3/4, radius 12 px.
- Buttons + FEIXE: `.btn` (62 px min-height, radius 20 px, dark gradient, blur 10 px), `.feixe::before` conic-gradient ring with `@property --ang` + `gira 3.4s linear infinite` (§1.7).
- Fan: `.fan-stage` height **472 px**; `.fan-item` vars `--spread:520%`, `--drop:170%`, `--rot:120deg` per `--active` unit, `--opacity:calc(.4 + var(--zIndex)/7*.6)`, transition `.8s cubic-bezier(0,0.02,0,1)`, `transform-origin:0% 100%`; `.fan-box` gradient overlay; `.is-front` outline; `.nav-btn` 44 px circles; `.fan-progress i` `scaleX` with the same .8 s easing.
- Footer: centred, `padding:36px 24px calc(30px + env(safe-area-inset-bottom))`, `line-height:1.75`.
- `.no-anim .reveal{ opacity:1 !important; transform:none !important; }` (line 330) — required for the post-reveal state.

---

## 6. Precise replacement plan (manifest → page)

Proposed manifest shape (fields as named in the task; extensions marked ⚠️ are required to avoid wrong labels — see §6.4):

```json
{
  "video": "https://<blob>/mbg-video.mp4",
  "carrosselTop":    ["https://<blob>/c1-1.jpg", "…c1-2", "…c1-3", "…c1-4", "…c1-5"],
  "carrosselBottom": ["https://<blob>/c2-1.jpg", "…c2-2", "…c2-3", "…c2-4", "…c2-5"],
  "leque":           ["https://<blob>/leque-1.jpg", "…", "…", "…", "…", "…", "…"],
  "lequeLabels": ["Conjunto calça", "Camisa lã batida", "Macaquinho", "Macacão", "Vestido midi", "Vestido mais vendido", "Vestido longo"],
  "carrosselTopAlts": ["Modelo MBG de vestido frente única rosa", "… amarelo", "… verde-menta", "… azul", "… preto"]
}
```

| Current reference | Location | Replace with | Notes |
|---|---|---|---|
| Loader video data URI (633,186 chars) | L351, `<video id="loaderVideo" src="…">` | `manifest.video` | Keep `autoplay muted playsinline`, no `loop`. See §6.1 on the 6 s cut. |
| Arch video data URI (1,459,274 chars) | L368, `<video src="…">` inside `.arco` | `manifest.video` (same URL) | Keep `autoplay muted loop playsinline`. See §6.1 on the 15 s cut. |
| c1 array, 5 data URIs (L464) | `fill("c1", [U1…U5], [alts])` | `manifest.carrosselTop[0..4]` | Render each twice (`[...top, ...top]`), `loading="lazy"`, alts from `carrosselTopAlts` (or generic fallback). |
| c2 array, 5 data URIs (L467) | `fill("c2", [U1…U5], [alts])` | `manifest.carrosselBottom[0..4]` | Same duplication; generic alts already in code (`Peça da coleção MBG` etc.) can stay as defaults. |
| Leque imgs, 7 data URIs (L417–423) | `<div class="fan-item">…<img src="…">` ×7 | `manifest.leque[0..6]` rendered by `.map()` | Keep `draggable="false"`, `.fan-num` generated, `.fan-tag` from `lequeLabels[i]` (⚠️), `alt` = label + ` MBG` (or a `lequeAlts` field). |
| Font data URI (L24) | `@font-face src:url('…')` | **DO NOT replace with a manifest URL.** Keep the embedded data URI (or the identical local file `~/workspace/fonts/inter/InterVariable.woff2` served from `public/`). | §4. |
| GSAP data URI (L446) | `<script src="data:application/javascript;base64,…">` | npm `gsap@3.15.1` import (or a bundled local copy). **Never a CDN.** | §4. |
| OG image (not in HTML) | `og:*` / `twitter:*` meta → `https://mbg-confeccao.vercel.app/og-image.jpg` | `public/og-image.jpg` in the Next.js app (same filename/URL path). | 47,625 B file in `~/workspace/mbg-github/og-image.jpg`. |
| All hardcoded text (header, buttons, footer, fan title/hint, strips phrase) | L358–442 | Keep hardcoded in the page component (NOT in the manifest). | Only media goes in the manifest; copy stays in code. |

### 6.1 The one-video problem (decision needed before build)
Current behaviour: loader plays a **6 s cut**, arch loops a **15 s cut** — both derived from the same 29.67 s source. The admin spec (1 upload) + the task's manifest (`video`, singular) give only one URL. Options:
- **(a) Single URL in both tags (simplest, matches the spec literally):** loader still closes at 6600 ms / `ended` (fine — `fechar()` pauses it), but the arch will loop the **full** uploaded video instead of the first 15 s. If the admin uploads a ~30 s video, the arch shows all of it. Acceptable only if Douglas accepts the behaviour change.
- **(b) Derive two cuts at upload time (pixel-identical):** the upload action trims the video (e.g. server-side with ffmpeg, or two `<video>`-element-free trims) into `videoLoader` (first 6 s) and `videoArco` (first 15 s) Blob objects and stores both URLs; the page uses `videoLoader` / `videoArco`. Recommended if exact behaviour matters — but it needs a trimming step the Galvão pattern does not have (see §8).
- Either way, the page must handle a **missing/short video**: if `manifest.video` is empty, the loader must still close (the 6600 ms timeout already guarantees this — keep it) and the arch must show its `var(--carvao)` background, not a broken video.

### 6.2 Fewer-than-max photos
Manifest caps: 5 + 5 carousel, 7 leque. The CSS/JS assume exactly those counts in three places: (1) leque counter literal ` / 07` → make it dynamic (`/ ${String(N).padStart(2,'0')}`); (2) `.fan-item --opacity` divides by 7 → parameterise or accept the slight opacity shift; (3) fan `goTo`/`animateFan` use `N - 1` throughout and already work for any N ≥ 2 (verify N=1 does not divide by zero: `active/(N-1)` → guard). Carousel `fill()` works for any array length (duplication is length-agnostic). **Do not pad with duplicates** — render only the photos present.

### 6.3 What the admin must NOT be able to change (keep in code)
Button labels/hrefs, header/footer text, strip phrase, loader words, palette, FEIXE, fan geometry. Only `video`, `carrosselTop[5]`, `carrosselBottom[5]`, `leque[7]` (+ labels/alts) come from the manifest.

### 6.4 Labels/alts — manifest extension recommended
- Leque `.fan-tag` + `alt` are per-photo and currently hardcoded (§3.3). Without a label field, swapping a leque photo leaves a wrong caption on screen (e.g. a new dress labelled `Vestido mais vendido`). Add `lequeLabels[7]` (and derive `alt` as `${label} MBG`, or add `lequeAlts[7]`).
- c1 alts are colour-specific (§3.2). Add `carrosselTopAlts[5]` (defaults: the current 5 colour strings) or switch the code default to a generic alt. c2 alts are generic and can stay hardcoded as defaults.

---

## 7. Sizes — what moves out

| Blob | URI chars in file | Decoded bytes | Share of file |
|---|---|---|---|
| **Total file** | — | **3,592,468 B** | 100% |
| Inter variable font (WOFF2, stays embedded) | 469,693 | 352,240 | 9.8% |
| GSAP 3.15.1 (stays, as npm dep) | 97,847 | 73,357 | 2.0% |
| Loader video (6 s cut) → manifest `video` | 633,186 | 474,871 | 13.2% |
| Arch video (15 s cut) → manifest `video` (same upload) | 1,459,274 | 1,094,439 | 30.5% |
| Leque photos ×7 (inline HTML) → `leque[7]` | 423,341 | 317,377 | 8.8% |
| c1 photos ×5 (JS array) → `carrosselTop[5]` | 196,123 | 147,003 | 4.1% |
| c2 photos ×5 (JS array) → `carrosselBottom[5]` | 279,735 | 209,708 | 5.8% |
| **All embedded media (videos + photos) to move out** | **2,991,659** | **2,243,398** | **62.4%** |
| **All data URIs incl. font + GSAP** | **3,558,199** | **2,668,995** | **74.3%** |
| HTML + CSS + JS text (skeleton, data URIs replaced by short placeholders) | — | ~34,750 | ~1.0% |

- Per-photo decoded sizes: leque 37,345 / 41,500 / 42,305 / 46,108 / 42,450 / **74,250** (leque_06, the largest photo) / 33,419 B; c1 29,607 / 27,546 / 28,690 / 34,562 / 26,598 B; c2 = leque[0..4] sizes (37,345 / 41,500 / 42,305 / 46,108 / 42,450 B). All photos are 480 px-wide JPEGs.
- After the move, the public page itself should be roughly **~35 KB of HTML/CSS/JS + 352 KB embedded font** (≈ 390 KB, plus the GSAP bundle from npm), with ~2.24 MB of media served as separate Blob URLs (video ~1.57 MB combined cuts, or ~5.4 MB if the full source video is stored once — see §6.1).
- Reference copy of every current blob exists locally: `~/workspace/mbg-video-loader.mp4`, `~/workspace/mbg-video-arco.mp4`, `~/workspace/mbg-fotos-480/foto_01–10.jpg`, `~/workspace/mbg-leque-480/leque_01–07.jpg` (all SHA-256-verified identical to the embedded data — see §3). Use these to seed the first manifest/Blob upload.

---

## 8. Galvão Motors findings — leftover admin-system code EXISTS

Yes. A complete Next.js admin system for Galvão Motors exists in `~/workspace` and is the direct template for the MBG system (the MBG memory entry already says the MBG panel is "estilo Galvão Motors"). Relevant paths:

- **`~/workspace/galvao-motors-sistema/`** — full Next.js 15.5.28 + React 19 + TypeScript + Tailwind 3 app (Prisma Postgres in prod, SQLite dev). `package.json` deps: `@vercel/blob ^2.8.2`, `bcryptjs ^3.0.3`, `next ^15.5.28`, `react/react-dom ^19.3.1`, `sharp ^0.34.2`; devDeps `@prisma/client ^6.14.0`, `prisma ^6.14.0`. Scripts: `build: prisma generate && prisma migrate deploy && next build`, `dev: next dev`, `hash-password: node scripts/hash-password.mjs`.
- **`~/workspace/galvao-motors/`** — only `estoque-real-modelo.csv` (data file, not code).
- **`~/workspace/galvao-upload/`** — MISLEADING NAME: this is **not** Galvão code. It is a 3,477,324 B single-file static site for **Rafa Veículos** (Senador Lemos), Google-Fonts-based (Archivo/Manrope). Ignore it for the MBG build.
- **`~/workspace/galvao-upload-paths`** — a file (not a directory), not code.

### 8.1 Auth pattern (`lib/auth.ts`, `app/admin/actions.ts`, `.env.example`)
- Login is **email + password**: env `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH` (bcrypt, generated by `scripts/hash-password.mjs`) **or** plain `ADMIN_PASSWORD` as a simpler fallback (server-side env only, never in code). Session: HMAC-SHA256-signed cookie `galvao_admin_session` (`createSessionToken(email)` → `base64url(email.timestamp).hmac`, `AUTH_SECRET` env), `httpOnly`, `secure` in production, `sameSite:lax`, `path:/`, `maxAge` 7 days. `verifySessionToken` uses `timingSafeEqual` and splits the payload at the **last** dot (emails contain dots). `getAdminEmail()` also checks the token email equals `ADMIN_EMAIL`. Server actions call `requireAdmin()` (redirects to `/admin` if not logged in).
- **Divergence for MBG:** the MBG spec (memory, 2026-12-02) says login is **password-only via env `ADMIN_PASSWORD`** ("login SÓ com senha", no email). Galvão's email+password can be simplified to password-only for MBG (drop `ADMIN_EMAIL`, sign the session with a fixed subject), but do NOT copy the plain-password fallback blindly — keep the bcrypt-hash option as the primary and document which env the owner must set in Vercel.
- Env keys (from `.env.example`, values redacted): `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`, `ADMIN_PASSWORD`, `AUTH_SECRET`, `BLOB_READ_WRITE_TOKEN`.

### 8.2 Upload pattern (`lib/upload.ts` — `saveUpload(file: File): Promise<string>`)
```ts
const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-").toLowerCase();
const filename = `${randomUUID()}-${safeName}`;
// images: sharp → rotate, resize max 1600×1600 fit-inside, JPEG quality 82
if (process.env.BLOB_READ_WRITE_TOKEN) {
  const { put } = await import("@vercel/blob");
  const blob = await put(`veiculos/${filename}`, buffer, { access: "public", contentType: mime });
  return blob.url;
}
if (process.env.NODE_ENV === "production") return `data:${mime};base64,${buffer.toString("base64")}`;
const dir = path.join(process.cwd(), "public", "uploads"); /* dev only: write file, return `/uploads/${filename}` */
```
- Upload path: Blob `put()` to `veiculos/<uuid>-<sanitised-name>` with `access:"public"`, returning the public URL. **If Blob is missing/invalid, it does NOT fail the save** — in production it falls back to storing a data URL in the DB; in dev it writes to `public/uploads/`. Non-image files skip the sharp resize.
- Admin form (`components/PhotoInput.tsx`): `<input name="photos" accept="image/*" multiple>` with a client-side preview/resize to max 1600 px. Server side (`app/admin/actions.ts`, `uploadedPhotos()`): reads `formData.getAll("photos")`, filters empty files, also accepts legacy single `photo` field, and **slices to 8 photos max** (`files.slice(0, 8)`).
- CRUD server actions (`app/admin/actions.ts`): `login`, `logout`, `createVehicle`, `updateVehicle`, `deleteVehicle`, `toggleSold` — all `requireAdmin()`, all end with `revalidatePath("/")` + `revalidatePath("/admin")` so the public site updates immediately without redeploy. Upload failures redirect back to `/admin?error=…` with a readable message instead of a generic application error.
- Data model (`prisma/schema.prisma`): `Vehicle` with `photoUrl String` + `photos String[]` (array of Blob/data URLs) — i.e. **media is stored as URL strings in the DB, exactly the manifest pattern MBG needs** (MBG's manifest can be a single-row table or a JSON blob with the same URL-string fields). Public page (`app/page.tsx`) is `export const dynamic = "force-dynamic"` and reads only `status:"active"` vehicles via Prisma.
- **Caveat for MBG reuse:** Galvão has **no video upload/trimming** (images only, `accept="image/*"`). The MBG one-video-serves-both-slots requirement (§6.1) needs new code: either accept a video file in `saveUpload` (skip sharp, Blob `put` with `video/mp4`) or add a trim step. Also Galvão's logo/fachada are embedded as data URIs in `lib/site-assets.ts` with the comment "Embutidas como data URI porque o push via API só aceita arquivos UTF-8" — that is a GitHub-push workaround, **not** a pattern to copy for MBG media (MBG media must live in Blob, per the task).
- README (`galvao-motors-sistema/README.md`) documents the owner-side steps the MBG build will mirror: create repo → import in Vercel with the Next.js preset → connect Prisma Postgres (fills `DATABASE_URL`) → set env vars → create Blob store (`BLOB_READ_WRITE_TOKEN`) → deploy → test `/admin` → only then point the public URL at the new project.

---

## 9. Build checklist for the conversion agent (derived from this spec)

1. Scaffold Next.js (App Router) reusing the Galvão structure (`app/page.tsx` public + `app/admin/` + `lib/auth.ts` + `lib/upload.ts` + `revalidatePath`), but password-only auth per the MBG spec.
2. Port the stylesheet verbatim (lines 21–339); keep the Inter data-URI `@font-face`; keep the Georgia serif stack; no Google Fonts, no CDN.
3. Replace GSAP data-URI script with `gsap@3.15.1` from npm; keep the reveal timings (§2.5) and the `window.gsap`-absent fallback.
4. Build the manifest (`video`, `carrosselTop[5]`, `carrosselBottom[5]`, `leque[7]` + `lequeLabels`/`carrosselTopAlts`, §6) backed by Vercel Blob URLs; seed it with the local files in §7.
5. Render carousels from the manifest with the ×2 duplication (§2.1); render the leque from the manifest with generated numbers (§3.3); make the counter total dynamic.
6. Decide §6.1 (single video URL vs two derived cuts) and record the decision; keep the 6600 ms loader timeout and the 8000 ms reveal safety net.
7. Keep all hardcoded copy/URLs byte-exact: button hrefs (§1.7), footer (§1.9), OG tags → `public/og-image.jpg`.
8. Verify live like the original build did: arch video playing, 27 images decoded (10 carousel ×2 copies = 20 + 7 leque), 3 buttons byte-exact, zero console errors, fan click changes the frame and counter, golden beams visible in the front layer.
