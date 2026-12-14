import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {prepare,rank} from '../public/score.mjs'
import {verify} from '../lib/solana.mjs'
const data=JSON.parse(readFileSync('.local/capture.json'))
const file='.local/proofs.json'
const proofs=existsSync(file)?JSON.parse(readFileSync(file)):{}
let count=0
for(const minutes of [60,120,30]){
 const all=rank(prepare(data,minutes),10)
 for(const w of all.filter(w=>w.hits>1)){
   for(const t of w.events.filter(t=>t.signal)){
     const key=t.sig+'_'+t.pool.mint+'_'+w.id
     if(!proofs[key]){
       try{
         const tx=await verify(t.wallet,t.sig)
         const amount=tx?.changes.find(i=>i.mint===t.pool.mint)?.amount||0
         proofs[key]={slot:tx?.slot||null,amount,swap:!!tx?.swap}
         writeFileSync(file,JSON.stringify(proofs))
         count++
       }catch(e){console.warn(e.message);if(e.message.includes('429'))process.exit(0)}
       await new Promise(r=>setTimeout(r,1600))
     }
     console.log(t.wallet.slice(0,7),t.pool.symbol,Math.round(t.held),proofs[key]?.amount)
     if(count>=Number(process.argv[2]||50))process.exit(0)
   }
 }
}

