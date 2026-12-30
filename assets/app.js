(()=>{
'use strict';
const C=window.IRUTOKORO_CONFIG||{};
const db=(C.supabaseUrl&&C.supabaseAnonKey&&window.supabase)?window.supabase.createClient(C.supabaseUrl,C.supabaseAnonKey):null;
const MAX_LOGO_UPLOAD_BYTES=200*1024;
const BUCKET='logococo-assets', PROFILE_BASE='https://keidessert.github.io/irutokoro/index.html?page=profile&id=', KEEPS_KEY='logococo_keeps_v1';
const LOGO_TYPES=['シンプル','ナチュラル','スタイリッシュ','ポップ','和風','モダン','ミニマル','かわいい','高級感'];
const MOTIFS=['動物・植物・自然','人物','道具','乗り物','建物・建造物','食べ物','文字','抽象','その他'];
const TASTES=['ポップ','ナチュラル','シンプル','モダン','クール','ゴージャス','かわいい','和風','その他'];
const COLORS=['赤','オレンジ','黄色','黄緑','緑','水色','青','紺','紫','ピンク','茶色','黒','金','銀','その他'];
const PRICE_BANDS=[['〜9,999円',0,9999],['10,000〜19,999円',10000,19999],['20,000〜29,999円',20000,29999],['30,000〜39,999円',30000,39999],['40,000〜49,999円',40000,49999],['50,000円〜',50000,Number.MAX_SAFE_INTEGER]];
const CONDITIONS=[['alphabet','名称部文字の変更／アルファベット'],['japanese','名称部文字の変更／日本語（漢字・ひらがな・カタカナ）'],['color','カラー変更'],['revision','デザイン修正']];
const state={products:[],designers:{},user:null,page:'list',filters:{logo_types:[],motifs:[],tastes:[],colors:[],price:null,initial_character_count:[],initial_first_letter:[]},keyword:'',sort:'views',keepOnly:false,management:{status:'all',sort:'new',category:'all'},afterLogin:'manage'};
const app=document.getElementById('app');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const yen=n=>Number(n||0).toLocaleString('ja-JP')+'円';
// 商品タイトル：全角文字は1、半角英数字は0.5として換算し、15文字相当まで
const titleLengthUnits=value=>Array.from(String(value||'')).reduce((sum,ch)=>sum+(/^[A-Za-z0-9]$/.test(ch)?0.5:1),0);

const keeps=()=>{try{return new Set(JSON.parse(localStorage.getItem(KEEPS_KEY)||'[]'));}catch{return new Set();}};
const saveKeeps=s=>localStorage.setItem(KEEPS_KEY,JSON.stringify([...s]));
function customConfirm(message){
 return new Promise(resolve=>{
  const layer=document.createElement('div');layer.className='confirm-overlay';
  layer.innerHTML=`<div class="confirm-dialog" role="dialog" aria-modal="true"><p>${esc(message)}</p><div class="confirm-actions"><button type="button" class="btn" data-answer="cancel">キャンセル</button><button type="button" class="btn primary" data-answer="ok">OK</button></div></div>`;
  const finish=value=>{layer.remove();resolve(value);};
  layer.addEventListener('click',e=>{if(e.target===layer)finish(false);});
  layer.querySelector('[data-answer="cancel"]').addEventListener('click',()=>finish(false));
  layer.querySelector('[data-answer="ok"]').addEventListener('click',()=>finish(true));
  document.addEventListener('keydown',function onKey(e){if(e.key==='Escape'){document.removeEventListener('keydown',onKey);finish(false);}});
  document.body.appendChild(layer);layer.querySelector('[data-answer="ok"]').focus();
 });
}

const profileUrl=id=>PROFILE_BASE+encodeURIComponent(id);
const ASSETS_BASE_URL=(C.assetsBaseUrl||'https://assets.logotopia.net').replace(/\/$/,'');
const UPLOAD_ENDPOINT=(C.uploadEndpoint||'https://upload.logotopia.net').replace(/\/$/,'');
const publicUrl=p=>p?`${ASSETS_BASE_URL}/${BUCKET}/${String(p).split('/').map(encodeURIComponent).join('/')}`:'';
const imgUrl=p=>p?.image_path?publicUrl(p.image_path):'';
const thumbPath=path=>{const s=String(path);const slash=s.lastIndexOf('/');const dot=s.lastIndexOf('.');return dot>slash?s.slice(0,dot)+'.thumb.webp':s+'.thumb.webp';};
const thumbUrl=p=>p?.image_path?publicUrl(thumbPath(p.image_path)):'';
async function workerFetch(pathname,options={}){
 const {data}=await db.auth.getSession();
 const token=data.session?.access_token;
 if(!token)throw new Error('ログイン状態を確認できませんでした。再度ログインしてください。');
 const res=await fetch(UPLOAD_ENDPOINT+pathname,{...options,headers:{...(options.headers||{}),Authorization:`Bearer ${token}`}});
 if(!res.ok){let message=`画像サーバーでエラーが発生しました（${res.status}）`;try{const body=await res.json();if(body?.error)message=body.error;}catch{}const err=new Error(message);err.statusCode=String(res.status);throw err;}
 return res;
}
async function uploadToWorker(path,file){
 await workerFetch(`/upload?bucket=${encodeURIComponent(BUCKET)}&path=${encodeURIComponent(path)}`,{method:'POST',headers:{'Content-Type':'image/webp'},body:file});
}
async function removeImages(paths){
 const targets=[...new Set((paths||[]).filter(Boolean))];
 if(!targets.length)return {error:null};
 try{
  await workerFetch('/delete',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({bucket:BUCKET,paths:targets})});
  return {error:null};
 }catch(error){return {error};}
}
function canvasBlob(canvas,type,quality){return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('画像を変換できませんでした。')),type,quality));}
async function prepareImage(file){let bitmap;try{bitmap=await createImageBitmap(file);}catch{throw new Error('画像を読み込めませんでした。別の画像形式でお試しください。');}const draw=async(maxEdge,quality)=>{const scale=Math.min(1,maxEdge/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));const ctx=canvas.getContext('2d');if(!ctx)throw new Error('画像処理を開始できませんでした。');ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);return canvasBlob(canvas,'image/webp',quality);};try{let full=await draw(1600,.86);if(full.size>950*1024)full=await draw(1400,.78);if(full.size>1024*1024)throw new Error('圧縮後も画像が1MBを超えています。解像度を下げた画像をお使いください。');const thumb=await draw(640,.80);return {full,thumb};}finally{bitmap.close?.();}}
const fmtDate=s=>new Date(s).toLocaleDateString('ja-JP');
function accountNav(){return state.user
  ? `<span class="login-state">ログイン中</span><a class="btn manage-btn" href="#" data-nav="manage">出品管理</a><button class="btn logout-btn" type="button" data-logout>ログアウト</button>`
  : `<a class="btn login-btn" href="#" data-nav="login">ログイン</a>`;}
