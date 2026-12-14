import {prepare,rank} from './score.mjs'
import {icon as I,avatar,graph} from './art.js'
import {strings} from './text.js'
import {load,save,watch,alerts,post,poll,running,addWatch,removeWatch,scan,pause} from './live.js'
const $=s=>document.querySelector(s)
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
let ru=load('ru',navigator.language.startsWith('ru')),tab='radar',data,base,sample,rows,sel,focus=0,threshold=10,minutes=120,only=false,strong=false,query='',page=0,sort='hits',direction=-1,controller,checking='',progress='',notified=load('read',0)
const t=k=>strings[k]?.[+ru]||k,fmt=(n,d=0)=>n.toLocaleString(ru?'ru-RU':'en-US',{maximumFractionDigits:d})
const money=n=>'$'+fmt(n,n>999?0:2),pct=n=>Math.abs(n)<.05?'0%':(n>0?'+':'')+fmt(n,1)+'%',short=id=>id.slice(0,5)+'…'+id.slice(-5)
const when=(ts,date=false)=>new Intl.DateTimeFormat(ru?'ru-RU':'en-GB',{timeZone:'Europe/Berlin',...(date?{day:'2-digit',month:'short'}:{}),hour:'2-digit',minute:'2-digit',hour12:false}).format(ts*1000)
const external=(href,label)=>`<a href="${href}" rel="noopener noreferrer" target="_blank">${label} ${I('ext',14)}</a>`
const address=id=>`<div class="addr"><span class="mono" title="${id}">${short(id)}</span><button class="plain" data-copy="${id}" title="${t('copy')}">${I('copy',15)}</button><a title="${t('open')}" href="https://solscan.io/account/${id}" target="_blank" rel="noopener noreferrer">${I('ext',15)}</a></div>`
const star=(id,small=false)=>`<button class="${small?'plain star':'btn follow'} ${watch[id]?'on':''}" data-star="${id}" title="${t(watch[id]?'unfollow':'follow')}">${I('star',small?17:16,!!watch[id])}${small?'':t(watch[id]?'unfollow':'follow')}</button>`
const shell=(name,sub,action)=>`<section class="hero"><div><h1>${name}</h1><p>${sub}</p></div><div class="actions">${action}</div></section>`
let toastTimer
function toast(msg){
 const el=$('#toast');el.textContent=msg;el.classList.add('visible')
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('visible'),3800)
}
function recalc(){
 sample=prepare(data,minutes)
 rows=rank(sample,threshold)
}
function renderHeader(){
 document.documentElement.lang=ru?'ru':'en'
 const count=Object.keys(watch).length,unread=alerts.filter(a=>a.time>notified).length
 $('#header').innerHTML=`<button class="brand" data-tab="radar"><img width="34" src="/logo.svg" alt="">Firstwake</button>
 <nav>${[['radar','radar',0],['saved','star',count],['alerts','bell',unread]].map(([tabId,icon,n])=>`<button data-tab="${tabId}" class="${tab===tabId?'active':''}">${I(icon,18)}${t(tabId)}${n?`<b>${n}</b>`:''}</button>`).join('')}</nav>
 <div class="tools"><span class="network"><i></i>Solana</span><button class="plain method" data-do="guide" title="${t('guide')}">${I('info',17)}<span>${t('guide')}</span></button><button class="plain lang" data-do="lang" title="English / Русский">${I('globe',16)}${ru?'EN':'RU'}</button></div>`
 $('#footer').innerHTML=`<span>${I('shield',16)} ${t('note')}</span><span>${t('powered')} ${external('https://www.coingecko.com/en/api','CoinGecko')} · ${external('https://www.geckoterminal.com/solana/pools','GeckoTerminal')}</span>`
}
function show(){
 renderHeader()
 if(tab!=='radar')return showWatch()
 const stats=[sample.wallets,sample.tokens,rows.filter(w=>w.hits).length,rows.filter(w=>w.hits>1).length]
 const controls=`${data!==base?`<button class="plain" data-do="restore" title="${t('restore')}">${I('clock')}</button>`:''}
 <button class="btn primary" data-do="refresh">${I(controller?'x':'refresh',17)}${t(controller?'cancel':'refresh')}</button>`
 $('#app').innerHTML=shell(t('headline'),`${I('clock',15)} ${t('window')} · ${when(data.asof,true)} (${t('ago')}) <span class="sep">/</span> ${t('scope')}`,controls)+
 `<div id="progress" role="status">${esc(progress)}</div><section class="metrics">${stats.map((v,i)=>`<div class="metric m${i}"><span class="badge">${I(['wallet','token','rise','repeat'][i],21)}</span><div><span>${t('stats')[i]}</span><b>${fmt(v)}</b></div></div>`).join('')}</section>
 <div class="layout"><section class="panel board">
 <div class="bar"><h2>${t('board')}</h2><div class="ops"><button class="plain proofToggle ${strong?'green':''}" data-do="strong" aria-pressed="${strong}" title="${t('strong')}">${I('shield',16)} <span>${t('strong')}</span></button><button class="plain" data-do="csv" title="${t('csv')}">${I('csv',18)}</button><button class="plain" data-do="guide" title="${t('guide')}">${I('info')}</button></div></div>
 <div class="filters">${select('threshold',t('motion'),[10,15,20,30,50],threshold,n=>'+'+n+'%')}${select('minutes',t('horizon'),[30,60,120],minutes,n=>n===30?'30 '+t('mins'):n/60+' '+t('hours'))}
 <button data-do="only" class="chip ${only?'selected':''}" aria-pressed="${only}">${I('repeat',15)}${t('rep')}</button></div>
 <label class="search">${I('search',17)}<input id="q" value="${esc(query)}" placeholder="${t('search')}" type="search" autocomplete="off"></label>
 <div id="list"></div></section><aside class="panel" id="detail"></aside></div>`
 draw()
}
function select(name,title,values,current,label){
 return `<label class="chip"><span>${title}</span> <strong>${label(current)}</strong>${I('down',15)}<select id="${name}" aria-label="${title}">${values.map(n=>`<option value="${n}" ${current===n?'selected':''}>${label(n)}</option>`).join('')}</select></label>`
}
function filtered(){
 const q=query.toLowerCase().trim()
 return rows.filter(w=>(q||w.hits>0)&&(!only||w.hits>=2)&&(!strong||w.verified>=2)&&(!q||w.id.toLowerCase().includes(q)||w.events.some(e=>e.pool.symbol.toLowerCase().includes(q)||e.pool.mint.toLowerCase().includes(q)))).sort((a,b)=>direction*(a[sort]-b[sort]))
}
const limit=9
function draw(){
 const list=filtered(),pages=Math.ceil(list.length/limit)
 if(page>=pages)page=0
 const visible=list.slice(page*limit,(page+1)*limit)
 if(!visible.some(w=>w.id===sel)){sel=visible[0]?.id;focus=0}
 const th=id=>`<button class="${id===sort?'sorted':''}" data-sort="${id}">${t(id)}${id===sort?I('sort',13):''}</button>`
 $('#list').innerHTML=`<div class="tr th"><span>#</span><span>${t('wallet')}</span>${th('hits')}${th('rate')}${th('best')}<span></span></div>`+
 visible.map((w,i)=>`<div class="tr row ${w.id===sel?'chosen':''}" data-id="${w.id}">
 <span class="num">${page*limit+i+1}</span><button class="name" title="${w.id}" data-pick="${w.id}">${avatar(w.id,29)}<span class="mono">${short(w.id)}</span>${w.verified>=2?'<span class="verified" title="'+t('proof')+' × '+w.verified+'">'+I('shield',14)+'</span>':''}</button>
 <div class="fraction"><b>${w.hits}</b><span> / ${w.events.length}</span></div>
 <div class="rate">${fmt(w.rate*100)}%<i><b style="width:${100*w.rate}%"></b></i></div><strong class="${w.best>=0?'green':'red'}">${pct(w.best)}</strong>${star(w.id,true)}</div>`).join('')+
 (list.length?`<div class="pager"><span>${page*limit+1}–${page*limit+visible.length} / ${fmt(list.length)}</span><div><button class="plain" data-do="prev" title="${t('prev')}" ${page===0?'disabled':''}>${I('left')}</button>${page+1} / ${pages}<button class="plain" data-do="next" title="${t('next')}" ${page===pages-1?'disabled':''}>${I('right')}</button></div></div>`:`<div class="empty">${t('zero')}<button class="btn" data-do="reset">${t('reset')}</button></div>`)
 detail(visible.find(w=>w.id===sel))
}
function detail(w){
 const side=$('#detail')
 if(!w){side.innerHTML=`<div class="empty">${I('radar',42)}${t('inspect')}</div>`;return}
 if(!w.events[focus])focus=0
 const e=w.events[focus],p=e.pool,pass=!!e.signal
 side.innerHTML=`<div class="bar identity"><div>${avatar(w.id,38)}${address(w.id)}</div>${star(w.id)}</div>
 <div class="analysis">
 <div class="tokenTitle"><div><h2>${esc(p.symbol)}</h2><small>${esc(p.dex)} · ${when(e.ts,true)}</small></div>
 <div class="move"><b class="${e.held>=0?'green':'red'}">${pct(e.held)}</b><small>${t('held')}</small></div></div>
 <div class="legend"><span><i class="line ${pass?'':'blue'}"></i>${t('relative')}</span><span><i class="dashed"></i>${t('threshold')} +${threshold}%</span></div>
 <div id="plot">${graph(e,minutes,threshold,pct,ru?'м':'m')}<div id="tip"></div></div>
 <div class="facts">${[[t('amount'),money(e.usd)],[t('end'),pct(e.last)],[t('dip'),pct(e.low)],[t('pool'),money(p.tvl)]].map(([k,v],i)=>`<div><small>${k}</small><b class="${i===2?'red':i===1&&e.last>0?'green':''}">${v}</b></div>`).join('')}</div>
 <div class="links">${e.proof?`<span class="verified" title="Slot ${e.proof.slot} · +${fmt(e.proof.amount,8)}">${I('shield',15)} ${t('proof')}</span>`:`<button class="plain" data-do="verify" ${checking?'disabled':''}>${I('shield',15)} ${t(checking?'busy':'check')}</button>`}
 ${external('https://solscan.io/tx/'+e.sig,t('link'))} ${external('https://www.geckoterminal.com/solana/pools/'+p.id,t('venue'))}</div>
 </div>
 <div class="history"><h3>${t('more')} <em>${w.events.length}</em></h3>
 <div class="eventList">${w.events.map((item,i)=>`<button data-event="${i}" class="entry ${focus===i?'current':''}"><span class="coin" style="--h:${item.pool.mint.charCodeAt(3)*24}">${esc(item.pool.symbol[0]?.toUpperCase()||'·')}</span>
 <b>${esc(item.pool.symbol)}</b><small>${money(item.usd)}</small><span class="pill ${item.signal?'pass':''}">${t(item.signal?'pass':'miss')}</span>
 <strong class="${item.held>0?'green':'red'}">${pct(item.held)}</strong>${I('right',14)}</button>`).join('')}</div>
 ${w.hits===1?`<p class="hint">${t('single')}</p>`:''}</div>`
 const tip=$('#tip')
 $('#plot').onpointermove=event=>{
   const point=event.target.closest('.point')
   if(!point){tip.style.display='none';return}
   const item=e.points[+point.dataset.i]
   tip.hidden=false;tip.style.display='block';tip.style.left=Math.max(2,Math.min(69,(item.time-e.ts)/(minutes*60)*85))+'%'
   tip.hidden=false;tip.textContent=when(item.time)+' · '+pct(item.relative)
 }
 $('#plot').onpointerleave=()=>tip.style.display='none'
}

