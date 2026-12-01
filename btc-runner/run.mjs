// 한 번 실행 = 새로 마감된 15분봉만 처리하고 상태를 저장. GitHub Actions 가 15분마다 실행합니다.
import fs from 'fs';import {newState,step,summary} from './engine.mjs';import {klines,closedOnly} from './data.mjs';
const DIR=process.env.PAPER_DIR||'paper',SF=`${DIR}/state.json`;fs.mkdirSync(DIR,{recursive:true});
const cfg=fs.existsSync('config.json')?JSON.parse(fs.readFileSync('config.json','utf8')):{};
const now=Math.floor(Date.now()/1000),iso=t=>new Date(t*1000).toISOString().slice(0,16).replace('T',' ');
let st=fs.existsSync(SF)?JSON.parse(fs.readFileSync(SF,'utf8')):null;
const k4=await klines(14400,1000),k15=await klines(900,1000,[k4.src]);
const b4=closedOnly(k4.bars,14400,now),b15=closedOnly(k15.bars,900,now);
if(!b4.length||!b15.length)throw new Error('마감된 봉이 없습니다');
if(!st){st=newState(cfg);st.lastChk=b15.at(-1).t;st.log.push(`${iso(now)} 시작 (출처 ${k4.src}) — 이후 마감 봉부터 처리`)}
else st.cfg={...st.cfg,...cfg};
const gap=b15[0].t>st.lastChk+900&&st.lastChk>0;
const ev=step(st,b4,b15);
st.log.push(...ev.map(e=>e.replace('T',' ').slice(0,16)+e.slice(e.indexOf('Z')+1)));if(gap)st.log.push(`${iso(now)} ⚠ 실행 공백이 15분봉 1000개(약 10일)보다 길어 일부 봉을 놓쳤습니다`);
st.log=st.log.slice(-300);st.src=k4.src;
const body=JSON.stringify(st,null,1);
if(fs.existsSync(SF)&&fs.readFileSync(SF,'utf8')===body){console.log(`${iso(now)} 변화 없음 (출처 ${k4.src}) — 기록을 새로 쓰지 않습니다`);process.exit(0)}
fs.writeFileSync(SF,body);
const s=summary(st),f=x=>x.n?`${x.n}건 · 승률 ${x.win.toFixed(0)}% · 거래당 ${x.avg>=0?'+':''}${x.avg.toFixed(3)}% · 합계 ${x.sum.toFixed(2)} USDT`:'거래 없음';
fs.writeFileSync(`${DIR}/trades.csv`,'진입시각,청산시각,방향,진입가,청산가,사유,순손익USDT,거래당%\n'+st.hist.map(h=>[iso(h.t),iso(h.xt),h.side>0?'롱':'숏',h.ep,h.xp,h.why,h.pnl.toFixed(2),h.pct.toFixed(3)].join(',')).join('\n')+'\n');
fs.writeFileSync(`${DIR}/status.md`,`# 모의 매매 상태 (${iso(now)} UTC · 출처 ${k4.src})\n\n- 잔고 **${st.bal.toFixed(2)} USDT**\n- 포지션: ${st.pos?`${st.pos.side>0?'롱':'숏'} ${st.pos.ep.toFixed(1)} · 익절 ${st.pos.tp.toFixed(1)}`:'없음'}\n- 대기 주문: ${st.pend?`${st.pend.side>0?'롱':'숏'} 벽 ${st.pend.L==null?'없음':st.pend.L.toFixed(1)} · ${iso(st.pend.until)}까지`:'없음'}\n\n## 성적 (수수료 반영)\n- 전체: ${f(s.all)}\n- 롱: ${f(s.long)}\n- 숏: ${f(s.short)}\n\n## 최근 기록\n${st.log.slice(-15).map(x=>'- '+x).join('\n')}\n`);
console.log(fs.readFileSync(`${DIR}/status.md`,'utf8'));
