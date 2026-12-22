const samples=[];
export function record(mode,ms){samples.push({mode,ms,at:new Date().toISOString()});if(samples.length>200)samples.shift();}
export function metrics(){return {count:samples.length,averageMs:samples.length?Math.round(samples.reduce((s,x)=>s+x.ms,0)/samples.length):null,modes:samples.reduce((s,x)=>(s[x.mode]=(s[x.mode]||0)+1,s),{}),recent:samples.slice(-20).reverse()};}
