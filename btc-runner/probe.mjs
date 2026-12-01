// 이 컴퓨터(또는 GitHub 서버)에서 어느 거래소 주소가 열리는지 확인
const urls={'bybit api.bybit.com':'https://api.bybit.com/v5/market/time','bybit api.bytick.com':'https://api.bytick.com/v5/market/time','okx':'https://www.okx.com/api/v5/public/time','coinbase':'https://api.exchange.coinbase.com/time'};
for(const [n,u] of Object.entries(urls)){try{const r=await fetch(u,{headers:{'user-agent':'Mozilla/5.0 btc-paper-runner'}});console.log(n.padEnd(24),r.status,(await r.text()).slice(0,80).replace(/\n/g,' '))}catch(e){console.log(n.padEnd(24),'실패',e.message)}}
