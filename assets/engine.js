// =====================================================================
// 走进名画 · 场景引擎（所有场景共用的 3D 和互动功能）
//
// 用法（场景文件夹里的 index.html）：
//   import { startScene } from '../../assets/engine.js';
//   startScene('scene.json');
//
// 场景的内容（卡片、三幕、展签、房间形状、家具位置……）都写在 scene.json 里，
// 这个文件只负责“怎么做”，不放任何某一幅画的文字。
// =====================================================================
import * as THREE from 'three';
import { bi, ui, escItalic, textOf, altAttr, removeStatic, sameUrl, lang, onLang, wirePrefs, langSwitchHTML, creditHTML, rightsHTML, hookHTML, introTextOpen, introTextClose, wireIntroText, imageSourceHTML, loadRegistry, sceneCard, seeInPersonHTML, cleanToggle, shortHint, track, oneMinuteHTML, oneMinute, ROOT, markSeen, mountSubscribe } from './site.js';
import { setupGuide } from './guide.js';
import { setupShareCard, shareBtnHTML, endMainHTML } from './share.js';
import { setupPersonal, saveBtnHTML } from './personal.js';
import { setupJourney } from './journey.js';
import { setupSound } from './sound.js';
import { variantOf, VARIANTS } from './variants.js';

export async function startScene(sceneUrl) {
  removeStatic();
  const S = await fetch(sceneUrl, { cache: 'no-cache' }).then(r => r.json());   // 每次都先确认有没有更新（不用等缓存过期）
  const R = await loadRegistry().catch(() => null);
  const meta = R && R.sceneById[S.id];
  // 还没开放的场景：先显示“即将开放”（地址后面加 ?preview 可以预览）
  if (meta && meta.status !== 'live' && !/preview|debug/.test(location.search)) {
    document.body.insertAdjacentHTML('beforeend', `<main class="wrap page-title"><h1>${bi(meta.title)}</h1>
      <p class="lead">${ui('即将开放', 'Coming soon')}</p><a class="btn primary" href="${ROOT}">${ui('回到走进名画', 'Back to Walk into Paintings')}</a></main>`);
    wirePrefs(); return;
  }
  track('enter-scene-' + S.id);   // 访问统计：打开了这个场景
  document.body.classList.add('scene');
  document.body.dataset.variant = variantOf(S);   // 场景变体：interior / outdoor / still-life / portrait（见 variants.js）
  if (meta && R.collectionById[meta.collection]) document.body.dataset.series = R.collectionById[meta.collection].accent || '';
  buildDOM(S, R, meta);
  wirePrefs();
  run(S, R, meta);
}

// ---------------------------------------------------------------------
// 1. 页面上的界面（按钮、卡片、三幕……）
// ---------------------------------------------------------------------
function buildDOM(S, R, meta) {
  const P = S.painting, L = S.label, E = S.ending;
  const TW = twinOf(S);   // 对比滑块（可以和另一个独家发现同时有）
  const labelLine = { zh: [L.title.zh, L.artist.zh, L.date.zh, L.museum.zh].join(' · '), en: [L.title.en, L.artist.en, L.date.en, L.museum.en].join(' · ') };
  const imgLine = imageSourceHTML(L.source);   // 图片：… / Image: …
  // 个别图片有自己的来源说明（比如奥赛的照片），页面底部也一起列出
  const extraCredits = [...new Map([...E.acts, ...E.versions].filter(x => x.credit).map(x => [x.credit.zh, bi(x.credit, ' / ')])).values()];
  const missing = file => ui(`（找不到 ${file}）`, `(Image not found: ${file})`);

  // 作品档案表：画家（生卒年）、画名、年份、材质、尺寸、收藏地、来源说明
  const REC = [['artist', '画家（生卒年）', 'Artist (dates)'], ['title', '画名', 'Title'], ['fullTitle', '全名', 'Full title'], ['date', '年份', 'Date'],
    ['medium', '材质', 'Medium'], ['dimensions', '尺寸', 'Dimensions'], ['collection', '收藏地', 'Collection'], ['creditLine', '来源说明', 'Credit line']];
  // 博物馆作品页只在“去现场看真迹”里出现一次：作品档案里不再列，延伸阅读里同一个链接也去掉
  // 全部格子都空着时先不显示（等 Tia 提供数据）
  const hasRecord = S.record && REC.some(([k]) => k === 'url' ? S.record.url : S.record[k] && (S.record[k].zh || S.record[k].en));
  // 只显示已经有内容的行（空着的格子不显示）
  const recordHTML = () => !hasRecord ? '' : `<table class="record">${REC.map(([k, zh, en]) => {
    const v = S.record[k];
    const val = k === 'url' ? (v ? `<a href="${v}" target="_blank" rel="noopener">${ui('打开', 'Open')} ↗</a>` : '')
      : (v && (v.zh || v.en) ? bi(v, ' / ') : '');
    return val ? `<tr><th>${ui(zh, en)}</th><td>${val}</td></tr>` : '';
  }).join('')}</table>`;

  // 延伸阅读与来源（页面最底部）
  const readingItems = ((S.reading && S.reading.items) || []).filter(it => it.url && it.title && (it.title.zh || it.title.en) && !sameUrl(it.url, (S.record || {}).url, meta && meta.artworkUrl));
  const readingHTML = !readingItems.length ? '' : `<section class="reading">
      <div class="section-title">${ui('延伸阅读与来源', 'Further reading and sources')}</div>
      <ul>${readingItems.map(it => `<li><a href="${it.url}" target="_blank" rel="noopener">${bi(it.title, ' / ')}</a> ↗</li>`).join('')}</ul>
    </section>`;

  const isLive = id => !id || !!(R && R.sceneById[id] && R.sceneById[id].status === 'live');
  // 站内链接按钮（比如“去看《夜晚露天咖啡座》”），目标场景开放后才显示
  const moreHTML = m => m && isLive(m.scene) ? `<p><a class="btn" href="${m.href}">${ui(m.label.zh, m.label.en)} →</a></p>` : '';
  const actHTML = (a, i) => `
    <section class="act" id="act${i + 1}">
      ${a.image ? `<img class="reveal" src="${a.image}" ${altAttr(a.alt || '')} />`
        : a.link ? `<a class="btn reveal" href="${a.link.href}" target="_blank" rel="noopener">${ui(a.link.label.zh, a.link.label.en)} ↗</a>` : ''}
      <p class="act-cap reveal">${a.caption ? `<span class="zh">${a.caption.zh}</span><span class="en">${a.caption.en}</span>` : ''}${a.credit ? `<small class="img-credit">${bi(a.credit, ' / ')}</small>` : ''}</p>
      <div class="act-text reveal">
        <h3><small>${a.kicker || ''}</small>${bi(a.title)}</h3>
        <p class="zh">${a.text.zh}</p>
        <p class="en">${a.text.en.replace(/\*([^*]+)\*/g, '<i>$1</i>')}</p>
        ${moreHTML(a.more)}
      </div>
      <button class="btn reveal next" data-next="${i + 1 < E.acts.length ? 'act' + (i + 2) : 'actEnd'}">${ui('下一幕', 'Next')} ↓</button>
    </section>`;
  // 关于画家：登记表里的画家简介（每个场景都一样），链接到画家页
  const artist = R && meta && R.artistById[meta.artist];
  const artistHTML = artist && artist.bio ? `<section class="artist-bio">
      <div class="section-title">${ui('关于画家', 'About the artist')}</div>
      <p><span class="zh">${artist.bio.zh}</span><span class="en">${artist.bio.en}</span></p>
      <p><a class="btn" href="${ROOT}artists/?id=${artist.id}">${ui('更多' + artist.name.zh + '的画', 'More by ' + artist.name.en)} →</a></p>
    </section>` : '';
  const museumLinks = (E.museums || []).map(id => R && R.museumById[id]).filter(m => m && m.url)
    .map(m => `<a class="btn" href="${m.url}" target="_blank" rel="noopener">${bi(m.name, ' · ')}</a>`).join('');

  // 下一个场景：同一系列里的下一幅（还没做的显示“即将开放”）
  let nextHTML = '', nextScene = null;
  if (R && meta) {
    const col = R.collectionById[meta.collection];
    const order = col ? col.order : [];
    const nextId = order[order.indexOf(S.id) + 1];
    const next = nextId && R.sceneById[nextId];
    nextScene = next || null;
    if (next) nextHTML = `<div class="section-title">${ui('下一个场景', 'Next scene')}</div><div class="next-scene">${sceneCard(R, next)}</div>`;
  }

  document.body.insertAdjacentHTML('beforeend', `
  <div class="grain"></div>
  <img id="vpOverlay" src="${P.image}" ${altAttr(P.alt || '')} />

  <div id="intro">
    <img id="introImg" src="${P.image}" ${altAttr(P.alt || '')} />
    <div id="introMissing" class="hidden">${missing(P.image)}</div>
    <div id="introBottom">
      <button id="enter" class="btn primary"><span class="zh">${S.enter.zh}</span><span class="en">${S.enter.en}</span></button>
      <div id="loadState" aria-live="polite"><span class="load-bar"><i></i></span><span class="load-txt">${ui('正在准备画里的空间…', 'Preparing the space inside the painting…')} <b>0%</b></span></div>
      ${oneMinuteHTML()}
      ${introTextOpen()}${hookHTML(S.hook)}
      <div id="introInfo" class="panel"><div class="lbl">${bi(labelLine, ' / ')}</div><div>${imgLine}</div></div>${introTextClose()}
      ${S.contentNote ? `<div id="contentNote"><span class="zh">${S.contentNote.zh}</span><span class="en">${S.contentNote.en}</span></div>` : ''}
    </div>
  </div>
  <a id="sceneHome" href="${ROOT}">← ${ui('走进名画', 'Walk into Paintings')}</a>

  <div id="hint" class="panel">${shortHint(S.hint)}</div>

  <div id="vpPanel" class="panel">
    <div class="vp-head"><b>${ui('原画叠加', 'Painting overlay')}</b><span class="vp-text">${ui(S.viewpoint.text.zh, S.viewpoint.text.en)}</span><span id="vpVal">0%</span>
      <button class="vp-close" id="vpClose" aria-label="Close">×</button></div>
    <input id="vpSlider" type="range" min="0" max="100" value="0" aria-label="overlay" />
  </div>

  <div id="tools" class="ui">
    <a class="btn" href="${ROOT}">← ${ui('走进名画', 'Home')}</a>
    <button class="btn" id="compareBtn">${ui('对照原画', 'Original painting')}</button>
    <button class="btn" id="vpBtn">${ui('原画叠加', 'Painting overlay')}</button>
    <button class="btn" id="shotBtn">📷 ${ui('拍一张', 'Snapshot')}</button>
    ${shareBtnHTML()}
    ${saveBtnHTML()}
    <div class="seg${S.projection === false ? ' hidden' : ''}" id="modeSwitch">
      <button data-mode="paint" class="on">${ui('原画质感', 'Painted')}</button>
      <button data-mode="flat">${ui('简笔画', 'Simple view')}</button>
    </div>
    ${S.exclusive && S.exclusive.type === 'pair' ? `<button class="btn" id="pairBtn">✦ ${ui(S.exclusive.label.zh, S.exclusive.label.en)}</button>` : ''}
    ${TW ? `<button class="btn" id="twinBtn">✦ ${ui(TW.label.zh, TW.label.en)}</button>` : ''}
    ${S.exclusive && S.exclusive.type === 'wind' ? `<button class="btn" id="windBtn">🌬 ${ui(S.exclusive.label.zh, S.exclusive.label.en)}</button>` : ''}
    ${S.exclusive && S.exclusive.type === 'toggles' ? S.exclusive.toggles.map((t, i) => `<button class="btn" data-toggle="${i}">✦ ${ui(t.label.zh, t.label.en)}</button>`).join('') : ''}
    ${S.exclusive && S.exclusive.type === 'gallery' ? `<button class="btn" id="galleryBtn">✦ <span class="g-in">${ui(S.exclusive.label.zh, S.exclusive.label.en)}</span><span class="g-out">${ui(S.exclusive.backLabel.zh, S.exclusive.backLabel.en)}</span></button>` : ''}
    ${S.exclusive && S.exclusive.type === 'series' ? `<button class="btn" id="seriesBtn">✦ ${ui(S.exclusive.label.zh, S.exclusive.label.en)}</button>` : ''}
    ${S.exclusive && S.exclusive.type === 'names' ? `<button class="btn" id="namesBtn">✦ ${ui(S.exclusive.label.zh, S.exclusive.label.en)}</button>` : ''}
    ${S.exclusive && S.exclusive.type === 'light' ? `<button class="btn" id="lightBtn">✦ ${ui(S.exclusive.label.zh, S.exclusive.label.en)}</button>` : ''}
    ${S.exclusive && S.exclusive.type === 'mirror' ? `<button class="btn" id="mirrorBtn">✦ ${ui(S.exclusive.label.zh, S.exclusive.label.en)}</button>` : ''}
    ${S.exclusive && S.exclusive.type === 'distance' ? `<button class="btn" id="distBtn">✦ ${ui(S.exclusive.label.zh, S.exclusive.label.en)}</button>` : ''}
    ${S.exclusive && S.exclusive.type === 'loupe' ? `<button class="btn" id="loupeBtn">🔍 ${ui(S.exclusive.label.zh, S.exclusive.label.en)}</button>` : ''}
    ${S.exclusive && S.exclusive.type === 'walkTo' ? `<button class="btn" id="walkToBtn">✦ ${ui(S.exclusive.label.zh, S.exclusive.label.en)}</button>` : ''}
    ${S.exclusive && S.exclusive.type === 'sit' ? `<button class="btn" id="sitBtn">✦ ${ui(S.exclusive.label.zh, S.exclusive.label.en)}</button>` : ''}
    ${S.exclusive && S.exclusive.type === 'titles' ? `<button class="btn" id="titlesBtn">✦ ${ui(S.exclusive.label.zh, S.exclusive.label.en)}</button>` : ''}
    ${S.exclusive && S.exclusive.type === 'count' ? `<button class="btn" id="countBtn">✦ ${ui(S.exclusive.label.zh, S.exclusive.label.en)}</button>` : ''}
    ${S.exclusive && S.exclusive.type === 'reveal' ? `<button class="btn" id="revealBtn">✦ ${ui(S.exclusive.label.zh, S.exclusive.label.en)}</button>` : ''}
    ${S.exclusive && (S.exclusive.type === 'grayscale' || S.exclusive.type === 'colorPicker') ? `<button class="btn" id="exBtn">✦ ${ui(S.exclusive.label.zh, S.exclusive.label.en)}</button>` : ''}
    ${S.exclusive && S.exclusive.type === 'ceilingLight' ? `<button class="btn" id="ceilBtn">✦ ${ui(S.exclusive.label.zh, S.exclusive.label.en)}</button><div class="seg hidden" id="ceilSwitch"><button data-ceil="0">${ui(S.exclusive.then.zh, S.exclusive.then.en)}</button><button data-ceil="1" class="on">${ui(S.exclusive.now.zh, S.exclusive.now.en)}</button></div>` : ''}
    ${S.exclusive && S.exclusive.type === 'reveal' && S.exclusive.today ? `<div class="seg hidden" id="todaySwitch"><button data-today="0" class="on">${ui(S.exclusive.today.then.zh, S.exclusive.today.then.en)}</button><button data-today="1">${ui(S.exclusive.today.now.zh, S.exclusive.today.now.en)}</button></div>` : ''}
    ${S.exclusive && S.exclusive.options ? `<div class="seg" id="wallSwitch">${S.exclusive.options.map((o, i) =>
      `<button data-opt="${i}" class="${i === 0 ? 'on' : ''}">${ui(o.label.zh, o.label.en)}</button>`).join('')}</div>` : ''}
  </div>

  ${S.exclusive && S.exclusive.type === 'loupe' ? `<div class="popup panel" id="loupe">
    <button class="close" data-close="loupe" aria-label="Close">×</button>
    <h3>${bi(S.exclusive.title || S.exclusive.label)}</h3>
    <div class="loupe-pic"><img src="${S.painting.image}" ${altAttr(S.painting.alt || '')} draggable="false" /><div class="loupe-lens"></div></div>
    ${S.exclusive.alt ? `<p style="margin:10px 0 0"><button class="btn" id="loupeAlt">✦ ${ui(S.exclusive.alt.label.zh, S.exclusive.alt.label.en)}</button></p>` : ''}
    ${S.exclusive.note || S.exclusive.card ? `<p class="loupe-note" id="loupeNote">${bi(S.exclusive.note || S.cards[S.exclusive.card].text, ' / ')}</p>` : ''}
  </div>` : ''}
  ${S.exclusive && S.exclusive.type === 'titles' ? `<div id="titlesPanel" class="panel hidden"><div id="titlesNow"></div><div class="titles-note">${bi(S.exclusive.note, ' / ')}</div></div>` : ''}
  ${S.exclusive && S.exclusive.type === 'count' ? `<div id="countPanel" class="panel hidden"><div id="countN"></div><div id="countZoom"></div><div id="countDone" class="hidden">${bi(S.exclusive.done, ' / ')}</div></div>` : ''}
  ${S.exclusive && S.exclusive.type === 'sit' ? `<div id="sitNote" class="panel">${bi(S.exclusive.note, ' / ')}</div>` : ''}
  ${S.exclusive && S.exclusive.type === 'ceilingLight' && S.exclusive.note ? `<div id="revealNote" class="panel">${bi(S.exclusive.note, ' / ')}</div>` : ''}
  ${S.exclusive && S.exclusive.type === 'reveal' && S.exclusive.note ? `<div id="revealNote" class="panel">${bi(S.exclusive.note, ' / ')}</div>` : ''}
  <div id="status" class="ui">
    <div id="progress" class="panel"></div>
    <button class="btn hidden" id="ambBtn"></button>
    <button class="btn hidden" id="musBtn"></button>
    <div id="musInfo" class="panel hidden"></div>
    <div id="leftHint" class="panel hidden"></div>
    <button class="btn hidden" id="audioBtn"></button>
    <div id="guideBox" class="panel guide hidden"></div>
    <button class="btn primary hidden" id="endBtn">${ui('继续看故事', 'Continue the story')} →</button>
  </div>

  <div class="popup panel" id="compare">
    <button class="close" data-close="compare" aria-label="Close">×</button>
    <img src="${P.image}" ${altAttr(P.alt || '')} data-zoom="${(S.zoom && S.zoom.image) || P.image}" class="zoomable" />
    <p>${bi(labelLine, ' / ')}<br><small>${imgLine}</small></p>
    <p><button class="btn" data-zoom="${(S.zoom && S.zoom.image) || P.image}">${ui('放大看细节', 'Zoom in on details')}</button></p>
    ${hasRecord ? `<details class="rec-box"><summary>${ui('作品档案', 'Artwork record')}</summary>${recordHTML()}</details>` : ''}
  </div>
  ${TW ? `<div class="popup panel" id="twin">
    <button class="close" data-close="twin" aria-label="Close">×</button>
    <h3>${bi(TW.label)}</h3>
    ${TW.versions ? `<div class="cmp-pick"><select id="twinPickA" aria-label="A">${TW.versions.map((v, i) => `<option value="${i}">${textOf(v.short || v.caption, lang)}</option>`).join('')}</select><span>↔</span><select id="twinPickB" aria-label="B">${TW.versions.map((v, i) => `<option value="${i}" ${i === 1 ? 'selected' : ''}>${textOf(v.short || v.caption, lang)}</option>`).join('')}</select></div>` : ''}
    <div class="twin-cmp" id="twinCmp"${TW.aspect ? ` style="aspect-ratio:${TW.aspect};${TW.aspect < 1 ? `width:min(100%, calc(62vh * ${TW.aspect}));margin:0 auto;` : ''}"` : ''}>
      <img id="twinA" src="${TW.left.image}" ${altAttr(TW.left.caption)} />
      <img id="twinB" src="${TW.right.image}" ${altAttr(TW.right.caption)} />
      <div class="twin-line" id="twinLine"></div>
    </div>
    <p class="twin-caps"><span id="twinCapA">← ${bi(TW.left.caption, ' / ')}</span><span id="twinCapB">${bi(TW.right.caption, ' / ')} →</span></p>
    ${TW.note ? `<p>${bi(TW.note, ' / ')}</p>` : ''}
    ${TW.right.link && isLive(TW.right.link.scene) ? `<p><a class="btn" href="${TW.right.link.href}">${ui(TW.right.link.label.zh, TW.right.link.label.en)} →</a></p>` : ''}
    <p><small>${ui('左右拖动对比', 'Drag left and right to compare')}${[TW.left.credit, TW.right.credit].filter(Boolean).map(c => ' · ' + bi(c, ' / ')).join('')}</small></p>
  </div>` : ''}
  ${S.exclusive && S.exclusive.type === 'pair' ? `<div class="popup panel" id="pair">
    <button class="close" data-close="pair" aria-label="Close">×</button>
    <h3>${bi(S.exclusive.label)}</h3>
    <div class="seg pair-modes">${S.exclusive.modes.map(m => `<button data-pair="${m.id}">${ui(m.label.zh, m.label.en)}</button>`).join('')}</div>
    <div class="pair-imgs">${[S.exclusive.left, S.exclusive.right].map(x => `<figure data-mode="${x.mode}">
      <img src="${x.image}" ${altAttr(x.caption)} /><figcaption>${bi(x.caption, ' / ')}</figcaption></figure>`).join('')}</div>
    ${S.exclusive.note ? `<p>${bi(S.exclusive.note, ' / ')}</p>` : ''}
    ${S.exclusive.credit ? `<p><small>${bi(S.exclusive.credit, ' / ')}</small></p>` : ''}
  </div>` : ''}
  ${S.exclusive && ['wallFade', 'fadeObject', 'wind', 'dawn'].includes(S.exclusive.type) && S.exclusive.note ? `<div id="revealNote" class="panel">${bi(S.exclusive.note, ' / ')}</div>` : ''}
  ${S.exclusive && S.exclusive.type === 'grayscale' && S.exclusive.note ? `<div id="revealNote" class="panel">${bi(S.exclusive.note, ' / ')}</div>` : ''}
  ${S.exclusive && S.exclusive.type === 'colorPicker' ? (X => `<div class="popup panel" id="picker">
    <button class="close" data-close="picker" aria-label="Close">×</button>
    <h3>${bi(X.label)}</h3>
    <div class="pick-wrap"><img id="pickImg" src="${X.image || P.image}" ${altAttr(P.alt || '')} draggable="false" /><div id="pickDots"></div></div>
    <p class="pick-hint">${ui('点一下画上的地方，取出那里的颜色', 'Tap the painting to pick a colour')}</p>
    <div id="pickSwatches" class="pick-swatches"></div>
    <p id="pickFound" class="pick-found"></p>
    ${X.note ? `<p class="pick-note">${bi(X.note, ' / ')}</p>` : ''}
  </div>`)(S.exclusive) : ''}
  ${S.exclusive && S.exclusive.type === 'mirror' ? (M => `<div class="popup panel" id="mirror">
    <button class="close" data-close="mirror" aria-label="Close">×</button>
    <h3>${bi(M.label)}</h3>
    <div class="mirror-zoom" role="img" ${altAttr(M.alt || M.label).replace('alt=', 'aria-label=')} style="background-image:url('${S.painting.image}');aspect-ratio:${(M.crop.w * S.painting.width) / (M.crop.h * S.painting.height)};background-size:${100 / M.crop.w}% ${100 / M.crop.h}%;background-position:${M.crop.x / (1 - M.crop.w) * 100}% ${M.crop.y / (1 - M.crop.h) * 100}%"></div>
    ${M.caption ? `<p><small>${bi(M.caption, ' / ')}</small></p>` : ''}
    <p>${bi(M.text, ' / ')}</p>
  </div>`)(S.exclusive) : ''}
  ${S.exclusive && S.exclusive.type === 'distance' ? (D => `<div class="popup panel" id="distance">
    <button class="close" data-close="distance" aria-label="Close">×</button>
    <h3>${bi(D.label)}</h3>
    <div class="dist-frame" style="aspect-ratio:${S.painting.width / S.painting.height}"><img src="${S.painting.image}" ${altAttr(S.painting.alt || '')} draggable="false" /></div>
    <input type="range" id="distRange" min="0" max="1000" value="0" aria-label="${textOf(D.label, lang)}" />
    <div class="series-ends"><span>${ui(D.far.zh, D.far.en)}</span><span>${ui(D.near.zh, D.near.en)}</span></div>
    <p class="dist-note">${bi(D.note, ' / ')}</p>
  </div>`)(S.exclusive) : ''}
  ${S.exclusive && S.exclusive.type === 'toggles' ? S.exclusive.toggles.map((t, i) => t.crop ? `<div class="popup panel" id="togZoom${i}">
    <button class="close" data-close="togZoom${i}" aria-label="Close">×</button>
    <h3>${bi(t.label)}</h3>
    <div class="mirror-zoom" role="img" ${altAttr(t.alt || t.label).replace('alt=', 'aria-label=')} style="background-image:url('${S.painting.image}');aspect-ratio:${(t.crop.w * S.painting.width) / (t.crop.h * S.painting.height)};background-size:${100 / t.crop.w}% ${100 / t.crop.h}%;background-position:${t.crop.x / (1 - t.crop.w) * 100}% ${t.crop.y / (1 - t.crop.h) * 100}%"></div>
    ${t.caption ? `<p><small>${bi(t.caption, ' / ')}</small></p>` : ''}
    <p>${bi(t.text, ' / ')}</p>
  </div>` : '').join('') : ''}
  ${S.exclusive && S.exclusive.type === 'toggles' ? S.exclusive.toggles.filter(t => t.note).map(t => `<div class="panel toggle-note hidden" data-toggle-note="${S.exclusive.toggles.indexOf(t)}">${bi(t.note, ' / ')}</div>`).join('') : ''}
  ${S.exclusive && S.exclusive.type === 'gallery' ? `<div id="galleryNow" class="panel gallery-now hidden"><img alt="" /><p class="g-cap"></p></div><div id="galleryNote" class="panel toggle-note hidden">${bi(S.exclusive.note, ' / ')}</div>` : ''}
  ${S.exclusive && S.exclusive.type === 'series' ? `<div id="seriesPanel" class="panel series-panel hidden">
    <input type="range" id="seriesRange" min="0" max="${(S.exclusive.items.length - 1) * 100}" value="${(S.exclusive.start || 0) * 100}" aria-label="${textOf(S.exclusive.label, lang)}" />
    ${S.exclusive.from ? `<div class="series-ends"><span>${ui(S.exclusive.from.zh, S.exclusive.from.en)}</span><span>${ui(S.exclusive.to.zh, S.exclusive.to.en)}</span></div>` : ''}
    <p id="seriesCap" class="series-cap"></p>
    <p class="series-note">${bi(S.exclusive.note, ' / ')}</p></div>` : ''}
  ${S.exclusive && S.exclusive.type === 'names' ? `<div id="namesNote" class="panel toggle-note hidden">${bi(S.exclusive.note, ' / ')}</div><div id="nameTags" class="name-tags hidden">${S.exclusive.people.map((pp, i) => `<button class="name-tag" data-name="${i}">${ui(pp.name.zh, pp.name.en)}</button>`).join('')}</div>` : ''}
  ${S.exclusive && S.exclusive.type === 'light' ? `<div id="lightPanel" class="panel hidden">
    <input type="range" id="lightRange" min="0" max="1000" value="${Math.round((S.exclusive.start ?? 0.5) * 1000)}" aria-label="${textOf(S.exclusive.label, lang)}" />
    <div class="light-labels">${S.exclusive.stops.map(st => `<span>${ui(st.label.zh, st.label.en)}</span>`).join('')}</div>
    ${S.exclusive.note ? `<p>${bi(S.exclusive.note, ' / ')}</p>` : ''}
  </div>` : ''}
  <div class="popup panel" id="shot">
    <button class="close" data-close="shot" aria-label="Close">×</button>
    <img id="shotImg" ${altAttr({ zh: '你拍下的画面', en: 'Your snapshot' })} />
    <p><a id="shotSave" download="${S.id}.png">${ui('保存图片', 'Save image')}</a><br>${ui('手机上也可以长按图片保存', 'On phones, long-press the image to save')}</p>
  </div>
  <div id="flash"></div>
  <div id="toast" class="panel" role="status"></div>

  <div id="card" class="panel">
    <button class="close" id="cardClose" aria-label="Close">×</button>
    <h3 id="cardTitle" class="zh"></h3>
    <div class="en-title" id="cardTitleEn"></div>
    <p id="cardZh" class="zh"></p>
    <p class="en" id="cardEn"></p>
    <p id="cardLinkP" class="hidden"><a id="cardLink" class="btn"></a></p>
    <p id="cardLetterP" class="hidden"><a id="cardLetter" class="work-link" target="_blank" rel="noopener">${ui('读原信', 'Read the letter')} ↗</a></p>
  </div>

  <div id="zoom" class="hidden" role="dialog" aria-label="Zoom">
    <div id="zoomStage"><img id="zoomImg" ${altAttr(P.alt || '')} draggable="false" /></div>
    <button class="close" id="zoomClose" aria-label="Close">×</button>
    <div id="zoomBar" class="panel">
      <button id="zoomOut" aria-label="Zoom out">−</button><button id="zoomReset">${ui('还原', 'Reset')}</button><button id="zoomIn" aria-label="Zoom in">+</button>
    </div>
    <div id="zoomHint" class="panel">${ui('双指或滚轮放大，拖动查看细节', 'Pinch or scroll to zoom, drag to explore')}</div>
  </div>

  <div id="joy"><div id="knob"></div></div>
  <div id="langSwitch">${langSwitchHTML()}</div>

  <div id="gallery">
    ${E.acts.map(actHTML).join('')}
    <section class="act final" id="actEnd">
      <h2 class="reveal"><span class="zh">${E.final.zh}</span><small class="en">${E.final.en}</small>${E.finalBy ? `<small class="final-by">${bi(E.finalBy, ' / ')}</small>` : ''}</h2>
      <div class="versions" id="versions"></div>
      ${E.versions.filter(v => v.image).length > 1 ? `<div class="section-title">${ui('找不同', 'Spot the difference')}<small class="en">Compare two versions — drag left and right</small></div>
      <div class="cmp-pick"><select id="cmpA" aria-label="A"></select><span>↔</span><select id="cmpB" aria-label="B"></select></div>
      <div id="cmp">
        <img id="cmpImgA" ${altAttr({ zh: '版本 A', en: 'Version A' })} onerror="this.style.visibility='hidden'" onload="this.style.visibility='visible'" />
        <img id="cmpImgB" ${altAttr({ zh: '版本 B', en: 'Version B' })} onerror="this.style.visibility='hidden'" onload="this.style.visibility='visible'" />
        <div id="cmpLine"></div>
        <span class="cmp-tag" id="cmpTagA" style="left:8px"></span>
        <span class="cmp-tag" id="cmpTagB" style="right:8px"></span>
      </div>` : ''}
      ${hasRecord ? `<div class="section-title">${ui('作品档案', 'Artwork record')}<small class="en-sub">Artwork record</small></div>${recordHTML()}` : ''}
      <p class="zoom-row"><button class="btn" data-zoom="${(S.zoom && S.zoom.image) || P.image}">${ui('放大看细节', 'Zoom in on details')}</button> ${shareBtnHTML({ link: false })}</p>
      ${artistHTML}
      <div class="section-title">${ui('去现场看真迹', 'See it in person')}<small class="en-sub">See it in person</small></div>
      <div class="links">${seeInPersonHTML(R, meta) || museumLinks}</div>
      ${nextHTML}
      ${endMainHTML(S, nextScene)}
      <div class="end-actions">
        ${[].concat(E.exit || []).filter(x => isLive(x.scene)).map(x => `<a class="btn primary" href="${x.href}">${ui(x.label.zh, x.label.en)} →</a>`).join('')}
        <button class="btn" id="backRoom">← ${ui('回到房间', 'Back to the room')}</button>
        <a class="btn" href="${ROOT}">${ui('更多名画', 'More paintings')} →</a>
      </div>
      ${readingHTML}
      <div class="credit">${[imgLine, ...extraCredits].join('<br>')}<br>${creditHTML()}${rightsHTML()}</div>
    </section>
  </div>`);
}

