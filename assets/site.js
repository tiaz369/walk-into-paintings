// =====================================================================
// 走进名画 · 共用的网站功能（首页、系列页、浏览页、关于页都用它）
//   - 中文 / EN / 双语 切换，浅色 / 深色 / 跟随系统 切换（记住选择）
//   - 页眉、页脚
//   - 读取 data/scenes.json 登记表，画出场景卡片
// 场景页（3D）也会用这里的语言和配色切换。
// =====================================================================
import { LAND } from './world-land.js';   // 地图的陆地轮廓

// 网站根目录（不管网站放在哪个网址下面都能找到）
export const ROOT = new URL('../', import.meta.url).href;
import { stamps, clearStamps, saved, heart, lastScene } from './personal.js';   // 看画护照、我的画廊（只存在观众自己的浏览器里）

// ---------- 双语文字 ----------
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// 英文里的画名写成 *Title*，显示成斜体（先转义，再加 <i>）
export const escItalic = s => esc(s).replace(/\*([^*]+)\*/g, '<i>$1</i>');
// { zh, en } → 两个 span；只有一种语言时就直接显示那一种
// 双语时中间加分隔符（只在双语时出现）；标题里英文会换到下一行（见 style.css 的 .sep）
export function bi(o, sep = ' · ') {
  if (o == null) return '';
  if (typeof o === 'string') return esc(o);
  if (o.zh && o.en && o.zh !== o.en) return `<span class="zh">${esc(o.zh)}</span><span class="en"><span class="zh sep">${sep}</span>${escItalic(o.en)}</span>`;
  return esc(o.zh || o.en || '');
}
// 界面上的短标签：中文/双语 显示中文，EN 显示英文
export const ui = (zh, en) => `<span class="zh">${esc(zh)}</span><span class="en-ui">${escItalic(en)}</span>`;
// 图片说明：{ zh, en } → alt 属性（切换语言时自动换）
export const altAttr = o => `alt="${esc(textOf(o, lang))}" data-alt-zh="${esc(textOf(o, 'zh'))}" data-alt-en="${esc(textOf(o, 'en'))}"`;
export const textOf = (o, lang) => (o == null ? '' : typeof o === 'string' ? o : (lang === 'en' ? (o.en || o.zh) : (o.zh || o.en)));

// ---------- 偏好设置：语言、配色 ----------
const store = {
  get(k, d) { try { return localStorage.getItem(k) || d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
};
// 第一次来（还没选过）：浏览器是中文 → 双语；其他语言 → 英文
const browserIsZh = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || '']).some(l => /^zh/i.test(l));
export let lang = store.get('wip-lang', browserIsZh ? 'both' : 'en');
const langListeners = [];
export function onLang(fn) { langListeners.push(fn); }
export function setLang(l) {
  if (!['zh', 'en', 'both'].includes(l)) l = browserIsZh ? 'both' : 'en';
  lang = l;
  document.body.classList.remove('lang-zh', 'lang-en', 'lang-both');
  document.body.classList.add('lang-' + l);
  document.documentElement.lang = l === 'en' ? 'en' : 'zh-CN';
  store.set('wip-lang', l);
  langListeners.forEach(fn => fn(l));   // 先让页面重画（比如地图），再给新内容标语言
  // 每段文字标上自己的语言（读屏软件、翻译、搜索引擎会用到）
  document.querySelectorAll('.en, .en-ui, .en-title').forEach(e => { if (!e.lang) e.lang = 'en'; });
  document.querySelectorAll('.zh').forEach(e => { if (!e.lang) e.lang = 'zh-CN'; });
  // 图片的文字说明（alt）也跟着语言换
  document.querySelectorAll('img[data-alt-en]').forEach(i => { i.alt = l === 'en' ? i.dataset.altEn : i.dataset.altZh; });
  document.querySelectorAll('[data-lang]').forEach(b => b.classList.toggle('on', b.dataset.lang === l));
}
export function setTheme(t) {
  if (!['light', 'dark', 'auto'].includes(t)) t = 'auto';
  if (t === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', t);
  document.querySelectorAll('[data-theme-btn]').forEach(b => b.classList.toggle('on', b.dataset.themeBtn === t));
  store.set('wip-theme', t);
}
export const langSwitchHTML = () => `<div class="seg" role="group" aria-label="Language">
    <button data-lang="zh">中文</button><button data-lang="en">EN</button><button data-lang="both">${ui('双语', 'Both')}</button></div>`;
export const themeSwitchHTML = () => `<div class="seg" role="group" aria-label="Theme">
    <button data-theme-btn="light">${ui('浅色', 'Light')}</button><button data-theme-btn="dark">${ui('深色', 'Dark')}</button><button data-theme-btn="auto">${ui('自动', 'Auto')}</button></div>`;
export function wirePrefs(root = document) {
  root.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => setLang(b.dataset.lang));
  root.querySelectorAll('[data-theme-btn]').forEach(b => b.onclick = () => setTheme(b.dataset.themeBtn));
  setLang(lang);
  setTheme(store.get('wip-theme', 'auto'));
}
// 页面一打开就套用（避免先闪一下别的配色）
setTheme(store.get('wip-theme', 'auto'));

// ---------- 署名（全站统一：页脚、场景页都用） ----------
export const CREDIT = {
  byUrl: 'https://tiaz369.github.io',
  zh: ['由 ', 'Tia', ' 创作与策划'],
  en: ['Created and curated by ', 'Tia', '']
};
// 图片来源（放在每个场景的展签里）：{ zh, en } → “图片：… / Image: …”
export const imageSourceHTML = src => src ? bi({ zh: '图片：' + src.zh, en: 'Image: ' + src.en }, ' / ') : '';
// ★ 社交账号：填上网址后页脚会自动出现链接
export const SOCIAL = [
  { name: 'X', url: '' },
  { name: { zh: '小红书', en: 'Xiaohongshu' }, url: '' }
];
const creditLine = ([a, name, b]) => `${esc(a)}<a href="${CREDIT.byUrl}">${esc(name)}</a>${esc(b)}`;
// 首屏的一句话（scene.json 的 hook，中英）：放在开场原画下面、展签前面；空着就不显示
export const hookHTML = h => h && (h.zh || h.en) ? `<p id="introHook" class="panel">${bi(h, ' / ')}</p>` : '';
// 首屏的文字（一句话 + 画名信息条）可以收起：右上角“×”收起，左下角“显示文字”展开；记住访客的选择（localStorage，读不到就默认显示）
const INTRO_TEXT_KEY = 'wip-intro-text';
export const introTextOpen = () => `<div id="introText"><button id="introTextClose" class="intro-x" type="button" aria-label="收起文字 / Hide text">×</button>`;
export const introTextClose = () => `</div><button id="introTextShow" class="btn intro-show" type="button">${ui('显示文字', 'Show text')}</button>`;
export function wireIntroText() {
  const intro = document.getElementById('intro'), x = document.getElementById('introTextClose'), show = document.getElementById('introTextShow');
  if (!intro || !x || !show) return;
  const set = hidden => {
    intro.classList.toggle('text-hidden', hidden);
    try { hidden ? localStorage.setItem(INTRO_TEXT_KEY, 'hidden') : localStorage.removeItem(INTRO_TEXT_KEY); } catch (e) {}
  };
  let hidden = false;
  try { hidden = localStorage.getItem(INTRO_TEXT_KEY) === 'hidden'; } catch (e) {}
  intro.classList.toggle('text-hidden', hidden);
  x.onclick = e => { e.stopPropagation(); set(true); show.focus(); };
  show.onclick = e => { e.stopPropagation(); set(false); x.focus(); };
}
// 版权声明（Tia 2026-11-24 定的措辞）：页脚和每个场景的结尾都显示
export const RIGHTS = {
  zh: '画作均为公有领域，图片来源见每幅画的展签。文字与场景 ©\u00a02026\u00a0Tia',
  en: 'Paintings are in the public domain; image sources are listed with each painting. Text and scenes ©\u00a02026\u00a0Tia'
};
export const rightsHTML = () => `<span class="zh credit-line rights">${esc(RIGHTS.zh)}</span><span class="en credit-line rights">${esc(RIGHTS.en)}</span>`;
// inline = 一行显示（双语时用 / 隔开）；默认中英文各占一行
export const creditHTML = (inline = false) => inline
  ? `<span class="zh">${creditLine(CREDIT.zh)}</span><span class="en"><span class="zh sep"> / </span>${creditLine(CREDIT.en)}</span>`
  : `<span class="zh credit-line">${creditLine(CREDIT.zh)}</span><span class="en credit-line">${creditLine(CREDIT.en)}</span>`;

// ---------- 给搜索引擎看的文字（tools/build.py 写进 html 的）：JavaScript 画好页面后就不需要了 ----------
export function removeStatic() { const s = document.getElementById('static'); if (s) s.remove(); }

// ---------- 访问统计（GoatCounter） ----------
// 统计脚本写在每一页的 </body> 前面（tools/build.py）。这里记录“事件”，比如走进画里、看到结局。
// 脚本没加载成功（被拦截、网络不好）时什么也不做，网站照常运行。
export function track(path, title = path, tries = 0) {
  try {
    if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path, title, event: true });
    else if (tries < 10) setTimeout(() => track(path, title, tries + 1), 600);   // 脚本还在加载：等一会儿再试，最多等 6 秒
  } catch (e) { /* 统计失败不影响网站 */ }
}
// 带 data-track 的链接、按钮：点一下记一次事件
document.addEventListener('click', e => { const el = e.target.closest && e.target.closest('[data-track]'); if (el) track(el.dataset.track); });

// ---------- 登记表 ----------
// 全站作品排序：已开放的在前，即将开放的在后；同一组里按年份从早到晚（年份一样的，按登记表顺序）
const openRank = s => (s.status === 'live' ? 0 : 1);
const byOpenYear = (a, b) => openRank(a) - openRank(b) || (yearOf(a) ?? 9999) - (yearOf(b) ?? 9999);
const sortWorks = list => [...list].sort(byOpenYear);
// 画家卡片的封面：cover 里列出的场景，用第一个已开放的
// 没有已开放场景的，用 coverImage（放在 assets/artists/ 里的公有领域图片）
const artistCover = (R, a) => [].concat(a.cover || []).map(id => R.sceneById[id]).find(s => s && s.status === 'live' && s.cover)
  || (a.coverImage && { cover: a.coverImage.src, title: a.coverImage.title });
// 其他代表作：只显示核对过的（check 为 ok）
// 其他代表作：只列核对过的（check 为 ok）；写了 scene 的，那个场景一做好（即将开放或已上线）就不再列在这里，免得和“可以走进去的画”重复
const artistWorks = (W, id, R) => ((W && W.artists[id]) || []).filter(x => x.check === 'ok' && !(x.scene && R && R.sceneById[x.scene] && R.sceneById[x.scene].status !== 'planned'));
const workLine = (R, x, noMuseum) => {
  const m = R.museumById[x.museum], url = x.url || (m && m.url);
  const where = noMuseum ? '' : x.museumNote ? bi(x.museumNote) : m ? bi(m.name) : '';
  return `<li>${url ? `<a href="${url}" target="_blank" rel="noopener">${bi(x.title)} ↗</a>` : bi(x.title)}<span class="meta">${[x.kind && bi(x.kind), x.year && bi(x.year), where].filter(Boolean).join(' · ')}</span></li>`;
};
let registryPromise = null;
export function loadRegistry() {
  if (!registryPromise) registryPromise = Promise.all([fetch(ROOT + 'data/scenes.json', { cache: 'no-cache' }).then(r => r.json()),
    fetch(ROOT + 'data/covers.json', { cache: 'no-cache' }).then(r => r.json()).catch(() => ({}))]).then(([R, C]) => { R.coverRatio = C || {}; return prepare(R); });   // covers.json：封面宽高比（tools/build.py 生成）
  return registryPromise;
}
function prepare(R) {
  const byId = list => Object.fromEntries(list.map(x => [x.id, x]));
  R.allScenes = R.scenes;
  R.scenes = R.scenes.filter(s => s.status !== 'planned').sort(byOpenYear);   // 计划中的作品：暂不在页面显示；全站排序见 byOpenYear
  R.cityById = byId(R.cities || []);
  R.sceneById = byId(R.scenes); R.artistById = byId(R.artists); R.museumById = byId(R.museums);
  R.collectionById = byId(R.collections); R.themeById = byId(R.themes); R.moodById = byId(R.moods || []); R.periodById = byId(R.periods); R.placeById = byId(R.places);
  R.live = R.scenes.filter(s => s.status === 'live');
  // 系列主色（登记表 collections 里的 color）：按钮和点缀用，比如梵高的黄、代尔夫特蓝
  const css = R.collections.filter(c => c.color && c.accent).map(c => `[data-series="${c.accent}"] { --accent: ${c.color.accent}; --accent-ink: ${c.color.ink || '#ffffff'}; }`).join('\n');
  if (css) { const st = document.createElement('style'); st.id = 'seriesColors'; st.textContent = css; document.head.append(st); }
  return R;
}
export const sceneUrl = s => ROOT + s.path;

