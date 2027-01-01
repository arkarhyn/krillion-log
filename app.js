import{parse}from'./parse.js';
import{merge,sync,checkToken}from'./store.js';
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const TIER={10:'Plankton',15:'Too clever',30:'Schooler',60:'Rare',85:'Deep cut',100:'One in a krillion'};
const n=x=>Number(x).toLocaleString('en-US'),num=s=>+String(s).replace(/[^\d]/g,'');
// Dive 165 was 27 Dec 2026, one dive a day.
const day=d=>new Date(2026,11,27+(d-165)).toLocaleDateString('en-US',{month:'short',day:'numeric'});
const band=t=>t>=450?'One in a krillion':t>350?'Deep cut':t>250?'Rare':t>150?'Schooler':'Plankton';
const KEY='krillion.dives',TOK='krillion.token';
const read=(k,d)=>{try{return localStorage.getItem(k)??d}catch{return d}};
let all={},dives=[],sel=null,back=null,editing=null,token=read(TOK,''),running=false,again=false;
const reread=()=>{try{all=merge({},JSON.parse(read(KEY,'{}')))}catch{}};reread();
// Your own PC as a second home for the dives (sync.js). The newest edit of a dive wins, deletions included, as in store.js.
const progress=ProgressSync.start({app:'krillion',version:1,keys:{[KEY]:ProgressSync.shapes.map({strict:true,known:['dive','total','better','rounds','game','updated','deleted'],gone:d=>!!d.deleted,ok:(d,id)=>!!merge({},{[id]:d})[id],
  time:d=>{const u=d.updated||'';return(Date.parse(u.slice(0,24))||0)+Math.max(0,u.length-24)/1000}})},changed(){reread();adopt({});draw()},painted(){setTimeout(()=>{if(!token)push()})}});
const say=t=>$('msg').textContent=t,byId=d=>dives.find(x=>x.dive===d);
function draw(){
  const d=byId(sel)||dives[0];$('edit').hidden=!d;$('floor').hidden=!d;
  if(!d){$('total').textContent='0 m';$('line').textContent='No dives logged yet. Paste your first one below.';$('rounds').innerHTML='';$('game').textContent=''}
  else{
    $('total').innerHTML=`${esc(d.total)} <small>of 700</small>`;
    $('line').textContent=`Dive ${d.dive}, ${day(d.dive)}. ${band(d.total)}${d.better!=null?`, better than ${d.better}% of players`:''}.`;
    const g=dives.find(x=>x.game)?.game;$('game').textContent=g?`Krillion's logbook: ${g.played} played, average ${g.avg}, best ${g.best}.`:'';
    const low=Math.min(...d.rounds.map(r=>r.pts));
    $('rounds').innerHTML=d.rounds.map(r=>`<li style="min-height:${40+r.pts*.7}px"${r.pts===low?' class="low"':''}><div><span>${esc(r.q)}</span><b>${esc(r.a||'No answer')}</b>${r.others!=null?`<span>${n(r.others)} others said this</span>`:''}</div><div class="pts"><b>${esc(r.pts)}</b><span>${esc(TIER[r.pts]||(r.pts?'':'Miss'))}</span></div></li>`).join('');
    $('depth').textContent=`You reached ${n(d.total*10)} m of 7,000 m.`;
  }
  $('dives').innerHTML=dives.map(x=>`<button class="dive" data-d="${+x.dive}" aria-current="${x===d}"><span>${esc(day(x.dive))}</span><i style="width:${x.total/7}%"></i><strong>${esc(x.total)}</strong></button>`).join('')||'<p class="soft">Each dive gets a bar here.</p>';
  words();
}
function words(){
  const f=$('find').value.trim().toLowerCase(),s=$('sort').value;
  const w=dives.flatMap(d=>d.rounds.map(r=>({...r,dive:d.dive}))).filter(r=>r.a&&(r.a+' '+r.q).toLowerCase().includes(f));
  if(s!=='new')w.sort((a,b)=>(s==='top'?b.pts-a.pts:a.pts-b.pts)||(a.others??0)-(b.others??0));
  $('words').innerHTML=w.slice(0,200).map(r=>`<div class="word"><div><b>${esc(r.a)}</b><span>${esc(r.q)} (${esc(day(r.dive))})</span></div><strong>${esc(r.pts)}</strong></div>`).join('')||`<p class="soft">${f?'No word matches.':'Your words collect here.'}</p>`;
}
function adopt(next){all=merge(all,next);dives=Object.values(all).filter(d=>!d.deleted).sort((a,b)=>b.dive-a.dive);
  try{localStorage.setItem(KEY,JSON.stringify(all));return true}catch{return false}}
