// מייצר פריימים מפוצלים (למעלה / למטה) 1080x1920 לריל, מתוך frames.json.
// הרצה:  node reel-split/render.js          → PNG-ים בתיקייה out/
//        node reel-split/render.js --video  → גם out/reel.mp4
//
// אופציונלי: <kind>_ty = גובה הפנים בתוך החצי (0–1), <kind>_zoom = הגדלה.
// לכל חצי: <kind>_image (קובץ בתיקייה photos/), <kind>_face: [x, y] — איפה הפנים
// בתמונה (0–1). הסקריפט מזיז את החיתוך כך שהפנים לא יוסתרו ע"י הטקסט.
// full_image: תמונה אחת שנפרסת על כל הפריים — החצי העליון בשחור-לבן, התחתון בצבע.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const DIR = __dirname;
const OUT = path.join(DIR, 'out');
const PHOTOS = path.join(DIR, 'photos');
const W = 1080, H = 1920, HALF = H / 2;
const SECONDS_PER_FRAME = 3;
// איפה הפנים צריכות לשבת בתוך כל חצי (0 = למעלה, 1 = למטה)
const FACE_TARGET = { top: 0.3, bottom: 0.2, full: 0.3 };

const esc = (s = '') =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');

function photoUrl(name) {
  if (!name) return '';
  const p = path.join(PHOTOS, name);
  if (!fs.existsSync(p)) { console.warn(`  ! לא נמצאה תמונה: ${p}`); return ''; }
  return 'file://' + p;
}

function photo(kind, f) {
  const full = f.full_image;
  const src = photoUrl(full || f[`${kind}_image`]);
  if (!src) return `<div class="photo empty"><span>תמונה ${kind === 'top' ? 'למעלה' : 'למטה'}</span></div>`;
  const [fx, fy] = (full ? f.full_face : f[`${kind}_face`]) || [0.5, 0.35];
  const boxH = full ? H : HALF;
  const ty = (full ? f.full_ty : f[`${kind}_ty`]) ?? (full ? FACE_TARGET.full : FACE_TARGET[kind]);
  const zoom = (full ? f.full_zoom : f[`${kind}_zoom`]) || 1;
  const shift = full && kind === 'bottom' ? -HALF : 0;
  return `<img class="photo" src="${src}" data-fx="${fx}" data-fy="${fy}" data-ty="${ty}" data-h="${boxH}" data-z="${zoom}"
    style="height:${boxH}px;top:${shift}px">`;
}

function half(kind, f) {
  const label = f[`${kind}_label`] || (kind === 'top' ? 'מה לימדו אותנו' : 'מה באמת נכון');
  const mark = kind === 'top' ? '✕' : '✓';
  const sub = f[`${kind}_sub`];
  return `
  <section class="half ${kind} ${f.hook ? 'hook' : ''}">
    ${photo(kind, f)}
    <div class="shade"></div>
    <div class="copy">
      <div class="label"><span class="mark">${mark}</span>${esc(label)}</div>
      <h2>${esc(f[`${kind}_text`])}</h2>
      ${sub ? `<p class="sub">${esc(sub)}</p>` : ''}
    </div>
  </section>`;
}

