// 4시간봉 StochRSI + 같은 봉 벽(OB) 지정가 + ATR 익절 — 모의 매매 엔진 (알 수 있는 정보만 사용)
export const DEF={tfSec:14400,W:8,tpm:2,pen:0.001,margin:1000,lev:1,bal:10000,TAKER:0.00055,MAKER:0.0002,mb:3,longOnly:false,trend:false};

export function wilderATR(b,p=14){let a=null;return b.map((x,i)=>{const pc=i?b[i-1].c:b[0].c;const t=Math.max(x.h-x.l,Math.abs(x.h-pc),Math.abs(x.l-pc));a=a==null?t:(a*(p-1)+t)/p;return a})}
function rsi(c,p=14){const n=c.length,r=new Array(n).fill(NaN);if(n<=p)return r;let ag=0,al=0;
  for(let i=1;i<=p;i++){const d=c[i]-c[i-1];ag+=Math.max(d,0);al+=Math.max(-d,0)}ag/=p;al/=p;
  r[p]=al===0?100:100-100/(1+ag/al);
  for(let i=p+1;i<n;i++){const d=c[i]-c[i-1];ag=(ag*(p-1)+Math.max(d,0))/p;al=(al*(p-1)+Math.max(-d,0))/p;r[i]=al===0?100:100-100/(1+ag/al)}return r}
const sma=(a,p)=>a.map((_,i)=>{if(i<p-1)return NaN;let s=0;for(let k=i-p+1;k<=i;k++){if(Number.isNaN(a[k]))return NaN;s+=a[k]}return s/p});
export function signal(b,mb=3){ // 앱과 같은 StochRSI(14,14,3,3) 꺾임/교차 → 목표 방향(마지막 신호 유지)
  const c=b.map(x=>x.c),R=rsi(c,14),n=c.length,St=new Array(n).fill(NaN);
  for(let i=0;i<n;i++){if(i<27)continue;let mn=1e9,mx=-1e9;for(let k=i-13;k<=i;k++){mn=Math.min(mn,R[k]);mx=Math.max(mx,R[k])}St[i]=mx===mn?50:(R[i]-mn)/(mx-mn)*100}
  const K=sma(St,3),D=sma(K,3),out=new Array(n).fill(0);let cur=0;
  for(let i=0;i<n;i++){
    if(i>=40&&i>=2){const k=K[i],kp=K[i-1],kpp=K[i-2],dp=D[i-1],d=D[i];
      if([k,kp,kpp,dp,d].every(Number.isFinite)){
        const up=(kp<=kpp&&k>kp&&(k-kp)>=mb)||(kp<=dp&&k>d&&k>kp),dn=(kp>=kpp&&k<kp&&(kp-k)>=mb)||(kp>=dp&&k<d&&k<kp);
        if(up)cur=1;else if(dn)cur=-1}}
    out[i]=i<40?0:cur}
  return out}
export function zonesOf(b){ // 벽: 확정 시점(reg)·무효 시점(end) 포함. 확정 후 '다음 봉'부터 사용 가능
  const n=b.length,A=wilderATR(b),Z=[];
  for(let j=14;j<n-2;j++){
    let ty=0;if(b[j].c<b[j].o&&b[j+1].c>b[j].h)ty=1;else if(b[j].c>b[j].o&&b[j+1].c<b[j].l)ty=-1;
    if(!ty||(b[j].h-b[j].l)/b[j].c>0.04)continue;
    let reg=null;
    for(const k of [j+2,j+3]){if(k>=n)break;let hi=-1e18,lo=1e18;for(let q=j+1;q<=k;q++){hi=Math.max(hi,b[q].h);lo=Math.min(lo,b[q].l)}
      if((ty>0&&hi-b[j].l>=2*A[j])||(ty<0&&b[j].h-lo>=2*A[j])){reg=k;break}}
    if(reg==null)continue;
    let end=null;for(let k=j+2;k<n;k++){if(ty>0?b[k].c<b[j].l:b[k].c>b[j].h){end=k;break}}
    if(end!=null&&end<reg)continue;
    Z.push({ty,lo:b[j].l,hi:b[j].h,reg,end})}
  return Z}
const pick=(Z,i,side,base)=>{let best=null; // i 시점 마감 뒤 살아있는 벽 중 신호 방향 가장 가까운 가장자리
  for(const z of Z){if(z.reg>i||(z.end!=null&&z.end<=i))continue;
    if(side<0&&z.ty<0&&z.lo>base*0.999&&(best==null||z.lo<best))best=z.lo;
    if(side>0&&z.ty>0&&z.hi<base*1.001&&(best==null||z.hi>best))best=z.hi}
  return best};
