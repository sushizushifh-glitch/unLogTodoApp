// ===== STATE =====
const S = {
  folders:[], notes:[],
  view:'home',
  folderId:null, noteId:null,
  tab:'subfolder',
  history:[], expanded:{},
  icon:'📁', noteType:'todo',
  defFolder:null,
  date:new Date(),
  cfg:{r1:1,r2:5,r3:15},
  aiUnlocked:false,
  loopNotes:new Set(),
};

// ===== STORAGE =====
function save() {
  localStorage.setItem('sn4', JSON.stringify({
    folders:S.folders, notes:S.notes,
    defFolder:S.defFolder, cfg:S.cfg, aiUnlocked:S.aiUnlocked,
  }));
}
function load() {
  try {
    const d = JSON.parse(localStorage.getItem('sn4') || 'null');
    if (d) {
      S.folders    = d.folders    || [];
      S.notes      = d.notes      || [];
      S.defFolder  = d.defFolder  || null;
      S.cfg        = Object.assign({r1:1,r2:5,r3:15}, d.cfg || {});
      S.aiUnlocked = d.aiUnlocked || false;
    }
  } catch(e) {}
}

// ===== VIEW SWITCH =====
// .off uses display:none !important so it overrides display:flex on #folder-view/#note-view
function showV(v) {
  document.getElementById('home-view').classList.toggle('off', v !== 'home');
  document.getElementById('folder-view').classList.toggle('off', v !== 'folder');
  document.getElementById('note-view').classList.toggle('off', v !== 'note');
  document.getElementById('fab').classList.toggle('hidden', v !== 'folder');
  S.view = v;
}

// ===== NAV =====
function navHome() {
  S.history = []; S.folderId = null;
  showV('home'); renderHome();
  document.getElementById('sb-home').classList.add('active');
}

function openFolder(id) {
  if (S.folderId && S.folderId !== id) S.history.push(S.folderId);
  S.folderId = id; S.tab = 'subfolder';
  showV('folder'); renderFolder();
  document.getElementById('sb-home').classList.remove('active');
}

function folderBack() {
  if (S.history.length > 0) {
    S.folderId = S.history.pop(); S.tab = 'subfolder';
    showV('folder'); renderFolder();
  } else { navHome(); }
}

function openNote(id) {
  const n = S.notes.find(x => x.id === id); if (!n) return;
  S.noteId = id;
  const b = document.getElementById('ntbadge');
  b.className = 'ntbadge ' + (n.type === 'todo' ? 'btodo' : 'bmist');
  b.textContent = n.type === 'todo' ? '✅ Todo' : '❌ 気をつける点';
  document.getElementById('ntitle').value = n.title || '';
  document.getElementById('nmemo').value  = n.memo  || '';
  const iSec = document.getElementById('nimg-sec'), dv = document.getElementById('ndiv');
  if (n.type === 'mistake') {
    iSec.classList.remove('hidden'); dv.classList.remove('hidden'); renderImgs(n);
  } else {
    iSec.classList.add('hidden'); dv.classList.add('hidden');
  }
  showV('note');
}

function noteBack() {
  const n = S.notes.find(x => x.id === S.noteId);
  if (n && n.isDraft) { S.notes = S.notes.filter(x => x.id !== S.noteId); save(); }
  S.noteId = null; _backFromNote();
}

function saveNote() {
  const n = S.notes.find(x => x.id === S.noteId); if (!n) return;
  n.title = document.getElementById('ntitle').value;
  n.memo  = document.getElementById('nmemo').value;
  n.updatedAt = Date.now(); n.isDraft = false;
  save(); toast('✓ 保存しました');
  S.noteId = null; _backFromNote();
}

function delNote() {
  confirm2('ノートを削除', 'このノートを削除しますか？', () => {
    S.notes = S.notes.filter(x => x.id !== S.noteId); save();
    S.noteId = null; _backFromNote();
  });
}

function _backFromNote() {
  if (S.folderId) { showV('folder'); renderFolder(); }
  else navHome();
}

// ===== HOME =====
function renderHome() {
  renderSB(); renderGrid(); renderRevs(); renderDefSel(); updateDate();
  document.getElementById('sb-home').classList.add('active');
}