function showWatch(){
 const ids=Object.keys(watch),enabled=globalThis.Notification?.permission==='granted'&&load('notify',false)
 const notify=`<button class="btn ${enabled?'':'primary'}" data-do="notify">${I('bell')}${t(enabled?'enabled':'enable')}</button>`
 const empty=`<div class="empty">${I('star',32)}<h2>${t('noWatch')}</h2><p>${t('savedEmpty')}</p><button class="btn" data-tab="radar">${t('start')}</button></div>`
 let html=shell(t(tab),t('every'),notify)
 if(tab==='saved'){
   html+=`<section class="panel watches"><div class="bar"><span>${ids.length} / 5</span>
   <form id="new"><input type="text" name="owner" placeholder="${t('address')}" maxlength="44" required autocomplete="off"><button class="btn" type="submit">${I('plus',15)}${t('add')}</button></form></div>
   <div id="monitors">${!ids.length?empty:monitorHTML()}</div></section><p class="below">${t('savedInfo')}</p>`
 }else{
   html+=`<section class="panel watches"><div class="bar"><h2>${t('newBuy')}</h2>${ids.length?`<span class="live"><i></i>${t('active')}</span>`:''}</div>`
   const token=m=>esc(data.pools.find(p=>p.mint===m)?.symbol||({'So11111111111111111111111111111111111111112':'SOL','EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v':'USDC','Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB':'USDT'})[m]||short(m))
   html+=alerts.length?alerts.map(a=>`<div class="item"><div class="who">${avatar(a.owner,32)}<div>${address(a.owner)}<small>${when(a.time,true)} · ${t('ago')}</small></div></div>
   <div><small>${t('got')}</small><strong class="green">+${fmt(a.buy.amount,7)} ${external('https://solscan.io/token/'+a.buy.mint,token(a.buy.mint))}</strong></div>
   <div><small>${t('paid')}</small>${fmt(a.spend.amount,7)} ${token(a.spend.mint)}</div>
   ${external('https://solscan.io/tx/'+a.sig,t('link'))}</div>`).join(''):`<div class="empty">${I('bell',32)}<h2>${t('noEvents')}</h2><p>${t('alertSub')}</p><button class="btn" data-tab="saved">${t('saved')}</button></div>`
   html+='</section>'
 }
 $('#app').innerHTML=html+`<p class="below">${t('info')}</p>`
}
function monitorHTML(){
 return Object.keys(watch).map(id=>{
  const w=watch[id],recent=alerts.find(a=>a.owner===id&&a.time>w.start)
  return `<div class="item"><div class="who">${avatar(id,36)}${address(id)}</div><span class="${w.error?'red':''}">${running(id)?t('busy'):w.error?t(w.error):w.last?t('last')+' '+when(w.last/1000):t('wait')}${w.gap?`<small>${t('partial')}</small>`:''}</span>
  ${recent?`<button class="plain green" data-tab="alerts">${t('newBuy')} ${when(recent.time)}</button>`:`<small>${t('quiet')}</small>`}
  <div class="ops"><button class="btn" data-poll="${id}" ${running(id)?'disabled':''}>${I('refresh',15)}${t('manual')}</button>${star(id,true)}</div></div>`
 }).join('')
}
function state(){
 if(tab==='saved'&&$('#monitors')&&Object.keys(watch).length)$('#monitors').innerHTML=monitorHTML()
}
function swap(a){
 const info=short(a.owner)+' → '+(data.pools.find(p=>p.mint===a.buy.mint)?.symbol||short(a.buy.mint))
 if(tab==='alerts'){notified=Math.max(a.time,notified);save('read',notified);showWatch()}
 renderHeader();toast(t('newBuy')+' · '+info)
 if(globalThis.Notification?.permission==='granted'&&load('notify',false)){
   try{new Notification('Firstwake · '+t('newBuy'),{body:info,tag:a.sig})}catch{}
 }
}
function toggle(id){
 if(watch[id]){removeWatch(id);toast(t('removed'))}
 else{
  if(Object.keys(watch).length>=5)return toast(t('watchLimit'))
  addWatch(id);toast(t('added'));poll(id,swap,state)
 }
 show()
}
async function requestCheck(){
 const e=rows.find(w=>w.id===sel)?.events[focus],dataset=data
 if(!e||checking)return
 checking=e.sig;draw()
 try{
   const {tx}=await post('verify',{owner:e.wallet,sig:e.sig})
   const amount=tx?.changes.find(i=>i.mint===e.pool.mint)?.amount||0
   dataset.proofs[e.key]={slot:tx?.slot||null,amount,swap:!!tx?.swap}
   save('proofs',dataset.proofs)
   if(data===dataset){toast(t(amount>0?'proof':'routed'));recalc()}
 }catch(e){toast(t(e.message==='429'?'rateLimit':'bad'))}
 finally{checking='';if(tab==='radar')show()}
}
async function refresh(){
 if(controller){controller.abort();controller=null;progress='';show();return}
 const task=controller=new AbortController()
 progress=t('progress')+'…';show()
 try{
   const updated=await scan(task.signal,(n,total,name)=>{
     progress=t('progress')+' · '+n+' / '+total+' · '+name
     if($('#progress'))$('#progress').textContent=progress
   })
   if(controller!==task)return
   updated.proofs={...data.proofs}
   const candidates=rank(prepare(updated,minutes),threshold).filter(w=>w.hits>=2).flatMap(w=>w.events.filter(e=>e.signal&&!e.proof)).slice(0,12)
   for(const [idx,e] of candidates.entries()){
     task.signal.throwIfAborted()
     progress=t('reviewing')+' · '+(idx+1)+' / '+candidates.length
     if($('#progress'))$('#progress').textContent=progress
     try{
       const {tx}=await post('verify',{owner:e.wallet,sig:e.sig},task.signal)
       const amount=tx?.changes.find(i=>i.mint===e.pool.mint)?.amount||0
       updated.proofs[e.key]={slot:tx?.slot||null,amount,swap:!!tx?.swap}
     }catch(error){task.signal.throwIfAborted();if(error.message==='429')break}
     await pause(1400)
   }
   if(controller!==task)return
   data=updated;save('window',data);strong=false;only=false
   sel=null;page=0;query='';recalc();toast(t('done')+' · '+t('failedPools')+' '+updated.missed)
 }catch{if(!task.signal.aborted)toast(t('giveup'))}
 finally{if(controller===task){controller=null;progress='';show()}}
}
function guide(){
 const d=$('#dialog')
 d.innerHTML=`<div class="bar"><h2>${t('details')}</h2><button class="plain" data-do="close" aria-label="Close">${I('x',20)}</button></div>
 <div class="prose"><strong>${fmt(sample.buys)} ${t('coverage')} · ${fmt(sample.unrated)} ${t('skipped')} · ${sample.excluded} ${t('excluded')}</strong>
 ${['p1','p2','p3','p4','p5'].map(k=>'<p>'+t(k)+'</p>').join('')}
 <p>${external('https://docs.coingecko.com/reference/coins-id-market-chart','CoinGecko')} · ${external('https://docs.coingecko.com/reference/pool-trades-contract-address','Trades')} · ${external('https://solana.com/docs/rpc/http/gettransaction','Solana RPC')}</p></div>`
 d.showModal()
}
function csv(){
 const report=[['wallet','mint','entry_utc','usd','minutes','threshold_pct','held_vs_sol_pct','worst_close_pct','hit','receipt_checked','signature']]
 for(const w of filtered())for(const e of w.events)report.push([w.id,e.pool.mint,new Date(e.ts*1000).toISOString(),e.usd,minutes,threshold,e.held,e.low,!!e.signal,!!e.proof,e.sig])
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([report.map(row=>row.join(',')).join('\r\n')],{type:'text/csv'}))
 a.download='firstwake-'+data.asof+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
