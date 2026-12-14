import {prepare,rank} from '../public/score.mjs'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
const data=JSON.parse(readFileSync('public/window.json'))
const verified=rank(prepare(data,120),10).filter(w=>w.verified>=2)
const table=[['wallet','hits','scored_mints','token','mint','entry_UTC','entry_USD','held_pct_vs_SOL','receipt','transaction','wallet_link']]
for(const w of verified){
 for(const e of w.events.filter(e=>e.signal&&e.proof?.amount>0)){
  table.push([w.id,w.hits,w.events.length,e.pool.symbol.replace(/[^A-Za-z0-9._]/g,''),e.pool.mint,new Date(e.ts*1000).toISOString(),e.usd.toFixed(2),e.held.toFixed(2),e.proof.amount,'https://solscan.io/tx/'+e.sig,'https://solscan.io/account/'+w.id])
 }
}
mkdirSync('.local',{recursive:true})
writeFileSync('.local/Firstwake-verified.csv','\uFEFF'+table.map(row=>row.join(',')).join('\r\n')+'\r\n')
console.log(verified.length,table.length-1)

