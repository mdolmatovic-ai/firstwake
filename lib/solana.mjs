import {json,accountPattern,sigPattern} from './provider.mjs'
const programs=new Set([
 'pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA',
 '6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P',
 'JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4',
 'CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK',
 'CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C',
 'LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo',
 'cpamdpZCGKUy5JxQXB4dcpGPiikHawvSWAd6mEn1sGG',
 'whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc'
])
export const WSOL='So11111111111111111111111111111111111111112'
export const USDC='EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
export const USDT='Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB'
export function isWallet(key){
  if(!accountPattern.test(key))return false
  let value=0n
  for(const c of key)value=58n*value+BigInt('123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'.indexOf(c))
  return key.match(/^1*/)[0].length+(value===0n?0:Math.ceil(value.toString(16).length/2))===32
}
export function readTx(tx,owner){
  if(!tx?.meta||tx.meta.err||!tx.blockTime)return null
  const {meta,transaction:{message,signatures}}=tx
  const offset=message.accountKeys.findIndex(k=>k.pubkey===owner&&k.signer)
  if(offset<0)return null
  const all=[...message.instructions,...(meta.innerInstructions||[]).flatMap(i=>i.instructions)]
  const dex=all.find(i=>programs.has(i.programId))?.programId
  const raw=new Map(),scale=new Map()
  for(const [list,mult] of [[meta.preTokenBalances,-1n],[meta.postTokenBalances,1n]]){
    for(const {mint,uiTokenAmount:u,owner:w} of list||[])if(w===owner){
      raw.set(mint,(raw.get(mint)||0n)+mult*BigInt(u.amount))
      scale.set(mint,u.decimals)
    }
  }
  const changes=[...raw].filter(([,n])=>n!==0n).map(([mint,n])=>({mint,amount:Number(n)/10**scale.get(mint)}))
  // Sum the owner's native change and wSOL. Ignore fees and compensate
  // for rent in created/closed token accounts where the owner pays.
  let lamports=meta.postBalances[offset]-meta.preBalances[offset]+(offset===0?meta.fee:0)
  for(const row of meta.postTokenBalances||[]){
    const i=row.accountIndex
    if(row.owner===owner&&meta.preBalances[i]===0&&offset===0){
      lamports+=meta.postBalances[i]-(row.mint===WSOL?Number(row.uiTokenAmount.amount):0)
    }
  }
  const sol=lamports/1e9+(changes.find(i=>i.mint===WSOL)?.amount||0)
  const out=changes.filter(i=>i.mint!==WSOL&&i.amount<0)
  const incoming=changes.filter(i=>![USDC,USDT,WSOL].includes(i.mint)&&i.amount>0)
  const spend=out.length===1?out[0]:out.length===0&&sol<-.0001?{mint:WSOL,amount:sol}:null
  const swap=!!(dex&&incoming.length===1&&spend&&changes.filter(i=>i.amount>0&&i.mint!==WSOL).length===1)
  return {sig:signatures[0],slot:tx.slot,time:tx.blockTime,owner,dex,changes,swap,...(swap?{buy:incoming[0],spend:{...spend,amount:-spend.amount}}:{})}
}
const RPC=process.env.SOLANA_RPC_URL||'https://api.mainnet-beta.solana.com'
const cache=new Map()
async function rpc(method,params,life){
 const key=method+params[0],hit=cache.get(key)
 if(hit&&Date.now()<hit.exp)return hit.value
 const task=json(RPC,{'content-type':'application/json'},{jsonrpc:'2.0',id:1,method,params}).then(data=>{
   if(data.error||!data.result)throw Error('rpc')
   return data.result
 })
 if(cache.size>240)cache.delete(cache.keys().next().value)
 cache.set(key,{exp:Date.now()+life,value:task})
 try{return await task}catch(e){cache.delete(key);throw e}
}
export async function signatures(owner){
 const items=await rpc('getSignaturesForAddress',[owner,{limit:16,commitment:'confirmed'}],14000)
 return items.filter(t=>!t.err&&t.blockTime&&sigPattern.test(t.signature)).map(x=>({sig:x.signature,ts:x.blockTime}))
}
export async function verify(owner,sig){
 const tx=await rpc('getTransaction',[sig,{commitment:'confirmed',encoding:'jsonParsed',maxSupportedTransactionVersion:1}],120000)
 return readTx(tx,owner)
}