// 场景卡片：已上线的可以点进去；还没做的显示“即将开放”
// opts：hideArtist / hideMuseum 不写画家 / 博物馆；title、cover 换成别的版本；workLink 在卡片下面加“官网作品页”
export function sceneCard(R, s, opts = {}) {
  const artist = !opts.hideArtist && R.artistById[s.artist], museum = !opts.hideMuseum && R.museumById[opts.museum || s.museum];
  // 画家页：年份 · 收藏地；博物馆页：年份 · 画家；其他页面：画家 · 年份，下一行收藏地
  const short = opts.hideArtist || opts.hideMuseum;
  const meta = (short ? [bi(opts.year || s.year), artist && bi(artist.name), museum && bi(museum.name)]
    : [artist && bi(artist.name), bi(opts.year || s.year)]).concat(loanLabel(s)).filter(Boolean).join(' · ');
  const live = s.status === 'live', title = opts.title || s.title, cover = opts.cover || s.cover;
  const pic = live && cover
    ? `<img src="${ROOT + cover}" ${altAttr(title)} loading="lazy" />${detailTag(s, opts)}${opts.cover ? '' : typeTag(s)}`
    : `<span class="soon">${ui('即将开放', 'Coming soon')}</span>`;
  const nameHTML = opts.bothTitle && title.zh && title.en && title.zh !== title.en ? `<span lang="zh-CN">${esc(title.zh)}</span> · <span lang="en">${esc(title.en)}</span>` : bi(title);
  const inner = `<div class="pic">${pic}</div><div class="name${opts.bothTitle ? ' both' : ''}">${nameHTML}</div>
    <div class="meta">${meta}</div>${museum && !short ? `<div class="meta">${bi(museum.name)}</div>` : ''}`;
  const dr = ` data-r="${opts.cover ? 1.25 : ratioOf(R, s)}"`;
  const card = live ? `<a class="card"${dr} href="${sceneUrl(s)}">${inner}</a>` : `<div class="card is-soon"${dr}>${inner}</div>`;
  const url = opts.workLink && (opts.artworkUrl ?? s.artworkUrl);
  const below = (url ? `<a class="work-link" href="${url}" target="_blank" rel="noopener">${ui('官网作品页', 'Museum page')} ↗</a>` : '')
    + (opts.credit ? `<small class="img-credit">${bi(opts.credit, ' / ')}</small>` : '');
  return below ? `<div class="card-wrap"${dr}>${card}${below}</div>` : card;
}
// 场景卡片左上角的体验类型：完整版“可走入”，轻量版“分层查看”
const typeTag = s => s.status !== 'live' ? '' : s.version === 'full' ? `<span class="type-tag">${ui('可走入', 'Walk in')}</span>` : s.version === 'light' ? `<span class="type-tag">${ui('分层查看', 'Look closer')}</span>` : '';
export const typeTagHTML = typeTag;
const ratioOf = (R, s) => (R && R.coverRatio && R.coverRatio[s.id]) || 1.25;
// 封面是局部（coverDetail：整幅太长，缩略图里看不清，只截一段），右下角标“局部 / detail”
const detailTag = (s, opts = {}) => s.coverDetail && !opts.cover ? `<span class="detail-tag">局部 / detail</span>` : '';
// 画家页的图片网格：每幅一张完整的缩略图，下面只有中文画名、英文画名（斜体）和年份；不显示收藏地
export function artGridHTML(R, list) {
  if (!list.length) return `<p class="soon">${ui('即将开放', 'Coming soon')}</p>`;
  return `<div class="art-grid jrows">${list.map(s => {
    const live = s.status === 'live', t = s.title || {};
    const pic = live && s.cover ? `<img src="${ROOT + s.cover}" ${altAttr(t)} loading="lazy" />${detailTag(s)}${typeTag(s)}` : `<span class="soon">${ui('即将开放', 'Coming soon')}</span>`;
    const inner = `<div class="art-pic">${pic}</div><div class="art-zh" lang="zh-CN">${esc(t.zh || '')}</div>${t.en ? `<div class="art-en" lang="en"><i>${esc(t.en)}</i></div>` : ''}<div class="art-year">${bi(s.year)}</div>${s.displayStatus ? `<div class="art-status">${bi(s.displayStatus, ' / ')}</div>` : ''}`;   // displayStatus：展出状态说明（比如在临时展览中、之后借展别处）
    return live ? `<a class="art" data-r="${ratioOf(R, s)}" href="${sceneUrl(s)}">${inner}</a>` : `<div class="art is-soon" data-r="${ratioOf(R, s)}">${inner}</div>`;
  }).join('')}</div>`;
}
// items：场景，或 { s: 场景, opts: {...} }
export const cardsHTML = (R, list, opts = {}) => list.length ? `<div class="cards jrows">${list.map(x => x.s ? sceneCard(R, x.s, { ...opts, ...x.opts }) : sceneCard(R, x, opts)).join('')}</div>` : `<p class="soon">${ui('即将开放', 'Coming soon')}</p>`;
// 展厅号：数字写成“43号展厅 / Room 43”，也可以直接写 { zh, en }
const roomLabel = r => r == null || r === '' ? null : typeof r === 'object' ? r : { zh: `${r}号展厅`, en: `Room ${r}` };
const loanLabel = s => s.loan ? ui('借展', 'On loan') : '';
// 一行一幅（画家页、博物馆页）：小图 · 作品名（中 · EN） · 年份 · 收藏地（画家页）或画家（博物馆页）
export function sceneRow(R, s, opts = {}) {
  const artist = !opts.hideArtist && R.artistById[s.artist], museum = !opts.hideMuseum && R.museumById[opts.museum || s.museum];
  const live = s.status === 'live', t = opts.title || s.title, cover = opts.cover || s.cover, y = opts.year || s.year;
  const name = t.zh && t.en && t.zh !== t.en ? `<span lang="zh-CN">${esc(t.zh)}</span> · <span lang="en">${esc(t.en)}</span>` : esc(t.zh || t.en);
  const year = esc(textOf(y, lang === 'en' ? 'en' : 'zh'));
  const room = opts.showRoom && roomLabel(opts.room ?? s.room);
  const D = s.displayAt && R.museumById[s.displayAt.museum];
  const away = D && (opts.museum || s.museum) !== s.displayAt.museum ? bi({ zh: `目前借展于${D.name.zh}`, en: `Currently at ${D.name.en}` }) : D ? bi({ zh: `借自${R.museumById[s.museum].name.zh}`, en: `Lent by ${R.museumById[s.museum].name.en}` }) : '';
  const meta = [year, artist && bi(artist.name), museum && bi(museum.name), room && bi(room), loanLabel(s), away].filter(Boolean).join(' · ');
  const pic = live && cover ? `<span class="row-pic"><img src="${ROOT + cover}" ${altAttr(t)} loading="lazy" /></span>` : '';   // 没有图片：不显示空框，只显示文字
  const text = `<span class="row-text"><span class="row-title">${name}</span><span class="row-meta">${meta}</span></span>`;
  const url = opts.workLink && (opts.artworkUrl ?? s.artworkUrl);
  const side = (live ? '' : `<span class="row-soon">${ui('即将开放', 'Coming soon')}</span>`)
    + (url ? `<a class="work-link" href="${url}" target="_blank" rel="noopener">${ui('官网作品页', 'Museum page')} ↗</a>` : '');
  return `<div class="row${live ? '' : ' is-soon'}">${live ? `<a class="row-main" href="${sceneUrl(s)}">${pic}${text}</a>` : `<span class="row-main">${pic}${text}</span>`}
    ${side ? `<span class="row-side">${side}</span>` : ''}${opts.credit ? `<small class="img-credit row-credit">${bi(opts.credit, ' / ')}</small>` : ''}</div>`;
}
// 场景里的“隐藏按钮”：暂时收起所有按钮，方便录屏、截图。右下角留一个很淡的“显示按钮”，键盘 H 也可以切换
export function cleanToggle(tools) {
  const hide = document.createElement('button');
  hide.className = 'btn'; hide.id = 'cleanBtn'; hide.innerHTML = '⤢ ' + ui('隐藏按钮', 'Hide controls');
  const show = document.createElement('button');
  show.className = 'btn'; show.id = 'uncleanBtn'; show.innerHTML = ui('显示按钮', 'Show controls');
  tools.append(hide); document.body.append(show);
  // 手机上：左上角只留“返回”和独家发现（✦ 开头的按钮和它们的切换），其余收进“更多”；电脑上照旧全部显示
  const keep = el => el === tools.firstElementChild || /^\s*(✦|🔍|🌬)/u.test(el.textContent) && el.id !== 'zoomBtn'
    || el.hasAttribute('data-toggle') || ['ceilSwitch', 'todaySwitch', 'wallSwitch'].includes(el.id);
  for (const el of [...tools.children]) if (!keep(el)) el.classList.add('more-item');
  const more = document.createElement('button');
  more.className = 'btn'; more.id = 'moreBtn'; more.setAttribute('aria-expanded', 'false');
  more.innerHTML = `<span class="more-open-t">⋯ ${ui('更多', 'More')}</span><span class="more-close-t">× ${ui('收起', 'Close')}</span>`;
  tools.append(more);
  more.onclick = () => { const on = tools.classList.toggle('more-open'); more.setAttribute('aria-expanded', String(on)); };
  const set = on => document.body.classList.toggle('clean', on);
  hide.onclick = () => set(true); show.onclick = () => set(false);
  addEventListener('keydown', e => { if ((e.key === 'h' || e.key === 'H') && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) set(!document.body.classList.contains('clean')); });
}
// 操作提示缩短成一行，只显示这台设备的操作方式（scene.json 的 hint 里“电脑：/手机：”开头的那一行），后面加一句“点画里的东西，发现故事”
export const isTouchDevice = () => 'ontouchstart' in window || navigator.maxTouchPoints > 0;
export function shortHint(h) {
  const touch = isTouchDevice();
  const line = (txt, keys) => { const l = String(txt || '').split(/<br\s*\/?>/i).map(x => x.trim()).find(x => keys.some(k => x.startsWith(k))); return l ? l.replace(/^[^：:]+[：:]\s*/, '') : null; };
  const zh = line(h && h.zh, touch ? ['手机'] : ['电脑']), en = line(h && h.en, touch ? ['Phone'] : ['Desktop']);
  const cap = t => t && t.charAt(0).toUpperCase() + t.slice(1);
  const tail = ui('点画里的东西，发现故事', 'Tap things in the painting to discover their stories');
  if (zh && en) return `<span class="zh">${zh}</span><span class="en-ui">${cap(en)}</span> · ${tail}`;
  return (touch ? ui('拖动画面或转动手机', 'Drag or tilt your phone') : ui('移动鼠标，画会微微转动', 'Move your mouse to turn the view')) + ' · ' + ui('点发光的圆点，发现故事', 'Tap the glowing dots to discover their stories');
}
// 开场原画页的“一分钟看一幅画”：其他按钮都藏起来，安静地显示原画 60 秒，有倒计时，随时可以跳过
export const oneMinuteHTML = () => `<button id="oneMin" class="btn">${ui('一分钟看一幅画', 'One minute of looking')}</button>`;
export function oneMinute(btn, seconds = 60) {
  const bar = document.createElement('div');
  bar.id = 'lookBar'; bar.className = 'panel hidden';
  bar.innerHTML = `<span id="lookTime"></span><button class="btn" id="lookSkip">${ui('跳过', 'Skip')}</button>`;
  document.body.append(bar);
  let timer = null, left = 0;
  const show = () => { bar.querySelector('#lookTime').textContent = `0:${String(left).padStart(2, '0')}`.replace('0:60', '1:00'); };
  const stop = () => { clearInterval(timer); timer = null; document.body.classList.remove('looking'); bar.classList.add('hidden'); };
  btn.onclick = () => {
    left = seconds; show(); document.body.classList.add('looking'); bar.classList.remove('hidden');
    timer = setInterval(() => { left--; show(); if (left <= 0) stop(); }, 1000);
  };
  bar.querySelector('#lookSkip').onclick = stop;
  addEventListener('keydown', e => { if (e.key === 'Escape' && timer) stop(); });
}
// 场景最后一屏“去现场看真迹”：收藏在伦敦这几家美术馆且在展的 → 伦敦参观路线页（那一节）；其他 → 博物馆作品页（没有作品页时用博物馆官网）
export const LONDON_MUSEUMS = ['national-gallery', 'courtauld'];   // 和 data/london.json 的 sections 一致
// 两个网址是不是同一页（忽略 http/https、www、结尾的 /）：用来去掉重复的博物馆链接
const normUrl = u => String(u || '').toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '');
export const sameUrl = (u, ...others) => others.some(o => o && normUrl(o) === normUrl(u));
export function seeInPersonHTML(R, meta) {
  if (!R || !meta) return '';
  const items = [meta].concat(meta.alsoAt || []);   // 这幅画，加上收藏在别处的其他版本
  const D = meta.displayAt && R.museumById[meta.displayAt.museum];   // 借展到别的博物馆：先显示现在能看到它的地方
  const now = D && D.url ? `<a class="btn primary" data-track="see-real-${meta.id}" href="${D.url}" target="_blank" rel="noopener">${ui('现在在', 'Now at')} ${bi(D.name, ' · ')}${meta.displayAt.note ? ' · ' + bi(meta.displayAt.note) : ''} ↗</a>` : '';
  const vn = meta.visitNote ? `<p class="visit-note">${bi(meta.visitNote, ' / ')}</p>` : '';   // 去现场之前要知道的一句话（比如借展可能结束）
  return vn + now + items.map(x => {
    const m = R.museumById[x.museum];
    if (!m) return '';
    const year = items.length > 1 && x.year ? ' · ' + bi(x.year) : '';
    if (LONDON_MUSEUMS.includes(x.museum) && x.onDisplay === true) {
      const room = roomLabel(x.room);
      const page = x.artworkUrl ? `<a class="btn" href="${x.artworkUrl}" target="_blank" rel="noopener">${ui('博物馆作品页', 'Museum page')} ↗</a>` : '';   // 伦敦在展的：参观路线 + 博物馆作品页
      return `<a class="btn primary" data-track="see-real-${meta.id}" href="${ROOT}london/#${x.museum}">${bi(m.name, ' · ')}${room ? ' · ' + bi(room) : ''} → ${ui('参观路线', 'Route by room')}</a>` + page;
    }
    const url = x.artworkUrl || m.url;
    return url ? `<a class="btn" data-track="see-real-${meta.id}" href="${url}" target="_blank" rel="noopener">${bi(m.name, ' · ')}${year} ↗</a>` : '';
  }).join('');
}
export const rowsHTML = (R, list, opts = {}) => list.length ? `<div class="rows">${list.map(x => x.s ? sceneRow(R, x.s, { ...opts, ...x.opts }) : sceneRow(R, x, opts)).join('')}</div>` : '';
// 即将开放的作品最多显示几个（画家页、博物馆页）
export const SOON_MAX = 3;
const capSoon = list => { let n = 0; return list.filter(x => ((x.s || x).status === 'live') || n++ < SOON_MAX); };

