export function priceAt(points,ts){
  let low=0,high=points.length
  while(low<high){
    const mid=(low+high)>>>1
    if(points[mid][0]<=ts)low=mid+1
    else high=mid
  }
  const p=points[low-1]
  return p && ts-p[0]<=360 && p[1]>0?p[1]:null
}

// One independent observation per address and mint, including losing entries.
// Never use the partially formed candle or a SOL price after the comparison time.
export function evaluate(pool,buy,sol,cutoff,minutes=60){
  const [ts,wallet,sig,price,usd]=buy, end=ts+minutes*60
  const benchmark=priceAt(sol,ts)
  if(!(price>0&&usd>=150&&benchmark&&end<=cutoff))return null
  const points=[{time:ts,usd:0,relative:0,sol:0}]
  for(const [time,close] of pool.prices){
    if(time<=ts||time>end||!(close>0))continue
    const base=priceAt(sol,time)
    if(!base)continue
    const token=close/price, market=base/benchmark
    points.push({time,usd:100*(token-1),relative:100*(token/market-1),sol:100*(market-1)})
  }
  if(points.length-1<Math.ceil(.75*minutes/5)||end-points.at(-1).time>=600)return null
  // Highest level held at two successive five-minute closes.
  let held=-Infinity
  for(let i=2;i<points.length;i++){
    const a=points[i-1], b=points[i]
    if(b.time-a.time===300)held=Math.max(held,Math.min(a.relative,b.relative))
  }
  if(!Number.isFinite(held))return null
  return {ts,wallet,sig,price,usd,pool,points,held,last:points.at(-1).relative,low:Math.min(...points.map(p=>p.relative))}
}

export function prepare(data,minutes){
  const first=new Map(), wallets=new Set(),mints=new Set()
  let count=0
  for(const pool of data.pools){
    mints.add(pool.mint)
    for(const row of pool.buys){
      if(row[0]>data.asof||row[0]<data.sol[0][0]||!(row[4]>=150&&row[3]>0))continue
      count++
      wallets.add(row[1])
      const key=row[1]+'_'+pool.mint
      if(!first.has(key)||row[0]<first.get(key).row[0])first.set(key,{row,pool})
    }
  }
  const trades=[]
  let excluded=0
  for(const {row,pool} of first.values()){
    const key=row[2]+'_'+pool.mint+'_'+row[1]
    const proof=data.proofs?.[key]
    if(proof&&!(proof.amount>0)){excluded++;continue}
    const item=evaluate(pool,row,data.sol,data.asof,minutes)
    if(item)trades.push({...item,key,proof})
  }
  return {asof:data.asof,buys:count,tokens:mints.size,wallets:wallets.size,trades,excluded,unrated:first.size-trades.length-excluded}
}
export function rank(sample,threshold=15){
  const index=new Map()
  for(const t of sample.trades){
    let w=index.get(t.wallet)
    if(!w){w={id:t.wallet,events:[],hits:0};index.set(t.wallet,w)}
    const confirmed=t.points.find((p,i,arr)=>i>1&&p.time-arr[i-1].time===300&&Math.min(p.relative,arr[i-1].relative)>=threshold-1e-8)
    if(confirmed)w.hits++
    w.events.push({...t,signal:confirmed?.time||null})
  }
  const rows=[...index.values()]
  for(const w of rows){
    w.events.sort((a,b)=>b.held-a.held||b.ts-a.ts)
    w.rate=w.hits/w.events.length
    w.verified=w.events.filter(e=>e.signal&&e.proof?.amount>0).length
    w.best=w.events[0].held
    w.draw=Math.min(...w.events.map(t=>t.low))
  }
  rows.sort((a,b)=>b.hits-a.hits||b.verified-a.verified||b.rate-a.rate||b.best-a.best||a.id.localeCompare(b.id))
  return rows
}

