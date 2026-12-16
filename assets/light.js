// =====================================================================
// 走进名画 · 轻量版场景（静物画用）：分层景深 + 卡片 + 短故事
//
// 用法（场景文件夹里的 index.html）：
//   import { startLight } from '../../assets/light.js';
//   startLight('scene.json');
//
// 不用 3D：同一张原画按 layers 切成几层（背景、桌面、花瓶和花），
// 移动鼠标、拖动或转动手机时，前面的层移动得多一点，看起来像微微转动视角。
// 文字、卡片、故事都写在 scene.json 里（结构和 3D 场景一样，按钮和样式也共用）。
// =====================================================================
import { bi, ui, escItalic, textOf, altAttr, removeStatic, sameUrl, lang, onLang, wirePrefs, langSwitchHTML, creditHTML, rightsHTML, hookHTML, introTextOpen, introTextClose, wireIntroText, imageSourceHTML, loadRegistry, sceneCard, seeInPersonHTML, cleanToggle, shortHint, track, oneMinuteHTML, oneMinute, worldMap, ROOT, markSeen, mountSubscribe } from './site.js';
import { setupGuide } from './guide.js';
import { setupShareCard, shareBtnHTML, endMainHTML } from './share.js';
import { setupPersonal, saveBtnHTML } from './personal.js';
import { setupJourney } from './journey.js';
import { setupSound } from './sound.js';
import { variantOf, VARIANTS } from './variants.js';

export async function startLight(sceneUrl) {
  removeStatic();
  const S = await fetch(sceneUrl, { cache: 'no-cache' }).then(r => r.json());
  const R = await loadRegistry().catch(() => null);
  const meta = R && R.sceneById[S.id];
  if (meta && meta.status !== 'live' && !/preview|debug/.test(location.search)) {
    document.body.insertAdjacentHTML('beforeend', `<main class="wrap page-title"><h1>${bi(meta.title)}</h1>
      <p class="lead">${ui('即将开放', 'Coming soon')}</p><a class="btn primary" href="${ROOT}">${ui('回到走进名画', 'Back to Walk into Paintings')}</a></main>`);
    wirePrefs(); return;
  }
  track('enter-scene-' + S.id);   // 访问统计：打开了这个场景
  document.body.classList.add('scene', 'light');
  document.body.dataset.variant = variantOf(S);   // 场景变体：interior / outdoor / still-life / portrait（见 variants.js）
  if (meta && R.collectionById[meta.collection]) document.body.dataset.series = R.collectionById[meta.collection].accent || '';
  buildDOM(S, R, meta);
  wirePrefs();
  run(S, R);
}

const zoomsOf = X => X.zooms || (X.zoom ? [X.zoom] : []);
const isLive = (R, id) => !id || !!(R && R.sceneById[id] && R.sceneById[id].status === 'live');