function renderSB() {
  const c = document.getElementById('sb-flist'); c.innerHTML = '';
  S.folders.filter(f => !f.parentId).forEach(f => {
    const ch = S.folders.filter(x => x.parentId === f.id);
    if (S.expanded[f.id] === undefined) S.expanded[f.id] = true;
    const exp = S.expanded[f.id];
    const el = document.createElement('div');
    el.className = 'fi' + (S.folderId === f.id ? ' active' : '');
    el.style.paddingLeft = '10px';
    el.innerHTML = `<span class="fi-icon">${f.icon}</span><span class="fi-name">${f.name}</span>${ch.length ? `<span class="fi-toggle" style="transform:rotate(${exp?90:0}deg)" onclick="event.stopPropagation();toggleExp('${f.id}')">▶</span>` : ''}<div class="fi-acts"><button class="fi-del" onclick="event.stopPropagation();doDelFolder('${f.id}')">🗑</button></div>`;
    el.addEventListener('click', () => openFolder(f.id));
    c.appendChild(el);
    if (exp) ch.forEach(x => {
      const ce = document.createElement('div');
      ce.className = 'fi' + (S.folderId === x.id ? ' active' : '');
      ce.style.paddingLeft = '26px';
      ce.innerHTML = `<span style="font-size:11px;color:var(--t3)">└</span><span class="fi-icon" style="font-size:13px">${x.icon}</span><span class="fi-name">${x.name}</span><div class="fi-acts"><button class="fi-del" onclick="event.stopPropagation();doDelFolder('${x.id}')">🗑</button></div>`;
      ce.addEventListener('click', () => openFolder(x.id));
      c.appendChild(ce);
    });
  });
}

function toggleExp(id) { S.expanded[id] = !S.expanded[id]; renderSB(); }

function renderGrid() {
  const g = document.getElementById('home-grid'), nf = document.getElementById('no-folders');
  const top = S.folders.filter(f => !f.parentId);
  nf.classList.toggle('hidden', top.length > 0);
  g.innerHTML = top.map(f => {
    const cnt = S.notes.filter(n => n.folderId === f.id && !n.isDraft).length;
    return `<div class="fc" onclick="openFolder('${f.id}')"><div class="fc-icon">${f.icon}</div><div class="fc-name">${f.name}</div><div class="fc-cnt">${cnt}件のノート</div></div>`;
  }).join('');
}

function renderDefSel() {
  const s = document.getElementById('def-sel'); if (!s) return;
  s.innerHTML = '<option value="">なし（ホーム）</option>';
  S.folders.forEach(f => {
    const o = document.createElement('option');
    o.value = f.id; o.textContent = f.name;
    if (f.id === S.defFolder) o.selected = true;
    s.appendChild(o);
  });
}
function setDefFolder(v) { S.defFolder = v || null; save(); }

// ===== REVIEWS =====
async function renderRevs() {
  const c = document.getElementById('rev-cards'), ne = document.getElementById('no-rev');
  const key = S.date.toDateString(), {r1,r2,r3} = S.cfg;

  const btn = document.getElementById('upg-btn');
  if (btn) {
    if (S.aiUnlocked) { btn.textContent = '✓ AI ON'; btn.className = 'upg-btn on'; }
    else { btn.textContent = 'Upgrade'; btn.className = 'upg-btn locked'; }
  }

  const list = S.notes.filter(n => {
    if (n.type !== 'mistake' || n.isDraft) return false;
    const d = Math.round((S.date - new Date(n.createdAt)) / 86400000);
    if (d === r1 || d === r2 || d === r3) return true;
    if (S.loopNotes.has(n.id)) return true;
    return false;
  });
  ne.classList.toggle('hidden', list.length > 0);
  if (!list.length) { c.innerHTML = ''; return; }

  c.innerHTML = list.map(n => {
    const d = Math.round((S.date - new Date(n.createdAt)) / 86400000);
    const is3rd = d === r3;
    const isLoop = S.loopNotes.has(n.id) && d !== r3;
    const [label, bc] = d===r1 ? [`${r1}日後`,'b1'] : d===r2 ? [`${r2}日後`,'b2'] : isLoop ? ['ループ中','b2'] : [`${r3}日後`,'b3'];
    const fld = S.folders.find(f => f.id === n.folderId);
    const q = n.aiQ?.[key], a = n.aiA?.[key];

    let content = '';
    if (S.aiUnlocked) {
      content = q
        ? `<div class="rv-q">${q}</div><div class="rv-ans"><span class="ans-toggle" onclick="event.stopPropagation();toggleAns('${n.id}')">💡 解答例を見る</span><div class="ans-body hidden" id="ans-${n.id}">${a||''}</div></div>`
        : `<div class="rv-q loading" id="aiq-${n.id}">AIが問題を生成中...</div><div id="aia-${n.id}"></div>`;
    } else {
      content = n.memo ? `<div class="rv-q" style="color:var(--t2)">${n.memo.slice(0,80)}${n.memo.length>80?'…':''}</div>` : '';
    }

    const loopBtn = S.loopNotes.has(n.id)
      ? `<div style="margin-top:8px"><button class="loop-btn loop-end" onclick="event.stopPropagation();removeLoop('${n.id}')">✕ ループ終了</button></div>`
      : (is3rd ? `<div style="margin-top:8px"><button class="loop-btn" onclick="event.stopPropagation();addLoop('${n.id}')">🔄 もう1ループ</button></div>` : '');

    return `<div class="rv-card" onclick="openNote('${n.id}')"><div class="rv-hd"><div class="rv-badge ${bc}">${label}</div><span style="font-size:11px;color:var(--t3)">${fld?.name||''}</span></div><div class="rv-title">${n.title||'無題'}</div>${content}${loopBtn}</div>`;
  }).join('');

  if (S.aiUnlocked) list.forEach(n => { if (!n.aiQ?.[key]) genAI(n, key); });
}