// ---------- 页眉、页脚 ----------
const NAV = [
  ['', '首页', 'Home'],
  ['artists/', '画家', 'Artists'], ['themes/', '主题', 'Themes'], ['moods/', '心情', 'Moods'], ['periods/', '时期', 'Periods'],
  ['map/', '地图', 'Map'], ['museums/', '博物馆', 'Museums'], ['timeline/', '时间线', 'Timeline'],
  ['london/', '伦敦', 'London'], ['paris/', '巴黎', 'Paris'], ['amsterdam/', '阿姆斯特丹', 'Amsterdam'], ['about/', '关于', 'About']
];
// 小爪印：主导航“宠物入画”和手机页眉“入画”用
const PAW = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="4.8" cy="11" rx="1.9" ry="2.5"/><ellipse cx="9.2" cy="5.8" rx="1.9" ry="2.6"/><ellipse cx="14.8" cy="5.8" rx="1.9" ry="2.6"/><ellipse cx="19.2" cy="11" rx="1.9" ry="2.5"/><path d="M12 11.5c-2.9 0-5.6 3.3-5.6 5.9 0 1.9 1.4 2.9 3 2.9 1 0 1.7-.5 2.6-.5s1.6.5 2.6.5c1.6 0 3-1 3-2.9 0-2.6-2.7-5.9-5.6-5.9z"/></svg>`;
// 导航栏：五项，前三项是下拉菜单（手机上点“菜单”展开）
const NAV_GROUPS = [
  { name: ['探索', 'Explore'], items: [['artists/', '画家', 'Artists'], ['themes/', '主题', 'Themes'], ['moods/', '心情', 'Moods'], ['periods/', '时期', 'Periods'], ['timeline/', '时间线', 'Timeline']] },
  { name: ['故事', 'Stories'], items: [['stories/', '艺术故事', 'Stories'], ['detective/', '画中侦探', 'Art Detective'], ['compare/', '对比两幅画', 'Compare']] },
  { name: ['看真迹', 'Visit'], items: [['london/', '伦敦', 'London'], ['paris/', '巴黎', 'Paris'], ['amsterdam/', '阿姆斯特丹', 'Amsterdam'], ['museums/', '博物馆', 'Museums'], ['map/', '地图', 'Map']] },
  { name: ['宠物入画', 'Pet portraits'], href: 'into-the-painting/', icon: PAW, cls: 'nav-pets' },
  { name: ['关于', 'About'], href: 'about/' }
];
// 页眉右边的两个小图标：看画护照、我的画廊（不占主导航的位置）
const ME = [
  ['passport/', '看画护照', 'Passport', `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="10.5" r="3.2"/><path d="M8.5 17h7"/></svg>`],
  ['my-gallery/', '我的画廊', 'My gallery', heart(false).replace('width="16" height="16"', 'width="20" height="20"')]
];
export function chrome(active) {
  const header = document.createElement('header');
  header.className = 'wrap site-header';
  header.innerHTML = `<a class="brand" href="${ROOT}">${ui('走进名画', 'Walk into Paintings')}<small class="zh">Walk into Paintings</small></a>
    <nav class="site-nav" id="siteNav">${NAV_GROUPS.map(g => g.href
      ? `<a class="nav-top${g.cls ? ' ' + g.cls : ''}${active === g.href && !g.random ? ' on' : ''}" href="${ROOT + g.href}"${g.random ? ' data-random=""' : ''}>${g.random ? '🎲 ' : ''}${g.icon || ''}${ui(g.name[0], g.name[1])}</a>`
      : `<div class="nav-group${g.items.some(([p]) => p === active) ? ' on' : ''}"><button class="nav-top" aria-expanded="false">${ui(g.name[0], g.name[1])} <span class="caret" aria-hidden="true">▾</span></button>
        <div class="nav-menu">${g.items.map(([p, zh, en]) => `<a href="${ROOT + p}" class="${active === p ? 'on' : ''}">${ui(zh, en)}</a>`).join('')}</div></div>`).join('')}
      <div class="nav-lang-m">${langSwitchHTML()}</div></nav>
    <span class="nav-icons"><a class="nav-random" href="${ROOT}artists/" data-random="" title="随机走进一幅 · Surprise me"><span class="dot" aria-hidden="true"></span>${ui('随机', 'Surprise me')}<span class="btn-en"> Surprise me</span></a>${ME.map(([p, zh, en, icon]) => `<a href="${ROOT + p}" class="${active === p ? 'on' : ''}" title="${zh} · ${en}" aria-label="${zh} · ${en}">${icon}</a>`).join('')}
      <span class="nav-lang">${langSwitchHTML()}</span>
      <a class="nav-pets-m${active === 'into-the-painting/' ? ' on' : ''}" href="${ROOT}into-the-painting/" title="宠物入画 · Pet portraits">${PAW}${ui('入画', 'Pets')}</a>
      <button class="nav-toggle" aria-expanded="false" aria-controls="siteNav" aria-label="Menu">☰</button></span>`;
  document.body.prepend(header);
  // 下拉菜单：电脑上鼠标移上去或点一下打开；手机上点“☰”展开整个菜单，再点分组展开
  const groups = [...header.querySelectorAll('.nav-group')];
  groups.forEach(g => g.querySelector('.nav-top').onclick = e => {
    e.stopPropagation();
    const open = !g.classList.contains('open');
    groups.forEach(x => { x.classList.remove('open'); x.querySelector('.nav-top').setAttribute('aria-expanded', 'false'); });
    if (open) { g.classList.add('open'); g.querySelector('.nav-top').setAttribute('aria-expanded', 'true'); }
  });
  document.addEventListener('click', e => { if (!header.contains(e.target)) groups.forEach(x => x.classList.remove('open')); });
  header.querySelector('.nav-toggle').onclick = () => { const on = header.classList.toggle('nav-open'); header.querySelector('.nav-toggle').setAttribute('aria-expanded', on); };
  const footer = document.createElement('footer');
  footer.className = 'wrap site-footer';
  const social = SOCIAL.filter(s => s.url).map(s => `<a href="${s.url}" target="_blank" rel="noopener">${bi(s.name)}</a>`).join(' · ');
  footer.innerHTML = `<div class="prefs">${themeSwitchHTML()}</div>
    ${social ? social + '<br>' : ''}${active === 'about/' ? '' : creditHTML()}${rightsHTML()}
    <span class="legal-links"><a href="${ROOT}terms/">${bi({ zh: '销售条款', en: 'Terms' }, ' ')}</a> · <a href="${ROOT}privacy/">${bi({ zh: '隐私政策', en: 'Privacy' }, ' ')}</a></span>`;   // 关于页正文里已经有署名，页脚不再重复；版权声明每页都有。两个链接的文字和 data/legal.json 的 footerLinks 一样（build.py 会核对）
  document.body.append(footer);
  wirePrefs();
}

// ---------- 世界地图（向日葵在哪里、几个版本页） ----------
// 世界地图上的一个点：经纬度 → 地图上的位置（和 world-land.js 用同一种投影）
const worldXY = (lat, lon) => [(lon + 180) / 360 * LAND.w, (LAND.north - lat) / 360 * LAND.w];
// 世界地图（只显示 box 这一片：{w, e, s, n} 经纬度）。places 里没有坐标的（比如私人收藏）不标点。
// kind：here = 本场景这一幅（大一点的实心点）；gone = 已毁（灰色空心点）；其他 = 普通实心点
export function worldMap(X) {
  const b = X.box || { w: -180, e: 180, s: -58, n: 84 };
  const [x0, y0] = worldXY(b.n, b.w), [x1, y1] = worldXY(b.s, b.e), k = (x1 - x0) / 700;   // 圆点和字按显示大小换算
  const dots = (X.places || []).map((p, i) => {
    if (p.lat == null) return '';
    const [x, y] = worldXY(p.lat, p.lon), r = (p.kind === 'here' ? 6 : 4.5) * k, f = 12 * k;
    const [tx, ty, anchor] = { l: [x - r - 3 * k, y + f / 3, 'end'], t: [x, y - r - 3 * k, 'middle'], b: [x, y + r + f, 'middle'] }[p.label] || [x + r + 3 * k, y + f / 3, 'start'];
    return `<circle class="dot ${p.kind || ''}" cx="${x}" cy="${y}" r="${r}" stroke-width="${1.6 * k}"/><text x="${tx}" y="${ty}" text-anchor="${anchor}" style="font-size:${f}px">${i + 1}</text>`;
  }).join('');
  return `<svg class="world" viewBox="${x0} ${y0} ${x1 - x0} ${y1 - y0}" role="img" aria-label="Map"><path class="land" d="${LAND.d}"/>${dots}</svg>`;
}

// ---------- 地图：两层（画在哪里 / 现在在哪里） ----------
// 陆地轮廓来自 Natural Earth（assets/world-land.js）。每一块地图按经纬度范围 box 画出来，
// 东西方向按纬度稍微压扁一点，看起来不会太宽。
const MAP_BOXES = {
  painted: [{ box: { w: -5, e: 12, s: 42, n: 52.8 } }],
  now: [{ box: { w: -90, e: -70, s: 36.5, n: 44.5 }, name: { zh: '北美', en: 'North America' } },
        { box: { w: -2.5, e: 8, s: 47.3, n: 53.8 }, name: { zh: '欧洲', en: 'Europe' } }]
};
// 一层地图上的圆点：画在哪里 = 场景的 place；现在在哪里 = 博物馆所在的城市
function mapDots(R, layer) {
  if (layer === 'painted') return R.places.map(p => {
    const list = R.scenes.filter(s => s.place === p.id);
    return list.length && { id: p.id, name: p.name, lat: p.lat, lon: p.lon, label: p.label, live: list.some(s => s.status === 'live') };
  }).filter(Boolean);
  // 现在在哪里：每家有作品显示的博物馆一个点，编号和地图下面的列表一样
  return nowMuseums(R).map((m, i) => {
    const list = museumItems(R, m.id);
    return { id: m.id, num: i + 1, name: m.name, lat: m.lat, lon: m.lon, live: list.some(x => x.s.status === 'live') };
  });
}
const nowMuseums = R => R.museums.filter(m => m.lat != null && museumItems(R, m.id).length);
export function mapSVG(R, { layer = 'painted', small = false } = {}) {
  const H = layer === 'painted' ? 460 : 300, GAP = 14;
  const dots = mapDots(R, layer);
  let x0 = 0, body = '';
  for (const P of MAP_BOXES[layer]) {
    const b = P.box, py = H / (b.n - b.s), px = py * Math.min(1, Math.cos((b.n + b.s) / 2 * Math.PI / 180) * 1.3), w = px * (b.e - b.w);
    const vx = (b.w + 180) / 360 * LAND.w, vy = (LAND.north - b.n) / 360 * LAND.w, vw = (b.e - b.w) / 360 * LAND.w, vh = (b.n - b.s) / 360 * LAND.w;
    body += `<svg x="${x0}" y="0" width="${w}" height="${H}" viewBox="${vx} ${vy} ${vw} ${vh}" preserveAspectRatio="none"><path class="land" d="${LAND.d}"/></svg>`;
    if (P.name) body += `<text class="panel-name" x="${x0 + 10}" y="22">${esc(textOf(P.name, lang))}</text>`;
    if (x0) body += `<line class="grid" x1="${x0 - GAP / 2}" y1="0" x2="${x0 - GAP / 2}" y2="${H}"/>`;
    const placed = [];
    for (const d of dots) {
      if (d.lon < b.w || d.lon > b.e || d.lat < b.s || d.lat > b.n) continue;
      let cx = x0 + (d.lon - b.w) * px, cy = (b.n - d.lat) * py;
      while (placed.some(([x, y]) => Math.hypot(x - cx, y - cy) < 13)) cx += 14;   // 同一座城市的几家博物馆：并排放，不重叠
      placed.push([cx, cy]);
      const [tx, ty, anchor] = d.num ? [cx, cy + 4, 'middle'] : ({ l: [cx - 10, cy + 4, 'end'], t: [cx, cy - 11, 'middle'], b: [cx, cy + 19, 'middle'] }[d.label] || [cx + 10, cy + 4, 'start']);
      body += `<a href="${ROOT}map/?layer=${layer}#${d.id}"><title>${esc(textOf(d.name, lang))}</title><circle class="${d.live ? 'dot' : 'dot-soon'}${d.num ? ' num' : ''}" cx="${cx}" cy="${cy}" r="${d.num ? 8 : small ? 5 : 6}"/>
        <text class="${d.num ? 'num' : ''}" x="${tx}" y="${ty}" text-anchor="${anchor}">${d.num || esc(textOf(d.name, lang))}</text></a>`;
    }
    x0 += w + GAP;
  }
  const note = layer === 'painted' ? ui('示意图：按经纬度标出画作诞生的城市。', 'Schematic map: places where the paintings were made, plotted by latitude and longitude.')
    : ui('示意图：标出收藏这些画的博物馆，编号和下面的列表一样。', 'Schematic map: the museums that hold the paintings, numbered as in the list below.');
  return `<svg class="map" viewBox="0 0 ${x0 - GAP} ${H}" role="img" aria-label="Map">${body}</svg>
    <div class="map-note">${note} ${ui('陆地轮廓：Natural Earth（公有领域）。', 'Coastlines: Natural Earth (public domain).')}</div>`;
}

// =====================================================================
// 各个页面的内容（首页、系列页、五种浏览页、关于）
// 页面文件只写一行：renderPage('home') 之类，内容都从登记表里来。
// =====================================================================
const SOON = () => `<span class="soon">${ui('即将开放', 'Coming soon')}</span>`;
const LATER = () => `<p class="later-one">${ui('即将推出', 'Coming soon')}</p>`;   // 还没有作品可以显示
// 系列的状态：有作品时“现在开放：… · 下一站：…”，还没有作品时“即将开放”（不显示数字）
const openLine = (list) => {
  const live = list.filter(s => s.status === 'live'), next = list.find(s => s.status !== 'live');
  if (!live.length) return ui('即将开放', 'Coming soon');
  const part = (lang, open, nextWord, join) => `${open}${live.map(s => textOf(s.title, lang)).join(join)}` + (next ? ` · ${nextWord}${textOf(next.title, lang)}` : '');
  return bi({ zh: part('zh', '现在开放：', '下一站：', '、'), en: part('en', 'Now open: ', 'Next: ', ', ') }, ' / ');
};
const scenesOf = (R, key, id) => R.scenes.filter(s => (Array.isArray(s[key]) ? s[key].includes(id) : s[key] === id)
  && !(key === 'themes' && id === 'london' && s.onDisplay === false));   // “在伦敦看真迹”只放正在展出的作品
// 一家博物馆页面上的作品：收藏在这里的场景 + 收藏在这里的其他版本（比如芝加哥的1889年版卧室，链接到卧室场景）
function museumItems(R, id) {
  const own = scenesOf(R, 'museum', id).map(s => ({ s, opts: {} }));
  const lent = R.scenes.filter(s => s.displayAt && s.displayAt.museum === id).map(s => ({ s, opts: { museum: id, room: '' } }));   // 借展到这里的作品
  const also = R.scenes.flatMap(s => (s.alsoAt || []).filter(v => v.museum === id)
    .map(v => ({ s, opts: { title: v.title, year: v.year, cover: v.cover, artworkUrl: v.artworkUrl, credit: v.credit, museum: v.museum, room: v.room || '' } })));
  return [...own, ...lent, ...also].sort((a, b) => byOpenYear({ ...a.s, year: a.opts.year || a.s.year }, { ...b.s, year: b.opts.year || b.s.year }));
}
const museumsIn = (R, cityId) => R.museums.filter(m => m.city === cityId);
// 页面底部一行小字：还没有作品可以显示的画家 / 博物馆 / 主题
const laterLine = items => items.length ? `<p class="later">${ui('即将推出：', 'Coming soon: ')}${items.join(' · ')}</p>` : '';
const artistName = a => bi({ zh: a.name.zh + (a.dates ? `（${a.dates.zh}）` : ''), en: a.name.en + (a.dates ? ` (${a.dates.en})` : '') });
const labelOf = (R, s) => {   // 展签：画名 · 画家 · 年份 · 收藏地
  const a = R.artistById[s.artist], m = R.museumById[s.museum];
  return [bi(s.title), a && bi(a.name), bi(s.year), m && bi(m.name)].filter(Boolean).join(' · ');
};
const param = k => new URLSearchParams(location.search).get(k);



// 关于页的文字在 data/about.json（Tia 提供，原文照录）
let ABOUT = null, LONDON = null;   // 伦敦参观路线的文字在 data/london.json
const para = (p, cls = '') => `<p class="zh ${cls}">${p.label ? `<strong>${esc(p.label.zh)}</strong>` : ''}${esc(p.zh)}</p>
  <p class="en ${cls}">${p.label ? `<strong>${esc(p.label.en)}</strong>` : ''}${esc(p.en)}</p>`;

const HERO = { scene: 'bedroom' };   // 首页首屏铺满的那幅画（用场景的原画）；assets/hero/ 里的卧室短片暂时不用
const getJSON = f => fetch(ROOT + 'data/' + f, { cache: 'no-cache' }).then(r => r.json());
// 横向时间轴（手机上竖向）：items 是 { date, text, pics }（都是做好的 HTML）
const trackHTML = items => `<div class="tl-wrap">
  <button class="tl-nav prev" aria-label="Earlier">←</button><button class="tl-nav next" aria-label="Later">→</button>
  <ol class="vg-tl">${items.map(x => `<li class="tl-item${x.pics ? ' has-pic' : ''}"><div class="tl-date">${x.date}</div>${x.text ? `<div class="tl-text">${x.text}</div>` : ''}${x.pics ? `<div class="tl-pics">${x.pics}</div>` : ''}</li>`).join('')}</ol></div>`;
function wireTracks(root) {   // 电脑上：左右箭头翻页，到头了箭头变淡
  root.querySelectorAll('.tl-wrap').forEach(w => {
    const ol = w.querySelector('.vg-tl'), prev = w.querySelector('.tl-nav.prev'), next = w.querySelector('.tl-nav.next');
    const ends = () => { prev.disabled = ol.scrollLeft < 4; next.disabled = ol.scrollLeft + ol.clientWidth > ol.scrollWidth - 4; };
    prev.onclick = () => ol.scrollBy({ left: -ol.clientWidth * 0.8, behavior: 'smooth' });
    next.onclick = () => ol.scrollBy({ left: ol.clientWidth * 0.8, behavior: 'smooth' });
    ol.addEventListener('scroll', ends, { passive: true }); addEventListener('resize', ends); ends();
  });
}
// 画家页的“生平”：data/life/<画家 id>.json（没有这个文件就不显示）
const lifeHTML = (R, L) => trackHTML(L.entries.map(x => ({ date: bi(x.date), text: italics(bi(x.text)), pics: (x.scenes || []).map(id => tlPic(R, id)).join('') })));
const yearOf = s => { const m = String(textOf(s.year, 'en')).match(/\d{4}/); return m ? +m[0] : null; };
const italics = h => h.replace(/\*([^*]+)\*/g, '<i>$1</i>');   // 英文里 *画名* 显示成斜体
const linkBtn = (path, zh, en) => `<a class="btn" href="${ROOT + path}">${ui(zh, en)} →</a>`;
// 时间线上的一幅画：场景 id，或 { id, version: 博物馆 id }（用 alsoAt 里那个版本的图和名字）
function tlPic(R, x) {
  const s = R.sceneById[typeof x === 'string' ? x : x.id];
  if (!s || s.status !== 'live') return '';
  const v = typeof x === 'object' && x.version && (s.alsoAt || []).find(a => a.museum === x.version);
  const title = (v && v.title) || s.title, cover = (v && v.cover) || s.cover;
  return `<a class="tl-pic" href="${sceneUrl(s)}"><img src="${ROOT + cover}" ${altAttr(title)} loading="lazy" /><span>${bi(title)}</span></a>`;
}
// 伦敦参观路线：一行一幅
function londonRow(R, s) {
  const a = R.artistById[s.artist], live = s.status === 'live', t = s.title;
  const name = t.zh && t.en && t.zh !== t.en ? `<span lang="zh-CN">${esc(t.zh)}</span> · <span lang="en">${esc(t.en)}</span>` : esc(t.zh || t.en);
  const meta = [a && bi(a.name), live ? loanLabel(s) : ''].filter(Boolean).join(' · ');   // 展厅号已经写在分组标题上；没做成场景的借展作品，下面那行小字里已经写了“借展”
  const ls = !live && s.linkScene && R.sceneById[s.linkScene] && R.sceneById[s.linkScene].status === 'live' ? R.sceneById[s.linkScene] : null;   // 没有自己的场景，链接到相关的场景
  const side = (live ? `<a class="btn primary" href="${sceneUrl(s)}">${ui('先走进去看看', 'Step inside first')}</a>` : ls ? `<a class="btn" href="${sceneUrl(ls)}">${ui('走进', 'Step into')} ${bi(ls.title)} →</a>` : '')
    + (s.artworkUrl ? `<a class="work-link" href="${s.artworkUrl}" target="_blank" rel="noopener">${ui('官网作品页', 'Museum page')} ↗</a>` : '');
  const note = s.londonNote ? `<span class="row-meta london-note">${bi(s.londonNote, ' / ')}</span>` : '';   // 路线页上的一句提示（比如“想看莫奈的车站，不用去巴黎”）
  // 借展、还没做成场景的作品：加一行小字
  const room = s.room && typeof s.room !== 'object' ? s.room : null;
  const ownerNote = s.ownerNote ? `<span class="row-meta london-note">${bi(s.ownerNote, ' / ')}</span>` : '';   // 借展作品的所有者（比如“泰特美术馆收藏”）
  const loanNote = s.loan && !live && !s.noScene ? `<span class="row-meta london-note">${ui(`借展作品 · 暂未制作场景。借展期间，可以在${room ? room + '号展厅' : '国家美术馆'}看到真迹。`, `On loan · No scene yet. While on loan, you can see it in ${room ? 'Room ' + room : 'the gallery'}.`)}</span>` : '';
  return `<div class="row${live && s.cover ? '' : ' no-pic'}"><span class="row-main">${live && s.cover ? `<span class="row-pic"><img src="${ROOT + s.cover}" ${altAttr(t)} loading="lazy" /></span>` : ''}
    <span class="row-text"><span class="row-title">${name}</span><span class="row-meta">${meta}</span>${note}${ownerNote}${loanNote}</span></span>${side ? `<span class="row-side">${side}</span>` : ''}</div>`;
}

// “找不同”对比滑块（和场景最后一屏的一样）：两个下拉选版本，左右拖动
function compareSlider(root, CV, base) {
  const $ = id => root.querySelector('#' + id), cmp = $('cmp'), A = $('cmpA'), B = $('cmpB');
  CV.forEach((v, i) => { A.add(new Option('', i)); B.add(new Option('', i)); });
  A.value = 0; B.value = Math.min(1, CV.length - 1);
  const names = () => {
    $('cmpImgA').src = base + CV[A.value].image; $('cmpTagA').textContent = textOf(CV[A.value].short, lang);
    $('cmpImgB').src = base + CV[B.value].image; $('cmpTagB').textContent = textOf(CV[B.value].short, lang);
    root.querySelectorAll('#cmpA option, #cmpB option').forEach(o => o.textContent = textOf(CV[o.value].short, lang));
  };
  const at = pct => { pct = Math.max(0, Math.min(100, pct)); $('cmpImgB').style.clipPath = `inset(0 0 0 ${pct}%)`; $('cmpLine').style.left = pct + '%'; };
  A.onchange = B.onchange = names;
  let drag = false;
  const move = e => { const r = cmp.getBoundingClientRect(); at((e.clientX - r.left) / r.width * 100); };
  cmp.addEventListener('pointerdown', e => { drag = true; cmp.setPointerCapture(e.pointerId); move(e); });
  cmp.addEventListener('pointermove', e => { if (drag) move(e); });
  cmp.addEventListener('pointerup', () => { drag = false; });
  cmp.addEventListener('pointercancel', () => { drag = false; });
  names(); at(50); onLang(names);
}

// 首页“第一次来？从这 5 幅开始”（Tia 2026-11-25 定的顺序）
const FIRST_FIVE = ['bedroom', 'cafe-terrace', 'pearl-earring', 'arnolfini', 'starry-night'];
// 条款页和隐私页（同一个版式，样式沿用关于页）
function legalPage(main, D, key) {
  const L = D[key], line = (o, cls = '') => `<p class="zh ${cls}">${esc(o.zh)}</p><p class="en ${cls}">${esc(o.en)}</p>`,
    head = o => `<span class="zh">${esc(o.zh)}</span><span class="en">${esc(o.en)}</span>`;
  const [y, m, d] = D.updated.split('-').map(Number), month = 'January February March April May June July August September October November December'.split(' ')[m - 1];
  const updated = { zh: D.updatedLabel.zh.replace('{date}', `${y} 年 ${m} 月 ${d} 日`), en: D.updatedLabel.en.replace('{date}', `${d} ${month} ${y}`) };
  main.innerHTML = `<div class="wrap about-hero legal-hero"><h1>${head(L.title)}</h1><p class="legal-updated">${head(updated)}</p></div>
    <section class="wrap about legal">${line(L.intro)}
      ${L.sections.map(s => `<h2>${head(s.h)}</h2>${s.p.map(x => line(x)).join('')}`).join('')}
      ${L.icoLine && D.icoNo ? line({ zh: L.icoLine.zh.replace('{no}', D.icoNo), en: L.icoLine.en.replace('{no}', D.icoNo) }) : ''}
    </section>`;
}
const PAGES = {
  // ---------- 首页 ----------
  home(R, main) {
    // 首页以图片为主：首屏 · 本周新作 · 第一次来？从这 5 幅开始 · 从这里开始 · 系列 · 底部图标链接
    // 首屏：一幅画（卧室的原画）铺满一屏
    const pick = R.sceneById[HERO.scene] && R.sceneById[HERO.scene].status === 'live' ? R.sceneById[HERO.scene] : R.live[0];
    const heroMedia = `<img src="${ROOT + pick.cover}" ${altAttr(pick.title)} />${detailTag(pick)}`;
    // 本周新作：最近上线的（同一天上线的，登记表里排在后面的算更新）
    const newest = R.live.map(s => [s, R.allScenes.indexOf(s)]).sort((a, b) => (b[0].added || '').localeCompare(a[0].added || '') || b[1] - a[1])[0][0];
    const cover = id => R.sceneById[id] && R.sceneById[id].status === 'live' ? R.sceneById[id] : null;
    const firstSentence = o => ({ zh: o.zh.split('。')[0] + '。', en: o.en.split('. ')[0].replace(/\.?$/, '.') });
    const a = R.artistById[newest.artist], yr = typeof newest.year === 'object' ? newest.year : { zh: newest.year, en: newest.year };
    // 三扇门：走进一幅画 → 画家页；发现一段故事 → 艺术故事；去看真迹 → 三座城市
    const door = (sc, name, inner, href) => { const c = cover(sc); const tag = href ? 'a' : 'div'; return c ? `<${tag} class="door" data-r="${ratioOf(R, c)}"${href ? ` href="${href}"` : ''}><span class="artist-cover door-pic pic"><img src="${ROOT + c.cover}" ${altAttr(c.title)} loading="lazy" />${detailTag(c)}</span>
      <span class="door-name">${bi(name)}</span>${inner}</${tag}>` : ''; };
    main.innerHTML = `
      <section class="hero hero-full">
        ${heroMedia}
        <div class="hero-over">
          <div class="t-en en">Step inside the world's great paintings.</div>
          <div class="t-zh zh">走进世界名画的内部。</div>
          <div class="hero-tap">${ui('点画里的东西，发现故事', 'Tap things in the painting to discover their stories')}</div>
          <div class="hero-btns"><a class="btn primary hero-enter" href="${sceneUrl(pick)}">${ui('走进画里', 'Step into the painting')}</a>
            <button class="btn" id="surprise" data-track="surprise-me">🎲 ${ui('今天看哪幅', 'Which one today?')}</button></div>
          <a class="btn itp-banner" href="${ROOT}into-the-painting/" data-track="itp-home-banner"><span class="zh">🐾 把你的宠物送进一幅名画 · <span class="itp-banner-price">£19 起 →</span></span><span class="en-ui">🐾 Put your pet in a famous painting · <span class="itp-banner-price">From £19 →</span></span></a>
          <div class="label">${labelOf(R, pick)}${pick.imageSource ? '<br>' + imageSourceHTML(pick.imageSource) : ''}</div>
        </div>
      </section>

      ${(l => l ? `<section class="section wrap" id="continue"><h2>${ui('继续你的旅程', 'Continue your journey')}</h2>
        <a class="continue-card" href="${sceneUrl(l)}"><span class="continue-pic"><img src="${ROOT + l.cover}" ${altAttr(l.title)} />${typeTag(l)}</span>
          <span><span class="continue-name">${bi(l.title)}</span><span class="continue-meta">${ui('上次看到这里 · 继续 →', 'Where you left off · Continue →')}</span></span></a></section>` : '')((v => v && R.sceneById[v.id] && R.sceneById[v.id].status === 'live' && R.sceneById[v.id].cover ? R.sceneById[v.id] : null)(lastScene()))}
      <section class="section wrap" id="new">
        <h2>${ui('本周新作', 'New this week')}</h2>
        <a class="feature" href="${sceneUrl(newest)}">
          <span class="artist-cover feature-pic"><img src="${ROOT + newest.cover}" ${altAttr(newest.title)} />${detailTag(newest)}${typeTag(newest)}</span>
          <span class="feature-text">
            <span class="feature-name">${bi(newest.title)}</span>
            <span class="feature-meta">${ui([a && a.name.zh, yr.zh].filter(Boolean).join(' · '), [a && a.name.en, yr.en].filter(Boolean).join(' · '))}</span>
            <span class="feature-intro" id="newIntro">${newest.tagline ? bi(newest.tagline, ' / ') : ''}</span>
            <span class="btn primary">${ui('走进画里', 'Step into the painting')} →</span>
          </span>
        </a>
      </section>

      ${(list => list.length ? `<section class="section wrap" id="first-time" data-track="first-time">
        <h2>${ui('第一次来？从这 5 幅开始', 'New here? Start with these five')}</h2>
        ${cardsHTML(R, list)}
      </section>` : '')(FIRST_FIVE.map(cover).filter(Boolean))}

      <div class="wrap subscribe-slot home-sub"></div>

      <section class="section wrap" id="doors">
        <div class="doors jrows" data-target="400">
          ${door('sunflowers', { zh: '走进一幅画', en: 'Step into a painting' }, `<span class="btn primary door-btn">${ui('按画家找', 'By artist')} →</span>`, `${ROOT}artists/`)}
          ${door('cafe-terrace', { zh: '发现一段故事', en: 'Discover a story' }, `<span class="btn primary door-btn">${ui('艺术故事', 'Stories')} →</span>`, `${ROOT}stories/`)}
          ${door('arnolfini', { zh: '去看真迹', en: 'See the real thing' }, `<span class="door-links"><a href="${ROOT}london/">${ui('伦敦', 'London')}</a> · <a href="${ROOT}paris/">${ui('巴黎', 'Paris')}</a> · <a href="${ROOT}amsterdam/">${ui('阿姆斯特丹', 'Amsterdam')}</a></span>`)}
        </div>
      </section>

      <section class="section wrap" id="collections">
        <h2>${ui('系列', 'Collections')}</h2>
        <div class="series-cards jrows">${R.collections.map(c => {
          const live = c.order.map(x => R.sceneById[x]).filter(s => s && s.status === 'live' && s.cover);
          const cv = (c.cover && live.find(s => s.id === c.cover)) || live[0];
          return live.length ? `<a class="series-card" href="${ROOT}collections/${c.id}/" data-series="${c.accent || ''}" data-r="${ratioOf(R, cv)}">
            <span class="artist-cover pic"><img src="${ROOT + cv.cover}" ${altAttr(cv.title)} loading="lazy" />${detailTag(cv)}</span>
            <span class="series-name">${ui(c.name.zh, c.name.en)}</span><span class="series-count">${ui(`${live.length}幅`, `${live.length} ${live.length === 1 ? 'work' : 'works'}`)}</span></a>` : ''; }).join('')}</div>
      </section>

      <section class="section wrap home-bottom" id="more">
        <p class="home-intro">${bi(firstSentence(ABOUT.home), ' ')} <a href="${ROOT}about/">${ui('关于', 'About')} →</a></p>
      </section>`;
    document.getElementById('surprise').onclick = () => goRandom();
    // 本周新作的一句话：登记表里有 tagline 就用它，没有就用场景故事的最后一句（ending.final）
    if (!newest.tagline) fetch(sceneUrl(newest) + 'scene.json').then(r => r.json()).then(d => {
      const el = document.getElementById('newIntro'); if (el && d.ending && d.ending.final) el.innerHTML = bi(d.ending.final, ' / ');
    }).catch(() => {});
    wireTracks(main);
  },

  // ---------- 系列页 ----------
  collection(R, main, { id }) {
    const c = R.collectionById[id];
    document.body.dataset.series = c.accent || '';
    const list = sortWorks(c.order.map(x => R.sceneById[x]).filter(Boolean));
    main.innerHTML = `
      <div class="wrap page-title"><h1>${bi(c.name)}<small class="sub">${bi(c.desc)}</small></h1>
        <p class="soon" style="margin-top:12px">${openLine(list)}</p></div>
      <section class="section wrap">${cardsHTML(R, list)}</section>`;
  },

  // ---------- 按画家（?id= 打开某一位画家的页面） ----------
  async artists(R, main) {
    const W = await getJSON('works.json').catch(() => null);   // 其他代表作（data/works.json）
    const coverHTML = (a, tag) => (c => c ? `<${tag} class="artist-cover"${tag === 'a' ? ` href="?id=${a.id}"` : ''}><img src="${ROOT + c.cover}" ${altAttr(c.title)} loading="lazy" onerror="this.parentNode.remove()" /></${tag}>` : '')(artistCover(R, a));
    // 一位画家的作品：可以走进去的画（已上线 + 最多3个即将开放）；其他代表作（只显示作品名、年份、收藏地，链接到博物馆官网）
    const worksOf = a => {
      const sc = scenesOf(R, 'artist', a.id), more = artistWorks(W, a.id, R);
      if (!sc.length && !more.length) return LATER();
      return (sc.length ? `<h4 class="works-title">${ui('可以走进去的画', 'Paintings you can step into')}</h4>${artGridHTML(R, capSoon(sc))}` : '')
        + (more.length ? `<h4 class="works-title">${bi(W.title, ' / ')}</h4><p class="note">${bi(W.note, ' / ')}</p>
          <ul class="more-works">${more.map(x => workLine(R, x, true)).join('')}</ul>` : '');
    };
    const id = param('id'), a = id && R.artistById[id];
    if (a) {
      const life = await getJSON(`life/${a.id}.json`).catch(() => null);
      main.innerHTML = `<div class="wrap page-title artist-head">${coverHTML(a, 'span')}<h1>${bi(a.name)}${a.dates ? `<small class="sub">${bi(a.dates)}</small>` : ''}</h1></div>
        <section class="section wrap">
          ${a.bio ? `<p class="lead">${bi(a.bio)}</p>` : ''}
          ${worksOf(a)}</section>
        ${life && life.entries ? `<section class="section wrap life" id="life"><details class="life-toggle"><summary class="btn">${ui('展开生平', 'Show life')}</summary><h2>${ui('生平', 'Life')}</h2>${lifeHTML(R, life)}</details></section>` : ''}
        <section class="wrap"><p style="margin:28px 0"><a class="btn" href="${ROOT}artists/">← ${ui('所有画家', 'All artists')}</a></p></section>`;
      wireTracks(main);
      if (location.hash === '#life') { const d = main.querySelector('.life-toggle'); if (d) d.open = true; }   // 从别处链接到生平时，直接展开
      return;
    }
    main.innerHTML = `<div class="wrap page-title"><h1>${ui('按画家', 'By artist')}</h1></div>
      <section class="section wrap">${R.artists.filter(a => a.status !== 'planned').map(a => `
        <div class="group" id="${a.id}"><div class="artist-head">${coverHTML(a, 'a')}
          <h3><a href="?id=${a.id}" style="text-decoration:none">${artistName(a)}</a></h3></div>
        ${worksOf(a)}</div>`).join('')}</section>`;
  },

  // ---------- 按主题 ----------
  themes(R, main) {
    const hasLive = t => scenesOf(R, 'themes', t.id).some(s => s.status === 'live');
    const id = param('id'), one = id && R.themeById[id];
    if (one) {   // 某一个主题：已开放的全部 + 即将开放最多3个
      main.innerHTML = `<div class="wrap page-title"><h1>${bi(one.name)}</h1>
        ${one.id === 'london' ? `<p style="margin-top:14px">${linkBtn('london/', '按展厅的参观路线', 'Route by room')}</p>` : ''}</div>
        <section class="section wrap">${cardsHTML(R, capSoon(scenesOf(R, 'themes', one.id)))}
          <p style="margin-top:28px"><a class="btn" href="${ROOT}themes/">← ${ui('所有主题', 'All themes')}</a></p></section>`;
      return;
    }
    // 有已开放作品的主题：可以点进去的卡片（封面用第一幅已开放的画）；其余放在底部一行小字
    main.innerHTML = `<div class="wrap page-title"><h1>${ui('按主题', 'By theme')}</h1></div>
      <section class="section wrap"><div class="cards">${(used => R.themes.filter(hasLive).map(t => {
        const list = scenesOf(R, 'themes', t.id), live = list.filter(s => s.status === 'live');
        const cover = live.find(s => s.cover && !used.has(s.id)) || live.find(s => s.cover);   // 尽量每个主题用不同的封面
        if (cover) used.add(cover.id);
        const soonN = Math.min(list.length - live.length, SOON_MAX);
        return `<a class="card" href="?id=${t.id}"><div class="pic">${cover ? `<img src="${ROOT + cover.cover}" ${altAttr(cover.title)} loading="lazy" />` : ''}</div>
          <div class="name">${bi(t.name)}</div><div class="meta">${ui(`${live.length} 幅已开放`, `${live.length} open`)}${soonN ? ' · ' + ui(`${soonN} 幅即将开放`, `${soonN} coming soon`) : ''}</div></a>`;
      }).join(''))(new Set())}</div>
        ${laterLine(R.themes.filter(t => !hasLive(t)).map(t => bi(t.name)))}</section>`;
  },

  // ---------- 按心情（规则和主题页一样：只显示有已开放作品的心情） ----------
  moods(R, main) {
    const hasLive = t => scenesOf(R, 'moods', t.id).some(s => s.status === 'live');
    const id = param('id'), one = id && R.moodById[id];
    if (one) {   // 某一个主题：已开放的全部 + 即将开放最多3个
      main.innerHTML = `<div class="wrap page-title"><h1>${bi(one.name)}</h1>
