export const load=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('wake.'+key))??fallback}catch{return fallback}}
export const save=(key,value)=>{try{localStorage.setItem('wake.'+key,JSON.stringify(value));return true}catch{return false}}
export async function post(name,data={},signal){
  const res=await fetch('/api/'+name,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal})
  if(!res.ok)throw Error(String(res.status))
  return res.json()
}
export const pause=ms=>new Promise(r=>setTimeout(r,ms))
export const watch=load('watch',{}),alerts=load('alerts',[])
const visiting=new Set()
export function removeWatch(id){
  delete watch[id];save('watch',watch)
}
export function addWatch(id){
  watch[id]={start:Math.floor(Date.now()/1000),seen:[],last:0}
  save('watch',watch)
}
export const running=id=>visiting.has(id)
export async function poll(id,onSwap,onState,request=post){
  const w=watch[id]
  if(!w||visiting.has(id))return
  visiting.add(id)
  onState()
  try{
    const {list}=await request('activity',{owner:id})
    if(w!==watch[id])return
    const fresh=list.filter(t=>t.ts>w.start&&!w.seen.includes(t.sig))
    if(fresh.length>4)w.gap=true
    for(const entry of fresh.slice(0,4).reverse()){
      const {tx}=await request('verify',{owner:id,sig:entry.sig})
      if(w!==watch[id])return
      w.seen=[entry.sig,...w.seen].slice(0,40)
      if(tx?.swap&&tx.time>w.start&&!alerts.some(a=>a.owner===id&&a.sig===tx.sig)){
        alerts.unshift(tx)
        alerts.splice(100)
        save('alerts',alerts)
        onSwap(tx)
      }
      if(fresh.length>1)await pause(1200)
    }
    w.last=Date.now();w.error=''
  }catch(e){w.error=e.message==='429'?'rateLimit':'bad'}
  finally{visiting.delete(id);save('watch',watch);onState()}
}
async function request(name,data,signal){
  try{return await post(name,data,signal)}
  catch(e){
    if(signal.aborted||e.message!=='429')throw e
    for(let i=0;i<62;i++){signal.throwIfAborted();await pause(1000)}
    return post(name,data,signal)
  }
}
export async function scan(signal,tick){
  const {sol,list,asof,pause:delay}=await request('scan',{},signal)
  const data={asof,sol,pools:[],proofs:{},missed:0}
  const uniq=new Map()
  for(const p of list)if(!uniq.has(p.mint))uniq.set(p.mint,p)
  const wait=async()=>{
    for(let i=0;i<delay;i+=500){signal.throwIfAborted();await pause(500)}
  }
  for(const p of uniq.values()){
    const key={id:p.id,mint:p.mint}
    tick(data.pools.length+data.missed,uniq.size,p.symbol)
    try{
      await wait()
      const buys=(await request('buys',key,signal)).filter(a=>a[0]>=sol[0][0]&&a[0]<=asof)
      if(!buys.length||buys[0][0]>asof-1800){data.missed++;continue}
      await wait()
      const prices=(await request('candles',key,signal)).filter(c=>c[0]<=asof)
      if(!prices.length)throw Error('empty')
      data.pools.push({...p,buys,prices})
    }catch(e){signal.throwIfAborted();data.missed++}
  }
  signal.throwIfAborted()
  if(data.pools.length<Math.min(4,uniq.size)||!data.pools.length)throw Error('insufficient')
  return data
}