function addLoop(id) {
  S.loopNotes.add(id);
  if (S.view === 'home') renderRevs();
  else if (S.view === 'folder') renderNList();
}
function removeLoop(id) {
  S.loopNotes.delete(id);
  if (S.view === 'home') renderRevs();
  else if (S.view === 'folder') renderNList();
}

function toggleAns(id) {
  const b = document.getElementById(`ans-${id}`); if (!b) return;
  const h = b.classList.toggle('hidden');
  b.previousElementSibling.textContent = h ? '💡 解答例を見る' : '💡 解答例を隠す';
}

async function genAI(n, key) {
  const qEl = document.getElementById(`aiq-${n.id}`), aEl = document.getElementById(`aia-${n.id}`);
  const txt = [n.title, n.memo].filter(Boolean).join('\n').trim();
  if (!txt) { if(qEl){qEl.textContent='内容がないため生成できません';qEl.classList.remove('loading');} return; }
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ model:'claude-sonnet-4-20250514', max_tokens:600,
        messages:[{role:'user',content:`以下の学習ノートの内容をもとに復習問題と解答例を作ってください。必ず以下のJSON形式のみで返してください:\n{"question":"問題文","answer":"解答例"}\n\nタイトル:${n.title||''}\nメモ:${n.memo||''}`}] }),
    });
    const raw = (await r.json()).content?.map(c=>c.text||'').join('').trim();
    let q='', a='';
    try { const p=JSON.parse(raw.replace(/```json|```/g,'').trim()); q=p.question||''; a=p.answer||''; } catch { q=raw; }
    if (q) {
      if(!n.aiQ) n.aiQ={}; if(!n.aiA) n.aiA={};
      n.aiQ[key]=q; n.aiA[key]=a; save();
      if(qEl){qEl.textContent=q;qEl.classList.remove('loading');}
      if(aEl) aEl.innerHTML=`<div class="rv-ans"><span class="ans-toggle" onclick="event.stopPropagation();toggleAns('${n.id}')">💡 解答例を見る</span><div class="ans-body hidden" id="ans-${n.id}">${a}</div></div>`;
    }
  } catch(e) { if(qEl){qEl.textContent='生成に失敗しました';qEl.classList.remove('loading');} }
}

// ===== AI MODAL =====
const AI_CODE = 'TJ3KGI';
function openAIModal() {
  const title = document.getElementById('ai-m-title');
  const body  = document.getElementById('ai-m-body');
  const btn   = document.getElementById('ai-m-btn');
  if (S.aiUnlocked) {
    title.textContent = '🤖 AI機能';
    body.innerHTML = `<p style="font-size:13px;color:var(--t2);line-height:1.6;margin-bottom:16px">現在AI機能は<strong style="color:var(--green)">オン</strong>です。オフにすると復習カードにAI問題は表示されなくなります。</p>`;
    btn.textContent = 'AI機能をオフにする'; btn.className = 'btn btn-g';
    btn.onclick = () => { S.aiUnlocked=false; save(); cm('m-ai'); renderRevs(); };
  } else {
    title.textContent = '🤖 AI機能をアンロック';
    body.innerHTML = `<p style="font-size:13px;color:var(--t2);margin-bottom:16px;line-height:1.6">コードを入力するとAIによる復習問題・解答例の自動生成が使えるようになります。</p>
      <div class="m-field"><label class="m-label">コードを入力</label>
      <input type="text" class="m-input" id="ai-code-inp" placeholder="コードを入力..." style="text-transform:uppercase;letter-spacing:2px;text-align:center;font-size:16px"></div>
      <div id="ai-code-err" style="font-size:12px;color:var(--red);display:none;margin-bottom:4px">コードが正しくありません</div>`;
    btn.textContent = '有効化'; btn.className = 'btn btn-p';
    btn.onclick = submitAICode;
  }
  document.getElementById('m-ai').classList.remove('hidden');
  if (!S.aiUnlocked) setTimeout(() => document.getElementById('ai-code-inp')?.focus(), 80);
}

