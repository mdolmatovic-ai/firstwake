import test from 'node:test'
import assert from 'node:assert/strict'
import {priceAt,prepare,evaluate,rank} from '../public/score.mjs'
import {readTx,isWallet,WSOL,USDC} from '../lib/solana.mjs'
import {api} from '../lib/api.mjs'
import {watch,alerts,poll,removeWatch} from '../public/live.js'
import {readFileSync} from 'node:fs'

const times=Array.from({length:13},(_,i)=>i*300)
const sol=times.map(s=>[s,100])
const buy=[0,'wallet','sig',100,200]
function pool(mint='mint',prices=[130,125,85]){
 return {mint,buys:[buy],prices:times.slice(1).map((s,i)=>[s,prices[i]??100])}
}
const set=(...pools)=>({sol,asof:3600,pools})
const classify=(p,threshold=20)=>rank(prepare(set(p),60),threshold)[0]
test('SOL benchmark is backward looking, stale marks are unavailable',()=>{
 assert.equal(priceAt([[0,1],[300,2]],299),1)
 assert.equal(priceAt([[0,1]],390),null)
})
test('one isolated price wick is not a hit',()=>{
 assert.equal(classify(pool('a',[180,105,190,101])).hits,0)
})
test('two completed consecutive closes, true downside retained',()=>{
 const w=classify(pool())
 assert.equal(w.events[0].signal,600);assert.equal(w.best,25)
 assert.equal(Math.round(w.draw),-15)
})
test('no bridging over a missing candle',()=>{
 const p=pool('a',[145,100,130]);p.prices.splice(1,1)
 assert.equal(classify(p).hits,0)
})
test('token and SOL rising together does not count as outperformance',()=>{
 const x=pool('a',[150,140])
 const ref=sol.map(([t])=>[t,t===0?100:145])
 assert.equal(rank(prepare({...set(x),sol:ref},60),10)[0].hits,0)
})
test('missing data and open windows cannot count',()=>{
 assert.equal(evaluate(pool(),buy,sol,3599),null)
 assert.equal(evaluate({...pool(),prices:pool().prices.slice(0,7)},buy,sol,3600),null)
})
test('first eligible entry wins even if a later one would score higher',()=>{
 const p=pool('a',[100,100,100])
 p.buys.unshift([100,'wallet','second',38,200])
 const w=rank(prepare(set(p,p,pool('b'),pool('c')),60),20)[0]
 assert.equal(w.hits,2);assert.equal(w.events.length,3);assert.equal(w.rate,2/3)
})
test('routed leg without receipt is removed',()=>{
 const d=set(pool());d.proofs={sig_mint_wallet:{amount:0}}
 assert.equal(prepare(d,60).trades.length,0)
})
test('strict base58 public key length',()=>{
 assert.equal(isWallet(WSOL),true);assert.equal(isWallet('1'.repeat(44)),false);assert.equal(isWallet('0'.repeat(32)),false)
})
const owner=WSOL,mint='testToken'
const balance=(mint,raw)=>({owner,accountIndex:1,mint,uiTokenAmount:{amount:String(raw),decimals:6}})
const example=()=>({slot:10,blockTime:101,transaction:{message:{accountKeys:[{signer:true,pubkey:owner}],instructions:[{programId:'pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA'}]},signatures:['s']},meta:{fee:5000,preBalances:[1e9,20000],postBalances:[1e9-5000,20000],preTokenBalances:[balance(USDC,200e6)],postTokenBalances:[balance(USDC,100e6),balance(mint,120e6)]}})
test('signed single token DEX purchase reports both legs',()=>{
 const x=readTx(example(),owner);assert.ok(x.swap);assert.equal(x.buy.amount,120);assert.equal(x.spend.amount,100)
})
test('a transfer or a failed transaction is not an alert',()=>{
 const x=example();x.transaction.message.instructions=[]
 assert.equal(readTx(x,owner).swap,false)
 x.meta.err='failed';assert.equal(readTx(x,owner),null)
})
test('no token expense, only fee and account rent',()=>{
 const tx=example();tx.meta.preTokenBalances=[];tx.meta.postTokenBalances.shift()
 tx.meta.preBalances[1]=0;tx.meta.postBalances[1]=2039280;tx.meta.postBalances[0]-=2039280
 assert.equal(readTx(tx,owner).swap,false)
})
test('API rejects arbitrary addresses, paths, methods and signatures',async()=>{
 for(const [path,b] of [['verify',{owner,sig:'x'}],['activity',{owner:'garbage'}],['buys',{id:'../secret',mint:owner}]]){
   assert.equal((await api(path,'POST',JSON.stringify(b))).status,400)
 }
 assert.equal((await api('scan','GET','{}')).status,405)
 assert.equal((await api('scan','POST','x'.repeat(900))).status,413)
})
test('two polls skip pre-watch signatures and alert exactly once',async()=>{
 let num=0,checks=0
 watch[owner]={start:100,seen:[]}
 const run=()=>poll(owner,()=>num++,()=>{},async name=>{
   if(name==='activity')return {list:[{sig:'s',ts:101},{sig:'old',ts:99}]}
   checks++
   return {tx:readTx(example(),owner)}
 })
 await run();await run()
 assert.equal(num,1);assert.equal(checks,1);assert.equal(alerts[0].owner,owner);removeWatch(owner)
})
test('real snapshot is reproducible and includes confirmed repeat observations',()=>{
 const d=JSON.parse(readFileSync(new URL('../public/window.json',import.meta.url)))
 assert.ok(d.pools.every(p=>p.buys.every(b=>b[0]<=d.asof&&b[4]>=150&&isWallet(b[1]))&&p.prices.every(row=>row[0]<=d.asof)))
 const r=rank(prepare(d,120),10)
 assert.ok(r.some(w=>w.events.filter(e=>e.signal&&e.proof?.amount>0).length>=2))
})