document.addEventListener('submit',async e=>{
 if(e.target.id!=='new')return
 e.preventDefault()
 const id=e.target.owner.value.trim()
 if(!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(id))return toast(t('invalid'))
 if(watch[id])return toast(t('dupe'))
 if(Object.keys(watch).length>=5)return toast(t('watchLimit'))
 e.target.querySelector('button').disabled=true
 try{
  await post('activity',{owner:id})
  if(!watch[id])toggle(id)
 }catch(e){toast(t(e.message==='400'?'invalid':e.message==='429'?'rateLimit':'bad'))}
 finally{e.target.querySelector('button').disabled=false}
})
document.addEventListener('input',e=>{if(e.target.id==='q'){query=e.target.value;page=0;draw()}})
document.addEventListener('change',e=>{
 if(e.target.id==='minutes')minutes=+e.target.value
 else if(e.target.id==='threshold')threshold=+e.target.value
 else return
 sel=null;page=0;recalc();show()
})
document.addEventListener('click',async e=>{
 const el=e.target.closest('button,.row')
 if(!el||el.disabled)return
 const d=el.dataset,a=d.do
 if(d.tab){
   tab=d.tab
   if(tab==='alerts'){notified=Math.max(notified,...alerts.map(a=>a.time));save('read',notified)}
   show();return
 }
 if(d.star)return toggle(d.star)
 if(d.copy){try{await navigator.clipboard.writeText(d.copy);toast(t('copied'))}catch{toast(d.copy)}return}
 if(d.poll)return poll(d.poll,swap,state)
 if(d.pick||d.id){
   sel=d.pick||d.id;focus=0;draw()
   if(window.innerWidth<=930)$('#detail').scrollIntoView({behavior:'smooth',block:'start'})
   return
 }
 if(d.event!=null){focus=+d.event;draw();return}
 if(d.sort){direction=sort===d.sort?-direction:-1;sort=d.sort;page=0;sel=null;draw();return}
 if(a==='refresh')return refresh()
 if(a==='guide')return guide()
 if(a==='close')return $('#dialog').close()
 if(a==='csv')return csv()
 if(a==='verify')return requestCheck()
 if(a==='lang'){ru=!ru;save('ru',ru)}
 else if(a==='restore'){data=base;save('window',null);page=0;sel=null;recalc()}
 else if(a==='strong'){strong=!strong;page=0;sel=null}
 else if(a==='only'){only=!only;page=0;sel=null}
 else if(a==='reset'){only=false;strong=false;query='';threshold=10;minutes=120;page=0;sel=null;recalc()}
 else if(a==='next'){page++;draw();return}
 else if(a==='prev'){page--;draw();return}
 else if(a==='notify'){
   if(!globalThis.Notification)return toast(t('blocked'))
   if(load('notify',false)&&Notification.permission==='granted')save('notify',false)
   else if(await Notification.requestPermission()==='granted')save('notify',true)
   else return toast(t('blocked'))
 }else return
 show()
})
async function cycle(){
 const ids=Object.keys(watch)
 for(const id of ids){poll(id,swap,state);if(ids.length>1)await pause(1500)}
}
try{
 base=await (await fetch('/window.json')).json()
 data=load('window',null)||base
 data.proofs={...base.proofs,...data.proofs,...load('proofs',{})}
 recalc();show();cycle();setInterval(cycle,45000)
}catch(err){console.error(err);$('#app').textContent=t('unavailable')}

