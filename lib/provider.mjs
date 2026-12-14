import {localFetch} from './network.mjs'
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
let next=Promise.resolve(), until=0
export const secret=process.env.CG_PRO_KEY||process.env.CG_DEMO_KEY
const host=process.env.CG_PRO_KEY?'https://pro-api.coingecko.com':'https://api.coingecko.com'
const head=secret?{[process.env.CG_PRO_KEY?'x-cg-pro-api-key':'x-cg-demo-api-key']:secret}:{}
export async function json(url,headers={},post){
  const request=()=>localFetch(url,{headers,redirect:'error',signal:AbortSignal.timeout(7700),...(post?{method:'POST',body:JSON.stringify(post)}:{})})
  const res=await request().catch(async()=>{await sleep(250);return request()})
  if(!res.ok)throw Error('HTTP '+res.status)
  return res.json()
}
export async function chain(path){
  const base=(secret?host+'/api/v3/onchain':'https://api.geckoterminal.com/api/v2')+'/networks/solana/'
  next=next.then(async()=>{await sleep(Math.max(0,until-Date.now()));until=Date.now()+(process.env.CG_PRO_KEY?500:12600)})
  await next
  try{return await json(base+path,head)}
  catch(e){if(e.message.includes('429'))until=Date.now()+62000;throw e}
}
export async function benchmark(){
  const data=await json(host+'/api/v3/coins/solana/market_chart?vs_currency=usd&days=1',head)
  return data.prices.map(([ts,price])=>[Math.floor(ts/1000),price])
}
export const accountPattern=/^[1-9A-HJ-NP-Za-km-z]{32,44}$/
export const sigPattern=/^[1-9A-HJ-NP-Za-km-z]{80,90}$/
export function markets(result){
  let tokens=new Map(result.included?.map(t=>[t.id,t.attributes])||[])
  return result.data.flatMap(({attributes:a,relationships:r})=>{
    const ref=r.base_token.data.id
    const mint=ref.replace(/^solana_/,'')
    if(!accountPattern.test(a.address)||!accountPattern.test(mint)||!(+a.reserve_in_usd>=10000)||!(+a.volume_usd.h24>=25000)||mint==='So11111111111111111111111111111111111111112')return []
    return [{id:a.address,mint,symbol:(tokens.get(ref)?.symbol||a.name.split(' / ')[0]).slice(0,20),dex:r.dex.data.id,tvl:Math.round(+a.reserve_in_usd),volume:Math.round(+a.volume_usd.h24),change:+a.price_change_percentage.h24}]
  })
}
export async function discover(page=1){
  return markets(await chain('trending_pools?include=base_token,quote_token&duration=6h&page='+page))
}
export async function trades(pool,min=150){
  const {data}=await chain('pools/'+pool.id+'/trades?trade_volume_in_usd_greater_than='+min)
  return data.flatMap(({attributes:t})=>{
    if(t.kind!=='buy'||t.to_token_address!==pool.mint||t.is_anomalous||+t.volume_in_usd<min||!(+t.price_to_in_usd>0)||!accountPattern.test(t.tx_from_address)||!sigPattern.test(t.tx_hash))return []
    return [[Math.floor(Date.parse(t.block_timestamp)/1000),t.tx_from_address,t.tx_hash,+t.price_to_in_usd,+t.volume_in_usd]]
  }).sort((a,b)=>a[0]-b[0])
}
export async function candles(pool){
  const result=await chain('pools/'+pool.id+'/ohlcv/minute?aggregate=5&limit=301&currency=usd&token=base')
  return result.data.attributes.ohlcv_list.filter(a=>a[4]>0&&a[5]>0).map(a=>[a[0]+300,a[4]]).sort((a,b)=>a[0]-b[0])
}