function page(f) {
  return `<!DOCTYPE html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>
  @font-face{font-family:Rubik;src:url('file://${DIR}/fonts/Rubik.ttf');font-weight:300 900}
  @font-face{font-family:Assistant;src:url('file://${DIR}/fonts/Assistant.ttf');font-weight:200 800}
  *{margin:0;padding:0;box-sizing:border-box}
  html,body{width:${W}px;height:${H}px;background:#0b0b0d;overflow:hidden}
  body{font-family:Rubik,Assistant,sans-serif;color:#f2f1ec}
  .half{position:absolute;left:0;width:100%;height:50%;overflow:hidden}
  .top{top:0}.bottom{top:50%}
  .photo{position:absolute;left:0;width:100%;object-fit:cover}
  .top .photo{filter:grayscale(1) contrast(1.05) brightness(.75)}
  .photo.empty{inset:0;height:100%;display:flex;align-items:center;justify-content:center;
    background:repeating-linear-gradient(135deg,#151715 0 40px,#1a1c19 40px 80px)}
  .photo.empty span{font:600 40px Assistant;color:#4a4c47;border:3px dashed #33352f;padding:24px 48px;border-radius:20px}
  .shade{position:absolute;inset:0}
  .top .shade{background:linear-gradient(to bottom,rgba(11,11,13,.45),rgba(11,11,13,0) 30%,rgba(11,11,13,.25) 55%,rgba(11,11,13,.9))}
  .bottom .shade{background:linear-gradient(to bottom,rgba(11,11,13,.35),rgba(11,11,13,0) 25%,rgba(11,11,13,.35) 50%,rgba(11,11,13,.92) 85%)}
  .copy{position:absolute;left:130px;right:130px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:22px}
  /* אזורים בטוחים לממשק של רילס: הטקסט התחתון נשאר מעל ~340px מהתחתית */
  .top .copy{bottom:110px}
  .bottom .copy{bottom:340px}
  .label{display:inline-flex;align-items:center;gap:14px;font:700 34px Assistant;letter-spacing:.5px;
    padding:10px 28px;border-radius:999px}
  .top .label{color:#f3b2a2;background:rgba(20,12,10,.6);border:2px solid rgba(226,119,95,.7)}
  .bottom .label{color:#10130d;background:#a9c390}
  .mark{font-size:30px}
  h2{font-weight:800;line-height:1.15;text-shadow:0 3px 18px rgba(0,0,0,.85),0 0 4px rgba(0,0,0,.6)}
  .top h2{font-size:70px;color:#e4e2db;text-decoration:line-through;text-decoration-color:rgba(226,119,95,.9);text-decoration-thickness:5px}
  .bottom h2{font-size:62px;color:#fff}
  .hook h2{font-size:96px;text-decoration:none}
  .hook.bottom h2{color:#a9c390}
  .sub{font:700 38px Assistant;color:#f2f1ec;text-shadow:0 2px 12px rgba(0,0,0,.8)}
  .divider{position:absolute;top:50%;left:0;right:0;height:6px;margin-top:-3px;background:#a9c390;box-shadow:0 0 30px rgba(169,195,144,.5)}
  .vs{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:124px;height:124px;border-radius:50%;
    background:#0b0b0d;border:6px solid #a9c390;display:flex;align-items:center;justify-content:center;
    font:900 50px Rubik;color:#a9c390;letter-spacing:1px}
  </style></head><body>
  ${half('top', f)}${half('bottom', f)}
  <div class="divider"></div><div class="vs">VS</div>
  <script>
  // ממקם את החיתוך כך שהפנים יישבו בגובה data-ty בתוך המסגרת
  window.placed = Promise.all([...document.querySelectorAll('img.photo')].map(img => img.decode().then(() => {
    const bw = ${W}, bh = +img.dataset.h, s = Math.max(bw / img.naturalWidth, bh / img.naturalHeight) * img.dataset.z;
    const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
    const ox = Math.min(Math.max(img.dataset.fx * dw - bw / 2, 0), dw - bw);
    const oy = Math.min(Math.max(img.dataset.fy * dh - img.dataset.ty * bh, 0), dh - bh);
    img.style.objectFit = 'fill'; img.style.width = dw + 'px'; img.style.height = dh + 'px';
    img.style.left = (-ox) + 'px'; img.style.top = (parseFloat(img.style.top) - oy) + 'px';
  })));
  </script>
  </body></html>`;
}

(async () => {
  const { frames } = JSON.parse(fs.readFileSync(path.join(DIR, 'frames.json'), 'utf8'));
  fs.mkdirSync(OUT, { recursive: true });
  for (const old of fs.readdirSync(OUT)) if (/^frame-\d+\.png$/.test(old)) fs.rmSync(path.join(OUT, old));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const pg = await ctx.newPage();
  const files = [];
  for (let i = 0; i < frames.length; i++) {
    const tmp = path.join(OUT, `_frame.html`);
    fs.writeFileSync(tmp, page(frames[i]));
    await pg.goto('file://' + tmp);
    await pg.evaluate(() => Promise.all([document.fonts.ready, window.placed]));
    const file = path.join(OUT, `frame-${String(i + 1).padStart(2, '0')}.png`);
    await pg.screenshot({ path: file });
    files.push(file);
    console.log('✓', path.relative(process.cwd(), file));
  }
  fs.rmSync(path.join(OUT, '_frame.html'), { force: true });
  await browser.close();

  if (process.argv.includes('--video')) {
    const list = path.join(OUT, '_list.txt');
    fs.writeFileSync(list, files.map(f => `file '${f}'\nduration ${SECONDS_PER_FRAME}`).join('\n') + `\nfile '${files.at(-1)}'\n`);
    const mp4 = path.join(OUT, 'reel.mp4');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list,
      '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-crf', '18', mp4]);
    fs.rmSync(list);
    console.log('✓', path.relative(process.cwd(), mp4));
  }
})();