function buildDOM(S, R, meta) {
  const P = S.painting, L = S.label, E = S.ending, X = S.exclusive || {};
  const labelLine = { zh: [L.title.zh, L.artist.zh, L.date.zh, L.museum.zh].join(' · '), en: [L.title.en, L.artist.en, L.date.en, L.museum.en].join(' · ') };
  const imgLine = imageSourceHTML(L.source);
  const REC = [['artist', '画家（生卒年）', 'Artist (dates)'], ['title', '画名', 'Title'], ['fullTitle', '全名', 'Full title'], ['date', '年份', 'Date'],
    ['medium', '材质', 'Medium'], ['dimensions', '尺寸', 'Dimensions'], ['collection', '收藏地', 'Collection'], ['creditLine', '来源说明', 'Credit line']];   // 博物馆作品页只在“去现场看真迹”里出现
  const rec = S.record || {};
  const rows = REC.map(([k, zh, en]) => {
    const v = rec[k];
    const val = k === 'url' ? (v ? `<a href="${v}" target="_blank" rel="noopener">${ui('打开', 'Open')} ↗</a>` : '') : (v && (v.zh || v.en) ? bi(v, ' / ') : '');
    return val ? `<tr><th>${ui(zh, en)}</th><td>${val}</td></tr>` : '';
  }).join('');
  const recordHTML = rows ? `<table class="record">${rows}</table>` : '';
  const readingItems = ((S.reading && S.reading.items) || []).filter(it => it.url && it.title && !sameUrl(it.url, rec.url, meta && meta.artworkUrl));
  const artist = R && meta && R.artistById[meta.artist];
  const museumLinks = (E.museums || []).map(id => R && R.museumById[id]).filter(m => m && m.url)
    .map(m => `<a class="btn" href="${m.url}" target="_blank" rel="noopener">${bi(m.name, ' · ')}</a>`).join('');
  let nextHTML = '', nextScene = null;
  if (R && meta) {
    const order = (R.collectionById[meta.collection] || {}).order || [];
    const next = R.sceneById[order[order.indexOf(S.id) + 1]];
    nextScene = next || null;
    if (next) nextHTML = `<div class="section-title">${ui('下一个场景', 'Next scene')}</div><div class="next-scene">${sceneCard(R, next)}</div>`;
  }
  // 每一层：同一张原画，按 clip（原画上的 0–1 坐标，多边形）切出来
  const layersHTML = S.layers.map((l, i) => `<div class="layer" data-i="${i}" style="${l.clip ? `clip-path:polygon(${l.clip.map(([x, y]) => `${x * 100}% ${y * 100}%`).join(',')})` : ''}">
      <img src="${P.image}" alt="" draggable="false" /></div>`).join('');
  const spotsHTML = Object.entries(S.spots).map(([key, s]) => `<button class="spot" data-card="${key}" data-layer="${s.layer || 0}"${s.state ? ` data-state="${s.state}"` : ''} style="left:${s.x * 100}%;top:${s.y * 100}%" aria-label="${textOf(S.cards[key].title, lang)}"></button>`).join('');
  const isMap = X.type === 'map', isCurtain = X.type === 'curtain', isSlider = X.type === 'slider', isFlip = X.type === 'flip', isFocus = X.type === 'focus', isInsc = X.type === 'inscriptions', isAlt = X.type === 'altarpiece', isRise = X.type === 'rise', isLabels = X.type === 'labels', isDetail = X.type === 'detail';
  // 细节放大的热点（zooms：眼睛、嘴唇、珍珠……）；只有一个时也可以写成 zoom
  const ZOOMS = zoomsOf(X), ZL = X.zoomLabel || (X.zoom && X.zoom.label) || { zh: '放大看细节', en: 'Zoom in on details' };
  const zspotsHTML = ZOOMS.map((z, i) => `<button class="zspot" data-z="${i}" style="left:${z.x * 100}%;top:${z.y * 100}%">${ui(z.label.zh, z.label.en)}</button>`).join('');
  // 独家发现“帘子回来了”：示意的帘子放在背景（第 0 层）上面、人物各层下面
  // 独家发现“打开祭坛”（altarpiece）：原画（painting.image）是打开时的整组；closed.image 是合上时的样子（宽度是打开时的一半）。
  // 合上时，中间一半被两块翼板盖住（翼板正面是合上的样子）；打开时翼板向两边转开，背面露出打开后左右两边的画板。
  // missing：缺了的那一块（打开时的位置 x、y、w、h，0–1），开关打开后变成半透明
  const altHTML = isAlt ? `<div class="wing wing-l"><div class="face front" style="background-image:url('${X.closed.image}')"></div><div class="face back" style="background-image:url('${P.image}')"></div></div>
    <div class="wing wing-r"><div class="face front" style="background-image:url('${X.closed.image}')"></div><div class="face back" style="background-image:url('${P.image}')"></div></div>
    ${X.missing ? `<div id="missing" class="missing" style="left:${X.missing.x * 100}%;top:${X.missing.y * 100}%;width:${X.missing.w * 100}%;height:${X.missing.h * 100}%"></div>` : ''}` : '';
  const curtainHTML = isCurtain ? `<div id="curtain" class="curtain" style="--curtain:${X.color || '#3c5a3a'};--curtain-on:${X.opacity ?? 0.75}"></div>` : '';

  document.body.insertAdjacentHTML('beforeend', `
  <div class="grain"></div>
  ${S.petals ? petalsHTML(S.petals) : ''}
  <div id="stageWrap"><div id="stage" role="img" ${altAttr(P.alt || '')}>${layersHTML.replace('</div>', '</div>' + curtainHTML)}${altHTML}<div id="spots">${spotsHTML}</div><div id="zspots">${zspotsHTML}</div>${isInsc ? inscHTML(X) : ''}${isLabels ? `<div id="ltags" class="hidden">${X.tags.map((t, i) => `<button class="ltag${t.real ? ' real' : ''}" data-t="${i}" style="left:${t.x * 100}%;top:${t.y * 100}%">${ui(t.label.zh, t.label.en)}</button>`).join('')}</div>` : ''}</div></div>

  <div id="intro">
    <img id="introImg" src="${P.image}" ${altAttr(P.alt || '')} />
    <div id="introMissing" class="hidden">${ui(`（找不到 ${P.image}）`, `(Image not found: ${P.image})`)}</div>
    <div id="introBottom">
      <button id="enter" class="btn primary">${bi(S.enter)}</button>
      ${oneMinuteHTML()}
      ${introTextOpen()}${hookHTML(S.hook)}
      <div id="introInfo" class="panel"><div class="lbl">${bi(labelLine, ' / ')}</div><div>${imgLine}</div></div>${introTextClose()}
    </div>
  </div>
  <a id="sceneHome" href="${ROOT}">← ${ui('走进名画', 'Walk into Paintings')}</a>
  ${(isCurtain || isFlip || isRise || isLabels) && X.note ? `<div id="curtainNote" class="panel hidden">${bi(X.note, ' / ')}</div>` : ''}
  <div id="hint" class="panel">${shortHint(S.hint)}</div>

  <div id="tools" class="ui">
    <a class="btn" href="${ROOT}">← ${ui('走进名画', 'Home')}</a>
    <button class="btn" id="compareBtn">${ui('对照原画', 'Original painting')}</button>
    ${shareBtnHTML()}
    ${saveBtnHTML()}
    ${isCurtain ? `<button class="btn" id="curtainBtn">✦ ${ui(X.label.zh, X.label.en)}</button>` : ''}
    ${ZOOMS.length ? `<button class="btn" id="zoomBtn">🔍 ${ui(ZL.zh, ZL.en)}</button>`
      : VARIANTS[variantOf(S)].zoomFirst ? `<a class="btn" id="zoomBtn" href="${(S.zoom && S.zoom.image) || P.image}" target="_blank" rel="noopener">🔍 ${ui('放大看细节', 'Zoom in on details')}</a>` : ''}
    ${isMap ? `<button class="btn" id="mapBtn">✦ ${ui(X.label.zh, X.label.en)}</button>` : ''}
    ${isFlip ? `<button class="btn" id="flipBtn">✦ ${ui(X.label.zh, X.label.en)}</button>` : ''}
    ${isRise ? `<button class="btn" id="riseBtn">✦ ${ui(X.label.zh, X.label.en)}</button>` : ''}
    ${isLabels ? `<button class="btn" id="labelsBtn">✦ ${ui(X.label.zh, X.label.en)}</button>` : ''}
    ${isDetail ? `<button class="btn" id="detailBtn">✦ ${ui(X.label.zh, X.label.en)}</button>` : ''}
    ${isSlider ? `<button class="btn" id="sliderBtn">✦ ${ui(X.label.zh, X.label.en)}</button>` : ''}
    ${isFocus ? `<button class="btn" id="focusBtn">✦ ${ui(X.label.zh, X.label.en)}</button>` : ''}
    ${isAlt ? `<button class="btn" id="altBtn">✦ <span class="alt-open-l">${ui(X.label.zh, X.label.en)}</span><span class="alt-close-l">${ui(X.closeLabel.zh, X.closeLabel.en)}</span></button>` : ''}
    ${isAlt && X.missing ? `<button class="btn" id="missBtn">✦ ${ui(X.missing.label.zh, X.missing.label.en)}</button>` : ''}
    ${isInsc ? `<button class="btn" id="inscBtn">✦ ${ui(X.label.zh, X.label.en)}</button>` : ''}
  </div>
  ${isFocus ? `<div id="focusPanel" class="panel hidden">
    <input type="range" id="focusRange" min="0" max="100" value="0" aria-label="${textOf(X.label, lang)}" />
    <div class="focus-ends"><span>${ui(X.from.zh, X.from.en)}</span><span>${ui(X.to.zh, X.to.en)}</span></div>
    ${X.note ? `<p>${bi(X.note, ' / ')}</p>` : ''}
  </div>
  <svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="focusSharp"><feConvolveMatrix id="focusKernel" order="3" preserveAlpha="true" kernelMatrix="0 0 0 0 1 0 0 0 0" /></filter></svg>` : ''}
  <div id="status" class="ui">
    <div id="progress" class="panel"></div>
    <div id="leftHint" class="panel hidden"></div>
    <button class="btn hidden" id="ambBtn"></button>
    <button class="btn hidden" id="musBtn"></button>
    <div id="musInfo" class="panel hidden"></div>
    <button class="btn hidden" id="audioBtn"></button>
    <div id="guideBox" class="panel guide hidden"></div>
    <button class="btn primary hidden" id="endBtn">${ui('继续看故事', 'Continue the story')} →</button>
  </div>

  <div class="popup panel" id="compare">
    <button class="close" data-close="compare" aria-label="Close">×</button>
    <a href="${(S.zoom && S.zoom.image) || P.image}" target="_blank" rel="noopener"><img src="${P.image}" ${altAttr(P.alt || '')} /></a>
    <p>${bi(labelLine, ' / ')}<br><small>${imgLine}</small></p>
    <p><a class="btn" href="${(S.zoom && S.zoom.image) || P.image}" target="_blank" rel="noopener">${ui('看大图', 'Open full size')} ↗</a></p>
    ${recordHTML ? `<details class="rec-box"><summary>${ui('作品档案', 'Artwork record')}</summary>${recordHTML}</details>` : ''}
  </div>
  ${isMap ? `<div class="popup panel" id="where">
    <button class="close" data-close="where" aria-label="Close">×</button>
    <h3>${bi(X.title || X.label)}</h3>
    ${X.intro ? `<p class="where-intro">${bi(X.intro, ' / ')}</p>` : ''}
    ${worldMap(X)}
    ${(X.places || []).length ? `<ol class="where-list">${X.places.map(p => `<li class="${p.kind || ''}"><b>${bi(p.date, ' / ')}</b> · ${bi(p.name, ' / ')}${p.note ? ` <small>${bi(p.note, ' / ')}</small>` : ''}</li>`).join('')}</ol>`
      : `<p class="soon">${bi(X.empty || { zh: '名单核对中，即将补上。', en: 'The list is being checked and will be added soon.' }, ' / ')}</p>`}
    <p class="map-note">${bi(X.mapNote || { zh: '示意图：坐标是近似值。陆地轮廓来自 Natural Earth（公有领域）。', en: 'Schematic map: positions are approximate. Coastlines from Natural Earth (public domain).' }, ' ')}</p>
  </div>` : ''}

  ${isSlider ? sliderHTML(X, P) : ''}
  ${isDetail ? `<div class="popup panel" id="detail"><button class="close" data-close="detail" aria-label="Close">×</button>
    <h3>${bi(X.title || X.label)}</h3>
    <div class="mirror-zoom" role="img" ${altAttr(X.alt || X.label).replace('alt=', 'aria-label=')} style="background-image:url('${P.image}');aspect-ratio:${(X.crop.w * P.width) / (X.crop.h * P.height)};background-size:${100 / X.crop.w}% ${100 / X.crop.h}%;background-position:${X.crop.x / (1 - X.crop.w) * 100}% ${X.crop.y / (1 - X.crop.h) * 100}%"></div>
    ${X.note ? `<p>${bi(X.note, ' / ')}</p>` : ''}</div>` : ''}

  <div id="card" class="panel">
    <button class="close" id="cardClose" aria-label="Close">×</button>
    <h3 id="cardTitle" class="zh"></h3>
    <div class="en-title" id="cardTitleEn"></div>
    <p id="cardZh" class="zh"></p>
    <p class="en" id="cardEn"></p>
    <p id="cardLinkP" class="hidden"></p>
    <p id="cardLetterP" class="hidden"><a id="cardLetter" class="work-link" target="_blank" rel="noopener">${ui('读原信', 'Read the letter')} ↗</a></p>
  </div>
  <div id="langSwitch">${langSwitchHTML()}</div>

  <div id="gallery">
    ${E.acts.map((a, i) => `
    <section class="act" id="act${i + 1}">
      ${a.image ? `<img class="reveal" src="${a.image}" ${altAttr(a.alt || '')} />` : ''}
      ${a.caption ? `<p class="act-cap reveal"><span class="zh">${a.caption.zh}</span><span class="en">${a.caption.en}</span></p>` : ''}
      <div class="act-text reveal">
        <h3><small>${a.kicker || ''}</small>${bi(a.title)}</h3>
        <p class="zh">${a.text.zh}</p>
        <p class="en">${a.text.en.replace(/\*([^*]+)\*/g, '<i>$1</i>')}</p>
      </div>
      <button class="btn reveal next" data-next="${i + 1 < E.acts.length ? 'act' + (i + 2) : 'actEnd'}">${ui('下一段', 'Next')} ↓</button>
    </section>`).join('')}
    <section class="act final" id="actEnd">
      <h2 class="reveal"><span class="zh">${E.final.zh}</span><small class="en">${E.final.en}</small>${E.finalBy ? `<small class="final-by">${bi(E.finalBy, ' / ')}</small>` : ''}</h2>
      <p class="zoom-row">${shareBtnHTML({ link: false })}</p>
      ${recordHTML ? `<div class="section-title">${ui('作品档案', 'Artwork record')}<small class="en-sub">Artwork record</small></div>${recordHTML}` : ''}
      ${artist && artist.bio ? `<section class="artist-bio">
        <div class="section-title">${ui('关于画家', 'About the artist')}</div>
        <p><span class="zh">${artist.bio.zh}${S.bioExtra ? S.bioExtra.zh : ''}</span><span class="en">${artist.bio.en}${S.bioExtra ? ' ' + S.bioExtra.en : ''}</span></p>
        <p><a class="btn" href="${ROOT}artists/?id=${artist.id}">${ui('更多' + artist.name.zh + '的画', 'More by ' + artist.name.en)} →</a></p>
      </section>` : ''}
      <div class="section-title">${ui('去现场看真迹', 'See it in person')}<small class="en-sub">See it in person</small></div>
      <div class="links">${seeInPersonHTML(R, meta) || museumLinks}</div>
      ${nextHTML}
      ${endMainHTML(S, nextScene)}
      <div class="end-actions">
        ${[].concat(E.exit || []).filter(x => isLive(R, x.scene)).map(x => `<a class="btn primary" href="${x.href}">${ui(x.label.zh, x.label.en)} →</a>`).join('')}
        <button class="btn" id="backRoom">← ${ui('回到画里', 'Back to the painting')}</button>
        <a class="btn" href="${ROOT}">${ui('更多名画', 'More paintings')} →</a>
      </div>
      ${readingItems.length ? `<section class="reading"><div class="section-title">${ui('延伸阅读与来源', 'Further reading and sources')}</div>
        <ul>${readingItems.map(it => `<li><a href="${it.url}" target="_blank" rel="noopener">${bi(it.title, ' / ')}</a> ↗</li>`).join('')}</ul></section>` : ''}
      <div class="credit">${imgLine}<br>${creditHTML()}${rightsHTML()}</div>
    </section>
  </div>`);
}