function submitAICode() {
  const inp = document.getElementById('ai-code-inp');
  const err = document.getElementById('ai-code-err');
  if (!inp) return;
  if (inp.value.trim().toUpperCase() === AI_CODE) {
    S.aiUnlocked = true; save(); cm('m-ai'); renderRevs();
  } else {
    if (err) err.style.display = 'block';
    inp.style.borderColor = 'var(--red)';
    setTimeout(() => { inp.style.borderColor = ''; }, 1500);
  }
}

// ===== SIDEBAR TOGGLE =====
function toggleSidebar() {
  const sb = document.getElementById('sidebar');
  const isCol = sb.classList.toggle('col');
  sb.style.width    = isCol ? '52px' : '240px';
  sb.style.minWidth = isCol ? '52px' : '240px';
  localStorage.setItem('sn4_col', isCol ? '1' : '0');
}
(function() {
  if (localStorage.getItem('sn4_col') === '1') {
    const sb = document.getElementById('sidebar');
    sb.classList.add('col');
    sb.style.width = '52px'; sb.style.minWidth = '52px';
  }
})();

// ===== FOLDER VIEW =====
function renderFolder() {
  const f = S.folders.find(x => x.id === S.folderId); if (!f) { navHome(); return; }
  const crumbs=[]; let cur=f;
  while (cur) { crumbs.unshift(cur); cur = cur.parentId ? S.folders.find(x => x.id === cur.parentId) : null; }
  document.getElementById('fv-title').innerHTML = crumbs.map((x,i) =>
    i === crumbs.length-1
      ? `<span style="color:var(--text);font-weight:500">${x.icon} ${x.name}</span>`
      : `<span style="color:var(--t3);cursor:pointer" onclick="openFolder('${x.id}')">${x.icon} ${x.name}</span><span style="color:var(--t3);margin:0 4px">›</span>`
  ).join('');
  document.querySelectorAll('.tab').forEach((t,i) => t.classList.toggle('active', i===0));
  S.tab = 'subfolder';
  renderSB(); renderNList();
}

function switchTab(el) {
  S.tab = el.getAttribute('data-tab');
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  renderNList();
}

function renderNList() {
  const c = document.getElementById('nlist');
  if (S.tab === 'subfolder') {
    const subs = S.folders.filter(f => f.parentId === S.folderId);
    c.innerHTML = subs.length
      ? subs.map(f => {
          const cnt = S.notes.filter(n => n.folderId===f.id && !n.isDraft).length;
          return `<div class="nc" onclick="openFolder('${f.id}')"><div class="nicon" style="background:var(--bg4);width:32px;height:32px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:15px;flex-shrink:0">${f.icon}</div><div class="ninfo"><div class="ntitle">${f.name}</div><div class="nprev">${cnt}件のノート</div></div><div class="nacts"><button class="ndel" onclick="event.stopPropagation();doDelFolder('${f.id}')">🗑</button></div></div>`;
        }).join('')
      : `<div class="empty"><div class="ei">📂</div><div class="et">サブフォルダがありません</div><div class="es">＋ボタンから追加できます</div></div>`;
    return;
  }
  let notes = S.notes.filter(n => n.folderId === S.folderId && !n.isDraft);
  if (S.tab === 'todo')    notes = notes.filter(n => n.type === 'todo');
  if (S.tab === 'mistake') notes = notes.filter(n => n.type === 'mistake');
  c.innerHTML = notes.length
    ? notes.map(n => {
        const d = new Date(n.createdAt);
        const isLooping = S.loopNotes.has(n.id);
        const loopBtnHtml = n.type === 'mistake'
          ? (isLooping
              ? `<button class="loop-btn loop-end" onclick="event.stopPropagation();removeLoop('${n.id}')" style="font-size:10px;padding:3px 8px;margin-top:4px">✕ ループ終了</button>`
              : `<button class="loop-btn" onclick="event.stopPropagation();addLoop('${n.id}')" style="font-size:10px;padding:3px 8px;margin-top:4px">🔄 ループ開始</button>`)
          : '';
        return `<div class="nc" onclick="openNote('${n.id}')"><div class="nicon ${n.type==='todo'?'itodo':'imist'}">${n.type==='todo'?'✅':'❌'}</div><div class="ninfo"><div class="ntitle">${n.title||'無題'}</div><div class="nprev">${n.memo||'メモなし'}</div><div class="ndate">${d.getMonth()+1}/${d.getDate()}</div>${loopBtnHtml}</div><div class="nacts"><button class="ndel" onclick="event.stopPropagation();doDelNote('${n.id}')">🗑</button></div></div>`;
      }).join('')
    : `<div class="empty"><div class="ei">📝</div><div class="et">ノートがありません</div><div class="es">右下の＋ボタンで追加できます</div></div>`;
}

