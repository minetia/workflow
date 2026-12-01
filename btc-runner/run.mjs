// 한 번 실행 = 새로 마감된 15분봉만 처리하고 상태를 저장. GitHub Actions 가 15분마다 실행합니다.
// 봉별(15m·1h·4h) 폴더에 각각 따로 기록합니다: paper/15m, paper/1h, paper/4h
import fs from 'fs';import {newState,step,summary} from './engine.mjs';import {klines,closedOnly} from './data.mjs';
const ROOT=process.env.PAPER_DIR||'paper';
const cfg0=fs.existsSync('config.json')?JSON.parse(fs.readFileSync('config.json','utf8')):{};
const TFS=cfg0.tfs||[{name:'15m',sec:900},{name:'1h',sec:3600},{name:'4h',sec:14400}];
const now=Math.floor(Date.now()/1000),iso=t=>new Date(t*1000).toISOString().slice(0,16).replace('T',' ');
// 예전(폴더 나누기 전) 4h 기록이 paper/ 바로 아래에 있으면 paper/4h 로 옮깁니다
fs.mkdirSync(`${ROOT}/4h`,{recursive:true});
for(const f of ['state.json','trades.csv','status.md']){const o=`${ROOT}/${f}`,n=`${ROOT}/4h/${f}`;if(fs.existsSync(o)&&!fs.existsSync(n))fs.renameSync(o,n);else if(fs.existsSync(o))fs.rmSync(o)}
const f15=await klines(900,1000);const b15=closedOnly(f15.bars,900,now);
if(!b15.length)throw new Error('마감된 15분봉이 없습니다');
let fail=0;
for(const {name,sec} of TFS){try{
  const DIR=`${ROOT}/${name}`,SF=`${DIR}/state.json`,cfg={...cfg0,tfSec:sec};delete cfg.tfs;fs.mkdirSync(DIR,{recursive:true});
  let st=fs.existsSync(SF)?JSON.parse(fs.readFileSync(SF,'utf8')):null;
  const src=sec===900?f15.src:(await klines(sec,1000,[f15.src])).src;
  const bs=sec===900?b15:closedOnly((await klines(sec,1000,[src])).bars,sec,now);
  if(!bs.length)throw new Error('마감된 봉이 없습니다');
  if(!st){st=newState(cfg);st.lastChk=b15.at(-1).t;st.log.push(`${iso(now)} 시작 (${name} · 출처 ${src}) — 이후 마감 봉부터 처리`)}
  else st.cfg={...st.cfg,...cfg};
  const gap=b15[0].t>st.lastChk+900&&st.lastChk>0;
  const ev=step(st,bs,b15);
  st.log.push(...ev.map(e=>e.replace('T',' ').slice(0,16)+e.slice(e.indexOf('Z')+1)));if(gap)st.log.push(`${iso(now)} ⚠ 실행 공백이 15분봉 1000개(약 10일)보다 길어 일부 봉을 놓쳤습니다`);
  st.log=st.log.slice(-300);st.src=src;
  const body=JSON.stringify(st,null,1);
  if(fs.existsSync(SF)&&fs.readFileSync(SF,'utf8')===body){console.log(`[${name}] ${iso(now)} 변화 없음 (출처 ${src})`);continue}
  fs.writeFileSync(SF,body);
  const s=summary(st),f=x=>x.n?`${x.n}건 · 승률 ${x.win.toFixed(0)}% · 거래당 ${x.avg>=0?'+':''}${x.avg.toFixed(3)}% · 합계 ${x.sum.toFixed(2)} USDT`:'거래 없음';
  fs.writeFileSync(`${DIR}/trades.csv`,'진입시각,청산시각,방향,진입가,청산가,사유,순손익USDT,거래당%\n'+st.hist.map(h=>[iso(h.t),iso(h.xt),h.side>0?'롱':'숏',h.ep,h.xp,h.why,h.pnl.toFixed(2),h.pct.toFixed(3)].join(',')).join('\n')+'\n');
  fs.writeFileSync(`${DIR}/status.md`,`# 모의 매매 상태 · ${name} (${iso(now)} UTC · 출처 ${src})\n\n- 잔고 **${st.bal.toFixed(2)} USDT**\n- 포지션: ${st.pos?`${st.pos.side>0?'롱':'숏'} ${st.pos.ep.toFixed(1)} · 익절 ${st.pos.tp.toFixed(1)}`:'없음'}\n- 대기 주문: ${st.pend?`${st.pend.side>0?'롱':'숏'} 벽 ${st.pend.L==null?'없음':st.pend.L.toFixed(1)} · ${iso(st.pend.until)}까지`:'없음'}\n\n## 성적 (수수료 반영)\n- 전체: ${f(s.all)}\n- 롱: ${f(s.long)}\n- 숏: ${f(s.short)}\n\n## 최근 기록\n${st.log.slice(-15).map(x=>'- '+x).join('\n')}\n`);
  console.log(`[${name}] 기록 갱신`);
}catch(e){fail++;console.log(`[${name}] 실패: ${e.message}`)}}
if(fail===TFS.length)process.exit(1);