export function newState(cfg={}){return {cfg:{...DEF,...cfg},bal:(cfg.bal??DEF.bal),pos:null,pend:null,lastChk:0,hist:[],log:[]}}
function close(st,t,px,why,fee){const p=st.pos,notional=p.m*p.lev,pnl=p.side*(px-p.ep)/p.ep*notional-notional*fee-p.fee;
  st.bal+=pnl+p.fee;st.hist.push({t:p.t,xt:t,side:p.side,ep:p.ep,xp:px,m:p.m,lev:p.lev,pnl,pct:pnl/notional*100,why});st.pos=null}
// b4: 마감된 4시간봉 {t,o,h,l,c}, b15: 마감된 15분봉. st.lastChk 이후의 15분봉만 처리 (결정적·재실행 안전)
export function step(st,b4,b15){
  const C=st.cfg,tf=C.tfSec,idx=new Map(b4.map((x,i)=>[x.t,i])),tgt=signal(b4,C.mb),A=wilderATR(b4),Z=zonesOf(b4),ev=[];
  const e200=(()=>{const k=2/201;let e=b4[0]?.c;return b4.map((x,i)=>{e=i?x.c*k+e*(1-k):x.c;return e})})();
  for(const m of b15){
    if(m.t<=st.lastChk)continue;
    const end=m.t+900,pe=C.pen;
    // 1) 익절·체결 (이 15분봉 안에서)
    if(st.pos&&st.pos.tp&&!st.pos.justFilled){const p=st.pos;
      if((p.side>0&&m.h>=p.tp*(1+pe))||(p.side<0&&m.l<=p.tp*(1-pe))){close(st,end,p.tp,'TP',C.MAKER);ev.push(`${new Date(end*1000).toISOString()} 익절 ${p.tp.toFixed(1)}`)}}
    if(st.pos)delete st.pos.justFilled;
    if(st.pend&&!st.pos){const q=st.pend;
      if(m.t>=q.until){ev.push(`${new Date(end*1000).toISOString()} 지정가 만료 ${q.side>0?'롱':'숏'}`);st.pend=null}
      else if(q.L!=null&&m.t>=q.from&&((q.side>0&&m.l<=q.L*(1-pe))||(q.side<0&&m.h>=q.L*(1+pe)))){
        const i=idx.get(Math.floor(m.t/tf)*tf-tf)??b4.length-1,notional=C.margin*C.lev,fee=notional*C.MAKER;
        st.bal-=fee;st.pos={side:q.side,ep:q.L,m:C.margin,lev:C.lev,fee,t:end,tp:q.L+q.side*C.tpm*A[Math.max(0,i)],justFilled:true};st.pend=null;
        ev.push(`${new Date(end*1000).toISOString()} ${q.side>0?'롱':'숏'} 체결 ${q.L.toFixed(1)} · 익절 ${st.pos.tp.toFixed(1)}`)}}
    // 2) 4시간봉 마감 처리
    if(end%tf===0){const i=idx.get(end-tf);
      if(i!=null&&i>=1){
        let want=tgt[i];if(C.longOnly&&want<0)want=0;if(C.trend&&((want>0&&b4[i].c<=e200[i])||(want<0&&b4[i].c>=e200[i])))want=0;
        const pw=(()=>{let w=tgt[i-1];if(C.longOnly&&w<0)w=0;return w})();
        if(st.pos&&want!==st.pos.side){close(st,end,b4[i].c,'반전',C.TAKER);ev.push(`${new Date(end*1000).toISOString()} 반전 청산 ${b4[i].c.toFixed(1)}`)}
        if(st.pend&&want!==st.pend.side){st.pend=null}
        if(st.pend){st.pend.L=pick(Z,i,st.pend.side,st.pend.base)}
        if(want!==pw&&want!==0&&!st.pos){const L=pick(Z,i,want,b4[i].c);
          st.pend={side:want,base:b4[i].c,from:end,until:end+C.W*tf,L};
          ev.push(`${new Date(end*1000).toISOString()} 신호 ${want>0?'롱':'숏'} → 벽 ${L==null?'없음(대기)':L.toFixed(1)}`)}}}
    st.lastChk=m.t}
  return ev}
export function summary(st){const h=st.hist,f=(a)=>{if(!a.length)return {n:0};const m=a.reduce((s,x)=>s+x.pct,0)/a.length,w=a.filter(x=>x.pnl>0).length;
    const sd=a.length>1?Math.sqrt(a.reduce((s,x)=>s+(x.pct-m)**2,0)/(a.length-1)):0;
    return {n:a.length,win:w/a.length*100,avg:m,t:sd?m/(sd/Math.sqrt(a.length)):0,sum:a.reduce((s,x)=>s+x.pnl,0)}};
  return {all:f(h),long:f(h.filter(x=>x.side>0)),short:f(h.filter(x=>x.side<0))}}