// ===== IMAGES =====
function renderImgs(n) {
  const g = document.getElementById('igrid');
  g.innerHTML = (n.images||[]).map((s,i) =>
    `<div class="ithumb" onclick="prevImg(${i})"><img src="${s}"><button class="irem" onclick="event.stopPropagation();remImg(${i})">×</button></div>`
  ).join('') + `<button class="iadd" onclick="document.getElementById('img-input').click()"><span style="font-size:22px">📷</span><span>追加</span></button>`;
}
function handleImgs(ev) {
  const n = S.notes.find(x => x.id === S.noteId); if (!n) return;
  if (!n.images) n.images = [];
  let done=0; const files=Array.from(ev.target.files);
  files.forEach(f => { const r=new FileReader(); r.onload=e=>{ n.images.push(e.target.result); if(++done===files.length){save();renderImgs(n);} }; r.readAsDataURL(f); });
  ev.target.value = '';
}
function remImg(i) { const n=S.notes.find(x=>x.id===S.noteId); if(!n||!n.images)return; n.images.splice(i,1); save(); renderImgs(n); }
function prevImg(i) { const n=S.notes.find(x=>x.id===S.noteId); if(!n||!n.images)return; document.getElementById('img-prev').src=n.images[i]; document.getElementById('m-img').classList.remove('hidden'); }

// ===== FOLDER CRUD =====
let _toParent = null;
function openAddFolder(isSub) {
  _toParent = isSub ? S.folderId : null;
  document.getElementById('fi-name').value = '';
  S.icon = '📁';
  document.querySelectorAll('.icon-opt').forEach(e => e.classList.remove('sel'));
  document.querySelector('.icon-opt')?.classList.add('sel');
  document.getElementById('m-folder').classList.remove('hidden');
  setTimeout(() => document.getElementById('fi-name').focus(), 80);
}
function pickIcon(el, ic) { S.icon=ic; document.querySelectorAll('.icon-opt').forEach(e=>e.classList.remove('sel')); el.classList.add('sel'); }
function doAddFolder() {
  const name = document.getElementById('fi-name').value.trim(); if (!name) return;
  S.folders.push({id:'f'+Date.now(), name, icon:S.icon, parentId:_toParent, createdAt:Date.now()});
  save(); cm('m-folder');
  if (S.view==='folder') { renderFolder(); renderSB(); } else renderHome();
}
function doDelFolder(id) {
  confirm2('フォルダを削除', 'フォルダとその中のノートをすべて削除しますか？', () => {
    const ids = [id, ...S.folders.filter(f=>f.parentId===id).map(f=>f.id)];
    S.folders = S.folders.filter(f=>!ids.includes(f.id));
    S.notes   = S.notes.filter(n=>!ids.includes(n.folderId));
    if (S.defFolder===id) S.defFolder=null;
    save();
    if (ids.includes(S.folderId)) navHome();
    else if (S.view==='folder') { renderFolder(); renderSB(); } else renderHome();
  });
}