</div>
        <section class="section wrap">${cardsHTML(R, capSoon(scenesOf(R, 'moods', one.id)))}
          <p style="margin-top:28px"><a class="btn" href="${ROOT}moods/">← ${ui('所有心情', 'All moods')}</a></p></section>`;
      return;
    }
    // 有已开放作品的主题：可以点进去的卡片（封面用第一幅已开放的画）；其余放在底部一行小字
    main.innerHTML = `<div class="wrap page-title"><h1>${ui('按心情', 'By mood')}</h1></div>
      <section class="section wrap"><div class="cards">${(used => R.moods.filter(hasLive).map(t => {
        const list = scenesOf(R, 'moods', t.id), live = list.filter(s => s.status === 'live');
        const cover = live.find(s => s.cover && !used.has(s.id)) || live.find(s => s.cover);   // 尽量每个主题用不同的封面
        if (cover) used.add(cover.id);
        const soonN = Math.min(list.length - live.length, SOON_MAX);
        return `<a class="card" href="?id=${t.id}"><div class="pic">${cover ? `<img src="${ROOT + cover.cover}" ${altAttr(cover.title)} loading="lazy" />` : ''}</div>
          <div class="name">${bi(t.name)}</div><div class="meta">${ui(`${live.length} 幅已开放`, `${live.length} open`)}${soonN ? ' · ' + ui(`${soonN} 幅即将开放`, `${soonN} coming soon`) : ''}</div></a>`;
      }).join(''))(new Set())}</div>
        ${laterLine(R.moods.filter(t => !hasLive(t)).map(t => bi(t.name)))}</section>`;
  },

  // ---------- 按时期：一条时间轴 ----------
  periods(R, main) {
    main.innerHTML = `<div class="wrap page-title"><h1>${ui('按时期', 'By period')}</h1></div>
      <section class="section wrap"><div class="timeline">${R.periods.map(pd => {
        const list = scenesOf(R, 'period', pd.id);
        const ln = pd.link && R.sceneById[pd.link.scene] && R.sceneById[pd.link.scene].status === 'live' ? R.sceneById[pd.link.scene] : null;   // 时期介绍里的入口（比如印象派 → 《日出·印象》），场景上线后才显示
        return `<div class="group" id="${pd.id}"><h3>${bi(pd.name)}</h3>${ln ? `<p><a class="btn" href="${sceneUrl(ln)}">${ui(pd.link.label.zh, pd.link.label.en)} →</a></p>` : ''}${list.length ? cardsHTML(R, capSoon(list)) : SOON()}</div>`;
      }).join('')}</div></section>`;
  },

  // ---------- 地图：标出画作诞生地 ----------
  map(R, main) {
    let layer = param('layer') === 'now' ? 'now' : 'painted';
    const LAYERS = [['painted', '画在哪里', 'Where it was painted'], ['now', '现在在哪里', 'Where it is now']];
    const draw = () => {
      const groups = layer === 'painted'
        ? R.places.map(pl => { const list = scenesOf(R, 'place', pl.id); return list.length ? `<div class="group" id="${pl.id}"><h3>${bi(pl.name)}</h3>${cardsHTML(R, list)}</div>` : ''; }).join('')
        : nowMuseums(R).map((m, i) => `<div class="group" id="${m.id}"><h3><span class="map-num">${i + 1}</span> <a href="${ROOT}museums/?id=${m.id}" style="text-decoration:none">${bi(m.name)}</a></h3>
            ${rowsHTML(R, capSoon(museumItems(R, m.id)), { hideMuseum: true })}</div>`).join('');
      main.innerHTML = `<div class="wrap page-title"><h1>${ui('地图', 'Map')}</h1>
        <div class="seg map-layers" role="group" aria-label="Map layer">${LAYERS.map(([k, zh, en]) => `<button data-layer="${k}" class="${k === layer ? 'on' : ''}">${ui(zh, en)}</button>`).join('')}</div>
        <p class="lead">${layer === 'painted' ? ui('画作诞生的城市。实心圆点：已开放；空心圆点：即将开放。', 'Cities where the paintings were made. Filled dot: open; outline: coming soon.')
          : ui('这些画现在收藏在哪些博物馆。实心圆点：有已开放的作品；空心圆点：即将开放。', 'The museums where the paintings are now. Filled dot: has an open painting; outline: coming soon.')}</p></div>
        <section class="wrap">${mapSVG(R, { layer })}</section>
        <section class="section wrap">${groups || SOON()}</section>`;
      main.querySelectorAll('[data-layer]').forEach(b => b.onclick = () => {
        layer = b.dataset.layer; history.replaceState(null, '', layer === 'now' ? '?layer=now' : location.pathname); draw();
      });
    };
    draw(); onLang(draw);
  },

  // ---------- 按博物馆（?id= 打开某一家） ----------
  museums(R, main) {
    const visit = m => m.url ? `<a class="btn" href="${m.url}" target="_blank" rel="noopener">${ui('参观官网', 'Visit website')} ↗</a>` : '';
    const id = param('id'), one = id && R.museumById[id];
    const list = one ? [one] : R.museums.filter(m => museumItems(R, m.id).length);   // 没有任何作品（已开放或即将开放）的博物馆先不显示
    main.innerHTML = `<div class="wrap page-title"><h1>${one ? bi(one.name) : ui('按博物馆', 'By museum')}</h1></div>
      <section class="section wrap">${list.map(m => {
        const sc = museumItems(R, m.id);
        return `<div class="group" id="${m.id}">${one ? '' : `<h3><a href="?id=${m.id}" style="text-decoration:none">${bi(m.name)}</a></h3>`}
          <p class="note">${visit(m)}</p>${rowsHTML(R, capSoon(sc), { hideMuseum: true, workLink: true, showRoom: true }) || LATER()}</div>`;
      }).join('')}
      ${one ? `<p style="margin-top:28px"><a class="btn" href="${ROOT}museums/">← ${ui('所有博物馆', 'All museums')}</a></p>` : ''}</section>`;
  },

  // ---------- 关于（文字来自 Tia，见上面的 ABOUT） ----------
  // ---------- 404：找不到这一页 ----------
  notFound(R, main) {
    main.innerHTML = `<div class="wrap page-title"><h1>${ui('找不到这一页', 'Page not found')}</h1></div>
      <section class="section wrap"><p class="lead">${ui('这个网址没有内容。也许画搬家了？', 'There is nothing at this address. Perhaps the painting has moved?')}</p>
        <a class="btn primary" href="${ROOT}">${ui('回到走进名画', 'Back to Walk into Paintings')}</a></section>
      <section class="section wrap"><h2>${ui('现在开放', 'Now open')}</h2>${cardsHTML(R, R.live)}</section>`;
  },

  // ---------- “走进画里的你”预约 / 下单页（/into-the-painting/）：文字全在 data/into-the-painting.json ----------
  // 入口：主导航“宠物入画”、手机页眉“入画”、首页横幅。不上传、不保存任何照片。付款链接是 Stripe Payment Link：以 #STRIPE_ 开头（占位）时按钮显示“即将开放”、不能点；
  // 卖家是 NexArt Ltd：用公司的 Stripe 账户开通 Payment Link 后，把 data/into-the-painting.json 里的 payLink 换成真实网址，再合并收费功能。
  async 'into-the-painting'(R, main) {
    const D = await getJSON('into-the-painting.json');
    const h = o => bi(o, ' / '), H = o => ui(o.zh, o.en);   // h：正文里的双语（中文 / English，一样时只写一次）；H：标题和按钮（和全站一样）
    const p = (o, cls = '') => `<p class="zh ${cls}">${esc(o.zh)}</p><p class="en ${cls}">${esc(o.en)}</p>`;
    const V = D.versions, C = D.checkout, PT = D.paintings;
    const placeholder = l => !l || l.startsWith('#');
    const pics = PT.items.map(it => {
      const s = R.sceneById[it.scene]; if (!s) return '';
      const m = R.museumById[it.museum || s.museum], t = it.title || s.title, live = it.open && s.status === 'live';   // 可以选填 cover、museum、title，代替登记表里的
      return `<div class="itp-pic${live ? '' : ' is-soon'}">
        ${live ? `<a href="${sceneUrl(s)}" class="itp-pic-img">` : '<span class="itp-pic-img">'}<img src="${ROOT + (it.cover || s.cover)}" ${altAttr(t)} loading="lazy" />${live ? '</a>' : '</span>'}
        <p class="itp-pic-name">${bi(t)}${live ? '' : ` <small class="itp-soon">${h(PT.soon)}</small>`}</p>
        <p class="itp-pic-meta">${h(it.year)} · ${h(PT.museumLabel)}：${m ? bi(m.name) : ''} · ${h(PT.licenseLabel)}：${h(it.license)}</p></div>`;
    }).join('');
    // “你会收到”：图片和一段静音循环的小视频；系统开了“减少动态效果”时视频不播放，只显示封面图
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches, G = D.gets;
    const gets = G ? `<section><h2>${H(G.heading)}</h2><div class="itp-gets">${G.items.map(x => `<figure class="itp-get"><span class="itp-get-pic">${x.type === 'video'
      ? (still ? `<img src="${ROOT + x.poster}" ${altAttr(x.alt)} loading="lazy" />`
        : `<video src="${ROOT + x.src}" poster="${ROOT + x.poster}" muted autoplay loop playsinline preload="metadata" role="img" aria-label="${esc(textOf(x.alt, lang))}" data-zh="${esc(x.alt.zh)}" data-en="${esc(x.alt.en)}"></video>`)
      : `<img src="${ROOT + x.src}" ${altAttr(x.alt)} loading="lazy" />`}</span><figcaption>${h(x.label)}</figcaption></figure>`).join('')}</div>${p(G.note, 'itp-gets-note')}</section>` : '';
    onLang(l => main.querySelectorAll('.itp-get video').forEach(v => { v.setAttribute('aria-label', l === 'en' ? v.dataset.en : v.dataset.zh); }));
    // 电子版 / 电子版 + 实体画：两种都先画好，切换时只换显示哪一种（data-fmt）
    const F = V.format, fmts = F ? F.options.map(o => o.id) : ['digital'], isPrint = f => f === 'print';
    const priceOf = (v, f) => isPrint(f) ? v.pricePrint : v.price, linkOf = (v, f) => isPrint(f) ? v.payLinkPrint : v.payLink, fmtAttr = f => `data-fmt="${f}"${f === fmts[0] ? '' : ' hidden'}`;
    const vers = V.items.map(v => `<div class="itp-ver">
        <p class="itp-ver-name">${H(v.name)} ${fmts.map(f => `<span class="itp-price" ${fmtAttr(f)}>${esc(priceOf(v, f))}</span>`).join('')}</p>${fmts.map(f => `<div ${fmtAttr(f)}>${p(isPrint(f) ? v.textPrint : v.text)}</div>`).join('')}</div>`).join('');
    const payBtns = fmts.map(f => V.items.map(v => placeholder(linkOf(v, f))
      ? `<button class="btn" disabled aria-disabled="true" ${fmtAttr(f)}>${H(v.name)} · ${esc(priceOf(v, f))} · ${H(C.soon)}</button>`
      : `<a class="btn primary itp-pay is-locked" role="button" aria-disabled="true" data-href="${esc(linkOf(v, f))}" data-ver="${v.id}${isPrint(f) ? '-print' : ''}" ${fmtAttr(f)}>${H(C.pay)} · ${H(v.name)} · ${esc(priceOf(v, f))} →</a>`).join('')).join('');
    const formatHTML = F ? `<h3>${H(F.heading)}</h3><div class="seg itp-format" role="group" aria-label="${esc(F.heading.zh)} · ${esc(F.heading.en)}">${F.options.map((o, i) => `<button type="button" data-format="${o.id}" class="${i ? '' : 'on'}" aria-pressed="${!i}">${H(o.name)}</button>`).join('')}</div>
        <div class="itp-print-note" data-fmt="print" hidden>${p(F.printNote)}</div>` : '';
    const extras = V.extras ? `<h3>${H(V.extras.heading)}</h3><ul class="itp-list itp-extras">${V.extras.items.map(x => `<li><span class="zh">${esc(x.zh)}</span><span class="en">${esc(x.en)}</span>${x.image ? `<figure class="itp-extra-pic"><a href="${ROOT + x.image}" target="_blank" rel="noopener"><img src="${ROOT + x.image}" ${altAttr(x.imageAlt)} loading="lazy" /></a>${x.imageCaption ? `<figcaption>${h(x.imageCaption)}</figcaption>` : ''}</figure>` : ''}</li>`).join('')}</ul>` : '';
    // “下单前请看 销售条款 和 隐私政策”
    const LG = D.legalLinks, legalLine = l => esc(LG.line[l]).replace('{terms}', `<a href="${ROOT}terms/">${esc(LG.terms[l])}</a>`).replace('{privacy}', `<a href="${ROOT}privacy/">${esc(LG.privacy[l])}</a>`);
    const legal = LG ? `<p class="zh itp-legal">${legalLine('zh')}</p><p class="en itp-legal">${legalLine('en')}</p>` : '';
    // 卖家一行：公司编号、注册地址填好才显示那一部分（不会出现空的方括号）
    const SL = D.seller, fill = (o, l, map) => Object.entries(map).reduce((t, [k, v]) => t.replaceAll('{' + k + '}', v), o[l]);
    const sellerLine = SL ? ['zh', 'en'].reduce((acc, l) => ({ ...acc, [l]: fill(SL.line, l, { name: SL.name })
      + (SL.companyNo ? fill(SL.lineNo, l, { no: SL.companyNo }) : '') + (SL.office && SL.office[l] ? fill(SL.lineOffice, l, { office: SL.office[l] }) : '') + (l === 'zh' ? '。' : '.') }), {}) : null;
    const privacy = [].concat(D.privacy || []);
    const mail = D.contact && D.contact.email;
    main.innerHTML = `<div class="wrap itp">
      <section class="itp-hero">
        <h1>${H(D.title)}</h1>${p(D.subtitle, 'itp-sub')}
        ${(D.samples || []).length ? `<div class="itp-samples">${D.samples.map(x => `<figure class="itp-sample"><img src="${ROOT + x.image}" ${altAttr(x.alt)} />${x.detail ? `<span class="itp-detail"><img src="${ROOT + x.detail}" ${altAttr(x.detailAlt)} loading="lazy" /><span class="detail-tag">${bi({ zh: '局部', en: 'Detail' })}</span></span>` : ''}<figcaption>${h(x.caption)}</figcaption></figure>`).join('')}</div>`
          : `<div class="itp-sample itp-sample-empty">${h(D.samplePlaceholder)}</div>`}
        <p class="itp-jump"><a class="btn primary" href="#itp-versions" data-track="itp-jump-order">${ui('选版本 · 下单', 'Choose & order')} ↓</a></p>
      </section>
      <section><h2>${H(D.steps.heading)}</h2><ol class="itp-steps">${D.steps.items.map(x => `<li>${h(x)}</li>`).join('')}</ol></section>
      ${gets}
      <section><h2>${H(PT.heading)}</h2><div class="itp-pics">${pics}</div>
        <h3>${H(PT.who.heading)}</h3>
        <div class="seg itp-who" role="group"><button class="on" aria-pressed="true">${H(PT.who.pet)}</button><button disabled aria-disabled="true" title="${esc(PT.who.personSoon.en)}">${H(PT.who.person)} · ${H(PT.who.personSoon)}</button></div></section>
      <section id="itp-versions"><h2>${H(V.heading)}</h2>${formatHTML}<div class="itp-vers">${vers}</div>${p(V.includes)}${extras}${p(V.quotaLine, 'itp-quota')}</section>
      <section><h2>${H(D.upload.heading)}</h2><ul class="itp-list">${D.upload.items.map(x => `<li>${h(x)}</li>`).join('')}</ul></section>
      <section id="itp-checkout"><h2>${H(C.heading)}</h2>
        ${legal}
        ${C.boxes.map((b, i) => `<label class="itp-check"><input type="checkbox" id="itpBox${i}" /> <span>${h(b)}</span></label>`).join('')}
        <p class="itp-tick" id="itpTick">${h(C.tickFirst)}</p>
        <div class="itp-pays">${payBtns}</div></section>
      <section><h2>${H(D.promise.heading)}</h2>${D.promise.items.map(x => p(x)).join('')}${privacy.map(x => p(x)).join('')}</section>
      <section><h2>${H(D.faq.heading)}</h2>${D.faq.items.map(f => `<details class="itp-faq"><summary>${H(f.q)}</summary>${p(f.a)}</details>`).join('')}</section>
      ${mail ? `<section class="itp-contact"><h2>${H(D.contact.label)}</h2><p><a href="mailto:${esc(mail)}">${esc(mail)}</a></p></section>` : ''}
      <section class="itp-disclaimer">${sellerLine ? p(sellerLine) : ''}${p(D.disclaimer)}</section>
    </div>`;
    // 两个勾选框都勾上，付款按钮才能点；没勾全时点按钮会提示先勾选
    const boxes = [...main.querySelectorAll('.itp-check input')], pays = [...main.querySelectorAll('.itp-pay')];
    const sync = () => {
      const ok = boxes.every(b => b.checked);
      pays.forEach(a => { a.classList.toggle('is-locked', !ok); a.setAttribute('aria-disabled', String(!ok)); if (ok) a.href = a.dataset.href + (a.dataset.href.includes('?') ? '&' : '?') + 'utm_source=itp'; else a.removeAttribute('href'); });
      main.querySelector('#itpTick').classList.toggle('ok', ok);
    };
    boxes.forEach(b => b.addEventListener('change', sync)); sync();
    // 电子版 / 实体画切换：价格、说明、付款按钮一起换，不刷新页面
    main.querySelectorAll('[data-format]').forEach(b => b.addEventListener('click', () => {
      main.querySelectorAll('[data-format]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
      main.querySelectorAll('[data-fmt]').forEach(x => { x.hidden = x.dataset.fmt !== b.dataset.format; });
    }));
    // 首屏“选版本 · 下单 ↓”：平滑滚到“选版本”（系统设置了减少动画时直接跳过去）
    main.querySelector('.itp-jump a').addEventListener('click', e => {
      e.preventDefault();
      const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
      main.querySelector('#itp-versions').scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
    });
    pays.forEach(a => a.addEventListener('click', e => {
      if (a.classList.contains('is-locked')) { e.preventDefault(); main.querySelector('#itpTick').classList.add('flash'); return; }
      track('itp-pay-click'); track('itp-pay-click-' + a.dataset.ver);
    }));
  },

  // ---------- 销售条款 /terms/、隐私政策 /privacy/：文字全在 data/legal.json ----------
  async terms(R, main) { legalPage(main, await getJSON('legal.json'), 'terms'); },
  async privacy(R, main) { legalPage(main, await getJSON('legal.json'), 'privacy'); },
  about(R, main) {
    const A = ABOUT, line = (o, cls = '') => `<p class="zh ${cls}">${esc(o.zh)}</p><p class="en ${cls}">${esc(o.en)}</p>`,
      head = o => `<span class="zh">${esc(o.zh)}</span><span class="en">${esc(o.en)}</span>`;
    const P = A.picture, links = (A.links || []).filter(l => l.url);
    main.innerHTML = `<div class="wrap about-hero"><h1>${head(A.title)}</h1>
        ${P ? `<figure class="about-pic"><img src="${ROOT + P.image}" ${altAttr(P.alt)} /><figcaption>${head(P.caption)}</figcaption></figure>` : ''}</div>
      <section class="wrap about">
        ${A.intro.map(p => line(p)).join('')}
        <h2>${head(A.how.heading)}</h2>
        <div class="about-steps">${A.how.steps.map(s => `<div class="step"><p class="step-word">${head(s.word)}</p><p class="step-text">${head(s.text)}</p></div>`).join('')}</div>
        <h2>${head(A.care.heading)}</h2>
        ${A.care.items.map(p => line(p)).join('')}
        <div class="about-credit">${line(A.credit)}
          ${links.length ? `<p class="about-links">${links.map(l => `<a href="${/^(https?:|mailto:)/.test(l.url) ? l.url : ROOT + l.url}"${/^https?:/.test(l.url) ? ' target="_blank" rel="noopener"' : ''}>${head(l)}</a>`).join('')}</p>` : ''}</div>
        ${A.analytics || A.subscribePrivacy ? `<div class="about-note" id="privacy-subscribe">${A.analytics ? line(A.analytics) : ''}${A.subscribePrivacy ? line(A.subscribePrivacy) : ''}</div>` : ''}
        <div class="subscribe-slot"></div>
      </section>`;
    if (location.hash === '#privacy-subscribe') requestAnimationFrame(() => { const el = document.getElementById('privacy-subscribe'); if (el) el.scrollIntoView({ block: 'center' }); });   // 订阅框的“随时退订”链接到这里
  },

  // ---------- 时间线：所有已开放和即将开放的作品，按年份排；顶部按画家筛选 ----------
  timeline(R, main) {
    let who = param('artist') || '';
    const works = R.scenes.filter(s => yearOf(s)).sort((x, y) => yearOf(x) - yearOf(y));
    const artists = R.artists.filter(a => works.some(s => s.artist === a.id));
    const draw = () => {
      const list = works.filter(s => !who || s.artist === who), years = [...new Set(list.map(yearOf))];
      const item = s => s.status === 'live' ? tlPic(R, s.id)
        : `<span class="tl-soon">${bi(s.title)}<small>${ui('即将开放', 'Coming soon')}</small></span>`;
      const meta = s => [!who && R.artistById[s.artist] && ui(R.artistById[s.artist].name.zh, R.artistById[s.artist].name.en), String(textOf(s.year, 'en')) !== String(yearOf(s)) && (typeof s.year === 'object' ? ui(s.year.zh, s.year.en) : esc(s.year))].filter(Boolean).join(' · ');
      main.innerHTML = `<div class="wrap page-title"><h1>${ui('时间线', 'Timeline')}</h1>
          <div class="seg tl-filter" role="group" aria-label="Artist">
            <button data-who="" class="${who ? '' : 'on'}">${ui('全部', 'All')}</button>${artists.map(a => `<button data-who="${a.id}" class="${who === a.id ? 'on' : ''}">${ui(a.name.zh, a.name.en)}</button>`).join('')}</div></div>
        <section class="section wrap">${years.length ? trackHTML(years.map(y => ({ date: String(y),
          pics: list.filter(s => yearOf(s) === y).map(s => `<div class="tl-work">${item(s)}${meta(s) ? `<small class="tl-meta">${meta(s)}</small>` : ''}</div>`).join('') }))) : SOON()}</section>`;
      main.querySelectorAll('[data-who]').forEach(b => b.onclick = () => {
        who = b.dataset.who; history.replaceState(null, '', who ? '?artist=' + who : location.pathname); draw();
      });
      wireTracks(main);
    };
    draw(); onLang(draw);
  },

  // ---------- 同一幅画的几个版本（data/versions.json；图和文字都来自各场景的 scene.json） ----------
  async versions(R, main) {
    const V = await getJSON('versions.json');
    const groups = (await Promise.all(V.groups.map(async g => {
      const meta = R.sceneById[g.scene];
      if (!meta || meta.status !== 'live') return null;
      const S = await fetch(sceneUrl(meta) + 'scene.json', { cache: 'no-cache' }).then(r => r.json());
      return { ...g, meta, S, base: sceneUrl(meta) };
    }))).filter(Boolean);
    const step = g => `<p><a class="btn primary" href="${g.base}">${ui('走进画里', 'Step into the painting')} →</a></p>`;
    main.innerHTML = `<div class="wrap page-title"><h1>${bi(V.title)}</h1></div>
      ${groups.map((g, gi) => {
        const head = `<h2>${bi(g.meta.title)}</h2>`;
        if (g.type === 'compare') {
          const CV = (g.S.ending.versions || []).filter(v => v.image);
          return `<section class="section wrap vers" id="${g.scene}">${head}
            <div class="versions">${CV.map(v => `<figure><img src="${g.base + v.image}" ${altAttr(v.caption)} loading="lazy" /><figcaption>${bi(v.caption, ' / ')}${v.credit ? `<br><small>${bi(v.credit, ' / ')}</small>` : ''}</figcaption></figure>`).join('')}</div>
            ${CV.length > 1 ? `<div class="section-title">${ui('找不同', 'Spot the difference')}<small class="en">Compare two versions — drag left and right</small></div>
            <div class="cmp-pick"><select id="cmpA" aria-label="A"></select><span>↔</span><select id="cmpB" aria-label="B"></select></div>
            <div id="cmp"><img id="cmpImgA" alt="" /><img id="cmpImgB" alt="" /><div id="cmpLine"></div>
              <span class="cmp-tag" id="cmpTagA" style="left:8px"></span><span class="cmp-tag" id="cmpTagB" style="right:8px"></span></div>` : ''}
            ${step(g)}</section>`;
        }
        const X = g.S.exclusive || {};
        return `<section class="section wrap vers" id="${g.scene}">${head}
          <h3>${bi(X.title || X.label)}</h3>
          ${X.intro ? `<p class="where-intro">${bi(X.intro, ' / ')}</p>` : ''}
          ${worldMap(X)}
          <ol class="where-list">${(X.places || []).map(p => `<li class="${p.kind || ''}"><b>${bi(p.date, ' / ')}</b> · ${bi(p.name, ' / ')}${p.note ? ` <small>${bi(p.note, ' / ')}</small>` : ''}</li>`).join('')}</ol>
          <p class="map-note">${bi(X.mapNote || { zh: '示意图：坐标是近似值。陆地轮廓来自 Natural Earth（公有领域）。', en: 'Schematic map: positions are approximate. Coastlines from Natural Earth (public domain).' }, ' ')}</p>
          ${step(g)}</section>`;
      }).join('')}`;
    const cg = groups.find(g => g.type === 'compare');
    if (cg && main.querySelector('#cmp')) compareSlider(main, (cg.S.ending.versions || []).filter(v => v.image), cg.base);
  },

  // ---------- 艺术故事：用现有场景串成路线（data/stories.json）；?id= 打开一个故事 ----------
  async stories(R, main, opts = {}) {
    const D = await getJSON('stories.json');
    const live = id => R.sceneById[id] && R.sceneById[id].status === 'live' ? R.sceneById[id] : null;
    const st = D.stories.find(x => x.id === (opts.id || param('id')));
    if (!st) {   // 故事列表
      main.innerHTML = `<div class="wrap page-title"><h1>${bi(D.title)}</h1><p class="lead-sm">${bi(D.intro, ' / ')}</p></div>
        <section class="section wrap"><div class="start-cards story-cards">${D.stories.map(x => { const c = live(x.cover); return `<a class="start-card" href="${ROOT}stories/${x.id}/">
          ${c ? `<span class="artist-cover"><img src="${ROOT + c.cover}" ${altAttr(c.title)} loading="lazy" /></span>` : ''}
          <span class="start-name">${bi(x.title)}</span><span class="story-sub">${bi(x.subtitle, ' / ')}</span></a>`; }).join('')}</div></section>`;
      return;
    }
    const stops = st.stops.map(x => ({ ...x, s: live(x.scene) })).filter(x => x.s);   // 还没上线的场景先隐藏
    // 每一站的文字：写了 text 用 text，没写就用场景最后一屏的那句话
    const finals = await Promise.all(stops.map(x => x.text ? Promise.resolve(x.text) : fetch(ROOT + x.s.path + 'scene.json', { cache: 'no-cache' }).then(r => r.json()).then(S => S.ending && S.ending.final).catch(() => null)));
    const tBoth = t => t.zh && t.en && t.zh !== t.en ? `<span lang="zh-CN">${esc(t.zh)}</span> · <span lang="en"><i>${esc(t.en)}</i></span>` : bi(t);
    main.innerHTML = `<div class="wrap page-title"><p class="story-back"><a href="${ROOT}stories/">← ${ui('艺术故事', 'Stories')}</a></p>
        <h1>${bi(st.title)}<small class="sub">${bi(st.subtitle)}</small></h1>
        ${st.intro ? `<p class="story-intro">${bi(st.intro, ' / ')}</p>` : ''}
        ${st.note ? `<p class="story-note">${bi(st.note, ' / ')}</p>` : ''}</div>
      <section class="section wrap"><ol class="story-route">${stops.map((x, i) => `<li class="story-stop">
        <span class="story-time"><b>${i + 1}</b>${x.time ? ` <span class="zh">${esc(x.time.zh)}</span><span class="en">${esc(x.time.en)}</span>` : ''}</span>
        <a class="story-pic" href="${ROOT + x.s.path}?story=${st.id}"><img src="${ROOT + x.s.cover}" ${altAttr(x.s.title)} loading="lazy" /></a>
        <span class="story-text"><span class="story-title">${tBoth(x.s.title)}</span>
          ${finals[i] ? `<span class="story-final"><span class="zh">${escItalic(finals[i].zh)}</span><span class="en">${escItalic(finals[i].en)}</span></span>` : ''}
          <a class="btn primary" href="${ROOT + x.s.path}?story=${st.id}">${ui('走进去', 'Step inside')} →</a></span></li>`).join('')}</ol>
        ${st.outro ? `<p class="story-outro">${bi(st.outro, ' / ')}</p>` : ''}</section>`;
  },

  // ---------- 画中侦探：现有场景里“找一找”类型的互动（data/detective.json） ----------
  async detective(R, main) {
    const D = await getJSON('detective.json');
    const items = D.items.map(x => ({ ...x, s: R.sceneById[x.scene] })).filter(x => x.s && x.s.status === 'live');
    main.innerHTML = `<div class="wrap page-title"><h1>${bi(D.title)}</h1><p class="lead-sm">${bi(D.intro, ' / ')}</p></div>
      <section class="section wrap"><div class="cards">${items.map(x => `<a class="card detect-card" href="${ROOT + x.s.path}?play=${x.play}">
        <div class="pic"><img src="${ROOT + x.s.cover}" ${altAttr(x.s.title)} loading="lazy" /></div>
        <div class="detect-task">✦ ${bi(x.label)}</div>
        <div class="name">${bi(x.s.title)}</div></a>`).join('')}</div></section>`;
  },

  // ---------- 对比两幅画：每组一个对比滑块（data/compare.json） ----------
  async compare(R, main) {
    const D = await getJSON('compare.json');
    const pairs = D.pairs.map(p => ({ ...p, ss: p.scenes.map(id => R.sceneById[id]) })).filter(p => p.ss.every(s => s && s.status === 'live'));
    main.innerHTML = `<div class="wrap page-title"><h1>${bi(D.title)}</h1><p class="lead-sm">${bi(D.intro, ' / ')}</p></div>
      ${pairs.map(p => `<section class="section wrap pair-cmp" id="${p.id}"><h2>${bi(p.title)}</h2>${p.note ? `<p class="lead-sm">${bi(p.note, ' / ')}</p>` : ''}
        <div class="cmp-pick"><select id="cmpA" aria-label="A"></select><span>↔</span><select id="cmpB" aria-label="B"></select></div>
        <div id="cmp" class="cmp-contain"><img id="cmpImgA" alt="" /><img id="cmpImgB" alt="" /><div id="cmpLine"></div>
          <span class="cmp-tag" id="cmpTagA" style="left:8px"></span><span class="cmp-tag" id="cmpTagB" style="right:8px"></span></div>
        <p class="pair-btns">${p.ss.map(s => `<a class="btn primary" href="${sceneUrl(s)}">${ui('走进去', 'Step inside')}：${bi(s.title)} →</a>`).join('')}</p></section>`).join('')}`;
    pairs.forEach(p => compareSlider(main.querySelector('#' + p.id), p.ss.map(s => ({ image: s.cover, short: s.title })), ROOT));
  },

  // ---------- 看画护照：走到场景结尾就盖章（personal.js）；按城市和画家显示，集齐一组有徽章（文字在 data/passport.json） ----------
  async passport(R, main) {
    const T = await getJSON('passport.json'), got = stamps();
    const cityOf = s => { const m = R.museumById[s.museum]; return m && (m.city || T.museumCity[m.id]); };
    const cityName = id => (R.cityById[id] && R.cityById[id].name) || T.extraCities[id] || { zh: id, en: id };
    const groupsBy = (keyOf, nameOf, kind) => {
      const map = new Map();
      for (const s of R.live) { const k = keyOf(s); if (!k) continue; if (!map.has(k)) map.set(k, []); map.get(k).push(s); }
      return [...map].map(([k, list]) => ({ key: kind + ':' + k, name: nameOf(k), list, done: list.filter(s => got[s.id]).length }));
    };
    const cities = groupsBy(cityOf, cityName, 'city').sort((a, b) => b.list.length - a.list.length);
    const artists = groupsBy(s => s.artist, k => (R.artistById[k] || {}).name || { zh: k, en: k }, 'artist').sort((a, b) => b.list.length - a.list.length);
    const places = groupsBy(s => s.place, k => (R.placeById[k] || {}).name || { zh: k, en: k }, 'place');
    const badgeName = g => T.badges[g.key] || { zh: '集齐' + g.name.zh, en: 'All of ' + g.name.en };
    const badges = [...places, ...cities, ...artists].filter(g => g.list.length >= 2 && g.done === g.list.length);
    const tile = s => { const on = !!got[s.id]; return `<a class="stamp${on ? ' on' : ''}" href="${sceneUrl(s)}" title="${esc(s.title.zh)} · ${esc(s.title.en)}">
      <img src="${ROOT + s.cover}" ${altAttr(s.title)} loading="lazy" />${on ? `<span class="stamp-mark" aria-label="stamped">✓</span>` : ''}<span class="stamp-name">${bi(s.title)}</span></a>`; };
    const group = g => `<div class="group pass-group"><h3>${bi(g.name)} <small class="pass-count">${g.done} / ${g.list.length}</small>${g.list.length >= 2 && g.done === g.list.length ? ` <span class="badge-mini">★ ${bi(badgeName(g))}</span>` : ''}</h3>
      <div class="stamps">${g.list.map(tile).join('')}</div></div>`;
    const total = Object.keys(got).filter(id => R.sceneById[id] && R.sceneById[id].status === 'live').length;
    main.innerHTML = `<div class="wrap page-title"><h1>${bi(T.title)}</h1><p class="lead-sm">${bi(T.intro, ' / ')}</p>
        <p class="pass-total">${ui(`已盖章 ${total} / ${R.live.length}`, `Stamped ${total} of ${R.live.length}`)}</p>
        ${badges.length ? `<div class="badges">${badges.map(g => `<span class="badge">★ ${bi(badgeName(g))}</span>`).join('')}</div>` : ''}</div>
      <section class="section wrap"><h2>${ui('按城市', 'By city')}<small class="sub">${ui('在哪里看真迹', 'Where to see them')}</small></h2>${cities.map(group).join('')}</section>
      <section class="section wrap"><h2>${ui('按画家', 'By artist')}</h2>${artists.map(group).join('')}</section>
      <section class="section wrap"><p><button class="btn" id="clearStamps">${bi(T.clear, ' / ')}</button></p></section>`;
    main.querySelector('#clearStamps').onclick = () => { if (confirm(T.clearConfirm.zh + '\n' + T.clearConfirm.en)) { clearStamps(); PAGES.passport(R, main).then(() => setLang(lang)); } };
  },

  // ---------- 我的画廊：收藏的场景（personal.js）；?ids=a,b,c 是别人分享的画廊（只读）（文字在 data/my-gallery.json） ----------
  async 'my-gallery'(R, main) {
    const T = await getJSON('my-gallery.json');
    const shared = param('ids');
    const ids = (shared != null ? shared.split(',') : saved()).filter(id => R.sceneById[id] && R.sceneById[id].status === 'live');
    const list = ids.map(id => R.sceneById[id]);
    main.innerHTML = `<div class="wrap page-title"><h1>${bi(shared != null ? T.sharedTitle : T.title)}</h1>
        <p class="lead-sm">${bi(shared != null ? T.sharedIntro : T.intro, ' / ')}</p>
        ${shared == null && list.length ? `<p class="london-links"><button class="btn primary" id="shareGallery">${bi(T.share, ' / ')}</button><span id="shareOut" class="share-out"></span></p>` : ''}
        ${shared != null ? `<p class="london-links"><a class="btn" href="${ROOT}my-gallery/">${bi(T.mine, ' / ')} →</a></p>` : ''}</div>
      <section class="section wrap">${list.length ? `<div class="stamps gallery-grid">${list.map(s => `<a class="stamp on" href="${sceneUrl(s)}"><img src="${ROOT + s.cover}" ${altAttr(s.title)} loading="lazy" /><span class="stamp-name">${bi(s.title)}</span></a>`).join('')}</div>`
        : `<p class="soon">${bi(T.empty, ' / ')}</p>`}</section>`;
    const btn = main.querySelector('#shareGallery');
    if (btn) btn.onclick = async () => {
      const url = `${ROOT}my-gallery/?ids=${ids.join(',')}`;
      track('share-gallery');
      try { if (navigator.share) { await navigator.share({ title: textOf(T.title, lang), url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
      try { await navigator.clipboard.writeText(url); } catch (e) {}
      main.querySelector('#shareOut').innerHTML = `${bi(T.copied, ' / ')}<br><a href="${url}">${esc(url)}</a>`;
    };
  },

  // ---------- 在伦敦看真迹：按展厅的参观路线（文字在 data/london.json） ----------
  london(R, main) { routePage(R, main, LONDON); },
  // ---------- 在巴黎 / 阿姆斯特丹看真迹：结构和伦敦一样（文字在 data/paris.json、data/amsterdam.json） ----------
  async paris(R, main) { routePage(R, main, await getJSON('paris.json')); },
  async amsterdam(R, main) { routePage(R, main, await getJSON('amsterdam.json')); }
};

// 城市参观路线页：每家博物馆一节（标题、参观链接），再按展厅分组。
//   伦敦：收藏在这里、onDisplay 为 true 的作品（包括还没做成场景的）；写了展厅的按展厅分组，没写的放在最后“展厅待确认”；
//   liveOnly（巴黎、阿姆斯特丹）：只列已上线的场景，借出去的不列；写了展厅的按展厅分组，没写的放在最后、不显示展厅号
function routePage(R, main, L) {
  const key = r => r == null || r === '' ? '' : typeof r === 'object' ? r.en : String(r);
  const section = sec => {
    const m = R.museumById[sec.museum];
    const list = L.liveOnly
      ? R.allScenes.filter(s => s.museum === sec.museum && s.status === 'live' && s.onDisplay !== false && !s.displayAt)
      : R.allScenes.filter(s => s.museum === sec.museum && s.onDisplay === true);   // 没写展厅的放在最后（“展厅待确认”）
    const rooms = [...new Map(list.map(s => [key(s.room), s.room])).values()]
      .sort((a, b) => (key(a) === '') - (key(b) === '') || (typeof a === 'object') - (typeof b === 'object') || (parseInt(key(a)) || 0) - (parseInt(key(b)) || 0));
    return `<section class="section wrap london" id="${sec.museum}"><h2>${bi(sec.title)}<small class="sub">${bi(sec.subtitle)}</small></h2>
      <p class="london-links">${sec.links.map(l => `<a href="${l.url}" target="_blank" rel="noopener">${bi(l.label)} ↗</a>`).join('')}${m && m.url && !L.liveOnly && !sec.links.some(l => sameUrl(l.url, m.url)) ? `<a href="${m.url}" target="_blank" rel="noopener">${bi(m.name)} ↗</a>` : ''}</p>
      ${rooms.map(r => `<div class="group">${key(r) ? `<h3>${bi(roomLabel(r))}</h3>` : L.liveOnly ? '' : `<h3>${ui('展厅待确认', 'Room to be confirmed')}</h3>`}
      <div class="rows">${list.filter(s => key(s.room) === key(r)).sort(byOpenYear).map(s => londonRow(R, s)).join('')}</div></div>`).join('') || SOON()}</section>`;
  };
  main.innerHTML = `<div class="wrap page-title"><h1>${bi(L.title)}</h1>
      <p class="notice">${bi(L.notice, ' / ')}</p>
      <p class="london-links"><button class="btn" onclick="print()">${ui('打印', 'Print')}</button></p></div>
    ${L.sections.map(section).join('')}`;
  if (location.hash) { const el = document.getElementById(location.hash.slice(1)); if (el) el.scrollIntoView(); }
}

export async function renderPage(kind, opts = {}) {
  removeStatic();
  const main = document.createElement('main');
  document.body.append(main);
  chrome(opts.nav ?? (kind === 'home' ? '' : kind === 'collection' ? null : kind + '/'));
  document.querySelector('footer').before(main);
  try {
    const [R, about, london] = await Promise.all([loadRegistry(), getJSON('about.json'), getJSON('london.json')]);
    ABOUT = about; LONDON = london;
    await PAGES[kind](R, main, opts);
    mountSubscribe(main);   // 订阅框（首页、关于页）：没设置邮件服务时自己消失
  } catch (e) {
    main.innerHTML = `<div class="wrap page-title"><p class="soon">${ui('内容加载失败，请刷新页面。', 'Could not load. Please refresh.')}</p></div>`;
    console.error(e);
  }
  setLang(lang);   // 新加的内容也套用当前语言
}

// ---------- 随机走进一幅：从已上线的场景里挑，不重复本次浏览已看过的（sessionStorage）和当前这幅 ----------
const SEEN = 'wip-seen';
const seenList = () => { try { return JSON.parse(sessionStorage.getItem(SEEN) || '[]'); } catch (e) { return []; } };
export function markSeen(id) { try { const l = seenList(); if (!l.includes(id)) { l.push(id); sessionStorage.setItem(SEEN, JSON.stringify(l)); } } catch (e) {} }
export function randomScene(R, current) {
  const live = R.live.filter(s => s.id !== current);
  if (!live.length) return null;
  let pool = live.filter(s => !seenList().includes(s.id));
  if (!pool.length) { try { sessionStorage.setItem(SEEN, JSON.stringify(current ? [current] : [])); } catch (e) {} pool = live; }   // 全看过了：重新开始
  return pool[Math.floor(Math.random() * pool.length)];
}
export function goRandom(current) {
  return loadRegistry().then(R => { const s = randomScene(R, current); if (!s) return; markSeen(s.id); track('random'); location.href = sceneUrl(s); });
}
// 带 data-random 的链接（页眉“随机”、场景结尾“随便走进一幅”）：有 JS 时随机跳，没 JS 时按 href 去画家页
if (typeof document !== 'undefined') document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('[data-random]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault(); goRandom(a.dataset.random || undefined);
});

// ---------- 订阅：新画通知（data/site.json 的 newsletter.action 填了邮件服务的表单地址才显示） ----------
let siteConfigP = null;
export const siteConfig = () => siteConfigP || (siteConfigP = fetch(ROOT + 'data/site.json', { cache: 'no-cache' }).then(r => r.json()).catch(() => ({})));
export function mountSubscribe(root = document) {
  const slots = [...root.querySelectorAll('.subscribe-slot:not(.ready)')];
  if (!slots.length) return Promise.resolve();
  return siteConfig().then(cfg => {
    const N = cfg.newsletter || {}, action = (N.action || '').trim(), field = N.field || 'email';   // field：邮箱输入框的名字（Kit 是 email_address，Buttondown 是 email）
    for (const slot of slots) {
      slot.classList.add('ready');
      if (!action) { slot.remove(); continue; }   // 还没设置邮件服务：整个订阅框不显示
      slot.innerHTML = `<form class="sub" action="${esc(action)}" method="post" target="_blank" novalidate>
        <div class="sub-text">
          <p class="sub-eyebrow"><span>${ui('新画通知', 'New paintings')}<span class="sub-eyebrow-en"> · NEW PAINTINGS</span></span></p>
          <p class="sub-title"><span class="zh">有新画上线时，发邮件告诉你。</span><span class="en">Hear from us when a new painting opens.</span></p>
        </div>
        <div class="sub-form">
          <div class="sub-field"><input type="email" name="${esc(field)}" required autocomplete="email" data-ph-zh="你的邮箱" data-ph-en="Your email" data-ph-both="你的邮箱 · Your email" aria-label="Email" />
            <button class="sub-btn" type="submit"><span class="sub-btn-idle">${ui('订阅', 'Subscribe')}<span class="btn-en"> Subscribe</span></span><span class="sub-btn-busy">${ui('订阅中…', 'Sending…')}<span class="btn-en"> Sending</span></span></button></div>
          <p class="sub-error" role="alert" hidden>${ui('邮箱好像不完整，再看一下？', 'That email looks incomplete.')}<span class="btn-en"> · That email looks incomplete.</span></p>
          <p class="sub-done" role="status" hidden><span class="sub-check" aria-hidden="true">✓</span><span>${N.confirm ? bi({ zh: '快去邮箱点一下确认链接。', en: 'Check your inbox to confirm.' }, ' ') : bi({ zh: '已订阅。', en: "You're in." }, ' ')}</span></p>
          <p class="sub-note"><a href="${ROOT}about/#privacy-subscribe">${ui('不发广告，随时退订', 'No spam, unsubscribe anytime')}<span class="btn-en"> · No spam, unsubscribe anytime</span></a></p>
        </div></form>`;   // 样式见 style.css“订阅框”；状态：默认 / 聚焦 / 发送中（.busy）/ 出错（.err）/ 成功（.done）
      const f = slot.querySelector('form'), input = f.querySelector('input');
      const ok = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
      input.addEventListener('input', () => { if (f.classList.contains('err') && ok(input.value)) { f.classList.remove('err'); f.querySelector('.sub-error').hidden = true; } });
      f.addEventListener('submit', e => {   // 有 JS：原地提交、原地显示结果；没 JS：表单照常提交到邮件服务
        e.preventDefault();
        if (!ok(input.value)) { f.classList.add('err'); f.querySelector('.sub-error').hidden = false; input.focus(); return; }
        f.classList.add('busy'); f.querySelector('.sub-btn').disabled = true;
        fetch(action, { method: 'POST', body: new FormData(f), mode: 'no-cors' }).then(() => {
          f.classList.remove('busy'); f.classList.add('done');
          f.querySelector('.sub-field').hidden = true; f.querySelector('.sub-done').hidden = false; track('subscribe');
        }).catch(() => { f.classList.remove('busy'); f.querySelector('.sub-btn').disabled = false; f.submit(); });
      });
    }
    setLang(lang); setPh(lang);
  });
}
const setPh = l => document.querySelectorAll('input[data-ph-zh]').forEach(i => { i.placeholder = l === 'en' ? i.dataset.phEn : l === 'both' && i.dataset.phBoth ? i.dataset.phBoth : i.dataset.phZh; });
onLang(setPh);

// ---------- 缩略图“等高不等宽”（justified rows）：同一行高度相同，宽度按画的原比例，整行铺满；手机上每行最多 2 幅 ----------
// .jrows 的每个子元素写 data-r（宽 / 高）；图片区（.pic / .art-pic）的高度和整张卡片的宽度由这里算
export function justify(root = document) {
  for (const box of root.querySelectorAll('.jrows')) {
    const items = [...box.children].filter(el => el.dataset.r);
    if (!items.length) continue;
    const W = box.clientWidth; if (!W) continue;
    const phone = W < 560, gap = phone ? 12 : 20, target = phone ? W / 2 : +box.dataset.target || Math.max(200, Math.min(280, W / 4)), maxN = phone ? 2 : 4;   // data-target：电脑上想要的行高（首页三扇门大一点）
    let row = [];
    const flush = last => {
      const sum = row.reduce((a, el) => a + +el.dataset.r, 0), h0 = (W - gap * (row.length - 1)) / sum;
      const h = last && h0 > target * 1.25 ? target : h0;   // 最后一行不够满时不硬撑
      for (const el of row) { const w = +el.dataset.r * h; el.style.width = w + 'px'; const pic = el.querySelector('.pic, .art-pic'); if (pic) pic.style.height = h + 'px'; }
      row = [];
    };
    for (const el of items) {
      row.push(el);
      const sum = row.reduce((a, e) => a + +e.dataset.r, 0);
      if (row.length >= maxN || sum * target + gap * (row.length - 1) >= W) flush(false);
    }
    if (row.length) flush(true);
    box.classList.add('jready');
  }
}
if (typeof window !== 'undefined') {
  let t = null;
  const run = () => justify();
  new MutationObserver(() => { clearTimeout(t); t = setTimeout(run, 30); }).observe(document.documentElement, { childList: true, subtree: true });
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(run, 120); });
}
