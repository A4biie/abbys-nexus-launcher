/* Abby's Nexus Launcher — arayüz. design/launcher-prototype.html'den port edildi; sahte veriler gerçek IPC'ye bağlandı. */
(function(){
'use strict';
var $=function(s,r){return (r||document).querySelector(s)};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var RM=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
var D=function(ms){return RM?1:ms};
var EASE='cubic-bezier(.32,.72,0,1)',SPRING='cubic-bezier(.34,1.36,.64,1)';
var pad=function(n){return String(n).padStart(2,'0')};
var N=window.nexus;

/* IPC: her çağrı {ok,data}|{ok:false,error} döner; hata Türkçe mesajla toast olur */
function api(ch){var a=[].slice.call(arguments,1);return N.call.apply(null,[ch].concat(a)).then(function(r){if(!r||!r.ok){var e=new Error((r&&r.error)||'Beklenmeyen bir hata oluştu.');e.code=r&&r.code;throw e}return r.data})}
function apiToast(p){return p.catch(function(e){toast(e.message);throw e})}

var S={srv:{st:'wait'},run:{st:'idle'},panel:null,setTab:'java',maxRam:6,minRam:4,set:{mini:false,boot:false,rp:true,full:true,news:true},jvm:'',
  sys:{totalGB:16,maxRam:16,freeGB:0},java:null,news:[],friends:[],accounts:[],init:null,hasBg:false,lastNewsId:'',playSeconds:0,lastPlayed:0};
var ME=null; /* {name,uuid,type,face} */
var STEP0='Hesap doğrulanıyor';
var NEWSPOS=[{cx:.55,cy:.42},{cx:.3,cy:.6},{cx:.75,cy:.7}];

/* piksel yüz (prototipten) — arkadaşlar ve skin yüklenemeyen hesaplar için */
var SK=[{h:'#2B1B12',s:'#D9A27A',e:'#1F3A5F',m:'#8C4A3A',x:'#3A2A20'},{h:'#7A2E1E',s:'#F0C4A0',e:'#2F6B3F',m:'#B5555A',x:'#5A2015'},{h:'#1A1A1A',s:'#C68A62',e:'#3B2A20',m:'#7A3A32',x:'#2A2A2A'},{h:'#D9B34A',s:'#EAC09A',e:'#1F4F7A',m:'#A0524A',x:'#B08A30'},{h:'#3A3A3A',s:'#B07850',e:'#2A2A2A',m:'#6A3428',x:'#555555'},{h:'#5A3A22',s:'#E2B08C',e:'#4A3A8A',m:'#9A4A40',x:'#3E2817'}];
function face(k){var c=SK[Math.abs(k|0)%SK.length],M=['hhhhhhhh','hhhhhhhh','hsxsssxh','ssssssss','sewsswes','ssssssss','sssmmsss','ssssssss'],col={h:c.h,s:c.s,x:c.x,e:c.e,w:'#FFFFFF',m:c.m};var o='<svg viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true">';M.forEach(function(r,y){for(var x=0;x<8;x++)o+='<rect x="'+x+'" y="'+y+'" width="1" height="1" fill="'+col[r[x]]+'"/>'});return o+'</svg>'}
/* gerçek skin başlığı: 64x64 skin'den yüz + şapka katmanı, 8x8 svg içinde (prototipteki seçiciler aynen çalışır) */
function myFace(){if(ME&&ME.face)return '<svg viewBox="0 0 8 8" aria-hidden="true"><image href="'+ME.face+'" width="8" height="8" style="image-rendering:pixelated"/></svg>';return face(ME?hashK(ME.name):0)}
function hashK(s){var h=0;s=String(s||'');for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return Math.abs(h)}
function skinFace(dataUrl){return new Promise(function(res){var im=new Image();im.onload=function(){try{var c=document.createElement('canvas');c.width=8;c.height=8;var x=c.getContext('2d');x.imageSmoothingEnabled=false;x.drawImage(im,8,8,8,8,0,0,8,8);if(im.height>=64)x.drawImage(im,40,8,8,8,0,0,8,8);res(c.toDataURL('image/png'))}catch(e){res('')}};im.onerror=function(){res('')};im.src=dataUrl})}

/* ---------- arayüz ---------- */
function elapsed(){var s=Math.floor((Date.now()-S.run.start)/1000);var h=Math.floor(s/3600);return (h?h+':':'')+pad(Math.floor(s/60)%60)+':'+pad(s%60)}
function renderPC(){
 var R=S.run,btn;
 if(R.st==='busy')btn='<button class="play busy" type="button" disabled><span class="fill" id="pf" style="width:'+(R.pct||0)+'%"></span><span class="l"><span class="big" id="pb">%'+Math.floor(R.pct||0)+'</span><span class="sm" id="ps">'+esc(R.label||STEP0)+'</span></span></button>';
 else if(R.st==='ingame')btn='<button class="play ingame" type="button" data-a="stop"><span class="l"><span class="big" style="font-size:18px;letter-spacing:3px">OYUNDA</span><span class="sm" id="pt">'+elapsed()+'</span></span></button>';
 else btn='<button class="play" type="button" data-a="play"><span class="l"><span class="big">OYNA</span></span></button>';
 $('#pc').innerHTML='<div class="top"><div style="flex:1;min-width:0"><div class="t1">'+esc(S.init.config.serverName)+' City</div><div class="t2"><i>'+myFace()+'</i>'+esc(ME?ME.name:'')+' olarak giriş</div></div></div>'+btn;
}
function accLabel(a){return a&&a.type==='offline'?'Çevrimdışı test hesabı':'Microsoft hesabı'}
function renderWho(){$('#who').innerHTML='<span><b>'+esc(ME.name)+'</b><span>'+accLabel(ME)+'</span></span><span class="c">'+myFace()+'</span>';$('#meBtn').innerHTML=myFace()}
function renderNews(){
 var o='<h2>Son haberler<button type="button" data-r="news" aria-label="Haberleri kapat"><svg viewBox="0 0 16 10"><path d="M1 1l7 7 7-7"/></svg></button></h2><div class="ncs">';
 S.news.forEach(function(n,i){o+='<button class="nc" type="button" data-a="news|'+i+'">'+(n.image?'<img class="cov" alt="" src="'+esc(n.image)+'">':'<canvas width="300" height="150"></canvas>')+(n.tag?'<em>'+esc(n.tag)+'</em>':'')+'<span class="tx"><b>'+esc(n.title)+'</b><span>'+esc(n.desc)+'</span></span></button>'});
 if(!S.news.length)o+='<p class="note" style="grid-column:1/-1">Şu an gösterilecek haber yok.</p>';
 $('#news').innerHTML=o+'</div>';
 $('#news').querySelectorAll('.nc').forEach(function(b,i){var c=b.querySelector('canvas');if(c){var p=NEWSPOS[i%3];Scene.thumb(c,p.cx,p.cy)}});
 if(S.news[0]&&S.news[0].id!==S.lastNewsId){S.lastNewsId=S.news[0].id;api('settings:set',{lastNewsId:S.lastNewsId}).catch(function(){})}
}
var FC={online:'#7BD94A',busy:'#F5C451',offline:'#6B6F73'};
function renderFriends(){var on=S.friends.filter(function(f){return f.state!=='offline'}).length;var o='<h3>Arkadaşlar<span>'+on+' çevrimiçi</span></h3>';S.friends.forEach(function(f){o+='<div class="fr'+(f.state==='offline'?' off':'')+'"><span class="av">'+face(f.skin)+'<span class="d" style="background:'+FC[f.state]+'"></span></span><span class="t"><b>'+esc(f.name)+'</b><span>'+esc(f.status)+'</span></span></div>'});if(!S.friends.length)o+='<p class="note" style="margin:4px">Arkadaş listesi boş.</p>';$('#fp').innerHTML=o}
function fmtPlay(s){if(!s)return '0 dk';var h=s/3600;return h>=1?(h<10?h.toFixed(1).replace('.',','):Math.round(h))+' sa':Math.max(1,Math.round(s/60))+' dk'}
function fmtDate(t){if(!t)return '—';var d=new Date(t);return pad(d.getDate())+'.'+pad(d.getMonth()+1)+'.'+d.getFullYear()}
function shortId(u){return String(u||'').replace(/-/g,'').slice(0,8).toUpperCase()}
function renderProfile(){$('#pp').innerHTML='<div style="display:flex;align-items:center;gap:12px"><span style="width:52px;height:52px;border-radius:50%;overflow:hidden;display:block">'+myFace().replace('<svg','<svg style="width:52px;height:52px;display:block;image-rendering:pixelated"')+'</span><div><div style="font-size:17px;font-weight:600">'+esc(ME.name)+'</div><div style="font-size:12.5px;color:var(--ink3);font-variant-numeric:tabular-nums">'+shortId(ME.uuid)+'</div></div></div><div class="kv">'+[['Hesap',ME.type==='offline'?'Çevrimdışı':'Microsoft'],['Sürüm','Java '+S.init.config.minecraftVersion],['Son oyun',fmtDate(S.lastPlayed)],['Oynama',fmtPlay(S.playSeconds)]].map(function(k){return '<div><span>'+k[0]+'</span><b>'+esc(k[1])+'</b></div>'}).join('')+'</div><button class="btn" type="button" data-a="logout" style="width:100%">Çıkış yap</button>'}

/* ayarlar */
var TABS=[['hesap','Hesap'],['mc','Minecraft'],['java','Java'],['launcher','Launcher']];
function javaLine(){var j=S.java;if(!j)return {sel:'Kontrol ediliyor…',path:'—'};var m=j.major;if(j.selected)return {sel:'Seçili: Java '+j.selected.major+' (x64)',path:j.selected.path};return {sel:'Java '+m+' bulunamadı · oyun açılırken otomatik indirilir',path:'Otomatik (Adoptium · Java '+m+')'}}
function renderSettings(){
 var o='<nav class="sn"><h2>Ayarlar</h2>'+TABS.map(function(t){return '<button type="button" class="'+(S.setTab===t[0]?'on':'')+'" data-st="'+t[0]+'">'+t[1]+'</button>'}).join('')+'<button type="button" class="'+(S.setTab==='about'?'on':'')+'" data-st="about" style="margin-top:28px">Hakkında</button><hr><button type="button" data-r="set" style="color:#fff">Bitti</button></nav><div class="sc">';
 var sw=function(k,l,s){return '<div class="tg"><span>'+l+(s?'<small>'+s+'</small>':'')+'</span><button type="button" class="sw'+(S.set[k]?' on':'')+'" data-a="tog|'+k+'" aria-pressed="'+S.set[k]+'" aria-label="'+l+'"></button></div>'};
 var mx=S.sys.maxRam;
 if(S.setTab==='java'){var jl=javaLine(),need=S.java?S.java.major:S.init.system.javaMajor;
  o+='<h1>Java ayarları</h1><p class="sub">Java yapılandırmasını yönet (ileri seviye).</p><div class="blk"><h4>Bellek</h4><div class="rr"><label for="maxr">En fazla RAM</label><input type="range" id="maxr" min="1" max="'+mx+'" step=".5" value="'+S.maxRam+'"><span class="val" id="maxv">'+S.maxRam.toFixed(1)+'G</span></div><div class="rr"><label for="minr">En az RAM</label><input type="range" id="minr" min=".5" max="'+mx+'" step=".5" value="'+S.minRam+'"><span class="val" id="minv">'+S.minRam.toFixed(1)+'G</span></div><div class="mem"><div><span>Toplam</span><b>'+S.sys.totalGB.toFixed(1)+'G</b></div><div><span>Kullanılabilir</span><b id="freev">'+S.sys.freeGB.toFixed(1)+'G</b></div></div><p class="note">Önerilen en az bellek 4 GB. En az ve en fazla değerini aynı yapmak takılmaları azaltabilir.</p></div><div class="blk"><h4>Java</h4><p class="note" style="margin-top:6px">'+esc(jl.sel)+'</p><div class="path"><i>JDK</i><span title="'+esc(jl.path)+'">'+esc(jl.path)+'</span><button type="button" data-a="javapick">Dosya seç</button></div>'+(S.java&&S.java.custom?'<div style="margin-top:10px"><button class="btn" type="button" data-a="javareset">Otomatiğe dön</button></div>':'')+'<p class="note">Oyun açılmadan önce Java kontrol edilir. Java '+need+' x64 gerekir.</p></div><div class="blk"><h4>Ek JVM ayarları</h4><input class="jvm" id="jvm" type="text" value="'+esc(S.jvm)+'" aria-label="Ek JVM ayarları" spellcheck="false"></div>';}
 else if(S.setTab==='launcher')o+='<h1>Launcher</h1><p class="sub">Launcher\'ın nasıl davranacağını seç.</p><div class="blk"><h4>Arka plan</h4><p class="note" style="margin-top:6px">Sunucudan aldığın bir ekran görüntüsünü ana sayfa arka planı yap.</p><div style="display:flex;gap:10px;margin-top:14px"><button class="btn" type="button" data-a="bg">Görsel seç</button>'+(S.hasBg?'<button class="btn" type="button" data-a="bgreset">Varsayılana dön</button>':'')+'</div></div><div class="blk"><h4>Davranış</h4>'+sw('mini','Oyun açılınca küçült','Launcher görev çubuğuna iner')+sw('boot','Bilgisayar açılınca başlat',S.init.isPackaged?'':'Sadece kurulu sürümde çalışır')+sw('news','Haber bildirimleri')+'</div>';
 else if(S.setTab==='mc')o+='<h1>Minecraft</h1><p class="sub">Oyun penceresi ve kaynak paketi.</p><div class="blk"><h4>Oyun</h4>'+sw('full','Tam ekran başlat')+sw('rp','Kaynak paketini otomatik güncelle','Telefon ve arayüz dokuları sunucudan iner')+'</div><div class="blk"><h4>Oyun klasörü</h4><div class="path"><i>DIR</i><span>'+esc(S.init.gameDir)+'</span><button type="button" data-a="gamedir">Klasörü aç</button></div><p class="note">Normal .minecraft klasörüne dokunulmaz.</p></div>';
 else if(S.setTab==='hesap'){o+='<h1>Hesap</h1><p class="sub">Microsoft hesabın.</p><div class="blk"><h4>Bağlı hesap'+(S.accounts.length>1?'lar':'')+'</h4>';
  S.accounts.forEach(function(a){var act=ME&&a.uuid===ME.uuid;o+='<div class="tg"><span>'+esc(a.name)+(act?' · <span style="color:var(--green)">aktif</span>':'')+'<small>'+accLabel(a)+' · '+shortId(a.uuid)+'</small></span><span class="acts">'+(act?'':'<button class="btn" type="button" data-a="switch|'+esc(a.uuid)+'">Bu hesaba geç</button>')+'<button class="btn" type="button" data-a="logout|'+esc(a.uuid)+'">Çıkış yap</button></span></div>'});
  o+='<div style="margin-top:16px"><button class="btn" type="button" data-a="addacc">Hesap ekle</button></div></div>';}
 else o+='<h1>Hakkında</h1><p class="sub">Abby\'s Nexus Launcher '+esc(S.init.version)+'</p><div class="blk"><h4>Sürüm</h4><p class="note">Minecraft Java '+esc(S.init.config.minecraftVersion)+' · Paper sunucu · '+esc(S.init.config.serverHost)+'</p></div>';
 $('#set').innerHTML=o+'</div>';
}

/* panel yönetimi */
var PANELS={news:'#news',friends:'#fp',profile:'#pp',set:'#set'};
function openPanel(name){
 if(S.panel===name){closePanel();return}
 closePanel(true);S.panel=name;
 document.querySelectorAll('.ri').forEach(function(b){b.classList.toggle('on',b.dataset.r===name||(!name&&b.dataset.r==='home'))});
 $('#newsBtn').classList.toggle('open',name==='news');
 if(name==='news')renderNews();if(name==='friends')renderFriends();if(name==='profile')renderProfile();
 if(name==='set'){renderSettings();refreshMem();refreshJava()}
 if(name==='friends')loadFriends();
 var el=$(PANELS[name]);el.hidden=false;
 if(el.animate&&!RM){
  var from=name==='news'?'translateY(40px)':name==='friends'?'translateX(-24px)':name==='profile'?'translateY(-10px) scale(.97)':'scale(1.02)';
  el.animate([{opacity:0,transform:from},{opacity:1,transform:'none'}],{duration:D(480),easing:EASE});
 }
}
function closePanel(instant){
 if(!S.panel)return;var el=$(PANELS[S.panel]);S.panel=null;
 document.querySelectorAll('.ri').forEach(function(b){b.classList.toggle('on',b.dataset.r==='home')});$('#newsBtn').classList.remove('open');
 if(instant||!el.animate||RM){el.hidden=true;return}
 el.animate([{opacity:1},{opacity:0}],{duration:D(200),easing:EASE,fill:'forwards'}).onfinish=function(){el.hidden=true;el.getAnimations().forEach(function(a){a.cancel()})};
}

/* ---------- gerçek veri ---------- */
function setSrv(s){
 S.srv=s;var o=$('#onl'),d=$('#sdot');if(!o)return;
 if(s.st==='online'){o.textContent=s.players+'/'+s.max;d.className='dot';d.title='Çevrimiçi · '+(s.latency||0)+' ms'}
 else if(s.st==='offline'){o.textContent=s.noNet?'Çevrimdışı':'—';d.className='dot off';d.title=s.noNet?'İnternet bağlantısı yok':'Sunucu kapalı'}
 else{o.textContent='…';d.className='dot wait';d.title=''}
}
function pollServer(){
 if(!navigator.onLine){setSrv({st:'offline',noNet:true});return}
 api('server:status').then(function(r){setSrv(r.online?{st:'online',players:r.players,max:r.max,latency:r.latency}:{st:'offline',noNet:!r.network})}).catch(function(){setSrv({st:'offline',noNet:true})});
}
function loadNews(){return api('feeds:news').then(function(r){S.news=r.items;if(S.panel==='news')renderNews();
 var top=S.news[0];if(!top)return;
 if(!S.lastNewsId){S.lastNewsId=top.id;api('settings:set',{lastNewsId:top.id}).catch(function(){});return}
 if(S.set.news&&top.id!==S.lastNewsId)toast('Yeni haber: '+top.title)}).catch(function(){})}
function loadFriends(){return api('feeds:friends').then(function(r){S.friends=r.items;if(S.panel==='friends')renderFriends()}).catch(function(){})}
function refreshMem(){api('sys:mem').then(function(m){S.sys.freeGB=m.freeGB;S.sys.totalGB=m.totalGB;var f=$('#freev');if(f)f.textContent=m.freeGB.toFixed(1)+'G'}).catch(function(){})}
function refreshJava(){api('java:info').then(function(j){S.java=j;if(S.panel==='set'&&S.setTab==='java')renderSettings()}).catch(function(){})}
function applySettings(s){S.maxRam=s.maxRam;S.minRam=s.minRam;S.jvm=s.jvmArgs;S.set=s.set;S.hasBg=s.hasBg;S.lastNewsId=s.lastNewsId||'';S.playSeconds=s.playSeconds||0;S.lastPlayed=s.lastPlayed||0}
function setMe(acc){
 ME=acc?{name:acc.name,uuid:acc.uuid,type:acc.type,face:''}:null;
 if(!ME)return Promise.resolve();
 if(!acc.skinUrl)return Promise.resolve();
 var uuid=acc.uuid;
 return api('auth:skin',acc.skinUrl).then(function(d){return d?skinFace(d):''}).then(function(f){if(f&&ME&&ME.uuid===uuid){ME.face=f;if(!$('#app').hidden){renderWho();renderPC()}}}).catch(function(){});
}
function refreshAccounts(){return api('auth:list').then(function(r){S.accounts=r.accounts;return r})}

/* oyna */
function play(){
 if(S.run.st!=='idle')return;
 closePanel();S.run={st:'busy',pct:0,label:STEP0};renderPC();
 api('game:play').catch(function(e){S.run={st:'idle'};renderPC();toast(e.message)});
}
N.onProgress(function(p){
 if(S.run.st!=='busy')return;S.run.pct=p.percent;S.run.label=p.label;
 var f=$('#pf'),b=$('#pb'),s=$('#ps');if(f)f.style.width=p.percent+'%';if(b)b.textContent='%'+Math.floor(p.percent);if(s)s.textContent=p.label;
});
N.onGameState(function(g){
 S.playSeconds=g.playSeconds||S.playSeconds;S.lastPlayed=g.lastPlayed||S.lastPlayed;
 if(g.state==='ingame'){S.run={st:'ingame',start:g.startedAt||Date.now()};renderPC();toast('Oyun açıldı · iyi roller')}
 else if(g.state==='idle'){var was=S.run.st;S.run={st:'idle'};renderPC();
  if(g.crashed)toast('Oyun beklenmedik şekilde kapandı. Ayrıntılar: launcher/logs/latest.log');else if(was==='ingame')toast('Oyun kapatıldı');
  if(S.panel==='profile')renderProfile()}
});

/* giriş */
var LOGO='<svg width="42" height="42" viewBox="160 170 680 662" aria-hidden="true"><path fill="#fff" fill-rule="evenodd" d="M174 263 L260 263 L334 334 L500 183 L666 334 L740 263 L826 263 L826 690 L760 627 L760 565 L500 818 L240 565 L240 627 L174 690 Z M236 328 L286 377 L236 427 Z M764 328 L714 377 L764 427 Z M475 301 L475 470 L385 383 Z M525 301 L615 383 L525 470 Z M336 427 L476 564 L476 705 L260 497 Z M664 427 L740 497 L524 705 L524 564 Z"/></svg>';
var loginErr='';
function renderLogin(st){
 var off=S.init&&S.init.canOffline;
 $('#login').innerHTML='<div class="lc g"><div class="slogo2">'+LOGO+'</div><h1>Abby\'s Nexus</h1><p>Minecraft Java hesabınla giriş yap.</p>'+(st==='wait'?'<button class="lb" type="button" disabled><span class="spin"></span>Tarayıcıda giriş bekleniyor…</button>':st==='ok'?'<button class="lb" type="button" disabled>✓ Giriş yapıldı</button>':'<button class="lb" type="button" data-a="login"><span class="sq"><i></i><i></i><i></i><i></i></span>Microsoft hesabıyla giriş yap</button>')+
  (loginErr&&st!=='wait'&&st!=='ok'?'<div class="lerr" role="alert">'+esc(loginErr)+'</div>':'')+
  (off&&st!=='wait'&&st!=='ok'?'<div class="lo"><input id="offName" type="text" maxlength="16" placeholder="Kullanıcı adı" aria-label="Çevrimdışı kullanıcı adı" spellcheck="false"><button class="btn" type="button" data-a="offline">Çevrimdışı giriş</button></div><div class="lo-n">Geliştirici modu · sadece online-mode=false yerel test sunucusu</div>':'')+'</div>';
}
function doLogin(add){
 loginErr='';if(!add)renderLogin('wait');
 return api('auth:login').then(function(acc){return afterLogin(acc,add)}).catch(function(e){
  if(add){toast(e.message);return}
  loginErr=e.message;renderLogin();
 });
}
function afterLogin(acc,add){
 return refreshAccounts().then(function(){return setMe(acc)}).then(function(){
  if(add){toast(acc.name+' eklendi');if(S.panel==='set')renderSettings();renderWho();renderPC();return}
  renderLogin('ok');setTimeout(enter,D(450));
 });
}
function enter(){
 var lg=$('#login'),app=$('#app');renderPC();renderWho();app.hidden=false;
 if(lg.animate&&!RM){
  if(!lg.hidden)lg.animate([{opacity:1},{opacity:0}],{duration:D(380),easing:EASE,fill:'forwards'}).onfinish=function(){lg.hidden=true;lg.getAnimations().forEach(function(a){a.cancel()})};
  [['.rail','translateX(-20px)'],['.slogo','translateY(-10px)'],['#who','translateY(-10px)'],['.soc','translateX(10px)'],['.bb','translateY(10px)'],['#newsBtn','translate(-50%,10px)'],['#pc','translateY(20px)']].forEach(function(p,i){var el=$(p[0]);var end=p[0]==='#newsBtn'?'translate(-50%,0)':'none';el.animate([{opacity:0,transform:p[1]},{opacity:1,transform:end}],{duration:D(640),delay:D(80+i*50),easing:EASE,fill:'backwards'})});
 }else lg.hidden=true;
}
function showLogin(){closePanel(true);$('#app').hidden=true;loginErr='';renderLogin();var lg=$('#login');lg.hidden=false;lg.animate&&lg.animate([{opacity:0},{opacity:1}],{duration:D(300)})}
function logout(uuid){
 uuid=uuid||(ME&&ME.uuid);if(!uuid)return;
 if(S.run.st!=='idle'&&ME&&uuid===ME.uuid){toast('Oyun açıkken aktif hesaptan çıkılamaz');return}
 apiToast(api('auth:logout',uuid)).then(function(r){S.accounts=r.accounts;
  if(!r.active){ME=null;showLogin();return}
  if(!ME||r.active.uuid!==ME.uuid){setMe(r.active);renderWho();renderPC();toast(r.active.name+' hesabına geçildi')}
  if(S.panel==='set')renderSettings();
 }).catch(function(){});
}

/* pencere */
var mEl=$('#modal');
function minimize(){api('win:minimize').catch(function(){})}
function modal(title,text,yes,onYes){mEl.innerHTML='<div class="mc g" role="dialog" aria-modal="true"><h2>'+esc(title)+'</h2><p>'+esc(text)+'</p><div class="mr"><button class="btn" type="button" data-m="no">Vazgeç</button><button class="btn red" type="button" data-m="yes">'+esc(yes)+'</button></div></div>';mEl.hidden=false;mEl._yes=onYes;mEl.firstChild.animate&&mEl.firstChild.animate([{transform:'scale(.95)',opacity:0},{transform:'none',opacity:1}],{duration:D(420),easing:SPRING});$('[data-m="no"]').focus()}
function askClose(){modal('Launcher kapatılsın mı?',S.run.st==='ingame'?'Oyun açık kalır, sadece launcher kapanır.':'İstediğin zaman tekrar açabilirsin.','Kapat',function(){api('win:close').catch(function(){})})}
mEl.addEventListener('click',function(e){var b=e.target.closest('[data-m]');if(e.target===mEl||(b&&b.dataset.m==='no')){mEl.hidden=true;return}if(b){mEl.hidden=true;mEl._yes&&mEl._yes()}});

var tt=null;function toast(m){var t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(function(){t.classList.remove('on')},Math.min(7000,2400+m.length*30))}

/* olaylar */
var win=$('#win');
win.addEventListener('click',function(e){
 var w=e.target.closest('[data-w]');if(w){w.dataset.w==='min'?minimize():askClose();return}
 var r=e.target.closest('[data-r]');if(r){r.dataset.r==='home'?closePanel():openPanel(r.dataset.r);return}
 var st=e.target.closest('[data-st]');if(st){S.setTab=st.dataset.st;renderSettings();if(S.setTab==='java'){refreshMem();refreshJava()}var sc=$('.sc');sc.animate&&!RM&&sc.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:D(380),easing:EASE});return}
 var s=e.target.closest('[data-s]');if(s){if(s.dataset.s==='ayar')openPanel('set');else apiToast(api('open:link',s.dataset.s)).catch(function(){});return}
 var a=e.target.closest('[data-a]');if(!a){if(S.panel&&S.panel!=='set'&&!e.target.closest('.g'))closePanel();return}
 var p=a.dataset.a.split('|');
 switch(p[0]){
  case 'login':doLogin(false);break;
  case 'addacc':doLogin(true);break;
  case 'offline':var nm=$('#offName');api('auth:offline',nm?nm.value:'').then(function(acc){return afterLogin(acc,false)}).catch(function(err){loginErr=err.message;renderLogin()});break;
  case 'switch':apiToast(api('auth:switch',p[1])).then(function(acc){return setMe(acc).then(function(){renderWho();renderPC();renderSettings();toast(acc.name+' hesabına geçildi')})}).catch(function(){});break;
  case 'play':play();break;
  case 'stop':modal('Oyun kapatılsın mı?','Kaydedilmemiş ilerleme kaybolabilir.','Oyunu kapat',function(){api('game:stop').catch(function(){})});break;
  case 'news':var n=S.news[+p[1]];if(n){if(n.url)apiToast(api('open:url',n.url)).catch(function(){});else toast(n.title)}break;
  case 'logout':logout(p[1]);break;
  case 'tog':var k=p[1],v=!S.set[k],patch={};patch[k]=v;S.set[k]=v;a.classList.toggle('on',v);a.setAttribute('aria-pressed',v);
   apiToast(api('settings:set',{set:patch})).then(applySettings).catch(function(){S.set[k]=!v;a.classList.toggle('on',!v);a.setAttribute('aria-pressed',!v)});break;
  case 'bg':apiToast(api('bg:pick')).then(function(d){if(!d)return;setBg(d);S.hasBg=true;if(S.panel==='set')renderSettings();toast('Arka plan güncellendi')}).catch(function(){});break;
  case 'bgreset':apiToast(api('bg:reset')).then(function(){setBg('');S.hasBg=false;renderSettings();toast('Varsayılan arka plana dönüldü')}).catch(function(){});break;
  case 'javapick':apiToast(api('java:pick')).then(function(r){if(!r)return;toast(r.ok?'Java '+r.info.major+' seçildi':'Seçilen Java '+r.info.major+' bu sürüm için uygun değil; otomatik Java kullanılacak');refreshJava()}).catch(function(){});break;
  case 'javareset':apiToast(api('java:reset')).then(function(){toast('Java otomatik seçilecek');refreshJava()}).catch(function(){});break;
  case 'gamedir':apiToast(api('open:gameDir')).catch(function(){});break;
 }
});
function setBg(d){var im=$('#bgimg');if(d){im.src=d;im.hidden=false}else{im.hidden=true;im.removeAttribute('src')}}
win.addEventListener('input',function(e){
 if(e.target.id==='maxr'){S.maxRam=+e.target.value;if(S.minRam>S.maxRam){S.minRam=S.maxRam;$('#minr').value=S.minRam;$('#minv').textContent=S.minRam.toFixed(1)+'G'}$('#maxv').textContent=S.maxRam.toFixed(1)+'G'}
 if(e.target.id==='minr'){S.minRam=+e.target.value;if(S.minRam>S.maxRam){S.maxRam=S.minRam;$('#maxr').value=S.maxRam;$('#maxv').textContent=S.maxRam.toFixed(1)+'G'}$('#minv').textContent=S.minRam.toFixed(1)+'G'}
});
win.addEventListener('change',function(e){
 if(e.target.id==='maxr'||e.target.id==='minr')apiToast(api('settings:set',{maxRam:S.maxRam,minRam:S.minRam})).then(applySettings).catch(function(){});
 if(e.target.id==='jvm'){var v=e.target.value.trim();apiToast(api('settings:set',{jvmArgs:v})).then(function(s){applySettings(s);toast('JVM ayarları kaydedildi')}).catch(function(){e.target.value=S.jvm})}
});
win.addEventListener('keydown',function(e){if(e.key==='Enter'&&e.target.id==='offName'){var b=$('[data-a="offline"]');b&&b.click()}});
document.addEventListener('keydown',function(e){if(e.key!=='Escape')return;if(!mEl.hidden){mEl.hidden=true;return}if(S.panel)closePanel()});