// ===== NOTE CRUD =====
function openAddNote() {
  document.getElementById('ni-name').value = '';
  S.noteType = 'todo';
  document.getElementById('topt-todo').classList.add('sel');
  document.getElementById('topt-mist').classList.remove('sel');
  document.getElementById('m-note').classList.remove('hidden');
  setTimeout(() => document.getElementById('ni-name').focus(), 80);
}
function pickType(t) {
  S.noteType = t;
  document.getElementById('topt-todo').classList.toggle('sel', t==='todo');
  document.getElementById('topt-mist').classList.toggle('sel', t==='mistake');
}
function doAddNote() {
  const note = {id:'n'+Date.now(), folderId:S.folderId, type:S.noteType,
    title:document.getElementById('ni-name').value.trim(),
    memo:'', images:[], createdAt:Date.now(), updatedAt:Date.now(), isDraft:true};
  S.notes.push(note); cm('m-note'); openNote(note.id);
}
function doDelNote(id) {
  confirm2('ノートを削除', 'このノートを削除しますか？', () => {
    S.notes = S.notes.filter(n=>n.id!==id); save(); renderNList();
  });
}

// ===== SETTINGS =====
function openSettings() {
  document.getElementById('sr1').value = S.cfg.r1;
  document.getElementById('sr2').value = S.cfg.r2;
  document.getElementById('sr3').value = S.cfg.r3;
  renderDefSel();
  document.getElementById('m-settings').classList.remove('hidden');
}
function saveSettings() {
  S.cfg.r1 = +document.getElementById('sr1').value || 1;
  S.cfg.r2 = +document.getElementById('sr2').value || 5;
  S.cfg.r3 = +document.getElementById('sr3').value || 15;
  save(); cm('m-settings');
  if (S.view==='home') renderRevs();
}

// ===== DATE =====
function updateDate() {
  const d=S.date, w=['日','月','火','水','木','金','土'];
  const s=`${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日（${w[d.getDay()]}）`;
  document.getElementById('date-txt').textContent  = s;
  document.getElementById('greet-sub').textContent = s;
  const h = d.getHours();
  document.getElementById('greet-txt').textContent = (h<11?'おはようございます':h<18?'こんにちは':'こんばんは') + ' 👋';
}
function startDE() {
  document.getElementById('dy').value = S.date.getFullYear();
  document.getElementById('dm').value = S.date.getMonth()+1;
  document.getElementById('dd').value = S.date.getDate();
  document.getElementById('date-edit-form').style.display = 'block';
  document.getElementById('date-display').style.display   = 'none';
  document.getElementById('dy').focus();
}
function applyDE() {
  const y=+document.getElementById('dy').value, m=+document.getElementById('dm').value, d=+document.getElementById('dd').value;
  if (y&&m>=1&&m<=12&&d>=1&&d<=31) { S.date=new Date(y,m-1,d); updateDate(); if(S.view==='home')renderRevs(); }
  cancelDE();
}
function cancelDE() {
  document.getElementById('date-edit-form').style.display = 'none';
  document.getElementById('date-display').style.display   = 'flex';
}

// ===== FAB =====
function fabClick() { document.getElementById('fab-menu').classList.toggle('hidden'); }
function closeFab()  { document.getElementById('fab-menu').classList.add('hidden'); }

// ===== MODALS =====
function cm(id) { document.getElementById(id).classList.add('hidden'); }
function oc(e, id) { if (e.target === document.getElementById(id)) cm(id); }
let _cfCb = null;
function confirm2(title, msg, cb) {
  _cfCb = cb;
  document.getElementById('cf-title').textContent = title;
  document.getElementById('cf-msg').textContent   = msg;
  document.getElementById('m-confirm').classList.remove('hidden');
}
function cfOk()    { cm('m-confirm'); if(_cfCb){_cfCb();_cfCb=null;} }
function cfCancel(){ cm('m-confirm'); _cfCb=null; }

// ===== TOAST =====
let _tt = null;
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent=msg; t.style.opacity='1';
  clearTimeout(_tt); _tt=setTimeout(()=>{t.style.opacity='0';},2000);
}

// ===== EVENTS =====
document.addEventListener('click', e => {
  const fab=document.getElementById('fab'), menu=document.getElementById('fab-menu');
  if (!menu.classList.contains('hidden') && !fab.contains(e.target) && !menu.contains(e.target)) closeFab();
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  ['m-folder','m-note','m-settings','m-img','m-confirm','m-ai'].forEach(cm);
  closeFab(); cancelDE();
});

// ===== INIT =====
(function() {
  load(); updateDate();
  if (S.defFolder && S.folders.find(f => f.id===S.defFolder)) {
    S.folderId = S.defFolder; showV('folder'); renderFolder();
  } else {
    showV('home'); renderHome();
  }
})();
