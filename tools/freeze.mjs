import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {prepare,rank} from '../public/score.mjs'
const d=JSON.parse(readFileSync('.local/capture.json'))
if(!d.pools.length||d.sol.length<2)throw Error('Insufficient coverage')
d.proofs=existsSync('.local/proofs.json')?JSON.parse(readFileSync('.local/proofs.json')):{}
const s=prepare(d,120),r=rank(s,10)
writeFileSync('public/window.json',JSON.stringify(d))
console.log(JSON.stringify({cutoff:new Date(d.asof*1000),buys:s.buys,addresses:s.wallets,mints:s.tokens,excluded:s.excluded,early:r.filter(w=>w.hits).length,repeat:r.filter(w=>w.hits>=2).length,verified:r.filter(w=>w.verified>=2).length}))