function bindAccountNav(){app.querySelector('[data-logout]')?.addEventListener('click',async()=>{if(!db)return;const {error}=await db.auth.signOut();if(error){alert('ログアウトできませんでした。');console.error(error);return;}state.user=null;await load();replaceRoute({page:'list'});renderList();});}
function bindShell(){app.querySelectorAll('[data-nav]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();navigate(a.dataset.nav);}));app.querySelector('.brand')?.addEventListener('click',e=>{e.preventDefault();navigate('list');});bindAccountNav();}
function routeUrl(route){const page=route?.page||'list';if(page==='list')return location.pathname;const params=new URLSearchParams({page});if(route.id)params.set('id',route.id);return `${location.pathname}?${params.toString()}`;}
function pushRoute(route){history.pushState(route,'',routeUrl(route));}
function replaceRoute(route){history.replaceState(route,'',routeUrl(route));}
function routeFromUrl(){const params=new URLSearchParams(location.search);const page=params.get('page');const id=params.get('id');if((page==='designer'||page==='detail'||page==='form')&&id)return {page,id};if(['keeps','login','faq','manage','new'].includes(page))return {page};return {page:'list'};}
const AMAZON_LISTS = {
  tools: {title:'デザイナーの仕事道具・PC周辺機器', description:'ロゴデザインやデザイン制作の仕事に役立つPC周辺機器や、作業環境を快適にするアイテムを集めました。', url:'https://amzn.to/4CBB2NU'},
  daily: {title:'デザイナーも生活があるから便利アイテム', description:'毎日の仕事や暮らしを快適にする、掃除用品や身だしなみ・ケア用品を集めました。デスク周りを清潔に保つアイテムから、仕事や日常で手軽に使える消耗品まで、あると便利なものを紹介します。', url:'https://amzn.to/4tQl52r'},
  books: {title:'デザインの引き出しを増やすおすすめ本', description:'ロゴデザイン、配色、フォント、レイアウト、ブランディングなど、デザインの知識や発想を広げるための書籍を集めました。初心者の学習から、現役デザイナーのスキルアップやアイデア探しまで役立つ本を紹介します。', url:'https://amzn.to/3VtVHmw'}
};
function amazonCard(kind, compact=false){const a=AMAZON_LISTS[kind];return `<section class="amazon-pick${compact?' compact':''}" aria-label="${esc(a.title)}"><div class="amazon-pick-copy"><div class="eyebrow">KEI'S SELECT</div><h2>${esc(a.title)}</h2><p>${esc(a.description)}</p><small>Amazonアソシエイトとして、適格販売により収入を得ています。</small></div><a class="btn primary amazon-pick-link" href="${a.url}" target="_blank" rel="sponsored noopener">アイテムを見る <span aria-hidden="true">↗</span></a></section>`;}
function shell(content){app.innerHTML=`<header class="header"><div class="wrap nav"><a class="brand" href="#" aria-label="ロゴならココ トップページ"><img src="assets/logo.svg?v=7" alt="ロゴならココ（LOGOCOCO）"></a><nav class="navlinks"><a class="faq-header-link" href="#" data-nav="faq">FAQ・ご利用案内</a><a class="optional" href="#" data-nav="list">ロゴを探す</a><a href="#" data-nav="keeps">キープ一覧</a><div class="account-nav">${accountNav()}</div></nav></div></header>${content}<section class="rakuten-ad-area" aria-label="おすすめ商品"><div class="rakuten-ad-grid"><div class="rakuten-widget-frame" aria-label="楽天おすすめ商品"></div><a class="rakuten-mobile-banner" href="https://hb.afl.rakuten.co.jp/hsc/5b57473b.99fe313b.5b573cb2.1991c993/?link_type=pict&rafst=rmn&ut=eyJwYWdlIjoic2hvcCIsInR5cGUiOiJwaWN0IiwiY29sIjoxLCJjYXQiOjEsImJhbiI6MjM3Nzg5NiwiYW1wIjpmYWxzZX0%3D" target="_blank" rel="nofollow sponsored noopener"><img src="https://hbb.afl.rakuten.co.jp/hsb/5b57473b.99fe313b.5b573cb2.1991c993/?me_id=2101065&me_adv_id=2377896&t=pict" alt="楽天モバイル" loading="lazy"></a><a class="rakuten-life-banner" href="https://hb.afl.rakuten.co.jp/hsc/5b574f3c.770c67fb.5b573cb2.1991c993/?link_type=pict&ut=eyJwYWdlIjoic2hvcCIsInR5cGUiOiJwaWN0IiwiY29sIjoxLCJjYXQiOiI1OCIsImJhbiI6MzIzMDk1MSwiYW1wIjpmYWxzZX0%3D" target="_blank" rel="nofollow sponsored noopener"><img src="https://hbb.afl.rakuten.co.jp/hsb/5b574f3c.770c67fb.5b573cb2.1991c993/?me_id=1&me_adv_id=3230951&t=pict" alt="楽天市場 生活用品" loading="lazy"></a></div></section><footer class="footer"><div class="wrap footerinner"><strong>ロゴならココ</strong><span>ここで出会う、あなただけのロゴ。</span><span><a href="https://irutokoro.logotopia.net/">いるところ</a>　｜　<a href="https://logotopia.net/">LOGOTOPIA</a></span></div></footer>`;bindShell();fitRakutenWidget();}
function fitRakutenWidget(){
  const frame=document.querySelector('.rakuten-widget-frame');
  if(!frame)return;
  const mq=window.matchMedia('(max-width:760px)');
  let current='';
  const render=()=>{
    const mobile=mq.matches;
    const size=mobile?'300x160':'600x200';
    const width=mobile?300:600;
    const height=mobile?160:200;
    if(size===current)return;
    current=size;
    const iframe=document.createElement('iframe');
    iframe.title='楽天おすすめ商品';
    iframe.loading='lazy';
    iframe.width=String(width);
    iframe.height=String(height);
    iframe.srcdoc='<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;padding:0;background:transparent;overflow:hidden}body{width:'+width+'px;height:'+height+'px}</style></head><body><script type="text/javascript">rakuten_design="slide";rakuten_affiliateId="5b56efd5.ecea4af6.5b56efd6.f1cb6fb2";rakuten_items="ctsmatch";rakuten_genreId="0";rakuten_size="'+size+'";rakuten_target="_blank";rakuten_theme="gray";rakuten_border="off";rakuten_auto_mode="on";rakuten_genre_title="off";rakuten_recommend="on";rakuten_ts="1797986469475";<\/script><script type="text/javascript" src="https://xml.affiliate.rakuten.co.jp/widget/js/rakuten_widget.js?20230106"><\/script></body></html>';
    frame.replaceChildren(iframe);
  };
  render();
  if(mq.addEventListener)mq.addEventListener('change',render);else mq.addListener(render);
}
async function getUser(){if(!db)return null;const {data}=await db.auth.getSession();state.user=data.session?.user||null;return state.user;}
async function load(){if(!db){state.products=[];return;}const [pr,dr]=await Promise.all([db.from('logococo_products').select('*,logococo_product_images(id,image_path,sort_order)').order('created_at',{ascending:false}),db.from('designers').select('id,designer_name,is_public')]);if(pr.error)throw pr.error;if(dr.error)console.warn('デザイナー情報:',dr.error);state.designers=Object.fromEntries((dr.data||[]).map(d=>[d.id,d]));state.products=(pr.data||[]).map(p=>({...p,images:(p.logococo_product_images||[]).sort((a,b)=>a.sort_order-b.sort_order)}));}
function imageTag(p,cls='',useThumb=true){const im=p.images?.[0],u=im?(useThumb?thumbUrl(im):imgUrl(im)):'';return u?`<img class="${cls}" src="${esc(u)}" alt="${esc(p.title)}" loading="lazy"${useThumb?` onerror="this.onerror=null;this.src='${esc(imgUrl(im))}'"`:''}>`:'<span class="placeholder">LOGO IMAGE</span>';}
function card(p){const k=keeps().has(p.id);return `<article class="product-card"><a href="?page=detail&id=${encodeURIComponent(p.id)}" data-open="${p.id}"><div class="product-image">${imageTag(p)}${p.is_sold_out?'<div class="sold-label">SOLD OUT</div>':''}</div></a><button class="keep ${k?'on':''}" data-keep="${p.id}" aria-label="キープ">${k?'♥':'♡'}</button><div class="product-info"><div class="product-price">${yen(p.price_yen)}</div><div class="product-designer">${esc(state.designers[p.designer_id]?.designer_name||'デザイナー')}</div><div class="product-meta">${p.is_sold_out?'<span>SOLD OUT</span>':'<span></span>'}<span>♥ ${p.keep_count||0}</span></div></div></article>`;}
function filterGroup(title,key,values){const active=state.filters[key];return `<div class="filtergroup"><b>${title}</b><div class="chips">${values.map((v,i)=>{const val=key==='price'?i:v,selected=key==='price'?active===val:active.includes(val);return `<button class="chip ${selected?'active':''}" data-filter="${key}" data-value="${esc(val)}">${esc(key==='price'?v[0]:v)}</button>`;}).join('')}</div></div>`;}
function filteredProducts(){let ps=[...state.products];if(state.keepOnly){const k=keeps();ps=ps.filter(p=>k.has(p.id));}for(const key of ['logo_types','motifs','tastes','colors','initial_character_count','initial_first_letter'])if(state.filters[key].length)ps=ps.filter(p=>state.filters[key].some(v=>(p[key]||[]).includes(v)||p[key]===v));if(state.filters.price!==null){const band=PRICE_BANDS[state.filters.price];ps=ps.filter(p=>p.price_yen>=band[1]&&p.price_yen<=band[2]);}const q=state.keyword.trim().toLocaleLowerCase();if(q)ps=ps.filter(p=>[p.title,p.description,p.additional_info,state.designers[p.designer_id]?.designer_name].some(v=>String(v||'').toLocaleLowerCase().includes(q)));ps.sort((a,b)=>state.sort==='new'?new Date(b.created_at)-new Date(a.created_at):state.sort==='keeps'?(b.keep_count||0)-(a.keep_count||0):state.sort==='low'?a.price_yen-b.price_yen:state.sort==='high'?b.price_yen-a.price_yen:(b.view_count||0)-(a.view_count||0));return ps;}
function clearFilters(){state.filters={logo_types:[],motifs:[],tastes:[],colors:[],price:null,initial_character_count:[],initial_first_letter:[]};state.keyword='';state.sort='views';renderList();}
function renderList(){state.page=state.keepOnly?'keeps':'list';const ps=filteredProducts();const firstRow=window.innerWidth>=1200?6:window.innerWidth>=1024?5:4;shell(`${state.keepOnly?'':`<section class="main-visual" aria-label="LOGOCOCO メインビジュアル"><div class="main-visual-desktop"><img src="assets/main-visual.jpg?v=18" alt="LOGOTOPIA LOGOCOCO。ロゴとの出会いをもっと自由に。デザイナーが手がけた一点もののロゴを探そう。"><a class="main-visual-search" href="#product-list" aria-label="ロゴを探す"></a></div><div class="main-visual-mobile"><div class="mobile-hero-copy"><div class="mobile-hero-brand">LOGOTOPIA</div><div class="mobile-hero-name">LOGOCOCO</div><h1>ロゴとの出会いを<br>もっと<span>自由に。</span></h1><p>デザイナーが手がけた一点もののロゴを探そう</p></div><img class="mobile-hero-art" src="assets/main-visual-mobile.jpg?v=18" alt="黒とピンクのグラフィックに並ぶ、個性豊かなロゴデザイン"><div class="mobile-hero-action"><a class="mobile-hero-search" href="#product-list">ロゴを探す <span aria-hidden="true">→</span></a><small>ONE OF A KIND / LOGO MARKETPLACE</small></div></div></section>`}<main class="wrap section" id="product-list"><div class="sectionhead"><h2>${state.keepOnly?'キープ一覧':'ロゴを探す'}</h2><span class="muted">${ps.length}件</span></div>${state.keepOnly?'':`<div class="filters">${filterGroup('ロゴの種類','logo_types',LOGO_TYPES)}${filterGroup('モチーフ','motifs',MOTIFS)}${filterGroup('テイスト','tastes',TASTES)}${filterGroup('カラー','colors',COLORS)}${filterGroup('イニシャルロゴの場合の文字数','initial_character_count',['1','2','3+'])}${filterGroup('イニシャルロゴの文字が複数の場合の1文字目','initial_first_letter','ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''))}${filterGroup('価格帯','price',PRICE_BANDS)}</div>`}<div class="toolbar"><div class="keyword-search"><input id="keyword" type="search" placeholder="キーワードで検索" value="${esc(state.keyword)}" aria-label="キーワード検索"><button class="btn primary" id="searchkeyword" type="button">検索</button></div><button class="btn" id="clearfilters" type="button">条件をクリア</button><select id="sort"><option value="views">注目順</option><option value="keeps">キープ数順</option><option value="new">新着順</option><option value="low">価格が安い順</option><option value="high">価格が高い順</option></select></div><div class="product-grid">${state.keepOnly?ps.map(card).join(''):(ps.length?[...ps.slice(0,firstRow).map(card),amazonCard('tools'),...ps.slice(firstRow).map(card)].join(''):'<div class="empty" style="grid-column:1/-1">該当するロゴはまだありません。</div>'+amazonCard('tools'))}</div>${state.keepOnly?'':`<a class="irutokoro-banner" href="https://keidessert.github.io/irutokoro/" target="_blank" rel="noopener"><img src="assets/irutokoro-banner.jpg?v=18" alt="デザイナーのいるところ"><span class="irutokoro-banner-copy"><small>LOGOTOPIA DESIGNER DIRECTORY</small><strong>ロゴをつくるデザイナーを探すなら、<br>「デザイナーのいるところ」へ。</strong><span class="btn primary">デザイナーを探す ↗</span></span></a>${amazonCard('books',true)}`}</main>`);app.querySelector('#sort').value=state.sort;app.querySelector('#sort').addEventListener('change',e=>{state.sort=e.target.value;renderList();});const keyword=app.querySelector('#keyword');const applyKeyword=()=>{state.keyword=keyword.value;renderList();};app.querySelector('#searchkeyword').addEventListener('click',applyKeyword);keyword.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();applyKeyword();}});app.querySelector('#clearfilters').addEventListener('click',clearFilters);app.querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>{const key=b.dataset.filter,val=key==='price'?Number(b.dataset.value):b.dataset.value;if(key==='price')state.filters.price=state.filters.price===val?null:val;else{const a=state.filters[key];state.filters[key]=a.includes(val)?a.filter(x=>x!==val):[...a,val];}renderList();}));app.querySelectorAll('[data-open]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();openProduct(a.dataset.open);}));app.querySelectorAll('[data-keep]').forEach(b=>b.addEventListener('click',()=>toggleKeep(b.dataset.keep)));}
async function toggleKeep(id){const returnPage=state.page;const s=keeps(),was=s.has(id);was?s.delete(id):s.add(id);saveKeeps(s);if(db){const {error}=await db.rpc('logococo_adjust_keep',{p_product_id:id,p_delta:was?-1:1});if(error){console.error(error);alert('キープ数を更新できませんでした。時間をおいて再度お試しください。');}}await load();if(returnPage==='detail'){const current=state.products.find(x=>x.id===id);if(current)renderDetail(current);return;}state.keepOnly=returnPage==='keeps';renderList();}
async function openProduct(id){const p=state.products.find(x=>x.id===id);if(!p)return;pushRoute({page:'detail',id});state.page='detail';if(db){const {error}=await db.rpc('logococo_increment_view',{p_product_id:id});if(error)console.error('閲覧数更新:',error);else{const {data}=await db.from('logococo_products').select('view_count').eq('id',id).single();if(data)p.view_count=data.view_count;}}renderDetail(p);}
function conditionText(obj){const labels=Object.fromEntries(CONDITIONS),vals={unavailable:'対応不可',included:'含まれる',extra:'追加料金',consult:'要相談'};return CONDITIONS.map(([key,label])=>{const v=obj?.[key]||{};return `<div class="condition-line"><span>${esc(label)}</span><strong>${vals[v.status]||'要相談'}${v.status==='extra'&&v.extra_yen?`（+${yen(v.extra_yen)}）`:''}</strong></div>`;}).join('');}
function renderDetail(p){const imgs=p.images||[],d=state.designers[p.designer_id],k=keeps().has(p.id);shell(`<main class="wrap"><div class="detail"><div><div class="gallery-main" id="mainimage">${imageTag(p,'',false)}</div><div class="thumbs">${imgs.map((im,i)=>`<button data-thumb="${i}" aria-label="画像${i+1}"><img src="${esc(thumbUrl(im))}" alt="" loading="lazy" onerror="this.onerror=null;this.src='${esc(imgUrl(im))}'"></button>`).join('')}</div></div><div><div class="eyebrow">LOGOCOCO ITEM</div><h1>${esc(p.title)}</h1><div class="detail-price">${yen(p.price_yen)}</div><div class="detail-block"><b>デザイナー</b>${esc(d?.designer_name||'デザイナー')}<div class="designer-more-wrap"><button class="btn designer-more-btn" id="designerproducts" type="button">このデザイナーの他の出品</button></div></div><div class="detail-block"><b>対応条件</b><div class="condition-list">${conditionText(p.response_conditions)}</div></div>${p.description?`<div class="detail-block"><b>ロゴについて</b>${esc(p.description)}</div>`:''}${p.additional_info?`<div class="detail-block">${esc(p.additional_info)}</div>`:''}<div class="detail-actions"><a class="btn primary" target="_blank" rel="noopener" href="${esc(profileUrl(p.designer_id))}">このロゴについてデザイナーに相談する ↗</a><button class="btn" id="detailkeep" data-product-id="${p.id}">${k?'♥ キープ中':'♡ キープ'}</button></div>${p.is_sold_out?'<p class="hint">このロゴはSOLD OUTです。新規制作についてもデザイナーにご相談いただけます。</p>':''}</div></div>${amazonCard('daily')}</main>`);requestAnimationFrame(()=>window.scrollTo(0,0));app.querySelectorAll('[data-thumb]').forEach(b=>b.addEventListener('click',()=>{const im=imgs[Number(b.dataset.thumb)];app.querySelector('#mainimage').innerHTML=`<img src="${esc(imgUrl(im))}" alt="">`;}));app.querySelector('#detailkeep').addEventListener('click',()=>toggleKeep(p.id));app.querySelector('#designerproducts')?.addEventListener('click',()=>{const route={page:'designer',id:p.designer_id};pushRoute(route);renderRoute(route);});}
function renderDesignerProducts(designerId){
 const designer=state.designers[designerId];
 const products=state.products.filter(p=>p.designer_id===designerId).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
 state.page='designer';
 shell(`<main class="wrap section designer-products-page"><div class="page-title"><p class="eyebrow">DESIGNER / COLLECTION</p><h1>${esc(designer?.designer_name||'デザイナー')} の出品一覧</h1><p class="muted">このデザイナーがロゴココに出品しているロゴです。</p></div><div class="sectionhead"><h2>出品ロゴ</h2><span class="muted">${products.length}件</span></div>${products.length?`<div class="product-grid">${products.map(card).join('')}</div>`:'<div class="empty">このデザイナーの出品はありません。</div>'}<div class="designer-products-back"><button class="btn" id="backtolist" type="button">ロゴ一覧に戻る</button></div></main>`);
 app.querySelectorAll('[data-open]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();openProduct(a.dataset.open);}));
 app.querySelectorAll('[data-keep]').forEach(b=>b.addEventListener('click',()=>toggleKeep(b.dataset.keep)));
 app.querySelector('#backtolist').addEventListener('click',()=>{const route={page:'list'};pushRoute(route);renderRoute(route);});
 requestAnimationFrame(()=>window.scrollTo(0,0));
}
async function renderRoute(route){
 const page=route?.page||'list';state.keepOnly=page==='keeps';
 if(page==='designer'){if(!state.products.length)await load();renderDesignerProducts(route.id);return;}
 if(page==='detail'){const product=state.products.find(x=>x.id===route.id);if(product){state.page='detail';renderDetail(product);}else{await load();const fresh=state.products.find(x=>x.id===route.id);if(fresh)renderDetail(fresh);else renderList();}return;}
 if(page==='list'||page==='keeps'){state.afterLogin='list';await load();renderList();return;}
 if(page==='login'){state.afterLogin='manage';renderLogin();return;}
 if(page==='faq'){renderFaq();return;}
 if(page==='manage'||page==='new'||page==='form'){await getUser();if(!state.user){state.afterLogin=page==='form'?'new':page;renderLogin(page!=='manage'?'出品するにはログインが必要です。ログイン後、出品画面に戻ります。':'出品管理にはログインが必要です。ログイン後、出品管理に戻ります。');return;}if(page==='manage')renderManage();else renderProductForm(route.id||null);}
}
async function navigate(page){
 const route={page};pushRoute(route);await renderRoute(route);
}
function renderLogin(note=''){state.page='login';shell(`<main class="wrap"><div class="page-title"><h1>デザイナー ログイン</h1></div><p class="login-help">出品管理・ロゴの出品にはログインが必要です。「いるところ」と同じアカウントでログインできます。</p><section class="panel login-panel" style="max-width:520px;margin:28px auto"><form id="loginform"><div class="formfield"><label>メールアドレス</label><input name="email" type="email" autocomplete="username" required></div><div class="formfield"><label>パスワード</label><input name="password" type="password" autocomplete="current-password" required></div><button class="btn primary" type="submit">ログイン</button><div class="status" id="loginstatus">${esc(note)}</div></form><div class="login-register"><h2>初めて出品する方</h2><p>「ロゴならココ」をご利用いただくにはデザイナープロフィールページの作成からお願いいたします。プロフィールページは姉妹サイト「ロゴデザイナーのいるところ」で作成し、同ユーザーアカウントが自動連携されます。その後、ロゴの出品が可能となります。よろしくお願いいたします。</p><a class="btn primary" href="https://keidessert.github.io/irutokoro/?page=register" target="_blank" rel="noopener">デザイナープロフィールを作成する ↗</a><p class="login-register-note">すでに「ロゴデザイナーのいるところ」でプロフィールを作成済みの方は、同じアカウントでログインしてください。</p></div></section></main>`);app.querySelector('#loginform').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.currentTarget),s=app.querySelector('#loginstatus');if(!db){s.textContent='Supabaseの接続設定がありません。';return;}const {error}=await db.auth.signInWithPassword({email:f.get('email'),password:f.get('password')});if(error){s.textContent='ログインできませんでした。入力内容をご確認ください。';return;}await getUser();await load();const destination=state.afterLogin||'list';state.afterLogin='list';const route={page:destination==='new'?'new':destination};replaceRoute(route);if(destination==='new')await renderProductForm();else if(destination==='manage')await renderManage();else renderList();});}
function renderFaq(){state.page='faq';shell(`<main class="wrap faq-page"><div class="page-title"><p class="eyebrow">HELP / GUIDE</p><h1>FAQ・ご利用案内</h1><p class="faq-lead">「ロゴならココ（以下ロゴココ）」でロゴを購入したい方、ロゴを出品したいデザイナーの方へ。</p></div><nav class="faq-index" aria-label="FAQカテゴリー"><a href="#faq-buy">購入を検討している方</a><a href="#faq-sell">出品したいデザイナー</a><a href="#faq-function">機能・その他</a></nav><section class="faq-section" id="faq-buy"><h2>購入を検討している方へ</h2><details open><summary>ロゴを購入するにはどうすればいいですか？</summary><p>気になるロゴの商品ページにある「このロゴについてデザイナーに相談する」から、デザイナーのプロフィールへ進み、直接お問い合わせください。購入条件や手続きはデザイナーとご相談ください。</p></details><details><summary>購入するために会員登録やログインは必要ですか？</summary><p>必要ありません。商品を探して購入を相談するまで、ロゴココへの会員登録・ログインなしで利用できます。</p></details><details><summary>ロゴココ内で決済できますか？</summary><p>ロゴココ内では決済できません。購入の条件やお支払い方法は、出品者と直接ご確認ください。</p></details><details><summary>ロゴの文字や色を変更できますか？</summary><p>商品ごとに対応できる内容が異なります。商品ページの「対応条件」を確認し、詳しい内容はデザイナーへご相談ください。</p></details><details><summary>SOLD OUTの商品について相談できますか？</summary><p>SOLD OUTの商品は販売済みのため、その商品自体を購入することはできません。ただし、商品ページに案内がある場合は、同じデザイナーへの新規ロゴ制作について相談できます。</p></details></section>${amazonCard('books',true)}<section class="faq-section" id="faq-sell"><h2>出品したいデザイナーの方へ</h2><details open><summary>ロゴココに出品するにはどうすればいいですか？</summary><p>「ロゴデザイナーのいるところ（以下いるところ）」へのデザイナー登録が必要です。登録済みの方は、ロゴココで「いるところ」と同じアカウントを使ってログインし、出品管理からロゴを登録してください。</p><p><a class="btn primary" href="https://keidessert.github.io/irutokoro/?page=register" target="_blank" rel="noopener">いるところでデザイナー新規登録 ↗</a></p></details><details><summary>デザイナープロフィールを作成すると、ロゴの出品もできますか？</summary><p>はい。「いるところ」でプロフィールページを作成すると、同じユーザーアカウントが「ロゴココ」と自動連携されます。そのアカウントでログイン後、ロゴを出品できます。</p><p><a class="btn primary" href="https://keidessert.github.io/irutokoro/?page=register" target="_blank" rel="noopener">デザイナープロフィールを作成する ↗</a></p></details><details><summary>すでに「いるところ」に登録しています。改めて登録が必要ですか？</summary><p>改めて登録する必要はありません。「いるところ」で使用しているメールアドレスとパスワードでログインしてください。</p></details><details><summary>出品するロゴの画像は何枚登録できますか？</summary><p>メイン画像1枚とサブ画像7枚まで、合計8枚登録できます。</p></details><details><summary>出品後に商品情報を変更できますか？</summary><p>販売中の商品は、出品管理から商品情報や画像を編集できます。</p></details><details><summary>ロゴが売れたらどうすればいいですか？</summary><p>出品管理から該当商品を「SOLD OUT」に変更してください。SOLD OUTにすると商品情報や画像の編集はできず、元に戻すこともできません。商品を削除することはできます。</p></details><details><summary>購入希望者とのやり取りや決済はどこで行いますか？</summary><p>商品ページからデザイナーのプロフィールへ案内し、その後の相談・取引は出品者と購入希望者の間で行います。ロゴココ内にメッセージ機能や決済機能はありません。</p></details></section><section class="faq-section" id="faq-function"><h2>機能・その他</h2><details><summary>キープしたロゴはどこに保存されますか？</summary><p>キープ情報は利用しているブラウザ内に保存されます。別の端末やブラウザとは共有されません。</p></details><details><summary>キープするためにログインは必要ですか？</summary><p>必要ありません。ログインせずにキープできます。</p></details><details><summary>掲載されているロゴは一点ものですか？</summary><p>ロゴココでは、デザイナーが出品する一点もののロゴを扱っています。販売状況や利用条件は各商品ページでご確認ください。</p></details></section><div class="faq-bottom"><p>解決しない場合は、商品ページから該当デザイナーへお問い合わせください。</p><a class="btn" href="#" data-nav="list">ロゴを探す</a><a class="btn primary" href="#" data-nav="login">デザイナー ログイン</a></div></main>`);
 const faqIndex=app.querySelector('.faq-index');
 faqIndex?.querySelectorAll('a[href^="#faq-"]').forEach(link=>link.addEventListener('click',e=>{
  e.preventDefault();
  const target=app.querySelector(link.getAttribute('href'));
  if(!target)return;
  target.scrollIntoView({behavior:'auto',block:'start'});
 }));
}

function sortManage(ps){const m=state.management;ps=ps.filter(p=>m.status==='all'||(m.status==='active'?!p.is_sold_out:p.is_sold_out));if(m.category!=='all')ps=ps.filter(p=>(p.logo_types||[]).includes(m.category));ps.sort((a,b)=>Number(b.is_sold_out)-Number(a.is_sold_out)||(m.sort==='low'?a.price_yen-b.price_yen:m.sort==='high'?b.price_yen-a.price_yen:m.sort==='title'?a.title.localeCompare(b.title,'ja'):new Date(b.created_at)-new Date(a.created_at)));return ps;}
async function renderManage(){if(!db||!state.user)return;state.page='manage';const {data,error}=await db.from('logococo_products').select('*,logococo_product_images(image_path,sort_order)').eq('designer_id',state.user.id).order('created_at',{ascending:false});if(error){alert('出品情報を読み込めませんでした。');console.error(error);return;}const ps=sortManage(data||[]);const soldProducts=ps.filter(p=>p.is_sold_out),activeProducts=ps.filter(p=>!p.is_sold_out);const rowHtml=p=>{const im=(p.logococo_product_images||[]).sort((a,b)=>a.sort_order-b.sort_order)[0];return `<div class="management-row"><img src="${im?esc(thumbUrl(im)):''}" alt="" loading="lazy"${im?` onerror="this.onerror=null;this.src='${esc(publicUrl(im.image_path))}'"`:''}><div><b>${esc(p.title)}</b><small>${yen(p.price_yen)} ／ キープ ${p.keep_count||0} ／ ${p.is_sold_out?'SOLD OUT':'販売中'} ／ ${fmtDate(p.created_at)}</small></div><div class="row-actions"><button class="btn" data-edit="${p.id}" ${p.is_sold_out?'disabled':''}>編集</button> <button class="btn" data-delete="${p.id}">削除</button></div></div>`;};shell(`<main class="wrap"><div class="page-title"><h1>出品管理</h1></div><div class="toolbar"><span class="muted">出品中・SOLD OUTの商品 ${ps.length}件</span><button class="btn primary" id="newproduct">＋ 新規出品</button></div><div class="manage-filters"><label>表示<select id="mstatus"><option value="all">すべて</option><option value="active">販売中</option><option value="sold">SOLD OUT</option></select></label><label>ロゴの種類<select id="mcategory"><option value="all">すべて</option>${LOGO_TYPES.map(x=>`<option>${x}</option>`).join('')}</select></label><label>並び順<select id="msort"><option value="new">新着順</option><option value="title">タイトル順</option><option value="low">価格が安い順</option><option value="high">価格が高い順</option></select></label></div>${state.management.status==='active'?'':`<section class="panel soldout-section"><h2>SOLD OUT（${soldProducts.length}件）</h2>${soldProducts.map(rowHtml).join('')||'<div class="empty">SOLD OUTの商品はありません。</div>'}</section>`}${state.management.status==='sold'?'':`<section class="panel"><h2>販売中（${activeProducts.length}件）</h2>${activeProducts.map(rowHtml).join('')||'<div class="empty">販売中の商品はありません。</div>'}</section>`}</main>`);app.querySelector('#mstatus').value=state.management.status;app.querySelector('#mcategory').value=state.management.category;app.querySelector('#msort').value=state.management.sort;['mstatus','mcategory','msort'].forEach(id=>app.querySelector('#'+id).addEventListener('change',e=>{state.management[id==='mstatus'?'status':id==='mcategory'?'category':'sort']=e.target.value;renderManage();}));app.querySelector('#newproduct').addEventListener('click',()=>navigate('new'));app.querySelectorAll('[data-edit]').forEach(b=>b.addEventListener('click',()=>{const route={page:'form',id:b.dataset.edit};pushRoute(route);renderRoute(route);}));app.querySelectorAll('[data-delete]').forEach(b=>b.addEventListener('click',()=>deleteProduct(b.dataset.delete)));}
function checkboxGroup(title,name,values,selected=[]){return `<fieldset class="choice-group"><legend>${title}</legend><div class="choice-grid">${values.map(v=>`<label><input type="checkbox" name="${name}" value="${esc(v)}" ${selected.includes(v)?'checked':''}> ${esc(v)}</label>`).join('')}</div></fieldset>`;}
function conditionFields(p){return CONDITIONS.map(([key,label])=>{const old=p?.response_conditions?.[key]||{};const mode=old.extra_quote?'quote':old.extra_yen!==undefined&&old.extra_yen!==null?'amount':'';return `<div class="condition-editor"><div class="formfield"><label>${label}</label><select name="cond_${key}"><option value="unavailable">対応不可</option><option value="included">含まれる</option><option value="extra">追加料金</option><option value="consult">要相談</option></select></div><div class="formfield extra-field"><label>追加料金の設定</label><select name="extra_mode_${key}"><option value="">選択してください</option><option value="amount" ${mode==='amount'?'selected':''}>金額を指定</option><option value="quote" ${mode==='quote'?'selected':''}>要見積</option></select><input name="extra_${key}" type="number" min="1" max="2147483647" step="1" inputmode="numeric" placeholder="1円以上の金額（円）" value="${old.extra_yen??''}" class="extra-amount"><small class="hint extra-hint">「追加料金」を選んだ場合は、金額または要見積を指定してください。</small></div></div>`;}).join('');}
async function renderProductForm(id=null){
 state.page='form';
 await getUser();
 if(!state.user){state.afterLogin='new';renderLogin('出品するにはログインが必要です。ログイン後、出品画面に戻ります。');return;}
 let p=null;
 if(id){const {data,error}=await db.from('logococo_products').select('*,logococo_product_images(*)').eq('id',id).single();if(error||!data){alert('商品情報を読み込めませんでした。');return;}p=data;}
 if(p?.is_sold_out){alert('SOLD OUTの商品は編集できません。');return;}
 state.page='form';
 const oldImages=(p?.logococo_product_images||[]).sort((a,b)=>a.sort_order-b.sort_order);
 let mainFile=null,subItems=oldImages.slice(1).map(value=>({kind:'old',value}));
 const mainOld=oldImages[0]||null;
 const required=(label)=>`${label} <span class="required">必須</span>`;
 shell(`<main class="wrap"><div class="page-title"><h1>${p?'出品内容の編集':'新規出品'}</h1></div><form class="panel" id="productform">
 ${p?`<div class="edit-soldout-top"><button class="btn" type="button" id="soldout">SOLD OUTにする</button><span class="hint">売れた商品は必ずSOLD OUTにしてください。</span></div>`:'' }<section class="image-upload-section"><h2>メイン画像・サブ画像</h2><div class="hint upload-limit-notice">画像は1枚200KB以内。JPG・PNG・WebPに対応。アップロード時にWebPへ自動圧縮し、一覧用サムネイルも生成します。</div>
 <div class="formfield"><label>${required('メイン画像／納品されるデザイン（1枚）')}</label><input type="file" id="mainimagefile" accept="image/jpeg,image/png,image/webp" ${mainOld?'':'required'}><div class="hint">JPG・PNG・WebPに対応。</div><div id="mainpreview" class="image-preview">${mainOld?`<div class="preview-item"><img src="${esc(imgUrl(mainOld))}" alt=""><small>現在のメイン画像</small></div>`:'<span class="hint">画像が選択されていません。</span>'}</div></div>
 <div class="formfield"><label>サブ画像／使用イメージや解説（複数・任意）</label><input type="file" id="subimagefiles" accept="image/jpeg,image/png,image/webp" multiple><div class="hint">サブ画像は最大7枚です。アップロード時にWebPへ自動圧縮し、サムネイルも生成します。ファイルを追加で選ぶと前の画像に追加されます。画像をドラッグして順番を変更できます。</div><div id="subpreview" class="image-preview sortable-preview">${subItems.map((item,i)=>`<div class="preview-item" draggable="true"><img src="${item.kind==='old'?esc(imgUrl(item.value)):URL.createObjectURL(item.value)}" alt=""><small>サブ画像 ${i+1}</small><button type="button" class="remove-image" data-remove-sub="${i}">削除</button></div>`).join('')}</div></div>
 </section>
 <div class="formgrid"><div class="formfield"><label>${required('商品タイトル（日本語15文字相当／半角英数字30文字まで）')}</label><input name="title" required value="${esc(p?.title||'')}"><div class="hint">日本語などの全角文字は1文字、半角英数字は0.5文字として数えます。合計15文字相当まで入力できます。</div><div class="title-count hint" aria-live="polite"></div></div><div class="formfield"><label>${required('価格（税込・円）')}</label><input name="price" type="number" min="0" max="2147483647" step="1" inputmode="numeric" required value="${p?.price_yen??''}"></div></div>
 <h2>対応条件</h2>${conditionFields(p)}
 <div class="formfield"><label>ロゴの説明・コンセプト（200文字以内）</label><textarea name="description" maxlength="200">${esc(p?.description||'')}</textarea></div><div class="formfield"><label>その他（100文字以内）</label><textarea name="additional" maxlength="100">${esc(p?.additional_info||'')}</textarea><div class="hint">見出しは表示せず、入力した文章のみ商品ページに表示します。</div></div>
 <h2>ロゴの分類</h2>${checkboxGroup('ロゴの種類','logo_types',LOGO_TYPES,p?.logo_types||[])}${checkboxGroup('モチーフ','motifs',MOTIFS,p?.motifs||[])}${checkboxGroup('テイスト','tastes',TASTES,p?.tastes||[])}${checkboxGroup('カラー（複数選択可）','colors',COLORS,p?.colors||[])}
 <div class="formfield"><label>イニシャルロゴの場合の文字数</label><select name="initial_character_count"><option value="">該当しない／選択しない</option><option value="1">1文字</option><option value="2">2文字</option><option value="3+">3文字以上</option></select></div><div class="formfield"><label>イニシャルロゴの文字が複数の場合の1文字目</label><select name="initial_first_letter"><option value="">該当しない／選択しない</option>${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(x=>`<option>${x}</option>`).join('')}</select></div>
 <div class="soldout-note"><b>SOLD OUTについて</b><p>売れた商品は必ずSOLD OUTにしてください。SOLD OUTにすると商品情報・画像の編集はできなくなります。元に戻すことはできません。削除は可能です。</p></div>
 <div class="status" id="formstatus"></div><div class="form-actions"><button class="btn primary" type="submit">${p?'変更を保存':'出品する'}</button><button class="btn" type="button" id="backmanage">戻る</button></div></form></main>`);
 const titleInput=app.querySelector('[name="title"]'),titleCount=app.querySelector('.title-count');
 const updateTitleCount=()=>{const units=titleLengthUnits(titleInput.value);titleCount.textContent=`${units.toLocaleString('ja-JP')} / 15文字相当`;titleCount.style.color=units>15?'var(--pink)':'var(--muted)';};
 titleInput.addEventListener('input',updateTitleCount);updateTitleCount();
 CONDITIONS.forEach(([key])=>{const sel=app.querySelector(`[name="cond_${key}"]`);if(p?.response_conditions?.[key]?.status)sel.value=p.response_conditions[key].status;const mode=app.querySelector(`[name="extra_mode_${key}"]`);const amount=app.querySelector(`[name="extra_${key}"]`);const sync=()=>{const active=sel.value==='extra';mode.disabled=!active;amount.disabled=!active||mode.value!=='amount';mode.required=active;amount.required=active&&mode.value==='amount';};sel.addEventListener('change',sync);mode.addEventListener('change',sync);sync();});
 if(p?.initial_character_count)app.querySelector('[name="initial_character_count"]').value=p.initial_character_count;
 if(p?.initial_first_letter)app.querySelector('[name="initial_first_letter"]').value=p.initial_first_letter;
 const mainInput=app.querySelector('#mainimagefile'),subInput=app.querySelector('#subimagefiles');
 const renderMainPreview=()=>{const box=app.querySelector('#mainpreview');box.innerHTML=mainFile?`<div class="preview-item"><img src="${URL.createObjectURL(mainFile)}" alt=""><small>新しいメイン画像</small><button type="button" class="remove-image" id="removemain">選択解除</button></div>`:mainOld?`<div class="preview-item"><img src="${esc(imgUrl(mainOld))}" alt=""><small>現在のメイン画像</small></div>`:'<span class="hint">画像が選択されていません。</span>';box.querySelector('#removemain')?.addEventListener('click',()=>{mainFile=null;mainInput.value='';renderMainPreview();});};
 let draggedSubIndex=null;
 const subPreviewBox=app.querySelector('#subpreview');
 const renderSubPreview=()=>{
  const box=subPreviewBox;
  box.innerHTML=subItems.map((item,i)=>`<div class="preview-item sortable-item" data-sub-index="${i}" draggable="true"><img src="${item.kind==='old'?esc(imgUrl(item.value)):URL.createObjectURL(item.value)}" alt=""><small>サブ画像 ${i+1}</small><button type="button" class="remove-image" data-remove-sub="${i}">削除</button></div>`).join('')||'<span class="hint">サブ画像はありません。</span>';
  box.querySelectorAll('[data-remove-sub]').forEach(b=>b.addEventListener('click',()=>{subItems.splice(Number(b.dataset.removeSub),1);renderSubPreview();}));
 };
 // Stable touch handlers: bind once to the persistent preview container.
 let touchDrag=null;
 subPreviewBox.addEventListener('touchstart',e=>{
  const item=e.target.closest('#subpreview .sortable-item');
  if(!item||e.target.closest('button'))return;
  const t=e.touches[0],idx=Number(item.dataset.subIndex);
  touchDrag={from:idx,to:idx,x:t.clientX,y:t.clientY,active:false};
 },{passive:true});
 subPreviewBox.addEventListener('touchmove',e=>{
  if(!touchDrag)return;
  const t=e.touches[0];
  if(!touchDrag.active&&Math.hypot(t.clientX-touchDrag.x,t.clientY-touchDrag.y)>8)touchDrag.active=true;
  if(!touchDrag.active)return;
  e.preventDefault();
  const target=document.elementFromPoint(t.clientX,t.clientY)?.closest('#subpreview .sortable-item');
  subPreviewBox.querySelectorAll('.sortable-item').forEach(x=>x.classList.toggle('drag-over',x===target));
  if(target)touchDrag.to=Number(target.dataset.subIndex);
 },{passive:false});
 const finishTouchReorder=()=>{
  if(!touchDrag)return;
  const drag=touchDrag;touchDrag=null;
  subPreviewBox.querySelectorAll('.sortable-item').forEach(x=>x.classList.remove('drag-over'));
  if(!drag.active||drag.to===drag.from)return;
  const moved=subItems.splice(drag.from,1)[0];
  subItems.splice(drag.to,0,moved);
  renderSubPreview();
 };
 subPreviewBox.addEventListener('touchend',finishTouchReorder,{passive:true});
 subPreviewBox.addEventListener('touchcancel',()=>{touchDrag=null;subPreviewBox.querySelectorAll('.sortable-item').forEach(x=>x.classList.remove('drag-over'));},{passive:true});
 // Desktop drag-and-drop remains supported.
 subPreviewBox.addEventListener('dragstart',e=>{
  const item=e.target.closest('#subpreview .sortable-item');if(!item)return;
  draggedSubIndex=Number(item.dataset.subIndex);item.classList.add('dragging');
  if(e.dataTransfer)e.dataTransfer.effectAllowed='move';
 });
 subPreviewBox.addEventListener('dragover',e=>{
  const item=e.target.closest('#subpreview .sortable-item');if(!item||draggedSubIndex===null)return;
  e.preventDefault();item.classList.add('drag-over');
 });
 subPreviewBox.addEventListener('drop',e=>{
  const item=e.target.closest('#subpreview .sortable-item');if(!item||draggedSubIndex===null)return;
  e.preventDefault();const to=Number(item.dataset.subIndex),from=draggedSubIndex;draggedSubIndex=null;
  if(from!==to){const moved=subItems.splice(from,1)[0];subItems.splice(to,0,moved);renderSubPreview();}
 });
 subPreviewBox.addEventListener('dragend',()=>{draggedSubIndex=null;subPreviewBox.querySelectorAll('.sortable-item').forEach(x=>x.classList.remove('dragging','drag-over'));});
 mainInput.addEventListener('change',()=>{const f=mainInput.files?.[0];if(f&&f.size>MAX_LOGO_UPLOAD_BYTES){alert('ロゴデザイン画像は1ファイル200KB以内にしてください。');mainInput.value='';return;}if(f){mainFile=f;renderMainPreview();}});
 subInput.addEventListener('change',()=>{const selected=Array.from(subInput.files||[]);const added=selected.filter(file=>file.size<=MAX_LOGO_UPLOAD_BYTES);const rejected=selected.length-added.length;if(rejected)alert(`ロゴデザイン画像は1ファイル200KB以内です。上限を超えた${rejected}ファイルは追加されませんでした。`);if(subItems.length+added.length>7){alert('サブ画像は最大7枚です。');subInput.value='';return;}subItems.push(...added.map(value=>({kind:'new',value})));subInput.value='';renderSubPreview();});
 renderMainPreview();renderSubPreview();
 app.querySelector('#backmanage').addEventListener('click',()=>{if(history.state?.page==='new'||history.state?.page==='manage')history.back();else navigate('manage');});
 app.querySelector('#productform').addEventListener('submit',async e=>{
  e.preventDefault();const form=e.currentTarget,f=new FormData(form),status=app.querySelector('#formstatus');
  const fail=message=>{status.textContent=message;status.scrollIntoView({behavior:'smooth',block:'center'});};
  if(!mainFile&&!mainOld){fail('【メイン画像】納品されるデザイン画像を1枚選択してください。');mainInput.focus();return;}
  const oversizedLogo= [mainFile,...subItems.filter(x=>x.kind==='new').map(x=>x.value)].find(file=>file&&file.size>MAX_LOGO_UPLOAD_BYTES);if(oversizedLogo){fail(`画像「${oversizedLogo.name}」は200KBを超えています。1ファイル200KB以内の画像を選択してください。`);return;}
  if(subItems.length>7){fail('【サブ画像】登録できるのは最大7枚です。');return;}
  const conditions={};
  for(const [key,label] of CONDITIONS){
   const conditionStatus=f.get('cond_'+key);
   conditions[key]={status:conditionStatus};
   if(conditionStatus==='extra'){
    const mode=f.get('extra_mode_'+key);
    if(mode==='amount'){
     const raw=String(f.get('extra_'+key)??'').trim();
     if(raw===''||!Number.isInteger(Number(raw))||Number(raw)<1){fail(`【対応条件：${label}】追加料金は1円以上の整数で入力してください。`);app.querySelector(`[name="extra_${key}"]`).focus();return;}
     if(Number(raw)>2147483647){fail(`【対応条件：${label}】追加料金は2,147,483,647円以下で入力してください（最大10桁）。`);app.querySelector(`[name="extra_${key}"]`).focus();return;}
     conditions[key].extra_yen=Number(raw);
    }else if(mode==='quote'){conditions[key].extra_quote=true;}
    else{fail(`【対応条件：${label}】「金額を指定」または「要見積」を選択してください。`);app.querySelector(`[name="extra_mode_${key}"]`).focus();return;}
   }
  }
  const payload={title:String(f.get('title')||'').trim(),price_yen:Number(f.get('price')),response_conditions:conditions,description:String(f.get('description')||''),additional_info:String(f.get('additional')||''),logo_types:f.getAll('logo_types'),motifs:f.getAll('motifs'),tastes:f.getAll('tastes'),colors:f.getAll('colors'),initial_character_count:f.get('initial_character_count')||null,initial_first_letter:f.get('initial_first_letter')||null};
  if(!payload.title){fail('【商品タイトル】入力してください。');form.querySelector('[name="title"]').focus();return;}
  if(titleLengthUnits(payload.title)>15){fail('【商品タイトル】日本語などの全角文字は15文字相当まで、半角英数字は最大30文字までです。文字数を調整してください。');form.querySelector('[name="title"]').focus();return;}
  if(f.get('price')===''||!Number.isInteger(payload.price_yen)||payload.price_yen<0){fail('【価格】0円以上の整数で入力してください。');form.querySelector('[name="price"]').focus();return;}
  if(payload.price_yen>2147483647){fail('【価格】2,147,483,647円以下で入力してください（最大10桁）。');form.querySelector('[name="price"]').focus();return;}
  const submit=form.querySelector('[type=submit]');submit.disabled=true;status.textContent='保存しています…';let productId=id;
  try{
   if(id){
    const result=await db.from('logococo_products').update(payload).eq('id',id);
    if(result.error)throw Object.assign(result.error,{stage:'商品情報の更新'});
   }else{
    const result=await db.from('logococo_products').insert({...payload,designer_id:state.user.id}).select('id').single();
    if(result.error)throw Object.assign(result.error,{stage:'商品情報の登録'});
    if(!result.data?.id)throw Object.assign(new Error('登録結果の商品IDが取得できませんでした。'),{stage:'商品情報の登録'});
    productId=result.data.id;
   }
  }catch(err){
   console.error('商品情報保存エラー:',err);
   const detail=[err.code,err.message,err.details,err.hint].filter(Boolean).join(' / ');
   let guidance='入力内容または登録権限を確認してください。';
   if(err.code==='23505')guidance='同じ内容のデータが重複している可能性があります。';
   else if(err.code==='23503')guidance='デザイナー登録との紐付けに問題があります。「いるところ」のデザイナー登録状態を確認してください。';
   else if(err.code==='42501'||err.code==='PGRST301')guidance='登録権限がありません。ログイン状態とSupabaseのRLS設定を確認する必要があります。';
   else if(err.code==='22P02')guidance='入力値の形式がデータベースの型と一致しません。価格・追加料金などの数値欄に、整数以外や桁数の大きすぎる値がないか確認してください。';
   else if(err.code==='22003')guidance='数値がデータベースの上限を超えています。価格・追加料金は2,147,483,647円以下（最大10桁）にしてください.';
   else if(err.code==='23502')guidance='必須データが不足しています。表示された項目名を確認してください。';
   else if(!err.code)guidance='通信または予期しないエラーです。通信状態を確認して再度お試しください。';
   fail(`${err.stage||'商品情報の保存'}に失敗しました。${guidance}${detail?`（詳細：${detail}）`:''}`);
   submit.disabled=false;return;
  }
  const uploaded=[];
  const uploadFile=async(file,order)=>{
   const converted=await prepareImage(file);
   const path=`${state.user.id}/${productId}/${crypto.randomUUID()}-optimized.webp`,thumb=thumbPath(path);
   try{await uploadToWorker(path,converted.full);}catch(err){throw Object.assign(err,{stage:'画像ファイルのアップロード'});}
   uploaded.push(path);
   try{await uploadToWorker(thumb,converted.thumb);}catch(err){throw Object.assign(err,{stage:'サムネイル画像のアップロード'});}
   uploaded.push(thumb);
   return {product_id:productId,image_path:path,sort_order:order};
  };
  try{
   let rows=[];let mainRow;if(mainFile)mainRow=await uploadFile(mainFile,0);else mainRow={product_id:productId,image_path:mainOld.image_path,sort_order:0};rows.push(mainRow);
   for(const item of subItems){if(item.kind==='old')rows.push({product_id:productId,image_path:item.value.image_path,sort_order:rows.length});else rows.push(await uploadFile(item.value,rows.length));}
   if(id){const del=await db.from('logococo_product_images').delete().eq('product_id',id);if(del.error)throw Object.assign(del.error,{stage:'既存画像情報の更新'});}
   const ins=await db.from('logococo_product_images').insert(rows);if(ins.error)throw Object.assign(ins.error,{stage:'画像情報の登録'});
   const retainedPaths=[mainRow.image_path,...subItems.filter(x=>x.kind==='old').map(x=>x.value.image_path)];
   const oldPaths=oldImages.filter(im=>!retainedPaths.includes(im.image_path)).flatMap(im=>[im.image_path,thumbPath(im.image_path)]);
   if(oldPaths.length){const rm=await removeImages(oldPaths);if(rm.error)console.warn('旧画像の削除に失敗:',rm.error);}
  }catch(err){
   console.error('画像保存エラー:',err);
   if(uploaded.length)await removeImages(uploaded);
   if(!id&&productId){const rollback=await db.from('logococo_products').delete().eq('id',productId);if(rollback.error)console.error('商品登録の取り消しに失敗:',rollback.error);}
   const detail=[err.code,err.message,err.details,err.hint].filter(Boolean).join(' / ');
   let guidance='画像形式・容量・保存権限を確認してください。';
   if(err.statusCode==='413'||/payload too large/i.test(err.message||''))guidance='画像ファイルの容量が大きすぎます。画像を小さくして再度お試しください。';
   else if(err.statusCode==='403'||err.code==='42501')guidance='画像の保存権限がありません。ログイン状態を確認してください。';
   fail(`${err.stage||'画像保存'}に失敗しました。${guidance}${detail?`（詳細：${detail}）`:''}`);
   submit.disabled=false;return;
  }
  await renderManage();
 });
 const sold=app.querySelector('#soldout');if(sold)sold.addEventListener('click',async()=>{if(!await customConfirm('売れた商品をSOLD OUTにします。SOLD OUTにすると編集できず、元に戻せません。削除は可能です。よろしいですか？'))return;const {error}=await db.from('logococo_products').update({is_sold_out:true}).eq('id',id);if(error){alert('変更できませんでした。');console.error(error);return;}await renderManage();});
}
async function deleteProduct(id){if(!await customConfirm('この商品を完全に削除します。元に戻せません。よろしいですか？'))return;const {data:imgs,error:imagesError}=await db.from('logococo_product_images').select('image_path').eq('product_id',id);if(imagesError){alert('商品画像の情報を取得できませんでした。削除を中止しました。');console.error(imagesError);return;}const {error}=await db.from('logococo_products').delete().eq('id',id);if(error){alert('削除できませんでした。');console.error(error);return;}const paths=[...new Set((imgs||[]).flatMap(x=>[x.image_path,thumbPath(x.image_path)]))];if(paths.length){const rm=await removeImages(paths);if(rm.error){console.error('商品削除後の画像ファイル削除に失敗:',rm.error);alert('商品情報は削除しましたが、一部画像が画像サーバーに残っています。管理者による確認が必要です。');}}const s=keeps();s.delete(id);saveKeeps(s);await renderManage();}
async function boot(){if(!db){shell('<main class="wrap"><div class="empty">Supabase接続設定がありません。assets/config.jsを確認してください。</div></main>');return;}try{await getUser();await load();const directRoute=routeFromUrl();const initialRoute=history.state?.page&&routeUrl(history.state)===location.pathname+location.search?history.state:directRoute;replaceRoute(initialRoute);await renderRoute(initialRoute);}catch(e){console.error(e);shell('<main class="wrap"><div class="empty">データを読み込めませんでした。時間をおいて再読み込みしてください。</div></main>');}}
window.addEventListener('popstate',e=>{const route=e.state?.page?e.state:routeFromUrl();if(['manage','new','form'].includes(route.page)&&state.user){if(route.page==='manage')renderManage();else renderProductForm(route.id||null);return;}renderRoute(route).catch(err=>console.error('画面遷移エラー:',err));});
db?.auth.onAuthStateChange((_event,session)=>{state.user=session?.user||null;const nav=app.querySelector('.account-nav');if(nav){nav.innerHTML=accountNav();bindAccountNav();}});
let refreshPending=false;
async function refreshVisibleProducts(){if(document.visibilityState!=='visible'||refreshPending||!db||!['list','keeps'].includes(state.page)||document.activeElement?.id==='keyword')return;refreshPending=true;try{await load();if(document.visibilityState==='visible'&&['list','keeps'].includes(state.page)&&document.activeElement?.id!=='keyword'){renderList();}}catch(e){console.warn('商品情報の自動更新:',e);}finally{refreshPending=false;}}
window.setInterval(refreshVisibleProducts,30000);
boot();
})();
