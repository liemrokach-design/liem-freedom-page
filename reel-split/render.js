// מייצר פריימים מפוצלים (למעלה / למטה) 1080x1920 לריל, מתוך frames.json.
// הרצה:  node reel-split/render.js          → PNG-ים בתיקייה out/
//        node reel-split/render.js --video  → גם out/reel.mp4 (3 שניות לפריים)
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const DIR = __dirname;
const OUT = path.join(DIR, 'out');
const PHOTOS = path.join(DIR, 'photos');
const W = 1080, H = 1920;
const SECONDS_PER_FRAME = 3;

const esc = (s = '') =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');

function photoUrl(name) {
  if (!name) return '';
  const p = path.join(PHOTOS, name);
  if (!fs.existsSync(p)) { console.warn(`  ! לא נמצאה תמונה: ${p}`); return ''; }
  return 'file://' + p;
}

function half(kind, f) {
  const img = photoUrl(f[`${kind}_image`]);
  const pos = f[`${kind}_pos`] || 'center';
  const label = f[`${kind}_label`] || (kind === 'top' ? 'מה לימדו אותנו' : 'מה באמת נכון');
  const mark = kind === 'top' ? '✕' : '✓';
  const sub = f[`${kind}_sub`];
  return `
  <section class="half ${kind} ${f.hook ? 'hook' : ''} ${f[`${kind}_text_at`] === 'edge' ? 'edge' : ''}">
    ${img ? `<div class="photo" style="background-image:url('${img}');background-position:${pos}"></div>`
          : `<div class="photo empty"><span>תמונה ${kind === 'top' ? 'למעלה' : 'למטה'}</span></div>`}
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
  .photo{position:absolute;inset:0;background-size:cover}
  .top .photo{filter:grayscale(1) contrast(1.05) brightness(.8)}
  .photo.empty{display:flex;align-items:center;justify-content:center;
    background:repeating-linear-gradient(135deg,#151715 0 40px,#1a1c19 40px 80px)}
  .photo.empty span{font:600 40px Assistant;color:#4a4c47;border:3px dashed #33352f;padding:24px 48px;border-radius:20px}
  .shade{position:absolute;inset:0}
  .top .shade{background:linear-gradient(to bottom,rgba(11,11,13,.55),rgba(11,11,13,.35) 45%,rgba(11,11,13,.8))}
  .bottom .shade{background:linear-gradient(to bottom,rgba(11,11,13,.8),rgba(11,11,13,.3) 55%,rgba(11,11,13,.7))}
  .copy{position:absolute;left:150px;right:150px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:26px}
  /* אזורים בטוחים לממשק של רילס: מלמעלה ~220px, מלמטה ~380px */
  .top .copy{bottom:120px}
  .bottom .copy{top:120px}
  .top.edge .copy{bottom:auto;top:240px}
  .bottom.edge .copy{top:auto;bottom:400px}
  .label{display:inline-flex;align-items:center;gap:14px;font:700 34px Assistant;letter-spacing:.5px;
    padding:12px 28px;border-radius:999px;backdrop-filter:blur(6px)}
  .top .label{color:#f3b2a2;background:rgba(226,119,95,.18);border:2px solid rgba(226,119,95,.55)}
  .bottom .label{color:#10130d;background:#a9c390}
  .mark{font-size:30px}
  h2{font-weight:800;font-size:72px;line-height:1.15;text-shadow:0 4px 24px rgba(0,0,0,.6)}
  .top h2{color:#d9d7d0;text-decoration:line-through;text-decoration-color:rgba(226,119,95,.85);text-decoration-thickness:5px}
  .bottom h2{color:#fff}
  .hook h2{font-size:100px;text-decoration:none}
  .hook.bottom h2{color:#a9c390}
  .sub{font:600 38px Assistant;color:#f2f1ec;opacity:.9}
  .divider{position:absolute;top:50%;left:0;right:0;height:6px;margin-top:-3px;background:#a9c390;box-shadow:0 0 30px rgba(169,195,144,.5)}
  .vs{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:130px;height:130px;border-radius:50%;
    background:#0b0b0d;border:6px solid #a9c390;display:flex;align-items:center;justify-content:center;
    font:900 52px Rubik;color:#a9c390;letter-spacing:1px}
  </style></head><body>
  ${half('top', f)}${half('bottom', f)}
  <div class="divider"></div><div class="vs">VS</div>
  </body></html>`;
}

(async () => {
  const { frames } = JSON.parse(fs.readFileSync(path.join(DIR, 'frames.json'), 'utf8'));
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const pg = await ctx.newPage();
  const files = [];
  for (let i = 0; i < frames.length; i++) {
    const tmp = path.join(OUT, `_frame.html`);
    fs.writeFileSync(tmp, page(frames[i]));
    await pg.goto('file://' + tmp);
    await pg.evaluate(() => document.fonts.ready);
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
