// 시세 가져오기: Bybit(2개 주소) → OKX 순서로 시도. 어느 곳이 막혀 있는지는 probe.mjs 로 확인
const J=async(u)=>{const r=await fetch(u,{headers:{'user-agent':'Mozilla/5.0 btc-paper-runner'}});if(!r.ok)throw new Error(`${r.status} ${u.split('?')[0]}`);return r.json()};
const BYBIT_HOSTS=['https://api.bybit.com','https://api.bytick.com'];
const BY_IV={900:'15',3600:'60',14400:'240'};
async function bybit(sec,limit){let err;for(const h of BYBIT_HOSTS){try{
  const j=await J(`${h}/v5/market/kline?category=linear&symbol=BTCUSDT&interval=${BY_IV[sec]}&limit=${limit}`);
  if(j.retCode!==0)throw new Error('retCode '+j.retCode);
  return j.result.list.map(k=>({t:Math.floor(+k[0]/1000),o:+k[1],h:+k[2],l:+k[3],c:+k[4]})).sort((a,b)=>a.t-b.t)}catch(e){err=e}}throw err}
async function okx(sec,limit){const bar={900:'15m',3600:'1H',14400:'4H'}[sec],out=[];let after='';
  for(let p=0;p<Math.ceil(limit/100)&&out.length<limit;p++){
    const j=await J(`https://www.okx.com/api/v5/market/history-candles?instId=BTC-USDT-SWAP&bar=${bar}&limit=100${after?'&after='+after:''}`);
    if(j.code!=='0'||!j.data.length)break;for(const k of j.data)out.push({t:Math.floor(+k[0]/1000),o:+k[1],h:+k[2],l:+k[3],c:+k[4]});after=j.data.at(-1)[0]}
  return out.sort((a,b)=>a.t-b.t)}
export const SOURCES={bybit,okx};
export async function klines(sec,limit,order=['bybit','okx']){const errs=[];
  for(const s of order){try{const b=await SOURCES[s](sec,limit);if(b.length>50)return {src:s,bars:b}}catch(e){errs.push(`${s}: ${e.message}`)}}
  throw new Error('모든 시세 출처 실패 → '+errs.join(' | '))}
export const closedOnly=(bars,sec,nowSec)=>bars.filter(b=>b.t+sec<=nowSec);