// 花瓣慢慢飘落（petals：count 片数，color 颜色）；系统设置“减少动态效果”时不显示
function petalsHTML(o) {
  const n = o.count || 18, R = (a, b) => (a + Math.random() * (b - a)).toFixed(2);
  return `<div id="petals" aria-hidden="true" style="--petal:${o.color || '#fbf4f0'}">${Array.from({ length: n }, () =>
    `<i style="left:${R(0, 100)}%;--d:${R(9, 16)}s;--delay:-${R(0, 16)}s;--x:${R(-12, 12)}vw;--s:${R(0.6, 1.2)};--r:${R(-180, 180)}deg"></i>`).join('')}</div>`;
}

// 独家发现“对比滑块”：两张画叠在一起，拖动滑块，左边露出 before（默认是这幅画），右边露出 after
// 独家发现“读懂画框”（inscriptions）：画框上的每一处铭文是一个可以点的框（x、y、w、h：在原画上的位置 0–1）
function inscHTML(X) {
  return `<div id="insc" class="insc-wrap">${X.items.map((it, i) => `<button class="insc" data-i="${i}" style="left:${it.x * 100}%;top:${it.y * 100}%;width:${it.w * 100}%;height:${it.h * 100}%;--insc-bg:${it.bg || '#5a4632'}" aria-label="${textOf(it.label || it.text, lang)}">
    <span class="insc-cover"></span><span class="insc-text"></span></button>`).join('')}</div>`;
}
function sliderHTML(X, P) {
  const A = X.before || { image: P.image, alt: P.alt }, B = X.after;
  return `<div class="popup panel" id="slide">
    <button class="close" data-close="slide" aria-label="Close">×</button>
    <h3>${bi(X.title || X.label)}</h3>
    <div class="wipe" style="--pos:50%">
      <img src="${A.image}" ${altAttr(A.alt || '')} draggable="false" />
      <div class="wipe-b"><img src="${B.image}" ${altAttr(B.alt || '')} draggable="false" /></div>
      <div class="wipe-line"></div>
      <input type="range" min="0" max="100" value="50" aria-label="${ui('拖动对比', 'Drag to compare')}" />
    </div>
    <div class="wipe-caps"><span>← ${bi(A.caption || {}, ' / ')}</span><span>${bi(B.caption || {}, ' / ')} →</span></div>
    ${X.note ? `<p class="wipe-note">${bi(X.note, ' / ')}</p>` : ''}
  </div>`;
}