setInterval(function(){if(S.run.st==='ingame'){var p=$('#pt');if(p)p.textContent=elapsed()}},1000);
addEventListener('online',function(){pollServer();loadNews()});
addEventListener('offline',function(){setSrv({st:'offline',noNet:true})});

/* ---------- açılış: sinematik şehir girişi, gerçek güncelleme kontrolüne bağlı ---------- */
var TIPS=['Biliyor muydun? Oyunda F tuşu telefonunu açar.','Telefondaki Servisler uygulamasından polis, ambulans ya da taksi çağırabilirsin.','Banka uygulamasıyla oyunculara anında para gönderebilirsin.','Aracın çekildiyse Garaj uygulamasından çekici ücretini ödeyebilirsin.','Ayarlar › Java’dan ayrılan belleği değiştirebilirsin. 6 GB çoğu bilgisayar için ideal.','Meta-gaming yasak: Discord’da öğrendiğini oyunda kullanma.','Cuma 21:00’deki liman yarışına kayıtlar Discord’da.','Karakterinin adı kalıcıdır, oluştururken iyi düşün.','Liman Hastanesi 7/24 açık; doktor başvuruları Discord’da.','Mesai saatinde çalışan meslekler daha çok kazanır.','Gizli uygulamasındaki mesajlar 24 saat sonra silinir.','Kendi ekran görüntünü Ayarlar › Launcher’dan arka plan yapabilirsin.'];
var spT=[],introAt=0,splashDone=false;
function later(fn,ms){spT.push(setTimeout(fn,D(ms)))}
function inMsg(text){var m=$('#inMsg');m.getAnimations&&m.getAnimations().forEach(function(a){a.cancel()});m.textContent=text;if(!RM&&m.animate)m.animate([{opacity:0},{opacity:1}],{duration:220})}
function setBar(p){$('#inBar').style.transform='scaleX('+p+')'}
function runSplash(){
 var I=$('#intro');
 $('#inTip').textContent=TIPS[Math.floor(Math.random()*TIPS.length)];inMsg('');setBar(0);
 introAt=performance.now();
 if(RM){later(function(){N.onUpdater(onUpdate);api('updater:check').catch(function(){onUpdate({type:'none'})})},10);return}
 win.animate([{opacity:0,transform:'scale(.96)'},{opacity:1,transform:'none'}],{duration:420,easing:EASE});
 Scene.introStart();
 /* başlık: film jeneriği gibi satır satır maskeden yükselir */
 var lines=[].slice.call(I.querySelectorAll('.in-l > *'));
 lines.forEach(function(el,i){el.animate([{transform:'translateY(110%)'},{transform:'translateY(0)'}],{duration:900,delay:1700+i*140,easing:'cubic-bezier(.2,.8,.2,1)',fill:'both'})});
 I.querySelector('.in-rule').animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:900,delay:1950,easing:'cubic-bezier(.65,0,.35,1)',fill:'both'});
 I.querySelectorAll('.ltb-b > *').forEach(function(el){el.animate([{opacity:0},{opacity:1}],{duration:500,delay:900,fill:'both'})});
 later(function(){inMsg('Güncellemeler kontrol ediliyor…');setBar(.08);N.onUpdater(onUpdate);api('updater:check').catch(function(){onUpdate({type:'none',reason:'error'})})},1000);
}
var upState='checking';
function onUpdate(u){
 if(splashDone)return;
 var since=performance.now()-introAt;
 if(u.type==='available'){upState='dl';inMsg('Güncelleme indiriliyor · %0');setBar(.08)}
 else if(u.type==='progress'){if(upState!=='dl'){upState='dl';inMsg('Güncelleme indiriliyor · %0')}var pct=Math.max(8,Math.min(100,u.percent||0));setBar(pct/100);$('#inMsg').textContent='Güncelleme indiriliyor · %'+Math.floor(pct)}
 else if(u.type==='downloaded'){upState='inst';setBar(1);inMsg('Kuruluyor…');later(function(){inMsg('Güncellendi · v'+u.version)},600)}
 else if(u.type==='none'){
  if(upState==='done')return;upState='done';
  var wait=Math.max(0,2300-since);/* en az 2,5 sn; güncelleme uzun sürerse onu bekler */
  var msg=u.reason==='error'||u.reason==='timeout'?'Güncelleme kontrol edilemedi':'Güncel · v'+(u.version||S.init.version);
  later(function(){setBar(1);inMsg(msg)},wait);
  later(function(){inMsg('Başlatılıyor…')},wait+700);
  later(closeSplash,wait+1600);
 }
}
function closeSplash(){
 if(splashDone)return;splashDone=true;
 var I=$('#intro');
 /* küçük pencere büyüyüp launcher olur */
 if(!RM)I.animate([{opacity:1},{opacity:0}],{duration:260,easing:'ease-in',fill:'forwards'});
 api('win:grow').catch(function(){});
 later(function(){
  win.classList.remove('intro-on');I.hidden=true;Scene.introEnd();I.getAnimations().forEach(function(a){a.cancel()});
  var tb=win.querySelector('.tb'),lg=$('#login');
  tb.animate&&!RM&&tb.animate([{opacity:0,transform:'translateY(-10px)'},{opacity:1,transform:'none'}],{duration:500,easing:EASE});
  if(!lg.hidden){var card=lg.firstElementChild;card&&card.animate&&!RM&&card.animate([{opacity:0,transform:'translateY(16px) scale(.98)'},{opacity:1,transform:'none'}],{duration:600,easing:EASE})}
  else if(!$('#app').hidden)enter();
  pollServer();setInterval(pollServer,30000);
 },RM?1:640);
}

/* ---------- başlangıç ---------- */
api('app:init').then(function(init){
 S.init=init;applySettings(init.settings);S.sys.totalGB=init.system.totalGB;S.sys.maxRam=init.system.maxRam;S.accounts=init.accounts;
 if(init.config.serverName)$('.in-name').textContent=init.config.serverName;
 if(init.configErrors&&init.configErrors.length)setTimeout(function(){toast('config.json hatalı: '+init.configErrors[0])},5000);
 if(init.settings.hasBg)api('bg:get').then(setBg).catch(function(){});
 loadNews();loadFriends();
 if(init.active){setMe(init.active);$('#app').hidden=false;$('#login').hidden=true;renderPC();renderWho()}
 else{renderLogin();$('#login').hidden=false}
 runSplash();
}).catch(function(e){
 S.init={config:{serverName:"Abby's Nexus",minecraftVersion:'',serverHost:''},version:'',system:{javaMajor:21},canOffline:false,gameDir:''};
 renderLogin();$('#login').hidden=false;runSplash();setTimeout(function(){toast(e.message)},4500);
});
})();