const state=t=>$('state').textContent=t;
async function push(){
  $('off').hidden=!token;
  if(!token)return state(progress.connected?'GitHub copy is off.':'Saved on this device only. Connect GitHub to sync.');
  if(running){again=true;return}running=true;state('Syncing with GitHub');
  try{do{again=false;adopt(await sync(token,all))}while(again);draw();state('Synced with GitHub.')}
  catch(e){state(`Not synced: ${e.message} Your dives are safe on this device.`)}finally{running=false}
}
function put(d){const prev=all[d.dive]?.updated||'',now=new Date().toISOString();
  const ok=adopt({[d.dive]:{...d,updated:now>prev?now:prev+'0'}});draw();push();return ok}
function save(d,old,note){
  back={id:d.dive,old};$('undo').hidden=false;sel=d.dive;const ok=put(d);
  say(ok?note:'This browser is blocking storage, so the dive will be lost when you close the page.');return ok}
function take(){const t=$('paste').value;if(t.trim().length<20)return;const d=parse(t);if(d.err)return say(d.err);
  const old=byId(d.dive)||null;if(save(d,old,`${old?'Updated':'Saved'} dive ${d.dive}: ${d.total} points.`))$('paste').value=''}
let timer;$('paste').addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(take,250)});
$('undo').onclick=()=>{if(!back)return;const{id,old}=back;back=null;$('undo').hidden=true;put(old||{dive:id,deleted:true});say('Undone.')};
$('dives').onclick=e=>{const b=e.target.closest('[data-d]');if(b){sel=+b.dataset.d;draw();$('total').scrollIntoView({block:'center'})}};
$('find').oninput=words;$('sort').onchange=words;
$('frows').innerHTML=[...Array(7)].map((_,i)=>`<div class="r"><input class="q" id="q${i}" aria-label="Prompt ${i+1}" placeholder="Prompt ${i+1}"><input id="a${i}" aria-label="Word ${i+1}" placeholder="Word ${i+1}"><select id="p${i}" aria-label="Points ${i+1}">${[0,10,15,30,60,85,100].map(p=>`<option>${p}</option>`).join('')}</select></div>`).join('');
function open(d){editing=d;$('form').hidden=false;$('del').hidden=!d;$('fdive').value=d?.dive??'';for(let i=0;i<7;i++){const r=d?.rounds[i];$('q'+i).value=r?.q??'';$('a'+i).value=r?.a??'';$('p'+i).value=String(r?.pts??0)}$('fdive').focus()}
const shut=()=>{$('form').hidden=true;editing=null};
$('add').onclick=()=>open(null);$('edit').onclick=()=>open(byId(sel)||dives[0]);$('cancel').onclick=shut;
$('form').onsubmit=e=>{e.preventDefault();const id=num($('fdive').value);if(!id)return say('Add the dive number first.');
  const old=byId(id)||null,base=editing?.dive===id?editing:null;if(old&&!base)return say(`Dive ${id} is already logged. Open it and use Edit.`);
  const rounds=[...Array(7)].map((_,i)=>{const a=$('a'+i).value.trim(),p=base?.rounds[i];return{q:$('q'+i).value.trim(),a,pts:+$('p'+i).value,others:p&&p.a===a?p.others??null:null}});
  if(save({dive:id,total:rounds.reduce((t,r)=>t+r.pts,0),better:base?.better??null,rounds,game:base?.game??null},old,`Saved dive ${id}.`))shut()};
$('del').onclick=()=>{const d=editing;if(!d)return;back={id:d.dive,old:d};$('undo').hidden=false;sel=null;shut();put({dive:d.dive,deleted:true});say(`Deleted dive ${d.dive}.`)};
$('connect').onclick=async()=>{const t=$('token').value.trim();if(!t)return state('Paste the token first.');state('Checking the token');
  try{await checkToken(t)}catch(e){return state(e.message)}
  token=t;$('token').value='';try{localStorage.setItem(TOK,t)}catch{}$('sync').open=false;push()};
$('off').onclick=()=>{token='';try{localStorage.removeItem(TOK)}catch{}push()};
adopt({});draw();progress.connectControl($('pcsync'));
try{const r=await fetch('data/dives.json',{cache:'no-store'});if(!r.ok)throw 0;adopt(await r.json());draw()}catch{say('The logged dives could not be loaded. Reload to try again.')}
push();
// Back on the page after playing: pick up what another device saved.
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&token)push()});