function run(S, R) {
  const $ = id => document.getElementById(id);
  const stage = $('stage'), wrap = $('stageWrap'), layers = [...stage.querySelectorAll('.layer')], spots = [...stage.querySelectorAll('.spot')];
  const A = S.painting.width / S.painting.height;

  // ---------- 原画放在画面正中（留一点边，移动时不露出空白） ----------
  function fit() {
    const W = window.innerWidth, H = window.innerHeight, m = 0.86;
    let w = W * m, h = w / A;
    if (h > H * m) { h = H * m; w = h * A; }
    Object.assign(stage.style, { width: w + 'px', height: h + 'px', left: (W - w) / 2 + 'px', top: (H - h) / 2 + 'px' });
    const ii = $('introImg'); Object.assign(ii.style, { width: w + 'px', height: h + 'px', left: (W - w) / 2 + 'px', top: (H - h) / 2 + 'px' });
  }
  fit(); window.addEventListener('resize', fit);
  const introImg = $('introImg');
  wireIntroText();   // 首屏文字可以收起
  const introFail = () => { introImg.classList.add('hidden'); $('introMissing').classList.remove('hidden'); };
  introImg.addEventListener('error', introFail, { once: true });
  if (introImg.complete && introImg.naturalWidth === 0) introFail();

  // ---------- 分层景深：目标位置（-1..1）慢慢跟上 ----------
  const MAX = S.parallax || 16;   // 最前面一层最多移动多少像素
  let tx = 0, ty = 0, cx = 0, cy = 0;
  window.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { tx = e.clientX / window.innerWidth * 2 - 1; ty = e.clientY / window.innerHeight * 2 - 1; }
  });
  let drag = null;   // 手机上：拖动画面
  wrap.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') drag = { x: e.clientX, y: e.clientY, tx, ty }; });
  wrap.addEventListener('pointermove', e => {
    if (!drag) return;
    tx = Math.max(-1, Math.min(1, drag.tx + (e.clientX - drag.x) / 120)); ty = Math.max(-1, Math.min(1, drag.ty + (e.clientY - drag.y) / 120));
  });
  const endDrag = () => { drag = null; };
  wrap.addEventListener('pointerup', endDrag); wrap.addEventListener('pointercancel', endDrag);
  let tilt0 = null;
  function onTilt(e) {   // 转动手机
    if (e.gamma == null) return;
    if (!tilt0) tilt0 = { g: e.gamma, b: e.beta };
    tx = Math.max(-1, Math.min(1, (e.gamma - tilt0.g) / 20)); ty = Math.max(-1, Math.min(1, (e.beta - tilt0.b) / 20));
  }
  function startTilt() {
    const D = window.DeviceOrientationEvent;
    if (!D) return;
    if (typeof D.requestPermission === 'function') D.requestPermission().then(r => { if (r === 'granted') window.addEventListener('deviceorientation', onTilt); }).catch(() => {});
    else window.addEventListener('deviceorientation', onTilt);
  }
  const depth = i => (S.layers[i] && S.layers[i].depth) || 0;
  const ZOOMS = zoomsOf(S.exclusive || {});   // 细节放大：画面放大到原画上的 (x, y)
  let flipT = 0, flipK = 0;   // 独家发现“镜子翻过来”：画面左右翻转（慢慢转过去）
  let riseK = 0;   // 独家发现“从包厢往下看”（rise）：画面先像从舞台正面平视那样往后倒（rotateX），再慢慢立回原画的角度（从高处往下看）
  let zoomT = 0, zoomK = 0, zoomAt = null, zx = 0.5, zy = 0.5, zs = 1;   // zx、zy、zs：现在对准的点和倍数（慢慢跟上目标）
  function frame() {
    requestAnimationFrame(frame);
    if (gallery.classList.contains('show')) return;
    cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08;
    zoomK += (zoomT - zoomK) * 0.06; flipK += (flipT - flipK) * 0.06; riseK *= 0.985;
    if (zoomAt) { zx += (zoomAt.x - zx) * 0.08; zy += (zoomAt.y - zy) * 0.08; zs += ((zoomAt.scale || 4) - zs) * 0.08; }
    let zoomCSS = '';
    if (zoomK > 0.001) {   // 把那一点移到屏幕中间，再放大（以画面中心为原点）
      const w = stage.offsetWidth, h = stage.offsetHeight, s = 1 + (zs - 1) * zoomK;
      const px = (zx - 0.5) * w, py = (zy - 0.5) * h;   // 那一点离画面中心多远
      const cxS = stage.offsetLeft + w / 2, cyS = stage.offsetTop + h / 2;
      const qx = cxS + px + (window.innerWidth / 2 - cxS - px) * zoomK, qy = cyS + py + (window.innerHeight / 2 - cyS - py) * zoomK;
      zoomCSS = `translate(${qx - cxS - s * px}px, ${qy - cyS - s * py}px) scale(${s})`;
    }
    stage.style.transform = `${zoomCSS} perspective(1400px) rotateY(${cx * 3 * (1 - zoomK)}deg) rotateX(${-cy * 2 * (1 - zoomK) + riseK * ((S.exclusive || {}).tilt || 55)}deg)${flipK > 0.001 ? ` scaleX(${1 - 2 * flipK})` : ''}`;
    layers.forEach((l, i) => { l.style.transform = `translate(${-cx * MAX * depth(i)}px, ${-cy * MAX * depth(i)}px) scale(${1 + depth(i) * 0.02})`; });
    spots.forEach(s => { const d = depth(+s.dataset.layer); s.style.transform = `translate(calc(-50% + ${-cx * MAX * d}px), calc(-50% + ${-cy * MAX * d}px))`; });
  }

  // ---------- 开场 ----------
  const hint = $('hint');
  oneMinute($('oneMin'));   // 一分钟看一幅画（可选）
  cleanToggle($('tools'));   // 隐藏按钮（录屏、截图用）
  setupShareCard(S);   // 分享链接、分享图（share.js）
  markSeen(S.id);      // “随机走进一幅”不再挑这幅（本次浏览）
  mountSubscribe();    // 结尾的订阅框（没设置邮件服务时不显示）
  setupPersonal(S);    // 收藏、看画护照盖章（personal.js）
  setupJourney(S);     // 从“艺术故事”“画中侦探”进来（journey.js）
  addEventListener('pointerdown', () => { if (document.body.classList.contains('in-room')) hint.style.opacity = 0; });   // 点任意处，操作提示就淡出
  $('enter').onclick = () => {
    track('step-inside-' + S.id);   // 访问统计：走进画里
    startTilt();
    $('intro').classList.add('fade');
    setTimeout(() => {
      $('intro').style.display = 'none'; document.body.classList.add('in-room'); hint.style.opacity = 1; setTimeout(() => hint.style.opacity = 0, 4000);
      const openCard = new URLSearchParams(location.search).get('card');   // 从别的场景链接过来：?card=japan 打开那张卡片
      if (openCard && S.cards[openCard]) showCard(openCard);
    }, 1200);
  };
  requestAnimationFrame(frame);

  // ---------- 卡片 ----------
  const card = $('card'), found = new Set(), TOTAL = Object.keys(S.cards).length, UNLOCK = S.ending.unlockAfter ?? TOTAL;
  function updateProgress() {
    $('progress').textContent = (lang === 'en' ? 'Found ' : '已发现 ') + `${found.size}/${TOTAL}`;
    const left = TOTAL - found.size, show = found.size >= UNLOCK;
    $('endBtn').classList.toggle('hidden', !show);
    $('leftHint').classList.toggle('hidden', !show || left === 0);
    $('leftHint').innerHTML = `<span class="zh">还有 ${left} 个没发现</span><span class="en"><span class="zh"> / </span>${left} left to find</span>`;
  }
  function showCard(key) {
    hint.style.opacity = 0;   // 提示不遮挡卡片
    const t = S.cards[key];
    $('cardTitle').textContent = t.title.zh; $('cardTitleEn').textContent = t.title.en;
    $('cardZh').textContent = t.text.zh; $('cardEn').innerHTML = escItalic(t.text.en);   // 英文里的 *画名* 显示成斜体
    const links = [].concat(t.links || t.link || []).filter(l => isLive(R, l.scene));   // 一张卡片可以有几个链接（links）
    $('cardLinkP').classList.toggle('hidden', !links.length);
    $('cardLinkP').innerHTML = links.map(l => `<a class="btn" href="${l.href}">${ui(l.label.zh, l.label.en)} →</a>`).join(' ');
    const letter = t.letter && t.letter.url;   // 卡片引用了书信：“读原信”链接到 vangoghletters.org
    $('cardLetterP').classList.toggle('hidden', !letter);
    if (letter) $('cardLetter').href = letter;
    card.style.display = 'block';
    found.add(key); updateProgress();
    if (found.size === 3 && !found.counted) { found.counted = true; track('found-3-' + S.id); }   // 访问统计：发现了3处
    spots.forEach(s => s.classList.toggle('seen', found.has(s.dataset.card)));
  }
  spots.forEach(s => s.onclick = e => { e.stopPropagation(); showCard(s.dataset.card); });
  $('cardClose').onclick = () => { card.style.display = 'none'; };

  // ---------- 弹窗 ----------
  const popups = { compare: $('compare') };
  if ($('where')) popups.where = $('where');
  function togglePopup(name, show) {
    for (const k in popups) if (k !== name) popups[k].style.display = 'none';
    const el = popups[name]; el.style.display = (show ?? el.style.display !== 'block') ? 'block' : 'none';
  }
  $('compareBtn').onclick = () => togglePopup('compare');
  const sound = setupSound(S, { ambBtn: $('ambBtn'), musBtn: $('musBtn'), info: $('musInfo') });   // 环境音、音乐（都默认关闭）
  setupGuide(S, { btn: $('audioBtn'), box: $('guideBox'), duck: on => sound.guide(on) });   // 语音导览（有录音才显示）
  if ($('mapBtn')) $('mapBtn').onclick = () => togglePopup('where');
  // 独家发现“放大一处细节”（detail）：弹出原画上 crop 这一块的放大（只是放大原画），配一句说明；card：打开就算发现了这张卡片
  if ($('detail')) {
    popups.detail = $('detail');
    $('detailBtn').onclick = () => { togglePopup('detail'); if (popups.detail.style.display === 'block') { track('exclusive-' + S.id); const XC = S.exclusive.card; if (XC && S.cards[XC]) { found.add(XC); updateProgress(); } } };
  }
  if ($('slide')) {   // 对比滑块：拖动中间的线，左边是这幅画，右边是另一幅
    popups.slide = $('slide');
    const wipe = $('slide').querySelector('.wipe'), range = $('slide').querySelector('input');
    range.oninput = () => wipe.style.setProperty('--pos', range.value + '%');
    $('sliderBtn').onclick = () => { togglePopup('slide'); if (popups.slide.style.display === 'block') track('exclusive-' + S.id); };
    $('slide').querySelectorAll('img').forEach(im => {   // 对比用的图还没上传时，先不显示按钮
      const hide = () => $('sliderBtn').classList.add('hidden');
      im.addEventListener('error', hide, { once: true }); if (im.complete && im.naturalWidth === 0) hide();
    });
  }
  if ($('curtainBtn')) $('curtainBtn').onclick = () => {   // 帘子回来了：慢慢浮现 / 消失
    const on = !$('curtainBtn').classList.contains('on');
    $('curtainBtn').classList.toggle('on', on); $('curtain').classList.toggle('on', on);
    if ($('curtainNote')) $('curtainNote').classList.toggle('hidden', !on);
    if (on) track('exclusive-' + S.id);
  };
  // 独家发现“移动焦点”：滑杆从维米尔的焦点（focus: "far" 的层，比如她的手）拖到前景（focus: "near" 的层）：
  // 前景慢慢变清楚（锐化），原来的焦点慢慢变模糊；拖回去就恢复原画
  if ($('focusBtn')) {
    const X = S.exclusive, panel = $('focusPanel'), kern = $('focusKernel');
    const near = layers.filter((l, i) => S.layers[i].focus === 'near'), far = layers.filter((l, i) => S.layers[i].focus === 'far');
    const setFocus = v => {
      const k = (0.9 * v).toFixed(3);
      kern.setAttribute('kernelMatrix', `0 -${k} 0 -${k} ${(1 + 4 * 0.9 * v).toFixed(3)} -${k} 0 -${k} 0`);
      near.forEach(l => { l.style.filter = v > 0.01 ? `url(#focusSharp) contrast(${1 + 0.12 * v}) saturate(${1 + 0.15 * v})` : ''; });
      far.forEach(l => { l.style.filter = v > 0.01 ? `blur(${(X.blur || 3) * v}px)` : ''; });
    };
    $('focusRange').oninput = e => setFocus(e.target.value / 100);
    $('focusBtn').onclick = () => {
      const on = panel.classList.toggle('hidden') === false;
      $('focusBtn').classList.toggle('on', on);
      if (on) { if (zoomAt) zoomTo(null); track('exclusive-' + S.id); } else { $('focusRange').value = 0; setFocus(0); }
    };
  }
  // “读懂画框”：点一处铭文，原文从左到右被一个字一个字地换成翻译（中文 / 英文跟着语言设置），同时显示那张卡片
  if ($('inscBtn')) {
    const X = S.exclusive, wrap = $('insc'), boxes = [...wrap.querySelectorAll('.insc')];
    const lineOf = it => lang === 'en' ? it.text.en : lang === 'zh' ? it.text.zh : it.text.zh + ' / ' + it.text.en;
    const size = () => boxes.forEach(b => { b.style.fontSize = Math.max(9, b.offsetHeight * 0.42) + 'px'; });
    function play(b) {
      const it = X.items[+b.dataset.i], s = [...lineOf(it)], txt = b.querySelector('.insc-text'), cover = b.querySelector('.insc-cover');
      clearInterval(b._t); b.classList.add('done');
      b.style.fontSize = Math.max(9, b.offsetHeight * 0.42) + 'px'; txt.textContent = s.join('');   // 先量一下整句：放不下就把字缩小
      if (txt.offsetWidth > b.clientWidth * 0.94) b.style.fontSize = parseFloat(b.style.fontSize) * b.clientWidth * 0.94 / txt.offsetWidth + 'px';
      txt.textContent = ''; let n = 0;
      b._t = setInterval(() => {
        n++; txt.textContent = s.slice(0, n).join(''); cover.style.width = Math.min(100, n / s.length * 100) + '%';
        if (n >= s.length) clearInterval(b._t);
      }, Math.max(35, 1400 / s.length));
      if (it.card) showCard(it.card);
    }
    function reset(b) { clearInterval(b._t); b.classList.remove('done'); b.querySelector('.insc-text').textContent = ''; b.querySelector('.insc-cover').style.width = '0'; }
    boxes.forEach(b => b.onclick = e => { e.stopPropagation(); b.classList.contains('done') ? reset(b) : play(b); });
    $('inscBtn').onclick = () => {
      const on = !wrap.classList.contains('on');
      wrap.classList.toggle('on', on); $('inscBtn').classList.toggle('on', on); size();
      if (on) { if (zoomAt) zoomTo(null); track('exclusive-' + S.id); } else boxes.forEach(reset);
    };
    addEventListener('resize', size);
    onLang(() => boxes.filter(b => b.classList.contains('done')).forEach(play));
  }
  function setFlip(on) {
    flipT = on ? 1 : 0;
    $('flipBtn').classList.toggle('on', on);
    if ($('curtainNote')) $('curtainNote').classList.toggle('hidden', !on);
    if (on) { if (zoomAt) zoomTo(null); track('exclusive-' + S.id); }
  }
  if ($('flipBtn')) $('flipBtn').onclick = () => setFlip(!flipT);
  // 独家发现“标注”（labels）：开关打开后，画面上浮现小标签（tags：原画上的位置 x、y，0–1；real 为真材料，其余是蜡），点一个标签显示它的卡片（card）。标签是示意，说明里要写
  if ($('labelsBtn')) {
    $('labelsBtn').onclick = () => {
      const on = $('ltags').classList.toggle('hidden') === false;
      $('labelsBtn').classList.toggle('on', on);
      if ($('curtainNote')) $('curtainNote').classList.toggle('hidden', !on);
      if (on) { if (zoomAt) zoomTo(null); track('exclusive-' + S.id); }
    };
    document.querySelectorAll('.ltag').forEach(b => b.onclick = e => { e.stopPropagation(); const t = S.exclusive.tags[+b.dataset.t]; if (t.card) showCard(t.card); });
  }
  // 从包厢往下看：每按一次都从“正面平视”慢慢升到原画的角度；说明一直显示到再按一次
  if ($('riseBtn')) $('riseBtn').onclick = () => {
    const on = !$('riseBtn').classList.contains('on');
    $('riseBtn').classList.toggle('on', on);
    if ($('curtainNote')) $('curtainNote').classList.toggle('hidden', !on);
    if (on) { if (zoomAt) zoomTo(null); riseK = 1; track('exclusive-' + S.id); } else riseK = 0;
  };
  // 打开 / 合上祭坛：翼板转开约 2.4 秒；合上时两边的画板先隐藏（翼板转回来时露出空白）
  let altOpen = false, altTimer = 0;
  function setAlt(on) {
    if (!$('altBtn') || on === altOpen) return;
    altOpen = on; clearTimeout(altTimer);
    stage.classList.toggle('alt-open', on); $('altBtn').classList.toggle('on', on);
    if (on) altTimer = setTimeout(() => stage.classList.remove('alt-shut'), 2400);
    else { stage.classList.add('alt-shut'); setMiss(false); if (zoomAt) zoomTo(null); }
    if (on) track('exclusive-' + S.id + '-open');
  }
  function setMiss(on) {
    if (!$('missBtn')) return;
    stage.classList.toggle('miss-on', on); $('missBtn').classList.toggle('on', on);
    if (on) { setAlt(true); if (S.exclusive.missing.card) showCard(S.exclusive.missing.card); track('exclusive-' + S.id + '-missing'); }
  }
  if ($('altBtn')) {
    stage.classList.add('alt-shut');
    $('altBtn').onclick = () => setAlt(!altOpen);
    if ($('missBtn')) $('missBtn').onclick = () => setMiss(!stage.classList.contains('miss-on'));
  }
  // 细节放大：点按钮，画上出现热点；点热点放大到那里（有卡片的显示卡片文字）；放大时再点按钮缩回去
  // 放大热点自己的说明：text（自己写的一段话），或 cards（几张卡片的文字放在一起，打开就算发现了这几张）
  function showZoomNote(z) {
    const C = (z.cards || []).map(k => S.cards[k]);
    const title = z.text ? (z.title || z.label) : { zh: C.map(c => c.title.zh).join(' · '), en: C.map(c => c.title.en).join(' · ') };
    const text = z.text || { zh: C.map(c => c.text.zh).join(''), en: C.map(c => c.text.en).join(' ') };
    $('cardTitle').textContent = title.zh; $('cardTitleEn').textContent = title.en;
    $('cardZh').textContent = text.zh; $('cardEn').innerHTML = escItalic(text.en);
    $('cardLinkP').classList.add('hidden'); $('cardLetterP').classList.add('hidden');
    card.style.display = 'block'; hint.style.opacity = 0;
    (z.cards || []).forEach(k => found.add(k)); updateProgress();
    spots.forEach(s => s.classList.toggle('seen', found.has(s.dataset.card)));
  }
  function zoomTo(z) {
    if (z && flipT) setFlip(false);   // 放大细节时先翻回来
    if (z && $('altBtn') && !altOpen && z.state !== 'closed') setAlt(true);   // 祭坛：放大里面的细节时先打开
    zoomAt = z; zoomT = z ? 1 : 0;
    if (z && zoomK < 0.01) { zx = z.x; zy = z.y; zs = z.scale || 4; }
    document.body.classList.toggle('zoomed', !!z);
    if (z && z.card) showCard(z.card); else if (z && (z.text || z.cards)) showZoomNote(z); else card.style.display = 'none';
    if (z) track('zoom-' + S.id + '-' + (z.id || ''));
  }
  if (ZOOMS.length) {
    $('zoomBtn').onclick = () => {
      if (zoomAt) { zoomTo(null); return; }
      const on = !document.body.classList.contains('zoom-pick');
      document.body.classList.toggle('zoom-pick', on); $('zoomBtn').classList.toggle('on', on);
      if (ZOOMS.length === 1 && on) zoomTo(ZOOMS[0]);
    };
    document.querySelectorAll('.zspot').forEach(b => b.onclick = e => { e.stopPropagation(); zoomTo(ZOOMS[+b.dataset.z]); });
  }
  document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => togglePopup(b.dataset.close, false));

  // ---------- 短故事 ----------
  const gallery = $('gallery');
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) e.target.classList.add('seen'); }), { root: gallery, threshold: 0.25 });
  document.querySelectorAll('.act').forEach(a => io.observe(a));
  document.querySelectorAll('.next').forEach(b => b.onclick = () => $(b.dataset.next).scrollIntoView({ behavior: 'smooth' }));
  $('endBtn').onclick = () => {
    track('ending-' + S.id);   // 访问统计：看故事结局
    card.style.display = 'none'; for (const k in popups) togglePopup(k, false);
    gallery.style.display = 'block';
    gallery.style.scrollBehavior = 'auto'; gallery.scrollTop = 0; gallery.style.scrollBehavior = '';
    requestAnimationFrame(() => gallery.classList.add('show'));
  };
  $('backRoom').onclick = () => { gallery.classList.remove('show'); setTimeout(() => { gallery.style.display = 'none'; }, 900); };
  onLang(updateProgress);
  updateProgress();
  if (location.search.includes('debug')) window.__light = { showCard, togglePopup, zoom: i => { zoomTo(i == null ? null : ZOOMS[i]); }, setView: (x, y) => { tx = x; ty = y; } };
}
