const paths={
 radar:'<circle cx="12" cy="12" r="9"/><path d="M12 12 20 4M16.5 12a4.5 4.5 0 1 1-4.5-4.5"/><circle cx="12" cy="12" r="1"/>',
 star:'<path d="m12 2.8 2.9 5.9 6.6.9-4.8 4.6 1.2 6.6-5.9-3.1-5.9 3.1 1.2-6.6-4.8-4.6 6.6-.9Z"/>',
 bell:'<path d="M5 10a7 7 0 1 1 14 0c0 4 2 5 2 7H3c0-2 2-3 2-7m5 10q2 3 4 0"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.4"/>',
 wallet:'<path d="M19 8V5H6a3 3 0 0 0-3 3v10a2 2 0 0 0 2 2h15V8H5m16 4h-5a2 2 0 1 0 0 4h5Z"/>',
 token:'<circle cx="9" cy="9" r="6"/><path d="M13 20a6 6 0 1 0 4-11M8 9h2m4 6h2"/>',
 rise:'<path d="m3 17 6-7 4 4 8-9m-6 0h6v6"/>',
 repeat:'<path d="m15 2 4 4-4 4M4 11V9a3 3 0 0 1 3-3h12M9 22l-4-4 4-4m11-1v2a3 3 0 0 1-3 3H5"/>',
 refresh:'<path d="M20 5v6h-6M4 19v-6h6M5 8a8 8 0 0 1 15 3M4 13a8 8 0 0 0 15 3"/>',
 search:'<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
 ext:'<path d="M13 4h7v7M20 4 9 15m9-1v6H4V6h6"/>',
 copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5V3H4v12h1"/>',
 check:'<path d="m5 12 4 4 10-10"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
 down:'<path d="m7 10 5 5 5-5"/>', left:'<path d="m15 6-6 6 6 6"/>',right:'<path d="m9 6 6 6-6 6"/>',
 x:'<path d="M6 6l12 12M6 18 18 6"/>', csv:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>',
 globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
 sort:'<path d="M12 4v16m-5-5 5 5 5-5"/>',
 shield:'<path d="M12 3 4 6v6q0 6 8 10 8-4 8-10V6Zm-4 9 3 3 5-6"/>',
 plus:'<path d="M5 12h14M12 5v14"/>'
}
export function icon(name,size=17,fill=false){
 return '<svg class="icon" aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="'+(fill?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+paths[name]+'</svg>'
}
export function avatar(key,size=32){
 let seed=5
 for(const c of key)seed=(Math.imul(seed,31)+c.charCodeAt(0))>>>0
 const hue=[180,255,86,203,312,35,147,222,10][seed%9]
 let pixels=''
 for(let i=0;i<5;i++)for(let j=0;j<3;j++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0
   if((seed>>>16)%4===0)continue
   const c='hsl('+hue+',75%,'+(49+(seed%4)*9)+'%)'
   for(const k of j===2?[2]:[j,4-j])pixels+='<rect x="'+(5+k*5)+'" y="'+(5+i*5)+'" width="5.05" height="5.05" fill="'+c+'"/>'
 }
 return '<svg class="avatar" width="'+size+'" height="'+size+'" viewBox="0 0 35 35" aria-hidden="true" style="background:hsl('+hue+',30%,18%)">'+pixels+'</svg>'
}
export function graph(t,minutes,threshold,percent,label){
 const pts=t.points,vals=pts.map(p=>p.relative),W=520,H=206,L=10,R=449,B=176,T=19
 let high=Math.max(...vals,threshold*1.1),low=Math.min(...vals,-3)
 const interval=[2,5,10,15,20,25,40,50,100,150,200,500,1000,2000,5000,10000].find(n=>n>=(high-low)/5)||Math.ceil((high-low)/4)
 high=Math.ceil(high/interval)*interval
 low=Math.floor(low/interval)*interval
 const x=sec=>L+(R-L)*(sec-t.ts)/(minutes*60), y=n=>B-(B-T)*(n-low)/(high-low)
 let grid='',path='',dots=''
 for(let n=low;n<high+.001;n+=interval)grid+='<path d="M'+L+' '+y(n)+'H'+R+'" stroke="'+(n===0?'#475360':'#2a343f')+'" stroke-dasharray="'+(n===0?'3 3':'0')+'"/><text x="463" y="'+(y(n)+4)+'">'+(n>0?'+':'')+n+'%</text>'
 for(let i=0;i<5;i++)grid+='<text x="'+(L+(R-L)*i/4)+'" y="201" text-anchor="'+(i===0?'start':i===4?'end':'middle')+'">'+Math.round(minutes*i/4)+label+'</text>'
 let line=t.signal?'#b9f574':'#82b2ff'
 let mark=''
 pts.forEach((p,i)=>{
   const a=x(p.time),b=y(p.relative)
   path+=(i?'L':'M')+a+' '+b
   if(p.time===t.signal)mark='<path d="M'+a+' '+b+'V'+B+'" stroke="#baf576" stroke-dasharray="3 4" opacity=".6"/><circle cx="'+a+'" cy="'+b+'" r="10" fill="#bef57633"/><circle cx="'+a+'" cy="'+b+'" r="5" stroke="#111921" stroke-width="2" fill="#bef576"/>'
   const l=i?(a+x(pts[i-1].time))/2:0
   const r=i===pts.length-1?R:(a+x(pts[i+1].time))/2
   dots+='<g class="point" data-i="'+i+'"><rect x="'+l+'" y="0" width="'+(r-l)+'" height="'+B+'" fill="transparent"/><g pointer-events="none"><path d="M'+a+' 8V'+B+'" stroke="#798596" stroke-dasharray="4 4"/><circle cx="'+a+'" cy="'+b+'" r="5" stroke="#131922" stroke-width="2" fill="'+line+'"/></g></g>'
 })
 return '<svg class="chart" role="img" aria-label="'+percent(t.held)+'" viewBox="0 0 '+W+' '+H+'"><defs><linearGradient id="tint" x1="0" x2="0" y1="0" y2="1"><stop stop-color="'+line+'" stop-opacity=".24"/><stop offset="1" stop-color="'+line+'" stop-opacity=".015"/></linearGradient></defs>'+grid+'<path d="'+path+'V'+B+'H'+L+'Z" fill="url(#tint)"/><path d="M'+L+' '+y(threshold)+'H'+R+'" stroke="#b69aff" stroke-dasharray="6 5" stroke-width="1.4"/><path d="'+path+'" stroke="'+line+'" stroke-linejoin="round" fill="none" stroke-width="2.7"/><circle cx="'+L+'" cy="'+y(0)+'" r="4" fill="'+line+'"/>'+mark+dots+'</svg>'
}