// ---------------------------------------------------------------------
// 2. 3D 场景和所有互动
// ---------------------------------------------------------------------
// 对比滑块（compare）：versions 里任选两个版本对比（比如最终版、早期版本、版画）；只有一个版本时不显示
function twinOf(S) {
  const T = S.compare || (S.exclusive && S.exclusive.type === 'compare' ? S.exclusive : null);
  return T && T.versions ? (T.versions.length > 1 ? { ...T, left: T.versions[0], right: T.versions[1] } : null) : T;
}
function run(S, R, meta) {
  const TW = twinOf(S);
  const $ = id => document.getElementById(id);
  const C = S.colors;
  const col = v => (C[v] || v);   // "basin" 这类名字 → scene.json 里的颜色

  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  // 3D 场景加载进度：图片（贴图）都加载完之前，开场页的按钮下面显示进度条；加载完就消失
  { const ls = document.getElementById('loadState'), bar = ls && ls.querySelector('i'), pc = ls && ls.querySelector('b');
    const M = THREE.DefaultLoadingManager;
    M.onProgress = (u, done, total) => { if (!ls) return; const k = total ? Math.round(done / total * 100) : 0; bar.style.width = k + '%'; pc.textContent = k + '%'; };
    M.onLoad = () => { if (ls) ls.classList.add('done'); };
    setTimeout(() => { if (ls) ls.classList.add('done'); }, 30000); }   // 万一有图片加载失败，30 秒后也收起
  if (isTouch) document.body.classList.add('touch');

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isTouch ? 1.5 : 2));   // 手机上稍微降低清晰度，保证流畅
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.body.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.line);
  const OUT = S.room.kind === 'outdoor';   // 户外场景（广场、街道）：没有墙和天花板，有天空
  const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.05, OUT ? 400 : (S.room.far || 50));

  // ---------- 房间形状 ----------
  const RM = S.room, VIEW = { ...S.viewpoint, aspect: S.painting.width / S.painting.height };
  const H = RM.height, FRONT = RM.front, L = RM.left;
  const P2 = (a, d) => ({ x: (a || d)[0], z: (a || d)[1] });
  const BL = P2(RM.backLeft, [-1, -2]), BR = P2(RM.backRight, [1, -2]), RF = P2(RM.rightFront, [1, 1]);
  const backZ  = x => BL.z + (x - BL.x) / (BR.x - BL.x) * (BR.z - BL.z);
  const rightX = z => BR.x + (z - BR.z) / (RF.z - BR.z) * (RF.x - BR.x);
  const BACK_ROT  = -Math.atan2(BR.z - BL.z, BR.x - BL.x);
  const RIGHT_ROT = -Math.atan2(RF.z - BR.z, RF.x - BR.x);

  // ---------- 简化色块模式：程序生成的笔触纹理（几张小图，所有物体共用） ----------
  const TEX_SIZE = 256;
  const rnd = (a, b) => a + Math.random() * (b - a);
  function strokeCanvas(draw) {
    const cv = document.createElement('canvas'); cv.width = cv.height = TEX_SIZE;
    const g = cv.getContext('2d'); g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, TEX_SIZE, TEX_SIZE); g.lineCap = 'round';
    draw(g, TEX_SIZE);
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  function dab(g, x, y, angle, len, width, shade, alpha) {   // 一笔（画三遍、稍微错开，像一刷子里的几根毛）
    g.strokeStyle = `rgb(${shade[0]},${shade[1]},${shade[2]})`; g.globalAlpha = alpha; g.lineWidth = width;
    for (let k = -1; k <= 1; k++) {
      const ox = Math.sin(angle) * k * width * 0.35, oy = -Math.cos(angle) * k * width * 0.35;
      g.beginPath(); g.moveTo(x + ox, y + oy);
      g.quadraticCurveTo(x + ox + Math.cos(angle) * len * 0.5 + (Math.random() - 0.5) * 6, y + oy + Math.sin(angle) * len * 0.5 + (Math.random() - 0.5) * 6,
        x + ox + Math.cos(angle) * len, y + oy + Math.sin(angle) * len);
      g.stroke();
    }
  }
  function fill(g, s, count, fn) {   // 画满一张纹理（边缘重复画，保证无缝平铺）
    for (let i = 0; i < count; i++) {
      const p = fn();
      for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) {
        if (Math.abs(p.x + ox - s / 2) > s * 0.75 || Math.abs(p.y + oy - s / 2) > s * 0.75) continue;
        dab(g, p.x + ox, p.y + oy, p.a, p.len, p.w, p.shade, p.alpha);
      }
    }
  }
  function shade(dark, light) {
    const r = Math.random();
    if (r < 0.45) { const v = rnd(dark, 240); return [v, v, v]; }
    if (r < 0.8) return [255, 255, 255];
    if (r < 0.9) return [rnd(light, 250), rnd(light, 250), 255];
    return [255, rnd(light, 250), rnd(light - 10, 240)];
  }
  const TEX = {
    wall: strokeCanvas((g, s) => fill(g, s, 260, () => ({ x: rnd(0, s), y: rnd(0, s), a: rnd(1.0, 1.9), len: rnd(18, 34), w: rnd(4, 8), shade: shade(215, 225), alpha: rnd(0.2, 0.4) }))),
    wood: strokeCanvas((g, s) => fill(g, s, 140, () => ({ x: rnd(0, s), y: rnd(0, s), a: rnd(-0.08, 0.08), len: rnd(50, 110), w: rnd(3, 7), shade: shade(200, 220), alpha: rnd(0.3, 0.5) }))),
    cloth: strokeCanvas((g, s) => fill(g, s, 220, () => ({ x: rnd(0, s), y: rnd(0, s), a: Math.random() < 0.5 ? rnd(0.5, 0.9) : rnd(2.2, 2.6), len: rnd(12, 24), w: rnd(4, 7), shade: shade(210, 225), alpha: rnd(0.25, 0.45) }))),
    ground: strokeCanvas((g, s) => fill(g, s, 200, () => ({ x: rnd(0, s), y: rnd(0, s), a: rnd(-0.4, 0.4), len: rnd(20, 50), w: rnd(4, 8), shade: shade(200, 220), alpha: rnd(0.25, 0.45) }))),
    floor: strokeCanvas((g, s) => {
      fill(g, s, 160, () => ({ x: rnd(0, s), y: rnd(0, s), a: rnd(1.45, 1.7), len: rnd(40, 90), w: rnd(3, 6), shade: shade(205, 225), alpha: rnd(0.3, 0.5) }));
      g.globalAlpha = 0.55; g.strokeStyle = '#7fae86'; g.lineWidth = 4;
      for (const x of [40, 130, 210]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 6, s); g.stroke(); }
    })
  };
  // 场景自己的贴图（比如从原画里剪下来的地砖、墙面）：textures 写 { 名字: { image, size（米） } }
  for (const [name, t] of Object.entries(S.textures || {})) {
    if (!t || !t.image) continue;   // 跳过说明文字（"_说明"）
    const tx = new THREE.TextureLoader().load(t.image); tx.colorSpace = THREE.SRGBColorSpace;
    tx.wrapS = tx.wrapT = THREE.MirroredRepeatWrapping; tx.repeat.set(1 / (t.size || 1), 1 / (t.size || 1)); TEX[name] = tx;
  }
  const gradient = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat);
  gradient.minFilter = gradient.magFilter = THREE.NearestFilter; gradient.needsUpdate = true;
  const matCache = {};
  function paint(color, tex = 'wood') {
    const key = color + (typeof tex === 'string' ? tex : tex.uuid);
    if (!matCache[key]) matCache[key] = new THREE.MeshToonMaterial({ color, gradientMap: gradient, map: typeof tex === 'string' ? TEX[tex] : tex });
    return matCache[key];
  }
  const outlineMat = new THREE.LineBasicMaterial({ color: C.line });
  const outlines = [];
  function outline(mesh) { const l = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 30), outlineMat); l.userData.outline = true; mesh.add(l); outlines.push(l); return mesh; }
  function box(w, h, d, color, x, y, z, parent = scene, tex = 'wood') {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), paint(col(color), tex)); m.position.set(x, y, z); parent.add(outline(m)); return m;
  }
  function cyl(rt, rb, h, color, x, y, z, parent = scene) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 16), paint(col(color))); m.position.set(x, y, z); parent.add(outline(m)); return m;
  }
  function group(x, y, z, rotY = 0, card = null, parent = scene) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY; if (card) g.userData.card = card; parent.add(g); return g;
  }
  const loader = new THREE.TextureLoader();
  function imageTex(src) { const t = loader.load(src); t.colorSpace = THREE.SRGBColorSpace; return t; }
  // 四边形（左上、左下、右下、右上），离墙 1 厘米，贴图
  function quad(pts, mat, card = null, lift = 0.012) {
    const v = pts.map(p => new THREE.Vector3(...p));
    const n = new THREE.Vector3().subVectors(v[1], v[0]).cross(new THREE.Vector3().subVectors(v[3], v[0])).normalize();
    const p = v.map(q => q.clone().addScaledVector(n, lift));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p.flatMap(q => q.toArray()), 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 1, 1], 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); if (card) m.userData.card = card; scene.add(outline(m)); return m;
  }

  // 灯的光晕（一张柔和的圆形渐变图，所有灯共用）
  const halos = [];
  let _halo = null;
  function haloTex() {
    if (_halo) return _halo;
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const g = cv.getContext('2d'), gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return (_halo = new THREE.CanvasTexture(cv));
  }

  // ---------- 地板、墙、天花板（室内）/ 地面和天空（户外） ----------
  const fadeOpts = S.exclusive && S.exclusive.type === 'wallFade' ? S.exclusive.options : [{ color: C.wall || '#cccccc', tint: 0 }];
  const wallMat = new THREE.MeshToonMaterial({ color: fadeOpts[0].color, gradientMap: gradient, map: TEX[RM.wallTex || 'wall'] });
  let ceil = null;
  if (!OUT) {
    const plan = new THREE.Shape();
    plan.moveTo(L, -FRONT); plan.lineTo(RF.x, -RF.z); plan.lineTo(BR.x, -BR.z); plan.lineTo(BL.x, -BL.z); plan.closePath();
    const floor = new THREE.Mesh(new THREE.ShapeGeometry(plan), paint(C.floor, RM.floorTex || 'floor'));
    floor.rotation.x = -Math.PI / 2; floor.userData.card = RM.floorCard ?? 'floor'; scene.add(floor);
    ceil = new THREE.Mesh(new THREE.ShapeGeometry(plan), new THREE.MeshBasicMaterial({ color: C.ceiling, map: TEX.wall, side: THREE.DoubleSide }));
    ceil.rotation.x = -Math.PI / 2; ceil.position.y = H; scene.add(ceil);

    function wall(x1, z1, x2, z2) {
      const len = Math.hypot(x2 - x1, z2 - z1), geo = new THREE.PlaneGeometry(len, H), uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len, uv.getY(i) * H);
      const m = new THREE.Mesh(geo, wallMat);
      m.position.set((x1 + x2) / 2, H / 2, (z1 + z2) / 2); m.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
      m.userData.card = RM.wallCard ?? 'wall'; m.userData.isWall = true; scene.add(m);
      box(len, 0.03, 0.03, C.line, 0, -H / 2 + 0.015, 0.015, m);
    }
    if (!RM.openBack) wall(BL.x, BL.z, BR.x, BR.z);   // openBack：后墙不画（比如敞开的落地窗），由 objects 里的墙和窗洞代替
    wall(BR.x, BR.z, RF.x, RF.z); wall(RF.x, RF.z, L, FRONT); wall(L, FRONT, BL.x, BL.z);
    for (const p of [BL, BR, RF, { x: L, z: FRONT }]) box(0.03, H, 0.03, C.line, p.x, H / 2, p.z);
  } else {
    const G = RM.ground;   // [x0, x1, z0, z1]
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(G[1] - G[0], G[3] - G[2]), paint(C.ground, RM.groundTex || 'ground'));
    if (!RM.groundTex) ground.material.map.repeat.set((G[1] - G[0]) / 4, (G[3] - G[2]) / 4);
    else { const sz = (S.textures[RM.groundTex] || {}).size || 4; ground.material.map.repeat.set((G[1] - G[0]) / sz, (G[3] - G[2]) / sz); }   // 场景自己的地面贴图（比如原画里的麦田）
    ground.rotation.x = -Math.PI / 2; ground.position.set((G[0] + G[1]) / 2, 0, (G[2] + G[3]) / 2);
    ground.userData.card = RM.groundCard || null; scene.add(ground);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(RM.skyRadius || 150, 32, 16), new THREE.MeshBasicMaterial({ color: C.sky, side: THREE.BackSide }));
    sky.userData.card = RM.skyCard || null; sky.userData.isSky = true; scene.add(sky);
  }

  let cornerHit = null;
  if (RM.cornerHotspot) {
    const ch = RM.cornerHotspot;
    cornerHit = new THREE.Mesh(new THREE.CylinderGeometry(ch.radius, ch.radius, H, 12), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    cornerHit.position.set(ch.at[0], H / 2, ch.at[1]); cornerHit.userData.card = ch.card; cornerHit.userData.noPaint = true; scene.add(cornerHit);
  }

  // ---------- 家具和墙上的东西（种类见下面 BUILD） ----------
  const blocks = [];   // 走路时不能穿过的地方
  const openers = [];  // 会自己打开的窗（casement）
  const ovals = [];    // 椭圆形展厅（ovalRoom）：只能在椭圆里面和 room.passages（门之间的通道，[x0, x1, z0, z1]）里走
  const wallFrame = (wallName, x, z) => wallName === 'back' ? { pos: [x, backZ(x) + 0.03], rot: BACK_ROT }
    : wallName === 'right' ? { pos: [rightX(z) - 0.03, z], rot: RIGHT_ROT } : { pos: [L + 0.03, z], rot: Math.PI / 2 };
  const BUILD = {
    picture(o) { const m = quad(o.quad, paint('#ffffff', imageTex(o.image)), o.card); if (o.id) named[o.id] = m; },
    window(o) {
      const q = o.quad, c = q.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4, a[2] + p[2] / 4], [0, 0, 0]);
      const WW = Math.hypot(q[2][0] - q[1][0], q[2][2] - q[1][2]), WH = q[0][1] - q[1][1];
      const w = group(c[0], c[1], backZ(c[0]) + 0.03, BACK_ROT, o.card);
      box(WW - 0.06, WH - 0.06, 0.02, C.glass, 0, 0, -0.01, w, 'cloth');
      for (const s of [-1, 1]) {
        box(WW, 0.07, 0.06, C.window, 0, s * WH / 2, 0, w);
        box(0.07, WH, 0.06, C.window, s * WW / 2, 0, 0, w);
        box(0.04, WH, 0.05, C.window, s * 0.03, 0, 0.01, w);
      }
      for (const y of [-0.12 * WH, 0.22 * WH]) box(WW, 0.04, 0.05, C.window, 0, y, 0.01, w);
      box(WW + 0.15, 0.05, 0.14, C.window, 0, -WH / 2 - 0.04, 0.05, w);
    },
    wallBoxes(o) {
      const f = wallFrame(o.wall, o.x, o.z), g = group(f.pos[0], o.y, f.pos[1], f.rot, o.card);
      for (const [w, h, d, color, x, y, z, tex] of o.boxes) box(w, h, d, color, x, y, z, g, tex || 'wood');
      if (o.id) named[o.id] = g;
    },
    door(o) {
      const f = wallFrame(o.wall, o.x || 0, o.z), g = group(f.pos[0], 0, f.pos[1], f.rot, o.card), w = o.width, h = o.height;   // 后墙上的门可以用 x 指定位置
      box(w, h, 0.05, C.door, 0, h / 2, 0, g, o.tex || 'wood');
      if (!o.plain) box(w * 0.75, h * 0.38, 0.02, C.doorPanel || '#9a7dbd', 0, h * 0.7, 0.035, g);
      if (!o.plain) box(w * 0.75, h * 0.34, 0.02, C.doorPanel || '#9a7dbd', 0, h * 0.27, 0.035, g);
      cyl(0.03, 0.03, 0.06, C.line, w * 0.38, h * 0.48, 0.06, g).rotation.x = Math.PI / 2;
      box(w + 0.1, 0.06, 0.07, C.line, 0, h + 0.03, 0, g);
    },
    bed(o) {
      const FL = o.footLeft, FR = o.footRight, HL = o.headLeft;
      const BW = Math.hypot(FR[0] - FL[0], FR[1] - FL[1]), BLEN = Math.hypot(HL[0] - FL[0], HL[1] - FL[1]);
      const bed = group((FL[0] + FR[0]) / 2, 0, (FL[1] + FR[1]) / 2, Math.atan2(-(HL[0] - FL[0]), -(HL[1] - FL[1])), o.card);
      for (const sx of [-1, 1]) {
        box(0.1, 1.27, 0.1, C.wood, sx * BW / 2, 0.635, 0, bed);
        box(0.1, 1.07, 0.1, C.wood, sx * BW / 2, 0.535, -BLEN, bed);
        box(0.05, 0.3, BLEN, C.wood, sx * BW / 2, 0.38, -BLEN / 2, bed);
      }
      box(BW, 1.0, 0.07, C.wood, 0, 0.66, 0, bed);
      box(BW, 0.62, 0.06, C.wood, 0, 0.62, -BLEN, bed);
      box(BW - 0.08, 0.16, BLEN - 0.1, C.sheet, 0, 0.56, -BLEN / 2, bed, 'cloth');
      box(0.45, 0.16, 0.36, C.sheet, -0.24, 0.72, -BLEN + 0.3, bed, 'cloth');
      box(0.45, 0.16, 0.36, C.sheet, 0.24, 0.72, -BLEN + 0.3, bed, 'cloth');
      box(BW - 0.04, 0.1, BLEN * 0.62, C.quilt, 0, 0.67, -BLEN * 0.36, bed, 'cloth');
      box(0.04, 0.3, BLEN * 0.62, C.quilt, -BW / 2 - 0.01, 0.53, -BLEN * 0.36, bed, 'cloth');
      const xs = [FL[0], FR[0], HL[0], HL[0] + FR[0] - FL[0]], zs = [FL[1], FR[1], HL[1], HL[1] + FR[1] - FL[1]];
      blocks.push([Math.min(...xs) - 0.03, Math.max(...xs) + 0.03, Math.min(...zs) - 0.05, Math.max(...zs) + 0.04]);
    },
    chair(o) {
      const back = o.back, front = o.front, seatH = o.seat, backH = o.top;
      const cx = (back[0][0] + back[1][0] + front[0][0] + front[1][0]) / 4, cz = (back[0][1] + back[1][1] + front[0][1] + front[1][1]) / 4;
      const bm = [(back[0][0] + back[1][0]) / 2, (back[0][1] + back[1][1]) / 2], fm = [(front[0][0] + front[1][0]) / 2, (front[0][1] + front[1][1]) / 2];
      const s = Math.min(0.46, Math.hypot(back[0][0] - back[1][0], back[0][1] - back[1][1]));
      const g = group(cx, 0, cz, Math.atan2(fm[0] - bm[0], fm[1] - bm[1]), o.card);
      for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cyl(0.025, 0.025, seatH, C.wood, lx * s / 2, seatH / 2, lz * s / 2, g);
      box(s + 0.05, 0.05, s + 0.05, C.seat, 0, seatH, 0, g, 'cloth');
      for (const lx of [-1, 1]) cyl(0.025, 0.025, backH - seatH, C.wood, lx * s / 2, (seatH + backH) / 2, -s / 2, g);
      for (const k of [0.35, 0.65, 0.92]) box(s, 0.04, 0.03, C.wood, 0, seatH + (backH - seatH) * k, -s / 2, g);
      for (const lz of [-1, 1]) box(s, 0.025, 0.025, C.wood, 0, seatH * 0.35, lz * s / 2, g);
      const r = s * 0.8; blocks.push([cx - r, cx + r, cz - r, cz + r]);
    },
    table(o) {
      const legs = [o.nearLeft, o.nearRight, o.farLeft, o.farRight];
      const tcx = legs.reduce((a, p) => a + p[0], 0) / 4, tcz = legs.reduce((a, p) => a + p[1], 0) / 4;
      const TW = Math.hypot(o.nearRight[0] - o.nearLeft[0], o.nearRight[1] - o.nearLeft[1]), TD = Math.hypot(o.farLeft[0] - o.nearLeft[0], o.farLeft[1] - o.nearLeft[1]);
      const t = group(tcx, 0, tcz, Math.atan2(-(o.nearRight[1] - o.nearLeft[1]), o.nearRight[0] - o.nearLeft[0]), o.card);
      box(TW + 0.16, 0.05, TD + 0.12, C.table, 0, 0.78, 0, t);
      box(TW + 0.04, 0.1, TD, C.table, 0, 0.7, 0, t);
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.05, 0.76, 0.05, C.table, x * TW / 2, 0.38, z * TD / 2, t);
      for (const [rt, rb, h, color, x, y, z] of o.items || []) cyl(rt, rb, h, color, x, y, z, t);
      blocks.push([tcx - 0.45, tcx + 0.45, tcz - 0.45, tcz + 0.45]);
    }
  };
  // ---------- 户外用的物体：房子、树、铁路桥、街道、发光入口 ----------
  const named = {};   // 有 id 的物体（独家发现里的“淡出”会用到）
  const swayers = [];   // 起风时会摆动的物体（柏树、麦穗）
  const portals = [];
  // 入口通往的场景还没开放时，不显示入口
  const portalOpen = pt => !pt.scene || (R && R.sceneById[pt.scene] && R.sceneById[pt.scene].status === 'live');
  Object.assign(BUILD, {
    // 一栋房子：x、z 是正面中间的位置，w 宽、d 深、h 高；windows 是正面（front）或右侧（side）上的窗和门
    building(o) {
      const g = group(o.x, o.y || 0, o.z, o.rot || 0, o.card);
      box(o.w, o.h, o.d, o.color, 0, o.h / 2, -o.d / 2, g, 'wall');
      if (o.roof) box(o.w + 0.3, 0.35, o.d + 0.3, o.roof, 0, o.h + 0.17, -o.d / 2, g);
      for (const wd of o.windows || []) {
        const side = wd.face === 'side', depth = 0.12;
        const b = side ? box(depth, wd.h, wd.w, wd.color, o.w / 2 + depth / 2 - 0.04, wd.y, -wd.x, g)
                       : box(wd.w, wd.h, depth, wd.color, wd.x, wd.y, depth / 2 - 0.04, g);
        if (wd.card) b.userData.card = wd.card;
        if (wd.portal && portalOpen(wd.portal)) { b.userData.portal = wd.portal; portals.push({ mesh: b, ...wd.portal }); }
      }
      for (const [w, h, d, color, x, y, z, tex] of o.boxes || []) box(w, h, d, color, x, y, z, g, tex || 'wood');
      if (o.id) named[o.id] = g;
      if (o.solid !== false) {
        const c = Math.cos(o.rot || 0), sn = Math.sin(o.rot || 0), pts = [[-o.w / 2, 0], [o.w / 2, 0], [-o.w / 2, -o.d], [o.w / 2, -o.d]].map(([px, pz]) => [o.x + px * c + pz * sn, o.z - px * sn + pz * c]);
        blocks.push([Math.min(...pts.map(p => p[0])), Math.max(...pts.map(p => p[0])), Math.min(...pts.map(p => p[1])), Math.max(...pts.map(p => p[1]))]);
      }
    },
    tree(o) {
      const g = group(o.x, 0, o.z, 0, o.card);
      if (o.id) named[o.id] = g;
      if (o.sway) swayers.push({ g, amp: o.sway, phase: o.x * 0.7 + o.z * 0.3 });
      if (o.shape === 'bush') {   // 灌木 / 橄榄树丛：一团扁圆的树冠，高 h、宽 2r
        const b = new THREE.Mesh(new THREE.IcosahedronGeometry(o.r, 1), paint(col(o.color || 'leaves'), 'cloth'));
        b.scale.y = (o.h / 2) / o.r; b.position.y = o.h / 2; g.add(outline(b));
        blocks.push([o.x - o.r, o.x + o.r, o.z - o.r, o.z + o.r]); return;
      }
      if (o.shape === 'cypress') {   // 柏树：一根短树干 + 细高的尖锥
        cyl(0.12, 0.16, o.h * 0.12, C.trunk || '#6b4a2e', 0, o.h * 0.06, 0, g);
        const c = new THREE.Mesh(new THREE.ConeGeometry(o.r, o.h * 0.92, 12), paint(col(o.color || 'leaves'), 'cloth'));
        c.position.y = o.h * 0.08 + o.h * 0.46; g.add(outline(c));
        blocks.push([o.x - o.r, o.x + o.r, o.z - o.r, o.z + o.r]); return;
      }
      cyl(0.18, 0.25, o.h * 0.5, C.trunk || '#6b4a2e', 0, o.h * 0.25, 0, g);
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(o.r, 1), paint(col(o.color || 'leaves'), 'cloth'));
      m.position.y = o.h * 0.5 + o.r * 0.7; g.add(outline(m));
      blocks.push([o.x - 0.4, o.x + 0.4, o.z - 0.4, o.z + 0.4]);
    },
    // 铁路桥：从 x0 到 x1 横跨，桥面高 y，在 z 的位置
    bridge(o) {
      const g = group(0, 0, o.z, 0, o.card), span = o.x1 - o.x0;
      box(span, 0.8, 1.6, o.color, (o.x0 + o.x1) / 2, o.y + 0.4, 0, g);
      for (const t of o.piers || [0, 1]) box(1.0, o.y, 1.4, o.color, o.x0 + span * t, o.y / 2, 0, g);
      box(span, 0.15, 0.1, C.line, (o.x0 + o.x1) / 2, o.y + 0.9, 0.75, g);
    },
    // 街道：地上的一块长条（可以点）
    road(o) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(o.x1 - o.x0, o.z1 - o.z0), paint(col(o.color), 'ground'));
      m.rotation.x = -Math.PI / 2; m.position.set((o.x0 + o.x1) / 2, 0.01, (o.z0 + o.z1) / 2); m.userData.card = o.card; scene.add(m);
    },
    // 吊灯：灯罩 + 发光的灯泡 + 一圈光晕（光晕在“天亮了”时慢慢变淡）
    lamp(o) {
      const g = group(o.x, o.y, o.z, 0, o.card);
      cyl(0.01, 0.01, o.cord || 0.6, C.line, 0, (o.cord || 0.6) / 2 + 0.15, 0, g);
      cyl(0.08, 0.22, 0.14, col(o.shade || 'lampShade'), 0, 0.08, 0, g);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshBasicMaterial({ color: col(o.light || 'lampLight') }));
      bulb.userData.noPaint = true; g.add(bulb);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: col(o.light || 'lampLight'), transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
      halo.scale.set(o.halo || 1.4, o.halo || 1.4, 1); halo.userData.noPaint = true; g.add(halo); halos.push(halo);
    },
    // 台球桌：绿色台面 + 木框 + 四条腿
    billiard(o) {
      const g = group(o.x, 0, o.z, o.rot || 0, o.card), w = o.w || 1.3, l = o.l || 2.5;
      box(w, 0.06, l, col(o.felt || 'felt'), 0, 0.8, 0, g, 'cloth');
      for (const s of [-1, 1]) { box(0.12, 0.14, l + 0.24, C.wood, s * (w / 2 + 0.06), 0.82, 0, g); box(w + 0.24, 0.14, 0.12, C.wood, 0, 0.82, s * (l / 2 + 0.06), g); }
      box(w, 0.18, l, C.wood, 0, 0.66, 0, g);
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.1, 0.6, 0.1, C.wood, x * (w / 2 - 0.05), 0.3, z * (l / 2 - 0.05), g);
      const c = Math.cos(o.rot || 0), sn = Math.sin(o.rot || 0), r = Math.max(w, l) / 2 * Math.max(Math.abs(c), Math.abs(sn)) + 0.3;
      blocks.push([o.x - r, o.x + r, o.z - r, o.z + r]);
    },
    // 小圆桌（可以带几把简单的椅子）
    roundTable(o) {
      const g = group(o.x, 0, o.z, o.rot || 0, o.card), r = o.r || 0.4;
      cyl(r, r, 0.04, col(o.color || 'tableTop'), 0, 0.74, 0, g);
      cyl(0.04, 0.04, 0.72, C.line, 0, 0.36, 0, g);
      for (const a of o.chairs || []) {
        const cx = Math.sin(a) * (r + 0.32), cz = Math.cos(a) * (r + 0.32), ch = group(cx, 0, cz, a, null, g);
        box(0.4, 0.04, 0.4, C.wood, 0, 0.45, 0, ch); box(0.4, 0.45, 0.04, C.wood, 0, 0.7, 0.18, ch);
        for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.03, 0.45, 0.03, C.wood, x * 0.17, 0.22, z * 0.17, ch);
      }
      blocks.push([o.x - r - 0.3, o.x + r + 0.3, o.z - r - 0.3, o.z + r + 0.3]);
    },
    // 简单的人形：站着（standing）、坐着（sitting）、趴在桌上（slumped）
    figure(o) {
      const g = group(o.x, o.y || 0, o.z, o.rot || 0, o.card), c = col(o.color || 'coat');
      if (o.scale) g.scale.setScalar(o.scale);   // 孩子、远处的人可以小一点
      if (o.id) named[o.id] = g;
      if (o.pose === 'standing') {
        cyl(0.2, 0.24, 1.1, c, 0, 0.95, 0, g); cyl(0.09, 0.09, 0.5, col(o.legs || 'trousers'), -0.08, 0.25, 0, g); cyl(0.09, 0.09, 0.5, col(o.legs || 'trousers'), 0.08, 0.25, 0, g);
        const h = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), paint(col('skin'))); h.position.y = 1.65; g.add(outline(h));
      } else {
        cyl(0.18, 0.22, 0.55, c, 0, 0.72, 0, g).rotation.x = o.pose === 'slumped' ? -0.9 : -0.1;
        const h = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), paint(col(o.hat || 'skin')));
        h.position.set(0, o.pose === 'slumped' ? 0.86 : 1.12, o.pose === 'slumped' ? -0.32 : -0.02); g.add(outline(h));
        box(0.4, 0.04, 0.4, C.wood, 0, 0.45, 0.05, g);
      }
      blocks.push([o.x - 0.35, o.x + 0.35, o.z - 0.35, o.z + 0.35]);
    },
    // 墙上或空地上的一扇门，点一下去另一个场景（portal）
    portalDoor(o) {
      const g = group(o.x, 0, o.z, o.rot || 0, null);
      const W = o.w || 1, Hd = o.h || 2.2;   // 门框：两边和上面三根细条（不挡在发光的门后面）
      for (const s of [-1, 1]) box(0.08, Hd + 0.08, 0.08, C.line, s * (W / 2 + 0.04), (Hd + 0.08) / 2, 0.02, g);
      box(W + 0.16, 0.08, 0.08, C.line, 0, Hd + 0.04, 0.02, g);
      const d = box(W, Hd, 0.04, '#ffffff', 0, Hd / 2, 0.02, g);
      if (portalOpen(o.portal)) { d.userData.portal = o.portal; portals.push({ mesh: d, ...o.portal }); } else g.visible = false;
    },
    // 一块平面（四个角：左上、左下、右下、右上，世界坐标），两面都能看见，比如雨棚、墙面
    surface(o) {
      const m = quad(o.pts, paint(col(o.color), o.tex || 'wall').clone(), o.card, 0);
      m.material.side = THREE.DoubleSide; m.userData.double = true;
      if (o.id) named[o.id] = m;
    },
    // 一扇会自己打开的窗（比如《日出·印象》：开场站在酒店房间的窗前，走进去时两扇窗页往里打开）。
    //   x, y, z：窗洞中心；w, h：窗洞宽高；wall：窗所在的墙往左右、上下各延伸多少米；color：窗框，wallColor：墙
    casement(o) {
      const g = group(o.x, o.y, o.z, 0, o.card), fw = 0.07, W2 = o.w / 2, H2 = o.h / 2, ext = o.wall ?? 2.5;
      const parts = [];
      for (const sgn of [-1, 1]) {
        parts.push(box(fw, o.h + fw * 2, 0.1, o.color, sgn * (W2 + fw / 2), 0, 0, g));   // 左右窗框
        parts.push(box(o.w + fw * 2, fw, 0.1, o.color, 0, sgn * (H2 + fw / 2), 0, g));   // 上下窗框
        parts.push(box(ext, o.h + ext * 2, 0.08, o.wallColor || o.color, sgn * (W2 + fw + ext / 2), 0, 0.02, g, 'wall'));   // 窗两边的墙
        parts.push(box(o.w + fw * 2, ext, 0.08, o.wallColor || o.color, 0, sgn * (H2 + fw + ext / 2), 0.02, g, 'wall'));   // 窗上下的墙
      }
      const leaves = [-1, 1].map(sgn => {   // 两扇窗页：铰链在窗洞左右两边
        const hinge = new THREE.Group(); hinge.position.set(sgn * W2, 0, 0.02); g.add(hinge);
        const leaf = box(W2, o.h, 0.04, o.leaf || o.color, -sgn * W2 / 2, 0, 0, hinge);
        parts.push(leaf, box(W2 - 0.16, o.h - 0.16, 0.02, o.glass || '#cfd6da', -sgn * W2 / 2, 0, 0.025, hinge, 'cloth'));
        return { hinge, sgn };
      });
      for (const m of parts) m.traverse(x => { x.userData.noPaint = true; x.userData.noDepth = true; });   // 窗本身不贴原画，也不挡住投影（开场时窗页是关着的）
      openers.push({ leaves, t: 0, delay: o.delay ?? 0.4, angle: o.angle ?? 1.75 });
    },
    // 椭圆形展厅（比如橘园的睡莲展厅）：中心 x, z，半轴 a（左右）、b（前后），墙高 h。
    //   doors：门口的角度（度，0 = 往 -z 那一头，180 = 往 +z 那一头），门宽 doorWidth；
    //   runs：两个门之间的每一段墙上依次挂的画（从角度小的门开始），每幅 { image, w, h, color, card, id }，画之间的空隙自动平均分；
    //   画的下沿离地 panelY 米；天花板是一块发光的磨砂玻璃（ceilingId：给独家发现用）
    ovalRoom(o) {
      const N = 360, TAU = Math.PI * 2, A = o.a, B = o.b, HH = o.h;
      const at = t => [o.x + A * Math.sin(t), o.z - B * Math.cos(t)];
      const arc = [0];
      for (let i = 1; i <= N; i++) { const p = at((i - 1) / N * TAU), q = at(i / N * TAU); arc.push(arc[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1])); }
      const P = arc[N], sOf = deg => arc[Math.round(((deg % 360) + 360) % 360 / 360 * N)];
      const tOf = s => {   // 弧长 → 角度
        s = ((s % P) + P) % P; let i = Math.min(N - 1, Math.floor(s / P * N));
        while (i > 0 && arc[i] > s) i--; while (i < N - 1 && arc[i + 1] < s) i++;
        return (i + (s - arc[i]) / (arc[i + 1] - arc[i])) / N * TAU;
      };
      // 沿墙的一条弧形带子（从弧长 s0 到 s1，高度 y0 到 y1，往里收 inset 米）
      function band(s0, s1, y0, y1, mat, inset, card) {
        const n = Math.max(2, Math.ceil((s1 - s0) / 0.25)), pos = [], uv = [], idx = [];
        for (let i = 0; i <= n; i++) {
          const t = tOf(s0 + (s1 - s0) * i / n), [x, z] = at(t);
          let nx = -(x - o.x) / (A * A), nz = -(z - o.z) / (B * B); const l = Math.hypot(nx, nz); nx /= l; nz /= l;
          pos.push(x + nx * inset, y0, z + nz * inset, x + nx * inset, y1, z + nz * inset); uv.push(i / n, 0, i / n, 1);
          if (i < n) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        geo.setIndex(idx); geo.computeVertexNormals();
        const m = new THREE.Mesh(geo, mat); if (card) m.userData.card = card; m.userData.noPaint = true; scene.add(m); return m;
      }
      const dw = o.doorWidth || 2.4, doors = (o.doors || []).map(sOf).sort((p, q) => p - q);
      const gaps = doors.length ? doors.map((d, i) => [d + dw / 2, (i + 1 < doors.length ? doors[i + 1] : doors[0] + P) - dw / 2]) : [[0, P]];
      const wm = new THREE.MeshToonMaterial({ color: col(o.color || 'wall'), gradientMap: gradient, map: o.plain ? null : TEX.wall, side: THREE.DoubleSide });   // plain：纯色的墙（没有笔触纹理）
      for (const [s0, s1] of gaps) band(s0, s1, 0, HH, wm, 0, o.card);
      (o.runs || []).forEach((run, r) => {
        const [s0, s1] = gaps[r % gaps.length], total = run.reduce((a, p) => a + p.w, 0), gap = (s1 - s0 - total) / (run.length + 1);
        let s = s0 + gap;
        for (const p of run) {
          const mat = new THREE.MeshLambertMaterial({ color: p.image ? '#ffffff' : col(p.color || '#9fb3a0'), side: THREE.DoubleSide });
          if (p.image) { const tx = imageTex(p.image); tx.anisotropy = 8; mat.map = tx; }
          const m = band(s, s + p.w, o.panelY ?? 0.75, (o.panelY ?? 0.75) + (p.h || 2), mat, 0.02, p.card);
          if (p.id) named[p.id] = m;
          s += p.w + gap;
        }
      });
      const ell = new THREE.Shape(); ell.absellipse(0, 0, A, B, 0, TAU);
      const ceil = new THREE.Mesh(new THREE.ShapeGeometry(ell, 64), new THREE.MeshBasicMaterial({ color: col(o.ceiling || '#f6f4ec'), side: THREE.DoubleSide }));
      ceil.rotation.x = -Math.PI / 2; ceil.position.set(o.x, HH, o.z); ceil.userData.card = o.ceilingCard || null; ceil.userData.noPaint = true; scene.add(ceil);
      if (o.ceilingId) named[o.ceilingId] = ceil;
      ovals.push({ x: o.x, z: o.z, a: A, b: B });
    },
    boxes(o) {
      const g = group(o.x, o.y || 0, o.z, o.rot || 0, o.card);
      if (o.sway) swayers.push({ g, amp: o.sway, phase: o.x * 0.7 + o.z * 0.3 });
      for (const [w, h, d, color, x, y, z, tex] of o.boxes) box(w, h, d, color, x, y, z, g, tex || 'wood');
      if (o.id) named[o.id] = g;
    }
  });
  const firstObject = scene.children.length;
  const countables = [];   // 独家发现“数一数”：写了 count: true 的物体，点一下数一个
  for (const o of S.objects) {
    const n0 = scene.children.length;
    if (BUILD[o.type]) BUILD[o.type](o); else console.warn('unknown object type', o.type);
    if (o.count) for (const c of scene.children.slice(n0)) { c.userData.countable = true; c.userData.countCrop = o.crop; countables.push(c); }   // crop：数到它时放大原画上的这一块
  }
  // noPaint：这个物体不贴原画、也不挡住原画的投影（比如画家视角前面的窗框和铁栏）
  for (const o of S.objects) if (o.noPaint && o.id && named[o.id]) named[o.id].traverse(m => { m.userData.noDepth = true; if (m.isMesh) m.userData.noPaint = true; });
  const objectRoots = scene.children.slice(firstObject);   // objects 里建出来的东西（“1658 / 今天”淡出时用）

  // 发光入口：门上的光 + 上方的文字牌，点一下去另一个场景
  function labelSprite(text2) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
    const g = cv.getContext('2d');
    g.fillStyle = 'rgba(28,28,30,.72)'; g.beginPath(); g.roundRect(4, 4, 504, 120, 60); g.fill();
    g.fillStyle = '#fff3b0'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (text2.length === 1) { g.font = '500 44px sans-serif'; g.fillText(text2[0], 256, 66, 460); }
    else { g.font = '500 38px sans-serif'; g.fillText(text2[0], 256, 44, 460); g.font = '30px sans-serif'; g.fillText(text2[1], 256, 92, 460); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const portalLabelText = pt => lang === 'en' ? [pt.label.en] : lang === 'zh' ? [pt.label.zh] : [pt.label.zh, pt.label.en];
  scene.updateMatrixWorld(true);
  for (const pt of portals) {
    pt.mesh.material = new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.9 });
    pt.mesh.userData.noPaint = true;
    const wp = new THREE.Vector3(); pt.mesh.getWorldPosition(wp);
    pt.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelSprite(portalLabelText(pt)), depthTest: false, transparent: true, sizeAttenuation: false }));
    pt.sprite.scale.set(0.3, 0.075, 1);   // 不管远近，文字牌在屏幕上一样大
    pt.sprite.position.set(wp.x, wp.y + 1.9, wp.z + 0.3); pt.sprite.userData.noPaint = true; pt.sprite.userData.portal = pt.mesh.userData.portal;
    scene.add(pt.sprite);
  }
  onLang(() => portals.forEach(pt => { pt.sprite.material.map.dispose(); pt.sprite.material.map = labelSprite(portalLabelText(pt)); }));
  // 独家发现“淡出”：把指定的物体（比如黄房子）慢慢变透明
  const fadeObj = S.exclusive && S.exclusive.type === 'fadeObject' ? S.exclusive : null;
  const fadeMeshes = [];
  let fadeTarget = 0, fadeNow = 0;
  if (fadeObj) for (const id of fadeObj.targets) named[id] && named[id].traverse(o => {
    if (!o.material) return;
    o.material = o.material.clone(); o.material.transparent = true; fadeMeshes.push(o);
  });
  // 独家发现里的“1658 / 今天”（reveal.today）：除了 keep 里的物体（按 id），其他慢慢淡出，只留下今天还在的部分（示意）
  const todayObj = S.exclusive && S.exclusive.type === 'reveal' && S.exclusive.today ? S.exclusive.today : null;
  const todayMeshes = [];
  let todayTarget = 0, todayNow = 0;
  if (todayObj) {
    const keep = new Set((todayObj.keep || []).map(id => named[id]).filter(Boolean));
    for (const root of objectRoots) if (!keep.has(root)) root.traverse(o => {
      if (!o.material) return;
      o.material = o.material.clone(); o.material.transparent = true; todayMeshes.push(o);
    });
  }
  // 独家发现“天亮了”：在场景里待得越久，灯光和窗外慢慢从深夜变成清晨
  const dawnObj = S.exclusive && S.exclusive.type === 'dawn' ? S.exclusive : null;
  const dawnGlass = [];
  let dawnTime = 0, dawn = 0, dawnShown = false;
  if (dawnObj) for (const id of dawnObj.glass || []) named[id] && named[id].traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.userData.noPaint = true; dawnGlass.push(o); } });
  const nightHemi = new THREE.Color('#ffe2a0'), dawnHemi = new THREE.Color('#dfe8f5'), nightGlass = new THREE.Color(dawnObj ? col(dawnObj.night || '#0d1633') : '#000'), dawnGlassC = new THREE.Color(dawnObj ? col(dawnObj.day || '#d6e2f0') : '#000');
  function goPortal(pt) { const f = $('flash'); f.style.transition = 'opacity .6s'; f.style.opacity = 1; setTimeout(() => { location.href = pt.href; }, 600); }

  // ---------- 柔和的光（简化色块模式用） ----------
  const hemi = new THREE.HemisphereLight('#fff4d6', '#b5533c', 1.6); scene.add(hemi);
  const ambient = new THREE.AmbientLight('#ffffff', 0.6); scene.add(ambient);
  const sun = new THREE.DirectionalLight('#fff1c4', 1.2);
  if (OUT) sun.position.set(-30, 60, 20); else sun.position.set(-0.3, 2.2, BL.z - 2);
  sun.target.position.set(0.5, 0, -1); scene.add(sun, sun.target);

  // ---------- 画家视角点：地上的发光圆点 ----------
  const vpRing = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.3, 48), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.85, depthWrite: false }));
  vpRing.rotation.x = -Math.PI / 2; vpRing.position.set(VIEW.x, 0.01, VIEW.z);
  const vpDot = new THREE.Mesh(new THREE.CircleGeometry(0.2, 48), new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: 0.35, depthWrite: false }));
  vpDot.rotation.x = -Math.PI / 2; vpDot.position.set(VIEW.x, 0.011, VIEW.z);
  vpRing.userData.noPaint = vpDot.userData.noPaint = true;
  scene.add(vpRing, vpDot);
  if (VIEW.painter === false) { vpRing.visible = vpDot.visible = false; $('vpBtn').style.display = 'none'; }   // 没有画家视角：不显示圆点和“原画叠加”

  // ---------- 投影贴图：把原画从画家视角“投”到墙、地板和家具上 ----------
  const projector = new THREE.PerspectiveCamera(VIEW.fov, VIEW.aspect, 0.3, OUT ? (RM.projectFar || 220) : (RM.projectFar || 14));   // 户外看得更远
  projector.position.set(VIEW.x, VIEW.eye, VIEW.z);
  projector.rotation.set(VIEW.pitch, -VIEW.yaw, 0, 'YXZ');
  projector.updateMatrixWorld(); projector.updateProjectionMatrix();
  const paintingTex = imageTex(S.painting.image); paintingTex.anisotropy = 4;
  const paintAlt = S.exclusive && S.exclusive.type === 'toggles' && (S.exclusive.toggles.find(t => t.paintAlt) || {}).paintAlt;
  const paintingTexB = paintAlt ? imageTex(paintAlt) : paintingTex;   // 独家发现“去掉想象”用的另一版原画
  // 独家发现“一天的光”（series）：同一个系列里几幅真实的原画（items，按一天的时间排），滑杆在相邻两幅之间渐变
  const seriesTex = S.exclusive && S.exclusive.type === 'series' ? S.exclusive.items.map(it => it.image === S.painting.image ? paintingTex : imageTex(it.image)) : null;
  const depthRT = new THREE.WebGLRenderTarget(1024, 812);
  depthRT.depthTexture = new THREE.DepthTexture(1024, 812); depthRT.depthTexture.type = THREE.UnsignedIntType;
  const projUniforms = {
    uPaint: { value: paintingTex }, uPaintB: { value: paintingTexB }, uDepth: { value: depthRT.depthTexture },
    uProjVP: { value: new THREE.Matrix4().multiplyMatrices(projector.projectionMatrix, projector.matrixWorldInverse) },
    uProjPos: { value: projector.position.clone() }, uNear: { value: projector.near }, uFar: { value: projector.far }, uViolet: { value: 0 }, uDawn: { value: 0 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uMixB: { value: 0 }, uSpotPos: { value: new THREE.Vector3() }, uSpotR: { value: 1 }, uSpotDark: { value: 0.2 }, uSpotK: { value: 0 }, uSpotUV: { value: new THREE.Vector3(0.5, 0.5, 0) }, uSpotAsp: { value: VIEW.aspect || 1 }, uLift: { value: new THREE.Vector3(0, 0, 0) },
    uWind: { value: 0 }, uTime: { value: 0 }   // 独家发现“起风了”
  };
  const projVert = `
    varying vec3 vWorld; varying vec3 vNormal; varying vec2 vUv; uniform vec2 uRepeat;
    void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vNormal = normalize(mat3(modelMatrix) * normal); vUv = uv * uRepeat; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const projFrag = `
    uniform sampler2D uPaint; uniform highp sampler2D uDepth; uniform sampler2D uMap;   // highp：不写的话 Safari 读深度图精度太低，远处的东西贴不上原画
    uniform mat4 uProjVP; uniform vec3 uProjPos; uniform float uNear; uniform float uFar;
    uniform vec3 uBase; uniform float uWall; uniform float uViolet; uniform float uDouble; uniform float uAlpha; uniform float uEdge; uniform float uSky; uniform float uDawn; uniform vec3 uTint; uniform vec3 uLift; uniform sampler2D uPaintB; uniform float uMixB; uniform vec3 uSpotPos; uniform float uSpotR; uniform float uSpotDark; uniform float uSpotK; uniform vec3 uSpotUV; uniform float uSpotAsp; uniform float uWind; uniform float uTime;
    varying vec3 vWorld; varying vec3 vNormal; varying vec2 vUv;
    float linDepth(float d) { float z = d * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
    void main() {
      vec3 n = normalize(vNormal);
      if (uDouble > 0.5 && !gl_FrontFacing) n = -n;
      float l = 0.78 + 0.22 * max(dot(n, normalize(vec3(0.3, 1.0, 0.5))), 0.0);
      vec3 col = uBase * texture2D(uMap, vUv).rgb * l;            // 投影照不到的地方：简化颜色
      vec4 pc = uProjVP * vec4(vWorld, 1.0);
      if (pc.w > 0.0) {
        vec3 ndc = pc.xyz / pc.w; vec2 uv = ndc.xy * 0.5 + 0.5;
        vec2 wuv = uv + uWind * vec2(0.004 * sin(uv.y * 26.0 + uTime * 2.3), 0.0025 * sin(uv.x * 19.0 + uTime * 1.7)) * (0.4 + uv.y);   // 起风：画面越往上动得越多
        if (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0 && ndc.z < 1.0) {
          float sceneD = linDepth(texture2D(uDepth, uv).r), myD = linDepth(ndc.z * 0.5 + 0.5);
          float edge = smoothstep(0.0, 0.05, min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y)));   // 原画边缘慢慢过渡，不留硬边
          if (myD <= sceneD + 0.05 + sceneD * 0.02 && dot(n, normalize(uProjPos - vWorld)) > 0.0) col = mix(col, mix(texture2D(uPaint, wuv).rgb, texture2D(uPaintB, wuv).rgb, uMixB), uEdge > 0.5 ? edge : 1.0);   // 照到了：显示原画（uMixB：换成改过的那一版，比如去掉村庄）
          else if (uSky > 0.5) col = mix(col, texture2D(uPaint, vec2(uv.x, 0.9)).rgb, edge);   // 天空被房子挡住的地方：用同一列画里天空的颜色
        }
      }
      col = mix(col, col * vec3(0.8, 0.92, 1.1) + vec3(0.05, 0.06, 0.09), uDawn);   // 天亮了：灯光变淡、偏冷的晨光
      col = clamp(col * uTint + uLift, 0.0, 1.0);   // 独家发现“换一种光”：清晨、正午、傍晚
      if (uSpotK > 0.0) {   // 独家发现“只有一盏灯”：离灯越远越暗
        float sd = distance(vWorld, uSpotPos);
        if (uSpotUV.z > 0.5) {   // spot.uv：按原画上的位置算远近（从画家视角看，亮的地方正好跟着画里的光，不会露出简化的家具形状）
          vec4 sp = uProjVP * vec4(vWorld, 1.0); vec2 suv = sp.w > 0.0 ? sp.xy / sp.w * 0.5 + 0.5 : vec2(9.0);
          sd = length((suv - uSpotUV.xy) * vec2(uSpotAsp, 1.0));
        }
        float lit = 1.0 - smoothstep(uSpotR * 0.35, uSpotR, sd);
        col *= mix(1.0, mix(uSpotDark, 1.0, lit), uSpotK);
      }
      if (uWall > 0.5) {   // 褪色开关：把墙上偏蓝的颜色加回一点红色
        float blueish = smoothstep(0.0, 0.12, col.b - col.r);
        col = mix(col, vec3(min(col.r + 0.28 * col.b, 1.0), col.g * 0.88, col.b), uViolet * blueish);
      }
      gl_FragColor = vec4(col, uAlpha);
      #include <colorspace_fragment>
    }`;
  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;
  const projCache = new Map();
  function projMaterial(toon, isWall, doubleSide, isSky = false) {
    const key = toon.uuid + isWall + doubleSide + isSky;
    if (!projCache.has(key)) {
      const map = toon.map || white;
      projCache.set(key, new THREE.ShaderMaterial({
        uniforms: { ...projUniforms, uMap: { value: map }, uRepeat: { value: map.repeat ? map.repeat.clone() : new THREE.Vector2(1, 1) },
                    uBase: { value: toon.color.clone() }, uWall: { value: isWall ? 1 : 0 }, uDouble: { value: doubleSide ? 1 : 0 }, uAlpha: { value: 1 }, uEdge: { value: OUT || S.softEdge ? 1 : 0 }, uSky: { value: isSky ? 1 : 0 } },
        vertexShader: projVert, fragmentShader: projFrag, side: doubleSide ? THREE.DoubleSide : THREE.FrontSide, transparent: !!toon.transparent
      }));
    }
    return projCache.get(key);
  }
  const solids = [];
  scene.traverse(o => {
    if (!o.isMesh || o.userData.noPaint) return;
    o.userData.flatMat = o.material;
    o.userData.paintMat = projMaterial(o.material, !!o.userData.isWall, o === ceil || !!o.userData.isSky || !!o.userData.double, !!o.userData.isSky);   // 天花板和天空从里面看
    solids.push(o);
  });
  const PROJ = S.projection !== false;   // 原画投影：画家视角和 3D 形状对准以后才打开
  function renderProjectorDepth() {   // 从投影仪的位置拍一张“深度图”，判断哪些表面被挡住（开始时拍一次；独家发现里有东西淡出后再拍一次）
    if (!PROJ) return;
    const noDepth = []; scene.traverse(o => { if (o.userData.noDepth) noDepth.push(o); });
    const hidden = [cornerHit, vpRing, vpDot, ...outlines, ...portals.map(p => p.sprite), ...halos, ...noDepth].filter(Boolean);
    const was = hidden.map(o => o.visible);
    hidden.forEach(o => o.visible = false);
    scene.overrideMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    renderer.setRenderTarget(depthRT); renderer.render(scene, projector); renderer.setRenderTarget(null);
    scene.overrideMaterial = null;
    hidden.forEach((o, i) => o.visible = was[i]);
  }
  renderProjectorDepth();
  let modeNow = 'flat';
  function setMode(m) {
    modeNow = m;
    for (const o of solids) o.material = m === 'paint' ? o.userData.paintMat : o.userData.flatMat;
    for (const l of outlines) l.visible = m === 'flat';
    document.querySelectorAll('#modeSwitch button').forEach(b => b.classList.toggle('on', b.dataset.mode === m));
  }
  setMode(PROJ ? 'paint' : 'flat');

  // ---------- 独家发现“星空连线”：点夜空，画里的星星之间连出线 ----------
  // stars 写的是星星在原画上的位置（0–1：从左到右、从上到下），从画家视角投到天空上
  const constObj = S.exclusive && S.exclusive.type === 'constellation' ? S.exclusive : null;
  let constGroup = null;
  if (constObj) {
    constGroup = new THREE.Group(); constGroup.visible = false; constGroup.userData.card = constObj.card;
    const R = (RM.skyRadius || 150) * 0.9;
    const pts = constObj.stars.map(([fx, fy]) => {
      const d = new THREE.Vector3(fx * 2 - 1, 1 - fy * 2, 0.5).unproject(projector).sub(projector.position).normalize();
      return projector.position.clone().addScaledVector(d, R);
    });
    const starMat = new THREE.SpriteMaterial({ map: haloTex(), color: '#fff6c8', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const p of pts) { const st = new THREE.Sprite(starMat); st.position.copy(p); st.scale.set(R * 0.035, R * 0.035, 1); constGroup.add(st); }
    const lineGeo = new THREE.BufferGeometry().setFromPoints(constObj.lines.flatMap(([a, b]) => [pts[a], pts[b]]));
    constGroup.add(new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: '#fff3b0', transparent: true, opacity: 0.85, depthWrite: false })));
    scene.add(constGroup);
  }
  // ---------- 天上的星星（一直亮着，点一下看卡片）：位置同样写成原画上的 0–1 ----------
  if (S.skyStars) {
    const SR = (RM.skyRadius || 150) * 0.9, sg = new THREE.Group();
    const sm = new THREE.SpriteMaterial({ map: haloTex(), color: S.skyStars.color || '#fff3b0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const [fx, fy, sz] of S.skyStars.stars) {
      const d = new THREE.Vector3(fx * 2 - 1, 1 - fy * 2, 0.5).unproject(projector).sub(projector.position).normalize();
      const st = new THREE.Sprite(sm); st.position.copy(projector.position).addScaledVector(d, SR);
      st.scale.set(SR * (sz || 0.05), SR * (sz || 0.05), 1); st.userData.noPaint = true; sg.add(st);
    }
    sg.userData.card = S.skyStars.card; scene.add(sg);
  }
  document.querySelectorAll('#modeSwitch button').forEach(b => b.onclick = () => setMode(b.dataset.mode));

  // ---------- 第一人称：走动和转视角 ----------
  const player = { x: VIEW.x, z: VIEW.z + 0.18, yaw: VIEW.yaw, pitch: VIEW.pitch, eye: VIEW.eye, r: 0.22 };
  let walking = false;
  const keys = {};
  window.addEventListener('keydown', e => { keys[e.code] = true; });
  window.addEventListener('keyup', e => { keys[e.code] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  function blocked(x, z) {
    const r = player.r;
    if (OUT) {   // zones：另外几块可以走的地方（比如田野旁边的展厅）
      const inside = b => x >= b[0] + r && x <= b[1] - r && z >= b[2] + r && z <= b[3] - r;
      if (!inside(RM.bounds) && !(RM.zones || []).some(inside)) return true;
    }
    else if (x < L + r || x > rightX(z) - r || z > FRONT - r || z < backZ(x) + r) return true;
    for (const [x0, x1, z0, z1] of blocks) if (x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r) return true;
    if (ovals.length) {
      const m = r + 0.3, inOval = ovals.some(v => ((x - v.x) / (v.a - m)) ** 2 + ((z - v.z) / (v.b - m)) ** 2 < 1);
      if (!inOval && !(RM.passages || []).some(([x0, x1, z0, z1]) => x > x0 + r && x < x1 - r && z > z0 && z < z1)) return true;
    }
    return false;
  }
  let dragId = null, lastX = 0, lastY = 0, downX = 0, downY = 0;
  renderer.domElement.addEventListener('pointerdown', e => { dragId = e.pointerId; lastX = downX = e.clientX; lastY = downY = e.clientY; });
  window.addEventListener('pointermove', e => {
    if (e.pointerId !== dragId || !walking) return;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 8) { hideHint(); leaveView(); }
    player.yaw += (e.clientX - lastX) * 0.005;
    player.pitch = Math.max(-1.3, Math.min(1.3, player.pitch - (e.clientY - lastY) * 0.005));
    lastX = e.clientX; lastY = e.clientY;
  });
  window.addEventListener('pointerup', e => {
    if (e.pointerId !== dragId) return;
    dragId = null;
    if (walking && Math.hypot(e.clientX - downX, e.clientY - downY) < 8) { pick(e.clientX, e.clientY); hideHint(); }
  });
  window.addEventListener('pointercancel', e => { if (e.pointerId === dragId) dragId = null; });

  // ---------- 发现卡片 + 进度 ----------
  const raycaster = new THREE.Raycaster(), card = $('card');
  function pick(cx, cy) {
    raycaster.setFromCamera(new THREE.Vector2(cx / window.innerWidth * 2 - 1, -(cy / window.innerHeight) * 2 + 1), camera);
    const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
    const hit = raycaster.intersectObjects(scene.children, true).find(h => (h.object.isMesh || h.object.isSprite) && h.object !== vpRing && h.object !== vpDot && shown(h.object) && !(h.object.userData.fade > 0.5));
    let obj = hit && hit.object;
    if (obj && obj.userData.portal) { goPortal(obj.userData.portal); return; }
    if (counting) {   // 数人的时候：点到人就数；没点准，就数离点的位置最近（70 像素以内）的那位；点别处不打开卡片
      for (let c = obj; c; c = c.parent) if (c.userData.countable) { countOne(c); return; }
      let best = null, bd = 70;
      for (const c of countables) {
        if (c.userData.counted) continue;
        const b = new THREE.Box3().setFromObject(c), v = new THREE.Vector3((b.min.x + b.max.x) / 2, b.min.y * 0.3 + b.max.y * 0.7, (b.min.z + b.max.z) / 2).project(camera);
        if (v.z > 1) continue;
        const d = Math.hypot((v.x + 1) / 2 * window.innerWidth - cx, (1 - v.y) / 2 * window.innerHeight - cy);
        if (d < bd) { bd = d; best = c; }
      }
      if (best) countOne(best);
      return;
    }
    while (obj && !obj.userData.card) obj = obj.parent;
    if (obj && S.cards[obj.userData.card]) showCard(obj.userData.card); else card.style.display = 'none';
  }
  const found = new Set(), TOTAL = Object.keys(S.cards).length, UNLOCK = S.ending.unlockAfter ?? TOTAL;
  function updateProgress() {
    $('progress').textContent = (lang === 'en' ? 'Found ' : '已发现 ') + `${found.size}/${TOTAL}`;
    const left = TOTAL - found.size, show = found.size >= UNLOCK;
    $('endBtn').classList.toggle('hidden', !show);
    $('leftHint').classList.toggle('hidden', !show || left === 0);
    $('leftHint').innerHTML = `<span class="zh">还有 ${left} 个没发现</span><span class="en"><span class="zh"> / </span>${left} left to find</span>`;
  }
  function showCard(key) {
    hideHint(); card.classList.remove('over');   // 提示不遮挡卡片
    const t = S.cards[key];
    $('cardTitle').textContent = t.title.zh; $('cardTitleEn').textContent = t.title.en;
    $('cardZh').textContent = t.text.zh; $('cardEn').innerHTML = escItalic(t.text.en);   // 英文里的 *画名* 显示成斜体
    // 卡片里的链接（比如“去卧室看博赫的画像”）
    // 一张卡片可以有几个链接（links），只显示已开放的场景
    const links = [].concat(t.links || t.link || []).filter(l => !l.scene || (R && R.sceneById[l.scene] && R.sceneById[l.scene].status === 'live'));
    $('cardLinkP').classList.toggle('hidden', !links.length);
    $('cardLinkP').innerHTML = links.map(l => `<a class="btn" href="${l.href}">${ui(l.label.zh, l.label.en)} →</a>`).join(' ');
    if (constGroup && key === constObj.card) constGroup.visible = true;   // 星空连线
    const letter = t.letter && t.letter.url;   // 卡片引用了书信：“读原信”链接到 vangoghletters.org
    $('cardLetterP').classList.toggle('hidden', !letter);
    if (letter) $('cardLetter').href = letter;
    card.style.display = 'block';
    found.add(key); updateProgress();
    if (found.size === 3 && !found.counted) { found.counted = true; track('found-3-' + S.id); }   // 访问统计：发现了3处
  }
  $('cardClose').onclick = () => { card.style.display = 'none'; card.classList.remove('over'); };

  // ---------- 弹窗 ----------
  const popups = { compare: $('compare'), shot: $('shot') };
  if ($('twin')) popups.twin = $('twin');
  if ($('pair')) {   // 独家发现“两把椅子面对面”：白天 / 夜晚，点一下突出其中一幅
    popups.pair = $('pair');
    $('pairBtn').onclick = () => togglePopup('pair');
    document.querySelectorAll('[data-pair]').forEach(b => b.onclick = () => {
      const on = !b.classList.contains('on');
      document.querySelectorAll('[data-pair]').forEach(x => x.classList.toggle('on', on && x === b));
      document.querySelectorAll('.pair-imgs figure').forEach(f => f.classList.toggle('dim', on && f.dataset.mode !== b.dataset.pair));
    });
  }
  function togglePopup(name, show) {
    for (const k in popups) if (k !== name) popups[k].style.display = 'none';
    const el = popups[name]; el.style.display = (show ?? el.style.display !== 'block') ? 'block' : 'none';
  }
  $('compareBtn').onclick = () => togglePopup('compare');
  if ($('twin')) {   // 独家发现“两个星夜”：拖动分界线
    const tc = $('twinCmp'), tB = $('twinB'), tL = $('twinLine');
    const setTwin = pct => { pct = Math.max(0, Math.min(100, pct)); tB.style.clipPath = `inset(0 0 0 ${pct}%)`; tL.style.left = pct + '%'; };
    let td = false;
    const tAt = e => { const r = tc.getBoundingClientRect(); setTwin((e.clientX - r.left) / r.width * 100); };
    tc.addEventListener('pointerdown', e => { td = true; tc.setPointerCapture(e.pointerId); tAt(e); });
    tc.addEventListener('pointermove', e => { if (td) tAt(e); });
    tc.addEventListener('pointerup', () => { td = false; }); tc.addEventListener('pointercancel', () => { td = false; });
    setTwin(50);
    $('twinBtn').onclick = () => { togglePopup('twin'); if (TW.card && popups.twin.style.display === 'block' && S.cards[TW.card]) { found.add(TW.card); updateProgress(); } };   // card：打开对比滑块就算发现了这张卡片
    if (TW.versions) {   // 换版本
      const pick = () => {
        const a = TW.versions[$('twinPickA').value], b = TW.versions[$('twinPickB').value];
        $('twinA').src = a.image; $('twinB').src = b.image;
        $('twinCapA').innerHTML = '← ' + bi(a.caption, ' / '); $('twinCapB').innerHTML = bi(b.caption, ' / ') + ' →';
      };
      $('twinPickA').onchange = $('twinPickB').onchange = pick;
    }
  }
  document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => togglePopup(b.dataset.close, false));
  // 图片真的加载失败时，才换成“找不到”的提示
  function onMissing(img, text, cls = 'missing') {
    const fail = () => { if (!img.isConnected) return; const d = document.createElement('div'); d.className = cls; d.innerHTML = text; img.replaceWith(d); };
    img.addEventListener('error', fail, { once: true });
    if (img.loading !== 'lazy' && img.complete && img.getAttribute('src') && img.naturalWidth === 0) fail();
  }
  const missing = file => ui(`（找不到 ${file}）`, `(Image not found: ${file})`);
  onMissing($('compare').querySelector('img'), missing(S.painting.image));
  document.querySelectorAll('.act img').forEach(img => onMissing(img, missing(img.getAttribute('src')), 'ph reveal'));

  // ---------- 独家发现：褪色开关 ----------
  const wallTarget = new THREE.Color(fadeOpts[0].color);
  let violetTarget = fadeOpts[0].tint || 0;
  document.querySelectorAll('#wallSwitch button').forEach(b => b.onclick = () => {
    document.querySelectorAll('#wallSwitch button').forEach(x => x.classList.toggle('on', x === b));
    const o = S.exclusive.options[+b.dataset.opt];
    if (fadeObj) fadeTarget = o.fade || 0; else { wallTarget.set(o.color); violetTarget = o.tint || 0; }
    if ($('revealNote')) $('revealNote').classList.toggle('show', +b.dataset.opt !== 0);   // 切到示意的那一个（不是第一个）时：“这是示意”
  });

  // ---------- 小提示条（几秒后自动消失） ----------
  function showToast(m) {
    if (!m) return;
    const t = $('toast'); t.innerHTML = `<span class="zh">${m.zh}</span><span class="en">${m.en}</span>`;
    t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 10000);
  }

  // ---------- 拍一张 ----------
  $('shotBtn').onclick = () => {
    renderer.render(scene, camera);
    const url = renderer.domElement.toDataURL('image/png');
    $('shotImg').src = url; $('shotSave').href = url;
    const f = $('flash'); f.style.transition = 'none'; f.style.opacity = 0.35;   // 轻轻一亮，不闪烁
    requestAnimationFrame(() => { f.style.transition = 'opacity .8s'; f.style.opacity = 0; });
    togglePopup('shot', true);
  };

  // ---------- 声音：环境音（代码合成）和音乐（CC0 / 公有领域录音），都默认关闭；见 sound.js ----------
  const sound = setupSound(S, { ambBtn: $('ambBtn'), musBtn: $('musBtn'), info: $('musInfo'), wind: () => windK, zone: () => inGallery ? 'gallery' : 'field' });

  // ---------- 语音导览（场景文件夹 audio/ 里有录音才显示按钮；播放时环境音调小、音乐暂停） ----------
  setupGuide(S, { btn: $('audioBtn'), box: $('guideBox'), duck: on => sound.guide(on) });

  // ---------- 细节放大：双指 / 滚轮放大，拖动查看 ----------
  const zoom = $('zoom'), zStage = $('zoomStage'), zImg = $('zoomImg'), Z_MAX = 6;
  let zs = 1, zx = 0, zy = 0, zbw = 0, zbh = 0, zWasWalking = false, lastTap = 0;
  const zPtrs = new Map();
  let zPrev = null;   // 上一次两指的距离和中点
  function zFit() {
    const W = zStage.clientWidth, Hh = zStage.clientHeight, a = (zImg.naturalWidth || 4) / (zImg.naturalHeight || 3);
    if (W / Hh > a) { zbh = Hh; zbw = Hh * a; } else { zbw = W; zbh = W / a; }
    zImg.style.width = zbw + 'px'; zImg.style.height = zbh + 'px';
  }
  function zApply() {   // 不让图片被拖出画面
    const W = zStage.clientWidth, Hh = zStage.clientHeight, w = zbw * zs, h = zbh * zs;
    zx = w <= W ? (W - w) / 2 : Math.min(0, Math.max(W - w, zx));
    zy = h <= Hh ? (Hh - h) / 2 : Math.min(0, Math.max(Hh - h, zy));
    zImg.style.transform = `translate(${zx}px, ${zy}px) scale(${zs})`;
  }
  function zoomAt(ns, cx, cy) {   // 以手指 / 鼠标所在的点为中心放大
    ns = Math.max(1, Math.min(Z_MAX, ns));
    const r = zStage.getBoundingClientRect(), px = cx - r.left, py = cy - r.top;
    zx = px - (px - zx) * ns / zs; zy = py - (py - zy) * ns / zs; zs = ns; zApply();
  }
  function zReset() { zFit(); zs = 1; zApply(); }
  const zCenter = () => { const r = zStage.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  function openZoom(src) {
    zWasWalking = walking; walking = false; for (const k in keys) keys[k] = false;
    zoom.classList.remove('hidden');
    if (zImg.getAttribute('src') !== src) { zImg.onload = zReset; zImg.src = src; }
    zReset();
  }
  function closeZoom() { zoom.classList.add('hidden'); zPtrs.clear(); walking = zWasWalking; }
  document.addEventListener('click', e => { const t = e.target.closest('[data-zoom]'); if (t) openZoom(t.dataset.zoom); });
  $('zoomClose').onclick = closeZoom;
  $('zoomIn').onclick = () => zoomAt(zs * 1.6, ...zCenter());
  $('zoomOut').onclick = () => zoomAt(zs / 1.6, ...zCenter());
  $('zoomReset').onclick = zReset;
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && !zoom.classList.contains('hidden')) closeZoom(); });
  zStage.addEventListener('wheel', e => { e.preventDefault(); zoomAt(zs * Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });
  zStage.addEventListener('pointerdown', e => {
    zStage.setPointerCapture(e.pointerId); zPtrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); zPrev = null;
    const now = performance.now();   // 双击 / 双击屏幕：放大或还原
    if (zPtrs.size === 1 && now - lastTap < 300) { zs > 1.05 ? zReset() : zoomAt(2.5, e.clientX, e.clientY); lastTap = 0; } else lastTap = now;
  });
  zStage.addEventListener('pointermove', e => {
    const p = zPtrs.get(e.pointerId); if (!p) return;
    if (zPtrs.size === 1) { zx += e.clientX - p.x; zy += e.clientY - p.y; zApply(); }
    p.x = e.clientX; p.y = e.clientY;
    if (zPtrs.size === 2) {
      const [a, b] = [...zPtrs.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      if (zPrev) { zx += mx - zPrev.mx; zy += my - zPrev.my; zoomAt(zs * d / zPrev.d, mx, my); }
      zPrev = { d, mx, my };
    }
  });
  const zUp = e => { zPtrs.delete(e.pointerId); zPrev = null; };
  zStage.addEventListener('pointerup', zUp); zStage.addEventListener('pointercancel', zUp);

  // 点画面边缘看卡片（edgeCard，比如修拉画出来的边框）：在“对照原画”和“放大看细节”里，点原画四周 edge（0–1）以内的地方，弹出这张卡片
  const EC = S.edgeCard && S.cards[S.edgeCard.card] ? S.edgeCard : null;
  if (EC) {
    const onEdge = (img, x, y) => {
      const r = img.getBoundingClientRect(), u = (x - r.left) / r.width, v = (y - r.top) / r.height, d = EC.edge || 0.04;
      return u >= 0 && u <= 1 && v >= 0 && v <= 1 && (u < d || u > 1 - d || v < d || v > 1 - d);
    };
    const edgeShow = () => { showCard(EC.card); card.classList.add('over'); };   // over：卡片显示在弹窗和放大画面的上面
    $('compare').querySelector('img').addEventListener('click', e => { if (onEdge(e.currentTarget, e.clientX, e.clientY)) { e.stopPropagation(); edgeShow(); } });
    const paintSrcs = [(S.zoom && S.zoom.image) || S.painting.image, S.painting.image];
    let tap = null;
    zStage.addEventListener('pointerdown', e => { tap = zPtrs.size === 1 ? { x: e.clientX, y: e.clientY } : null; });
    zStage.addEventListener('pointerup', e => {
      if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 6 && paintSrcs.includes(zImg.getAttribute('src')) && onEdge(zImg, e.clientX, e.clientY)) edgeShow();
      tap = null;
    });
  }

  // ---------- 手机摇杆 ----------
  const joy = $('joy'), knob = $('knob'), joyMove = { x: 0, y: 0 };
  let joyId = null;
  function setKnob(e) {
    const rect = joy.getBoundingClientRect();
    let dx = e.clientX - (rect.left + rect.width / 2), dy = e.clientY - (rect.top + rect.height / 2);
    const len = Math.hypot(dx, dy), max = 40;
    if (len > max) { dx *= max / len; dy *= max / len; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`; joyMove.x = dx / max; joyMove.y = dy / max;
  }
  joy.addEventListener('pointerdown', e => { joyId = e.pointerId; joy.setPointerCapture(joyId); setKnob(e); hideHint(); });
  joy.addEventListener('pointermove', e => { if (e.pointerId === joyId) setKnob(e); });
  const joyEnd = e => { if (e.pointerId !== joyId) return; joyId = null; joyMove.x = joyMove.y = 0; knob.style.transform = ''; };
  joy.addEventListener('pointerup', joyEnd); joy.addEventListener('pointercancel', joyEnd);
  const hint = $('hint');
  let hintHidden = false;
  function hideHint() { if (!hintHidden) { hintHidden = true; hint.style.opacity = 0; } }   // 操作提示：点任意处、走动或 4 秒后淡出

  // ---------- 画家视角：站上去 → 对准原画构图 + 叠加滑杆 ----------
  function paintingRect() {
    const W = window.innerWidth, Hh = window.innerHeight, A = W / Hh;
    if (VIEW.painter === false) return { x: 0, y: 0, w: W, h: Hh, fov: VIEW.fov };   // 没有画家视角的场景（比如橘园的睡莲展厅）：整个屏幕
    if (A >= VIEW.aspect) { const w = Hh * VIEW.aspect; return { x: (W - w) / 2, y: 0, w, h: Hh, fov: VIEW.fov }; }
    const h = W / VIEW.aspect, fov = 2 * Math.atan(Math.tan(VIEW.fov * Math.PI / 360) * VIEW.aspect / A) * 180 / Math.PI;
    return { x: 0, y: (Hh - h) / 2, w: W, h, fov };
  }
  function placeRect(el) { const r = paintingRect(); Object.assign(el.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }); }
  const vpOverlay = $('vpOverlay'), vpPanel = $('vpPanel'), vpSlider = $('vpSlider');
  vpSlider.oninput = () => { vpOverlay.style.opacity = vpSlider.value / 100; $('vpVal').textContent = vpSlider.value + '%'; };
  let view = 'none', needExit = false, alignFrom = null, alignT = 0, filmFov = null;
  function enterView() { view = 'aligning'; alignT = 0; alignFrom = { x: player.x, z: player.z, yaw: player.yaw, pitch: player.pitch, fov: camera.fov }; }
  // “原画叠加”面板：刚走进画里时不弹出（这时本来就站在视角点上）；离开过一次以后，再走到视角点上才自动弹出，
  // 离开视角点 3 秒后自动收起。点 × 关闭后，这次参观不再自动弹出，只能点按钮栏里的“原画叠加”手动打开
  let vpAuto = false, vpDismissed = false, vpTimer = null;
  const vpShow = on => { clearTimeout(vpTimer); vpPanel.classList.toggle('show', on); $('vpBtn').classList.toggle('on', on); };
  function leaveView() {
    if (view === 'none') return; view = 'none'; mirrorArmed = true; needExit = true; vpOverlay.style.display = 'none';
    vpAuto = true; clearTimeout(vpTimer); if (vpPanel.classList.contains('show')) vpTimer = setTimeout(() => vpShow(false), 3000);
  }
  $('vpClose').onclick = () => { vpDismissed = true; vpShow(false); };
  $('vpBtn').onclick = () => {
    if (vpPanel.classList.contains('show')) { vpShow(false); return; }
    vpShow(true); if (view === 'none') enterView();   // 不在视角点上：先走回视角点
  };
  function showAligned() {
    view = 'aligned'; placeRect(vpOverlay); vpOverlay.style.display = 'block';
    if (vpAuto && !vpDismissed) vpShow(true); else clearTimeout(vpTimer);
    if (mirrorObj && mirrorArmed && !mirrorSeen) { mirrorSeen = true; togglePopup('mirror', true); track('exclusive-' + S.id); }   // 站到画家视角点：镜子放大
  }
  // 独家发现“镜子里的人”（mirror）：站到画家视角点时（或点按钮），把原画上 crop 这一块（镜子）放大显示，配上文字
  // 独家发现“数一数”：打开后，点画里的人一个一个数，头顶出现数字；全部数完显示 done 的文字
  const countObj = S.exclusive && S.exclusive.type === 'count' ? S.exclusive : null;
  let counting = false, counted = 0;
  function numberSprite(n) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const g = cv.getContext('2d');
    g.fillStyle = 'rgba(255,243,176,.92)'; g.beginPath(); g.arc(64, 64, 58, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1c1c1e'; g.font = '600 64px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 64, 70);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
    const bs = (countObj && countObj.badgeScale) || 0.22;   // badgeScale：数字的大小（离得近的场景写小一点）
    sp.scale.set(bs, bs, 1); sp.renderOrder = 10; sp.userData.noPaint = true; sp.userData.noDepth = true; return sp;
  }
  function showCount() {
    const lbl = countObj.counter;   // 可以自己写计数的说法，比如 { zh: "找到 {n} 只", en: "{n} found" }
    $('countN').innerHTML = lbl ? ui(lbl.zh.replace('{n}', counted), lbl.en.replace('{n}', counted)) : ui(`已数 ${counted} 位`, `${counted} counted`);
    $('countDone').classList.toggle('hidden', counted < countables.length);
  }
  function countOne(c) {
    if (c.userData.counted) return;
    c.userData.counted = true; counted++;
    const box = new THREE.Box3().setFromObject(c), sp = numberSprite(counted);
    sp.position.set((box.min.x + box.max.x) / 2, box.max.y + ((countObj && countObj.badgeScale) || 0.22) * 0.8, (box.min.z + box.max.z) / 2);
    scene.add(sp); c.userData.badge = sp; showCount();
    const cr = c.userData.countCrop, P = S.painting;   // 放大原画上的这一块（只是放大原画）
    $('countZoom').innerHTML = cr ? `<div class="mirror-zoom count-zoom" role="img" style="background-image:url('${P.image}');aspect-ratio:${(cr.w * P.width) / (cr.h * P.height)};background-size:${100 / cr.w}% ${100 / cr.h}%;background-position:${cr.x / (1 - cr.w) * 100}% ${cr.y / (1 - cr.h) * 100}%"></div>` : '';
    if (counted === countables.length) track('exclusive-done-' + S.id);
  }
  if (countObj) {
    $('countBtn').onclick = () => {
      counting = !counting;
      $('countBtn').classList.toggle('on', counting); $('countPanel').classList.toggle('hidden', !counting);
      for (const c of countables) if (c.userData.badge) c.userData.badge.visible = counting;
      if (counting) { card.style.display = 'none'; showCount(); track('exclusive-' + S.id); }
    };
    onLang(() => { if (counting) showCount(); });
  }

  // 独家发现“一幅画，几个名字”（titles）：按一下换一个画名（items：title、date），画面不变；换完一轮后关上
  const titlesObj = S.exclusive && S.exclusive.type === 'titles' ? S.exclusive : null;
  if (titlesObj) {
    let ti = -1;
    const showT = () => { const it = titlesObj.items[ti]; $('titlesNow').innerHTML = it ? `<b>${bi(it.title, ' / ')}</b>${it.date ? ` <small>${bi(it.date, ' / ')}</small>` : ''}` : ''; };
    $('titlesBtn').onclick = () => {
      ti = ti + 1 >= titlesObj.items.length ? -1 : ti + 1;
      const on = ti >= 0;
      $('titlesBtn').classList.toggle('on', on); $('titlesPanel').classList.toggle('hidden', !on);
      if (on) { card.style.display = 'none'; showT(); if (ti === 0) track('exclusive-' + S.id); if (ti === titlesObj.items.length - 1 && titlesObj.card && S.cards[titlesObj.card]) { found.add(titlesObj.card); updateProgress(); } }
    };
    onLang(() => { if (ti >= 0) showT(); });
  }
  // 独家发现“放大镜”（loupe）：弹出原画，手指或鼠标在画上移动，放大镜跟着放大那一块（zoom 倍）
  const loupeObj = S.exclusive && S.exclusive.type === 'loupe' ? S.exclusive : null;
  if (loupeObj) {
    popups.loupe = $('loupe');
    const pic = $('loupe').querySelector('.loupe-pic'), lens = pic.querySelector('.loupe-lens'), Z = loupeObj.zoom || 3.5;
    lens.style.backgroundImage = `url("${S.painting.image}")`;
    pic.style.maxWidth = `calc(70vh * ${S.painting.width / S.painting.height})`; pic.style.margin = '0 auto';   // 画不超过屏幕高度的 70%
    const moveLens = e => {
      const r = pic.getBoundingClientRect(), x = Math.max(0, Math.min(r.width, e.clientX - r.left)), y = Math.max(0, Math.min(r.height, e.clientY - r.top));
      lens.style.left = x + 'px'; lens.style.top = y + 'px';
      lens.style.backgroundSize = `${r.width * Z}px ${r.height * Z}px`;
      lens.style.backgroundPosition = `${-(x * Z - lens.offsetWidth / 2)}px ${-(y * Z - lens.offsetHeight / 2)}px`;
      lens.style.opacity = 1;
    };
    pic.addEventListener('pointerdown', e => { pic.setPointerCapture(e.pointerId); moveLens(e); });
    pic.addEventListener('pointermove', moveLens);
    // alt：弹窗里多一个开关，把原画换成另一张图（比如示意图），说明文字也跟着换；card：说明文字用这张卡片的内容
    if (loupeObj.alt) {
      const img = pic.querySelector('img'), note = $('loupeNote'), A = loupeObj.alt;
      const baseNote = loupeObj.note || S.cards[loupeObj.card].text;
      let alt = false;
      const show = () => {
        const src = alt ? A.image : S.painting.image;
        img.src = src; lens.style.backgroundImage = `url("${src}")`;
        if (note) note.innerHTML = bi(alt ? A.note : baseNote, ' / ');
        $('loupeAlt').innerHTML = `✦ ${alt ? ui(A.back.zh, A.back.en) : ui(A.label.zh, A.label.en)}`;
      };
      $('loupeAlt').onclick = () => { alt = !alt; show(); };
      new Image().src = A.image;   // 先加载好，切换时不闪
    }
    // 有 card 时：弹窗里显示了这张卡片的文字，就算发现了这张卡片
    $('loupeBtn').onclick = () => { togglePopup('loupe'); if (loupeObj.card && popups.loupe.style.display === 'block') { found.add(loupeObj.card); updateProgress(); }   if (popups.loupe.style.display === 'block') { track('exclusive-' + S.id); const r = pic.getBoundingClientRect(); moveLens({ clientX: r.left + r.width * (loupeObj.start ? loupeObj.start[0] : 0.5), clientY: r.top + r.height * (loupeObj.start ? loupeObj.start[1] : 0.5) }); } };
  }

  // 独家发现“走近，走远”（distance）：弹出原画，滑杆从“走远”（整幅画）拉到“走近”（放大 zoom 倍，看清一个个小点）；
  //   focus 是放大时对准的位置（0–1），拖动画面可以换位置。只是放大原画，不改变画的样子
  const distObj = S.exclusive && S.exclusive.type === 'distance' ? S.exclusive : null;
  if (distObj) {
    popups.distance = $('distance');
    const frame = $('distance').querySelector('.dist-frame'), img = frame.querySelector('img'), range = $('distRange'), Z = distObj.zoom || 8;
    frame.style.maxWidth = `calc(60vh * ${S.painting.width / S.painting.height})`; frame.style.margin = '0 auto';
    let fx = (distObj.focus || [0.5, 0.5])[0], fy = (distObj.focus || [0.5, 0.5])[1], used = false;
    const show = () => {
      const k = Math.pow(Z, range.value / 1000);   // 1（整幅）→ Z 倍
      // 放大后画面不露出边：焦点限制在能看到的范围里
      const h = 0.5 / k, x = Math.min(1 - h, Math.max(h, fx)), y = Math.min(1 - h, Math.max(h, fy));
      img.style.transformOrigin = '0 0';
      img.style.transform = `translate(${(0.5 - x * k) * 100}%, ${(0.5 - y * k) * 100}%) scale(${k})`;
    };
    range.addEventListener('input', () => { show(); if (!used) { used = true; track('exclusive-' + S.id); } });
    let drag = null;
    frame.addEventListener('pointerdown', e => { frame.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, fx, fy }; });
    frame.addEventListener('pointermove', e => {
      if (!drag) return;
      const r = frame.getBoundingClientRect(), k = Math.pow(Z, range.value / 1000);
      fx = Math.min(1, Math.max(0, drag.fx - (e.clientX - drag.x) / r.width / k)); fy = Math.min(1, Math.max(0, drag.fy - (e.clientY - drag.y) / r.height / k)); show();
    });
    frame.addEventListener('pointerup', () => { drag = null; });
    $('distBtn').onclick = () => { togglePopup('distance'); show(); };
  }

  // 独家发现“坐到空椅子上”（sit）：走到 chair 旁边，镜头慢慢降到坐着的高度（eye），转头看向 look（画里的人），显示 note；一走动就站起来
  const sitObj = S.exclusive && S.exclusive.type === 'sit' ? S.exclusive : null;
  let seated = false, sitK = 0, sitMove = null;
  function standUp() { if (!seated) return; seated = false; sitMove = null; $('sitNote').classList.remove('show'); $('sitBtn').classList.remove('on'); }
  if (sitObj) $('sitBtn').onclick = () => {
    if (seated) { standUp(); return; }
    leaveView(); hideHint(); card.style.display = 'none';
    const [cx, cz] = sitObj.chair, [lx, ly, lz] = sitObj.look, dx = lx - cx, dz = lz - cz;
    sitMove = { t: 0, from: { x: player.x, z: player.z, yaw: player.yaw, pitch: player.pitch },
      to: { x: cx, z: cz, yaw: Math.atan2(dx, -dz), pitch: Math.atan2(ly - sitObj.eye, Math.hypot(dx, dz)) } };
    seated = true; $('sitBtn').classList.add('on'); track('exclusive-' + S.id);
  };
  // 独家发现“走到某处”（walkTo）：按按钮，慢慢走到 spot、转头看 look；走到那里（自己走过去也算），显示卡片 card。只是在空间里走动，不改变原画
  const walkObj = S.exclusive && S.exclusive.type === 'walkTo' ? S.exclusive : null;
  let walkMove = null, walkShown = false;
  if (walkObj) $('walkToBtn').onclick = () => {
    leaveView(); hideHint(); card.style.display = 'none'; walkShown = false;
    const [sx, sz] = walkObj.spot, [lx, ly, lz] = walkObj.look, dx = lx - sx, dz = lz - sz;
    walkMove = { t: 0, start: performance.now(), from: { x: player.x, z: player.z, yaw: player.yaw, pitch: player.pitch },
      to: { x: sx, z: sz, yaw: Math.atan2(dx, -dz), pitch: Math.atan2(ly - player.eye, Math.hypot(dx, dz)) } };
    $('walkToBtn').classList.add('on'); track('exclusive-' + S.id);
  };
  const mirrorObj = S.exclusive && S.exclusive.type === 'mirror' ? S.exclusive : null;
  let mirrorSeen = false, mirrorArmed = false;   // 刚走进画里时也站在视角点上：先不弹出，离开过一次再回来才弹出
  if (mirrorObj) {
    popups.mirror = $('mirror');
    $('mirrorBtn').onclick = () => { if (view === 'aligned') togglePopup('mirror', true); else { mirrorSeen = false; mirrorArmed = true; enterView(); } };
  }

  // ---------- 开场：原画（和 3D 画面完全重合）→ 淡出 → 站在画里 ----------
  const intro = $('intro'), introImg = $('introImg');
  placeRect(introImg);
  wireIntroText();   // 首屏文字可以收起
  const introFail = () => { introImg.classList.add('hidden'); $('introMissing').classList.remove('hidden'); };
  introImg.addEventListener('error', introFail, { once: true });
  if (introImg.complete && introImg.naturalWidth === 0) introFail();
  camera.fov = paintingRect().fov; camera.updateProjectionMatrix();
  let introT = -1;
  $('enter').onclick = () => { intro.classList.add('fade'); introT = 0; track('step-inside-' + S.id); };
  oneMinute($('oneMin'));   // 一分钟看一幅画（可选）
  cleanToggle($('tools'));   // 隐藏按钮（录屏、截图用）
  setupShareCard(S);   // 分享链接、分享图（share.js）
  markSeen(S.id);      // “随机走进一幅”不再挑这幅（本次浏览）
  mountSubscribe();    // 结尾的订阅框（没设置邮件服务时不显示）
  setupPersonal(S);    // 收藏、看画护照盖章（personal.js）
  setupJourney(S);     // 从“艺术故事”“画中侦探”进来（journey.js）
  addEventListener('pointerdown', () => { if (document.body.classList.contains('in-room')) hideHint(); });
  function finishIntro() {
    intro.style.display = 'none'; walking = true;
    document.body.classList.add('in-room'); hint.style.opacity = 1; setTimeout(hideHint, 4000);
    player.x = VIEW.x; player.z = VIEW.z; showAligned();
    const openCard = new URLSearchParams(location.search).get('card');   // 从别的场景链接过来：?card=floor 打开那张卡片
    if (openCard && S.cards[openCard]) setTimeout(() => showCard(openCard), 1500);
  }
  const ease = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const lerpAngle = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

  // ---------- 结尾：三幕 + 最后一屏 ----------
  const gallery = $('gallery'), E = S.ending;
  for (const v of E.versions) {
    const fig = document.createElement('figure');
    if (!v.image && v.link) {   // 没有放在网站上的版本：链接到博物馆官网
      fig.innerHTML = `<a class="ph ext" href="${v.link.href}" target="_blank" rel="noopener">${ui(v.link.label.zh, v.link.label.en)} ↗</a><figcaption>${bi(v.caption, ' / ')}</figcaption>`;
      $('versions').append(fig); continue;
    }
    const img = document.createElement('img');
    img.src = v.image; img.loading = 'lazy'; img.className = 'zoomable'; img.dataset.zoom = v.image;
    img.dataset.altZh = textOf(v.caption, 'zh'); img.dataset.altEn = textOf(v.caption, 'en'); img.alt = textOf(v.caption, lang);
    onMissing(img, missing(v.image), 'ph');
    const cap = document.createElement('figcaption'); cap.innerHTML = bi(v.caption, ' / ') + (v.credit ? `<br><small class="img-credit">${bi(v.credit, ' / ')}</small>` : '');
    fig.append(img, cap); $('versions').append(fig);
  }
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) e.target.classList.add('seen'); }), { root: gallery, threshold: 0.25 });
  document.querySelectorAll('.act').forEach(a => io.observe(a));
  document.querySelectorAll('.next').forEach(b => b.onclick = () => $(b.dataset.next).scrollIntoView({ behavior: 'smooth' }));
  const cmp = $('cmp');   // 只有一个版本时没有“找不同”
  let setCmpImages = () => {};
  if (cmp) {
    const CV = E.versions.filter(v => v.image);   // 只对比放在网站上的图
    CV.forEach((v, i) => { $('cmpA').add(new Option('', i)); $('cmpB').add(new Option('', i)); });
    $('cmpA').value = 0; $('cmpB').value = Math.min(1, CV.length - 1);
    const imgA = $('cmpImgA'), imgB = $('cmpImgB'), line = $('cmpLine');
    setCmpImages = () => {
      const a = CV[$('cmpA').value], b = CV[$('cmpB').value];
      imgA.src = a.image; $('cmpTagA').textContent = textOf(a.short, lang);
      imgA.onload = () => {   // 对比框的比例跟着左边那张画，不留空白；竖的画不超过屏幕高度的 75%
        const r = imgA.naturalWidth / imgA.naturalHeight;
        cmp.style.aspectRatio = `${imgA.naturalWidth} / ${imgA.naturalHeight}`; cmp.style.width = `min(820px, 100%, ${Math.round(75 * r)}vh)`;
      };
      imgB.src = b.image; $('cmpTagB').textContent = textOf(b.short, lang);
      document.querySelectorAll('#cmpA option, #cmpB option').forEach(o => o.textContent = textOf(CV[o.value].short, lang));
    };
    $('cmpA').onchange = $('cmpB').onchange = setCmpImages;
    function setCmp(pct) { pct = Math.max(0, Math.min(100, pct)); imgB.style.clipPath = `inset(0 0 0 ${pct}%)`; line.style.left = pct + '%'; }
    let cmpDrag = false;
    const cmpAt = e => { const r = cmp.getBoundingClientRect(); setCmp((e.clientX - r.left) / r.width * 100); };
    cmp.addEventListener('pointerdown', e => { cmpDrag = true; cmp.setPointerCapture(e.pointerId); cmpAt(e); });
    cmp.addEventListener('pointermove', e => { if (cmpDrag) cmpAt(e); });
    cmp.addEventListener('pointerup', () => { cmpDrag = false; });
    cmp.addEventListener('pointercancel', () => { cmpDrag = false; });
    setCmpImages(); setCmp(50);
  }
  onLang(() => { updateProgress(); setCmpImages(); });
  updateProgress();

  $('endBtn').onclick = () => {
    track('ending-' + S.id);   // 访问统计：看故事结局
    walking = false; for (const k in keys) keys[k] = false;
    card.style.display = 'none'; for (const k in popups) togglePopup(k, false); leaveView();
    gallery.style.display = 'block';
    gallery.style.scrollBehavior = 'auto'; gallery.scrollTop = 0; gallery.style.scrollBehavior = '';
    requestAnimationFrame(() => gallery.classList.add('show'));
  };
  $('backRoom').onclick = () => { gallery.classList.remove('show'); setTimeout(() => { gallery.style.display = 'none'; walking = true; }, 900); };

  // ---------- 每一帧 ----------
  const clock = new THREE.Clock(), introZ = player.z;
  const windObj = S.exclusive && S.exclusive.type === 'wind' ? S.exclusive : null;
  let windOn = false, windK = 0;
  if (windObj) $('windBtn').onclick = () => {
    windOn = !windOn; $('windBtn').classList.toggle('on', windOn);
    if ($('revealNote')) $('revealNote').classList.toggle('show', windOn);   // “这是示意”
    if (windOn && windObj.card) showCard(windObj.card);
  };
  // 独家发现“画布下的秘密”（reveal）：打开后，后来被画家盖掉的东西以半透明轮廓出现（自己画的示意图）
  // shapes：每一个 { at: [x, y, z], rot, label: {zh, en}, labelAt: [x, y, z], parts: [...] }，parts 里每一项是：
  //   ['box', 宽, 高, 深, x, y, z]、['cyl', 上半径, 下半径, 高, x, y, z]：半透明的轮廓
  //   ['glow', 宽, 高, x, y, z, 转角]：一块发光的面（比如看不见的窗户亮起来）
  //   ['line', x1, y1, z1, x2, y2, z2]：一条虚线（比如光线、影子的方向）
  const revealObj = S.exclusive && S.exclusive.type === 'reveal' ? S.exclusive : null;
  let revealOn = false, revealK = 0;
  const revealGroup = new THREE.Group(), revealMats = [];
  if (revealObj) {
    revealGroup.visible = false; scene.add(revealGroup);
    const fill = new THREE.MeshBasicMaterial({ color: revealObj.color || '#fffbe8', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    const edge = new THREE.LineBasicMaterial({ color: revealObj.line || '#fff3b0', transparent: true, opacity: 0, depthTest: false });
    const glow = new THREE.MeshBasicMaterial({ color: revealObj.glow || '#fff4c8', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const dash = new THREE.LineDashedMaterial({ color: revealObj.line || '#fff3b0', dashSize: 0.06, gapSize: 0.04, transparent: true, opacity: 0, depthTest: false });
    revealMats.push([fill, 0.3], [edge, 1], [glow, 0.85], [dash, 1]);
    const labels = [];
    for (const it of revealObj.shapes || []) {
      const g = new THREE.Group(); g.position.set(...it.at); g.rotation.y = it.rot || 0; revealGroup.add(g);
      for (const [kind, ...v] of it.parts) {
        if (kind === 'glow') {
          const m = new THREE.Mesh(new THREE.PlaneGeometry(v[0], v[1]), glow); m.position.set(v[2], v[3], v[4]); m.rotation.y = v[5] || 0;
          m.userData.noPaint = true; m.raycast = () => {}; g.add(m); continue;
        }
        if (kind === 'line') {
          const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(v[0], v[1], v[2]), new THREE.Vector3(v[3], v[4], v[5])]), dash);
          l.computeLineDistances(); l.raycast = () => {}; g.add(l); continue;
        }
        const geo = kind === 'cyl' ? new THREE.CylinderGeometry(v[0], v[1], v[2], 24, 1, true) : new THREE.BoxGeometry(v[0], v[1], v[2]);
        const m = new THREE.Mesh(geo, fill); m.position.set(...(kind === 'cyl' ? v.slice(3) : v.slice(3)));
        m.userData.noPaint = true; m.raycast = () => {};   // 不挡住点击
        const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), edge); e.raycast = () => {}; m.add(e); g.add(m);
      }
      if (it.label) {
        const mat = new THREE.SpriteMaterial({ transparent: true, depthTest: false, sizeAttenuation: false, opacity: 0 });
        const sp = new THREE.Sprite(mat); sp.scale.set(0.26, 0.065, 1); sp.position.set(...(it.labelAt || [0, 0.4, 0])); sp.raycast = () => {};
        g.add(sp); labels.push([mat, it.label]); revealMats.push([mat, 1]);
      }
    }
    const setLabels = () => labels.forEach(([mat, l]) => { mat.map = labelSprite(lang === 'en' ? [l.en] : lang === 'zh' ? [l.zh] : [l.zh, l.en]); mat.needsUpdate = true; });
    setLabels(); onLang(setLabels);
    $('revealBtn').onclick = () => {
      revealOn = !revealOn; $('revealBtn').classList.toggle('on', revealOn);
      if ($('revealNote')) $('revealNote').classList.toggle('show', revealOn);
      if ($('todaySwitch')) { $('todaySwitch').classList.toggle('hidden', !revealOn); if (!revealOn) setToday(0); }
      if (revealOn && revealObj.card) showCard(revealObj.card);
    };
  }
  // 独家发现：几个开关（toggles）。每个开关让 targets 里的物体（按 id）慢慢淡出 / 淡入；
  //   lines：开关打开时浮现的线（原画上的位置，比如画面的分割线）；
  //   paintAlt：同时把投影的原画换成改过的那一版（示意）；note：打开时显示的说明；card：打开时显示的卡片；noPaint：这些物体不贴原画（比如窗框和铁栏）
  const togObj = S.exclusive && S.exclusive.type === 'toggles' ? S.exclusive : null;
  const toggles = [];
  if (togObj) for (const t of togObj.toggles) if (t.spot) {   // spot：{ at: [x, y, z], radius, dark }，只有灯附近亮着；或者 { uv: [x, y]（原画上的位置，0–1，从左上角量）, radius（占画面高度的比例）, dark }
    if (t.spot.at) projUniforms.uSpotPos.value.set(...t.spot.at);
    if (t.spot.uv) projUniforms.uSpotUV.value.set(t.spot.uv[0], 1 - t.spot.uv[1], 1);
    projUniforms.uSpotR.value = t.spot.radius || 1.5; projUniforms.uSpotDark.value = t.spot.dark ?? 0.18;
  }
  if (togObj) togObj.toggles.forEach((t, i) => {
    const meshes = [];
    const ids = [...(t.targets || []).map(id => [id, false]), ...(t.reveal || []).map(id => [id, true])];   // reveal：开关打开时慢慢浮现的物体（平时看不见）
    const revIds = t.reveal || [];   // stagger：浮现的物体按 reveal 里的顺序一个接一个亮起（每个比前一个晚 stagger 的一段）
    for (const [id, rev] of ids) named[id] && named[id].traverse(o => {
      if (rev) o.userData.revealIdx = revIds.indexOf(id);
      if (!o.material) return;
      if (o.userData.paintMat) {   // 贴原画的物体：两种模式的材质各复制一份，只淡出这个物体
        const wasFlat = o.material === o.userData.flatMat;
        o.userData.flatMat = o.userData.flatMat.clone(); o.userData.flatMat.transparent = true;
        const pm = o.userData.paintMat.clone(); for (const k in projUniforms) pm.uniforms[k] = projUniforms[k];
        pm.uniforms.uAlpha = { value: 1 }; pm.transparent = true; o.userData.paintMat = pm;
        o.material = wasFlat ? o.userData.flatMat : pm;
      } else { o.material = o.material.clone(); o.material.transparent = true; }
      o.userData.reveal = rev; meshes.push(o);
      if (rev) { o.visible = false; for (const mat of [o.material, o.userData.flatMat]) if (mat) mat.opacity = 0; }
    });
    let lines = null;   // lines：开关打开时浮现的线，写的是原画上的两个点 [x1, y1, x2, y2]（0–1），从画家视角投出去
    const at = (fx, fy) => { const d = new THREE.Vector3(fx * 2 - 1, 1 - fy * 2, 0.5).unproject(projector).sub(projector.position).normalize(); return projector.position.clone().addScaledVector(d, 2); };
    if (t.lines) {
      const pos = [], w = (t.lineWidth || 0.006) / 2;   // 每条线是一条细长的面（WebGL 的线只有 1 像素宽）
      // dash：虚线（每条线切成 dash 段，只画其中一半）
      const segs = t.dash ? t.lines.flatMap(([x1, y1, x2, y2]) => Array.from({ length: t.dash }, (_, k) => k % 2 ? null : [x1 + (x2 - x1) * k / t.dash, y1 + (y2 - y1) * k / t.dash, x1 + (x2 - x1) * (k + 1) / t.dash, y1 + (y2 - y1) * (k + 1) / t.dash]).filter(Boolean)) : t.lines;
      for (const [x1, y1, x2, y2] of segs) {
        const A = at(x1, y1), Bp = at(x2, y2), n = projector.position.clone().sub(A.clone().add(Bp).multiplyScalar(0.5));
        const side = Bp.clone().sub(A).cross(n).normalize().multiplyScalar(w);
        const q = [A.clone().add(side), A.clone().sub(side), Bp.clone().sub(side), Bp.clone().add(side)];
        for (const k of [0, 1, 2, 0, 2, 3]) pos.push(q[k].x, q[k].y, q[k].z);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      lines = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: t.lineColor || '#fff3b0', transparent: true, opacity: 0, depthTest: false, side: THREE.DoubleSide }));
      lines.renderOrder = 20; lines.visible = false; lines.userData.noPaint = true; lines.userData.noDepth = true; scene.add(lines);
    }
    // labels：开关打开时浮现的小文字牌 [{ at: [x, y]（原画上的位置，0–1）, text: { zh, en } }]，和 lines 一样从画家视角放上去
    const labels = (t.labels || []).map(l => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, opacity: 0, depthTest: false, sizeAttenuation: false }));
      const k = innerWidth < innerHeight ? 0.26 : 0.17;   // 比门牌小一点，不挡画；竖屏手机上画面小，字牌相对大一点才看得清
      sp.scale.set(k, k / 4, 1); sp.position.copy(at(l.at[0], l.at[1])); sp.renderOrder = 21; sp.visible = false;
      sp.userData.noPaint = true; sp.userData.noDepth = true; sp.raycast = () => {}; scene.add(sp); return [sp, l.text];
    });
    if (labels.length) {
      const setText = () => labels.forEach(([sp, l]) => { sp.material.map = labelSprite(lang === 'en' ? [l.en] : lang === 'zh' ? [l.zh] : [l.zh, l.en]); sp.material.needsUpdate = true; });
      setText(); onLang(setText);
    }
    const T = { t, meshes, lines, labels, on: false, now: 0 }; toggles.push(T);
    const btn = document.querySelector(`[data-toggle="${i}"]`), note = document.querySelector(`[data-toggle-note="${i}"]`);
    if (t.crop) {   // crop：这个按钮不是开关，而是弹出原画上那一块的放大（和“镜子”一样，只是放大原画），显示 text；card：算发现了这张卡片
      popups['togZoom' + i] = $('togZoom' + i);
      btn.onclick = () => {
        togglePopup('togZoom' + i);
        if (popups['togZoom' + i].style.display === 'block') { if (t.card && S.cards[t.card]) { found.add(t.card); updateProgress(); } track('exclusive-' + S.id + '-' + (t.id || i)); }
      };
      return;
    }
    btn.onclick = () => {
      T.on = !T.on; btn.classList.toggle('on', T.on); if (note) note.classList.toggle('hidden', !T.on);
      if (T.on && t.card) showCard(t.card);
      if (T.on) track('exclusive-' + S.id + '-' + (t.id || i));
    };
  });
  // 独家发现“桌边的人”（names）：开关打开后，只在 people 里写到的几个人物头上显示名字（target 是物体的 id，y 是名字的高度），点名字打开 card；其余人物不标注
  const namesObj = S.exclusive && S.exclusive.type === 'names' ? S.exclusive : null;
  let namesOn = false;
  if (namesObj) {
    const btn = $('namesBtn'), note = $('namesNote'), tags = $('nameTags');
    const tagEls = [...tags.querySelectorAll('.name-tag')], timers = [];
    btn.onclick = () => {
      namesOn = !namesOn; btn.classList.toggle('on', namesOn); note.classList.toggle('hidden', !namesOn); tags.classList.toggle('hidden', !namesOn);
      // stagger：标签一个接一个出现（每个晚 stagger 秒）
      timers.splice(0).forEach(clearTimeout);
      if (namesObj.stagger) tagEls.forEach((el, i) => { el.style.opacity = 0; if (namesOn) timers.push(setTimeout(() => { el.style.opacity = 1; }, 300 + i * namesObj.stagger * 1000)); });
      if (namesOn) track('exclusive-' + S.id);
    };
    tagEls.forEach(b => b.onclick = () => { const c = namesObj.people[+b.dataset.name].card; if (c && S.cards[c]) showCard(c); });
  }
  if (seriesTex) {
    const X = S.exclusive, range = $('seriesRange'), cap = $('seriesCap'), panel = $('seriesPanel'), main = X.start || 0;
    const setSeries = v => {
      const i = Math.min(Math.floor(v), X.items.length - 2), f = v - i;
      projUniforms.uPaint.value = seriesTex[i]; projUniforms.uPaintB.value = seriesTex[i + 1]; projUniforms.uMixB.value = f;
      const it = X.items[Math.round(v)];
      cap.innerHTML = `${it.tag ? `<span class="series-tag">${bi(it.tag, ' / ')}</span>` : ''}<b>${bi(it.title, ' / ')}</b><br>${bi(it.date, ' / ')} · ${bi(it.museum, ' / ')}`;
    };
    range.oninput = () => setSeries(range.value / 100);
    $('seriesBtn').onclick = () => {
      const on = panel.classList.toggle('hidden') === false;
      $('seriesBtn').classList.toggle('on', on);
      if (on) { setSeries(range.value / 100); track('exclusive-' + S.id); }
      else { range.value = main * 100; setSeries(main); }   // 关掉时回到这一幅
    };
  }
  // 独家发现“像1891年那样挂一排”（gallery）：按钮把观众带进旁边的展厅（spawn），一面长墙上挂着 paintings（每幅：image、title、date、museum，
  // 在墙上的中心 x、y、宽 w、高 h；墙在 wallZ，朝 +z）。走到一幅前面，屏幕上放大显示那幅画和画名；几幅都看过之后显示 note。再按一次回到画家视角
  const galObj = S.exclusive && S.exclusive.type === 'gallery' ? S.exclusive : null;
  let inGallery = false, galNow = -1;
  const galSeen = new Set();
  if (galObj) {
    const z = galObj.wallZ;
    galObj.paintings.forEach(pp => {
      const x0 = pp.x - pp.w / 2, x1 = pp.x + pp.w / 2, y0 = pp.y - pp.h / 2, y1 = pp.y + pp.h / 2;
      quad([[x0, y1, z], [x0, y0, z], [x1, y0, z], [x1, y1, z]], new THREE.MeshBasicMaterial({ map: imageTex(pp.image) }));
      box(pp.w + 0.12, pp.h + 0.12, 0.05, C.frame || '#8a6a3a', pp.x, pp.y, z - 0.02);
    });
    const btn = $('galleryBtn'), now = $('galleryNow'), note = $('galleryNote');
    btn.onclick = () => {
      inGallery = !inGallery; btn.classList.toggle('on', inGallery);
      if (inGallery) { leaveView(); Object.assign(player, { x: galObj.spawn.x, z: galObj.spawn.z, yaw: galObj.spawn.yaw || 0, pitch: 0 }); track('exclusive-' + S.id); }
      else { now.classList.add('hidden'); note.classList.add('hidden'); galNow = -1; Object.assign(player, { x: VIEW.x, z: VIEW.z + 0.18, yaw: VIEW.yaw, pitch: VIEW.pitch }); }
    };
  }
  function stepGallery() {
    if (!galObj || !inGallery) return;
    let best = -1, bd = 1e9;
    galObj.paintings.forEach((pp, i) => { const d = Math.abs(player.x - pp.x) + Math.max(0, galObj.wallZ + 1.2 - player.z) * 0; if (d < bd && d < pp.w / 2 + 0.4 && player.z - galObj.wallZ < 6) { bd = d; best = i; } });
    if (best === galNow) return;
    galNow = best; const now = $('galleryNow');
    if (best < 0) { now.classList.add('hidden'); return; }
    const pp = galObj.paintings[best];
    now.querySelector('img').src = pp.image; now.querySelector('img').alt = textOf(pp.title, lang);
    now.querySelector('.g-cap').innerHTML = `<b>${bi(pp.title, ' / ')}</b><br>${bi(pp.date, ' / ')} · ${bi(pp.museum, ' / ')}`;
    now.classList.remove('hidden'); galSeen.add(best);
    if (galSeen.size === galObj.paintings.length) $('galleryNote').classList.remove('hidden');
  }
  function stepNames() {
    if (!namesOn) return;
    const v = new THREE.Vector3();
    namesObj.people.forEach((pp, i) => {
      const el = document.querySelector(`.name-tag[data-name="${i}"]`), g = named[pp.target]; if (!g) return;
      g.getWorldPosition(v); v.y += pp.y ?? 1.9; v.project(camera);
      const on = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
      el.style.display = on ? '' : 'none';
      if (on) { el.style.left = ((v.x + 1) / 2 * innerWidth) + 'px'; el.style.top = ((1 - v.y) / 2 * innerHeight) + 'px'; }
    });
  }
  function stepToggles(dt) {
    for (const T of toggles) {
      const target = T.on ? 1 : 0; if (Math.abs(target - T.now) < 0.001) continue;
      T.now += Math.sign(target - T.now) * Math.min(Math.abs(target - T.now), dt / (T.t.duration || 2));   // 约 2 秒（duration 可以改）
      const st = T.t.stagger || 0, nRev = (T.t.reveal || []).length;
      for (const m of T.meshes) {
        let a = m.userData.reveal ? T.now : 1 - T.now;   // 淡出的物体：1 → 0；浮现的物体：0 → 1
        if (m.userData.reveal && st && nRev > 1) a = Math.min(1, Math.max(0, (T.now * (1 + st * (nRev - 1)) - st * m.userData.revealIdx)));
        for (const mat of [m.material, m.userData.flatMat]) if (mat) { mat.opacity = a; mat.depthWrite = a > 0.95; }
        if (m.userData.paintMat) { m.userData.paintMat.uniforms.uAlpha.value = a; m.userData.paintMat.depthWrite = a > 0.95; }
        m.visible = a > 0.01 && !(m.userData.outline && modeNow === 'paint');   // 描边只在“简笔画”里显示，不然开关关掉后会留下细黑线
      }
      if (T.lines) { T.lines.material.opacity = T.now; T.lines.visible = T.now > 0.01; }
      for (const [sp] of T.labels) { sp.material.opacity = T.now; sp.visible = T.now > 0.01; }
      if (T.t.paintAlt) projUniforms.uMixB.value = T.now;
      if (T.t.spot) projUniforms.uSpotK.value = T.now;
      if (Math.abs(target - T.now) < 0.001) renderProjectorDepth();   // 淡出 / 淡入完了：重新判断哪些表面能照到原画
    }
  }
  // 独家发现“换一种光”（light）：滑杆从清晨拖到傍晚，原画的颜色乘上 tint、再加上 lift（stops 里每一站一组，中间平滑过渡）
  const lightObj = S.exclusive && S.exclusive.type === 'light' ? S.exclusive : null;
  if (lightObj) {
    const ST = lightObj.stops, n = ST.length - 1;
    const setLight = v => {
      const f = Math.min(n - 1e-6, Math.max(0, v * n)), i = Math.floor(f), k = f - i, a = ST[i], b = ST[i + 1];
      const mix = (p, q, d) => [0, 1, 2].map(j => (p || [d, d, d])[j] + (((q || [d, d, d])[j]) - ((p || [d, d, d])[j])) * k);
      projUniforms.uTint.value.set(...mix(a.tint, b.tint, 1)); projUniforms.uLift.value.set(...mix(a.lift, b.lift, 0));
    };
    let lightUsed = false;
    $('lightRange').addEventListener('input', e => { setLight(e.target.value / 1000); if (!lightUsed) { lightUsed = true; track('exclusive-' + S.id); } });
    $('lightBtn').onclick = () => {
      const on = $('lightPanel').classList.toggle('hidden') === false;
      $('lightBtn').classList.toggle('on', on);
      setLight(on ? $('lightRange').value / 1000 : (lightObj.start ?? 0.5));
      if (on && lightObj.card) showCard(lightObj.card);
    };
    setLight(lightObj.start ?? 0.5);
  }
  // 独家发现“找回的光”（ceilingLight）：在 then（比如 1960 年代：天花板被盖住，只有人工灯光）和 now（今天：自然光从磨砂玻璃天花板洒下）之间切换（示意）
  //   ceiling：天花板的 id（ovalRoom 的 ceilingId，可以几个）；covered：盖住时天花板的颜色；lamps：人工灯的位置 [[x, y, z], ...]
  const ceilObj = S.exclusive && S.exclusive.type === 'ceilingLight' ? S.exclusive : null;
  let ceilTarget = 1, ceilNow = 1;
  const ceilMeshes = [], ceilLamps = [], ceilDay = new THREE.Color(), ceilNight = new THREE.Color(), hemi0 = hemi.intensity, amb0 = ambient.intensity;
  if (ceilObj) {
    for (const id of [].concat(ceilObj.ceiling || [])) if (named[id]) ceilMeshes.push(named[id]);
    if (ceilMeshes[0]) ceilDay.copy(ceilMeshes[0].material.color);
    ceilNight.set(col(ceilObj.covered || '#4a4844'));
    for (const p of ceilObj.lamps || []) { const l = new THREE.PointLight(col(ceilObj.lampColor || '#ffd49a'), 0, 14, 1); l.position.set(...p); scene.add(l); ceilLamps.push(l); }
    let used = false;
    const setCeil = v => { ceilTarget = v; document.querySelectorAll('[data-ceil]').forEach(b => b.classList.toggle('on', +b.dataset.ceil === v)); };
    document.querySelectorAll('[data-ceil]').forEach(b => b.onclick = () => { setCeil(+b.dataset.ceil); if (!used) { used = true; track('exclusive-' + S.id); } });
    $('ceilBtn').onclick = () => {
      const on = $('ceilSwitch').classList.toggle('hidden') === false;
      $('ceilBtn').classList.toggle('on', on);
      if ($('revealNote')) $('revealNote').classList.toggle('show', on);
      if (!on) setCeil(1); else if (ceilObj.card) showCard(ceilObj.card);
    };
  }
  // 独家发现“黑白”（grayscale）：整个画面变成黑白（看看颜色和亮度的关系，比如《日出·印象》里的太阳）
  const grayObj = S.exclusive && S.exclusive.type === 'grayscale' ? S.exclusive : null;
  if (grayObj) {
    let used = false;
    $('exBtn').onclick = () => {
      const on = document.body.classList.toggle('bw');
      $('exBtn').classList.toggle('on', on);
      if ($('revealNote')) $('revealNote').classList.toggle('show', on);
      if (on && !used) { used = true; track('exclusive-' + S.id); }
      if (on && grayObj.card) showCard(grayObj.card);
    };
  }
  // 独家发现“取色”（colorPicker）：点原画上的地方，读出那一小块像素的平均颜色，排成色块，并按色相归类（不预设答案）
  const pickObj = S.exclusive && S.exclusive.type === 'colorPicker' ? S.exclusive : null;
  if (pickObj) {
    popups.picker = $('picker');
    const img = $('pickImg'), cv = document.createElement('canvas'), names = new Set();
    let g2 = null;
    const ready = () => { cv.width = img.naturalWidth; cv.height = img.naturalHeight; g2 = cv.getContext('2d', { willReadFrequently: true }); g2.drawImage(img, 0, 0); };
    if (img.complete && img.naturalWidth) ready(); else img.addEventListener('load', ready);
    const HUES = [[15, '红', 'red'], [45, '橙', 'orange'], [70, '黄', 'yellow'], [165, '绿', 'green'], [255, '蓝', 'blue'], [300, '紫', 'violet'], [345, '粉', 'pink'], [361, '红', 'red']];
    const nameOf = (r, gg, b) => {   // RGB → 颜色名（色相分段；很淡的算白或灰）
      const mx = Math.max(r, gg, b) / 255, mn = Math.min(r, gg, b) / 255, l = (mx + mn) / 2, d = mx - mn;
      const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
      if (sat < 0.1 || d < 0.04) return l > 0.75 ? ['白', 'white'] : l < 0.2 ? ['黑', 'black'] : ['灰', 'grey'];
      let h = mx === r / 255 ? ((gg - b) / 255 / d) % 6 : mx === gg / 255 ? (b - r) / 255 / d + 2 : (r - gg) / 255 / d + 4;
      h = (h * 60 + 360) % 360;
      const [, zh, en] = HUES.find(([t]) => h < t); return [zh, en];
    };
    let used = false;
    img.addEventListener('click', e => {
      if (!g2) return;
      const r = img.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
      const px = Math.round(fx * cv.width), py = Math.round(fy * cv.height), R = Math.max(2, Math.round(cv.width / 300));
      const d = g2.getImageData(Math.max(0, px - R), Math.max(0, py - R), R * 2 + 1, R * 2 + 1).data;
      let rr = 0, gg = 0, bb = 0, n = 0; for (let i = 0; i < d.length; i += 4) { rr += d[i]; gg += d[i + 1]; bb += d[i + 2]; n++; }
      rr = Math.round(rr / n); gg = Math.round(gg / n); bb = Math.round(bb / n);
      const [zh, en] = nameOf(rr, gg, bb), hex = '#' + [rr, gg, bb].map(v => v.toString(16).padStart(2, '0')).join('');
      const dot = document.createElement('span'); dot.className = 'pick-dot'; dot.style.left = fx * 100 + '%'; dot.style.top = fy * 100 + '%'; dot.style.background = hex; $('pickDots').append(dot);
      const sw = document.createElement('span'); sw.className = 'pick-swatch'; sw.style.background = hex; sw.title = `${zh} · ${en} · ${hex}`; sw.innerHTML = `<span>${ui(zh, en)}</span>`; $('pickSwatches').append(sw);
      names.add(zh + '|' + en);
      const list = [...names].map(x => x.split('|'));
      $('pickFound').innerHTML = ui(`你找到了 ${list.length} 种：${list.map(x => x[0]).join('、')}`, `You found ${list.length}: ${list.map(x => x[1]).join(', ')}`);
      if (!used) { used = true; track('exclusive-' + S.id); }
    });
    $('exBtn').onclick = () => { togglePopup('picker'); if (pickObj.card) showCard(pickObj.card); };
  }
  function stepCeil(dt) {   // 慢慢变暗 / 变亮（约 2 秒）
    if (!ceilObj || Math.abs(ceilTarget - ceilNow) < 0.001) return;
    ceilNow += Math.sign(ceilTarget - ceilNow) * Math.min(Math.abs(ceilTarget - ceilNow), dt / 2);
    const k = ceilNow;   // 1 = 今天，0 = 被盖住
    for (const m of ceilMeshes) m.material.color.copy(ceilNight).lerp(ceilDay, k);
    hemi.intensity = hemi0 * (0.15 + 0.85 * k); ambient.intensity = amb0 * (0.25 + 0.75 * k);
    for (const l of ceilLamps) l.intensity = (ceilObj.lampPower ?? 1.6) * (1 - k);
  }
  function setToday(v) {   // “1658 / 今天”
    todayTarget = v;
    document.querySelectorAll('[data-today]').forEach(b => b.classList.toggle('on', +b.dataset.today === v));
  }
  document.querySelectorAll('[data-today]').forEach(b => b.onclick = () => setToday(+b.dataset.today));
  function loop() {
    requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), 0.05);
    if (gallery.classList.contains('show')) return;   // 在结尾页时不画 3D，省电
    if (revealObj) {   // 画布下的秘密：轮廓慢慢浮现 / 消失
      revealK += ((revealOn ? 1 : 0) - revealK) * Math.min(1, dt * 2.5);
      revealGroup.visible = revealK > 0.01;
      for (const [m, full] of revealMats) m.opacity = full * revealK;
    }
    if (windObj || RM.breeze) {   // 起风了：慢慢变强 / 变弱；room.breeze：一直有一点风（比如《撑阳伞的女人》）
      windK += ((windObj && windOn ? 1 : (RM.breeze || 0)) - windK) * Math.min(1, dt * 1.5);
      const t = clock.elapsedTime; projUniforms.uWind.value = windK; projUniforms.uTime.value = t;
      for (const w of swayers) { w.g.rotation.z = windK * w.amp * Math.sin(t * 2.1 + w.phase); w.g.rotation.x = windK * w.amp * 0.4 * Math.sin(t * 1.6 + w.phase * 1.3); }
    }
    if (introT >= 0 && !walking) {
      introT = Math.min(introT + dt / 1.6, 1);
      player.z = introZ + (VIEW.z - introZ) * ease(introT);
      if (introT >= 1) finishIntro();
    }
    if (walking) {
      let fwd = 0, side = 0;
      if (keys.KeyW || keys.ArrowUp) fwd += 1;
      if (keys.KeyS || keys.ArrowDown) fwd -= 1;
      if (keys.KeyD || keys.ArrowRight) side += 1;
      if (keys.KeyA || keys.ArrowLeft) side -= 1;
      fwd -= joyMove.y; side += joyMove.x;
      if (fwd || side) { hideHint(); leaveView(); standUp(); }
      const speed = (RM.walkSpeed || 1.4) * dt, sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
      const dx = (side * cos + fwd * sin) * speed, dz = (side * sin - fwd * cos) * speed;
      if (!blocked(player.x + dx, player.z)) player.x += dx;
      if (!blocked(player.x, player.z + dz)) player.z += dz;
      const dist = Math.hypot(player.x - VIEW.x, player.z - VIEW.z);
      if (dist > 0.5) needExit = false;
      if (view === 'none' && !needExit && dist < 0.3 && !fwd && !side) enterView();
    }
    if (view === 'aligning') {
      alignT = Math.min(alignT + dt, 1);
      const k = ease(alignT);
      player.x = alignFrom.x + (VIEW.x - alignFrom.x) * k; player.z = alignFrom.z + (VIEW.z - alignFrom.z) * k;
      player.yaw = lerpAngle(alignFrom.yaw, VIEW.yaw, k); player.pitch = alignFrom.pitch + (VIEW.pitch - alignFrom.pitch) * k;
      camera.fov = alignFrom.fov + (paintingRect().fov - alignFrom.fov) * k;
      if (alignT >= 1) showAligned();
    } else if (filmFov) camera.fov = filmFov;   // 录首页动图用（只在 ?debug 下）
    else if (view === 'aligned' || !walking) camera.fov = paintingRect().fov;
    else camera.fov += (70 - camera.fov) * (1 - Math.exp(-dt * 3));
    camera.updateProjectionMatrix();
    const pulse = 0.55 + 0.35 * Math.sin(performance.now() / 600);   // 圆点慢慢呼吸
    vpRing.material.opacity = pulse; vpDot.material.opacity = pulse * 0.4;
    wallMat.color.lerp(wallTarget, 1 - Math.exp(-dt * 4));
    stepToggles(dt);
    stepNames(); stepGallery();
    stepCeil(dt);
    for (const op of openers) if (walking && op.t < 1) {   // 窗页慢慢往里打开（约 1.8 秒）
      op.delay -= dt; if (op.delay > 0) continue;
      op.t = Math.min(1, op.t + dt / 1.8); const k = ease(op.t);
      for (const l of op.leaves) l.hinge.rotation.y = l.sgn * op.angle * k;
    }
    if (todayObj && Math.abs(todayTarget - todayNow) > 0.001) {   // “今天”：其他部分慢慢淡出（约 2 秒）
      todayNow += Math.sign(todayTarget - todayNow) * Math.min(Math.abs(todayTarget - todayNow), dt / 2);
      for (const m of todayMeshes) {
        m.material.opacity = 1 - todayNow; m.material.depthWrite = todayNow < 0.05; m.visible = todayNow < 0.99;
        if (m.userData.paintMat) m.userData.paintMat.uniforms.uAlpha.value = 1 - todayNow;
      }
    }
    if (fadeObj && Math.abs(fadeTarget - fadeNow) > 0.001) {   // 慢慢淡出 / 淡入（约 2 秒）
      fadeNow += Math.sign(fadeTarget - fadeNow) * Math.min(Math.abs(fadeTarget - fadeNow), dt / 2);
      for (const m of fadeMeshes) {
        m.material.opacity = 1 - fadeNow; m.material.depthWrite = fadeNow < 0.05; m.userData.fade = fadeNow; m.visible = fadeNow < 0.99;
        if (m.userData.paintMat) m.userData.paintMat.uniforms.uAlpha.value = 1 - fadeNow;
      }
    }
    for (const pt of portals) {   // 入口慢慢呼吸；房子淡出时，入口也一起消失
      const f = pt.mesh.userData.fade || 0;
      pt.mesh.material.opacity = (0.55 + 0.4 * Math.sin(performance.now() / 500)) * (1 - f); pt.sprite.visible = f < 0.5;
    }
    projUniforms.uViolet.value += (violetTarget - projUniforms.uViolet.value) * (1 - Math.exp(-dt * 4));
    if (dawnObj && walking) {   // 天亮了：待够 start 秒后，用 duration 秒慢慢变成清晨
      dawnTime += dt;
      dawn = Math.max(0, Math.min(1, (dawnTime - (dawnObj.start ?? 20)) / (dawnObj.duration ?? 120)));
      projUniforms.uDawn.value = dawn;
      hemi.color.copy(nightHemi).lerp(dawnHemi, dawn);
      for (const h of halos) h.material.opacity = 0.55 * (1 - 0.85 * dawn);
      for (const m of dawnGlass) m.material.color.copy(nightGlass).lerp(dawnGlassC, dawn);
      if (dawn >= 1 && !dawnShown) { dawnShown = true; showToast(dawnObj.message); }
      if (dawn > 0.02 && $('revealNote') && !$('revealNote').classList.contains('show')) $('revealNote').classList.add('show');   // 开始变亮时：“这是示意”
    }
    if (RM.walkEye) {   // 画家视角的眼睛比一般人高（比如站在高处）：离开视角点后，慢慢降到走路的高度
      const t = Math.min(1, Math.hypot(player.x - VIEW.x, player.z - VIEW.z) / 2);
      player.eye = VIEW.eye + (RM.walkEye - VIEW.eye) * t * t * (3 - 2 * t);
    }
    if (walkObj) {
      if (walkMove) {
        walkMove.t = Math.min(1, (performance.now() - walkMove.start) / 3000); const k = ease(walkMove.t), F = walkMove.from, T = walkMove.to;
        player.x = F.x + (T.x - F.x) * k; player.z = F.z + (T.z - F.z) * k;
        player.yaw = lerpAngle(F.yaw, T.yaw, k); player.pitch = F.pitch + (T.pitch - F.pitch) * k;
        if (walkMove.t >= 1) walkMove = null;
      }
      const near = Math.hypot(player.x - walkObj.spot[0], player.z - walkObj.spot[1]) < (walkObj.radius || 0.8);
      if (near && !walkMove && !walkShown) { walkShown = true; if (walkObj.card) showCard(walkObj.card); }
      if (!near && walkShown) { walkShown = false; $('walkToBtn').classList.remove('on'); }
    }
    if (sitObj) {   // 坐到椅子上：慢慢走过去、坐下、转头看她；站起来时眼睛慢慢升回去
      if (sitMove) {
        sitMove.t = Math.min(1, sitMove.t + dt / 2.5); const k = ease(sitMove.t), F = sitMove.from, T = sitMove.to;
        player.x = F.x + (T.x - F.x) * k; player.z = F.z + (T.z - F.z) * k;
        player.yaw = lerpAngle(F.yaw, T.yaw, k); player.pitch = F.pitch + (T.pitch - F.pitch) * k;
        if (sitMove.t >= 1) { sitMove = null; $('sitNote').classList.add('show'); }
      }
      sitK += ((seated ? 1 : 0) - sitK) * (1 - Math.exp(-dt * (seated ? 2.2 : 3)));
      const base = RM.walkEye ? player.eye : VIEW.eye;   // 站着时的眼睛高度（walkEye 每一帧都重新算）
      player.eye = base + (sitObj.eye - base) * sitK;
    }
    camera.position.set(player.x, player.eye, player.z);
    camera.rotation.set(player.pitch, -player.yaw, 0, 'YXZ');
    renderer.render(scene, camera);
  }
  loop();
  // 测试用：地址后面加 ?debug 时，可以在控制台里移动位置（普通访问不受影响）
  if (location.search.includes("debug")) window.__room = { player, setMode, leaveView, showCard, portals, camera, toggles, skipTime: s => { dawnTime += s; },
    film: fov => { walking = !fov; introT = -1; view = 'none'; vpOverlay.style.display = 'none'; filmFov = fov || null; }, viewFov: () => paintingRect().fov, VIEW };
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    placeRect(introImg); if (view === 'aligned') placeRect(vpOverlay);
    if (!zoom.classList.contains('hidden')) zReset();
  });
}
