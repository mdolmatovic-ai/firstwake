import {discover,benchmark,trades,candles,accountPattern,sigPattern,secret} from './provider.mjs'
import {signatures,verify,isWallet} from './solana.mjs'
const requests=new Map(),cache=new Map()
async function memo(key,work,ms){
  const hit=cache.get(key)
  if(hit&&Date.now()<hit.exp)return hit.value
  if(cache.size>=100)cache.delete(cache.keys().next().value)
  const value=work()
  cache.set(key,{value,exp:Date.now()+ms})
  try{return await value}catch(e){cache.delete(key);throw e}
}
const ok=data=>({status:200,data})
const err=(status,error)=>({status,data:{error}})
export async function api(route,method,body,ip=''){
  if(method!=='POST')return err(405,'method')
  if(body.length>800)return err(413,'limit')
  let b
  try{b=JSON.parse(body)}catch{return err(400,'json')}
  if(!b||typeof b!=='object'||Array.isArray(b))return err(400,'body')
  if(requests.size>5000)requests.clear()
  const t=Date.now(),record=requests.get(ip)
  if(record&&t-record.start<60000){
    if(++record.count>70)return err(429,'limit')
  }else requests.set(ip,{count:1,start:t})
  try{
    if(route==='scan'){
      const sol=await memo('sol',benchmark,120000)
      const list=await memo('list',()=>discover(1),180000)
      return ok({sol,list,pause:secret?2000:13000,asof:sol.at(-1)[0]})
    }
    if(route==='buys'||route==='candles'){
      if(![b.id,b.mint].every(k=>typeof k==='string'&&accountPattern.test(k)&&isWallet(k)))return err(400,'pool')
      return ok(await memo(route+b.id+'_'+b.mint,()=>route==='buys'?trades(b):candles(b),160000))
    }
    if(route==='activity'||route==='verify'){
      if(typeof b.owner!=='string'||!isWallet(b.owner))return err(400,'owner')
      if(route==='activity')return ok({list:await signatures(b.owner)})
      if(typeof b.sig!=='string'||!sigPattern.test(b.sig))return err(400,'signature')
      return ok({tx:await verify(b.owner,b.sig)})
    }
    return err(404,'route')
  }catch(e){return e.message?.includes('429')?err(429,'rate'):err(503,'provider')}
}

