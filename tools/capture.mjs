import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs'
import {discover,benchmark,trades,candles} from '../lib/provider.mjs'
const folder='.local/build'
mkdirSync(folder,{recursive:true})
async function cache(key,fn){
 const file=folder+'/'+key+'.json'
 if(existsSync(file))return JSON.parse(readFileSync(file,'utf8'))
 for(let i=0;i<3;i++){
   try{const data=await fn();writeFileSync(file,JSON.stringify(data));return data}
   catch(e){console.warn(key,e.message);if(/401|403|404/.test(e.message))throw e;await new Promise(r=>setTimeout(r,2000))}
 }
 throw Error('unavailable')
}
const pools=[],seen=new Set()
for(let i=1;i<=Number(process.argv[2]||4);i++){
 try{for(const p of await cache('page'+i,()=>discover(i))){
   if(!seen.has(p.mint)){seen.add(p.mint);pools.push(p)}
 }}catch(e){console.log(e.message)}
}
const dataset={asof:0,sol:await cache('sol',benchmark),pools:[]}
dataset.asof=dataset.sol.at(-1)[0]
console.log('Coverage',pools.length,'cutoff',new Date(dataset.asof*1000))
for(const p of pools){
 try{
   const buys=(await cache(p.id+'-buys',()=>trades(p))).filter(t=>t[0]<=dataset.asof&&t[0]>=dataset.sol[0][0])
   if(!buys.length||buys[0][0]+900>dataset.asof)continue
   const prices=(await cache(p.id+'-prices',()=>candles(p))).filter(c=>c[0]<=dataset.asof)
   if(!prices.length)continue
   dataset.pools.push({...p,buys,prices})
   console.log(dataset.pools.length,p.symbol,buys.length,prices.length,Math.floor((dataset.asof-buys[0][0])/60))
   writeFileSync('.local/capture.json',JSON.stringify(dataset))
 }catch(e){console.log(p.symbol,e.message)}
}

