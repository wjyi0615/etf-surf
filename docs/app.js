'use strict';
const C=window.ETFCore,R=window.SurfRules,F=C.fmt,main=document.getElementById('main');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const url=s=>/^https:\/\//.test(s||'')?esc(s):'#';
let lastCatalog='#/explore',composing=false;
let funds=[],error='',answers={},selected=new Set(),category='all',query='',group='all',region='all',catalogView='basic';
try{funds=C.catalog(window.ETF_DATA)}catch(e){error='가격 자료를 읽지 못했어요. 학습 콘텐츠는 계속 이용할 수 있습니다.';}
try{funds=C.withDescriptions(funds,window.ETF_CATALOG_EXTRA||[],window.ETF_DATA)}catch(e){error='상품 설명 자료를 읽지 못했어요. 확인된 가격 상품만 표시합니다.';}
const categories={equity:'주식',bonds:'채권',commodity:'금·원자재',theme:'테마·산업',cash:'금리형'};
// Discovery topics are entrances, not changes to the underlying catalog taxonomy.
const topics={
 equity:{title:'주식·대표지수',description:'국내·미국의 여러 기업에 폭넓게 투자해요.',groups:['kospi','sp500','nasdaq','kosdaq']},
 bonds:{title:'채권',description:'정부·기업의 채권과 금리의 관계를 알아봐요.',groups:['government','shortbond','aggregatebond','longgovernment','ustreasury']},
 commodity:{title:'금·원자재',description:'원자재 가격과 현물·선물의 차이를 살펴봐요.',groups:['gold','goldspot']},
 theme:{title:'테마·산업',description:'반도체처럼 특정 산업에 집중하는 투자를 알아봐요.',groups:['semiconductor','ussemiconductor']},
 dividend:{title:'배당',description:'배당 관련 기준으로 고른 기업과 분배금을 살펴봐요.',groups:['krdividend','usdividend']},
 cash:{title:'금리형',description:'CD·KOFR 같은 단기 금리를 따르는 상품을 알아봐요.',groups:['rates','sofr']}
};
const markets={korea:'국내',us:'미국',global:'글로벌'};
function topicFunds(topic){return funds.filter(e=>!Object.hasOwn(topics,topic)||topics[topic].groups.includes(e.group));}
function subtype(e){return e.group==='rates'?(['459580','357870'].includes(e.ticker)?'cd':['423160','449170'].includes(e.ticker)?'kofr':e.group):e.group;}
function topicCards(){return `<section class="section"><div class="section-head"><h2>투자 주제별 안내</h2><a href="#/">ETF 목록 →</a></div><p class="muted">주제마다 구조와 위험을 설명하고, 세부 유형으로 나눠 보여줘요.</p><div class="topic-grid">${Object.entries(topics).map(([key,t])=>`<a class="topic-card" href="#/guide?topic=${key}"><h3>${t.title}</h3><p>${t.description}</p><span>살펴보기 →</span></a>`).join('')}</div><p class="muted"><small>탐색을 위한 주제 구분입니다. 배당·테마 ETF도 주식에 투자할 수 있어요.</small></p></section>`;}
const groups={kosdaq:'코스닥150',aggregatebond:'국내 종합채권',longgovernment:'국고채10년',ustreasury:'미국 국채',ussemiconductor:'미국 반도체',sofr:'달러 SOFR',kospi:'국내 대표지수',sp500:'미국 S&P500',nasdaq:'미국 나스닥100',krdividend:'국내 배당',usdividend:'미국 배당',government:'국내 국고채',shortbond:'단기채권',rates:'CD·KOFR 금리',gold:'금 선물',goldspot:'금 현물',semiconductor:'반도체'};
const groupNotes={sp500:'같은 S&P500이라도 비용과 분배 정책이 달라요. 가격 차트는 분배금 재투자 성과가 아니에요.',nasdaq:'S&P500과 구성종목·업종 비중이 달라요. 미국 시장에 관심이 있다는 이유만으로 자동 후보에 포함하지 않아요.',shortbond:'단기채도 원금 보장 상품은 아니에요. 서로 다른 채권 지수를 따를 수 있어요.',gold:'선물 ETF는 만기 계약을 교체하며 투자해요. 현물 ETF와 성과가 다를 수 있어요.',goldspot:'금 실물을 보유해요. 보관비용이 들고 금 가격·환율에 따라 손실이 날 수 있어요.',rates:'CD와 KOFR는 서로 다른 금리예요. 합성 ETF는 예금이 아니며 거래상대방 위험이 있어요.',usdividend:'미국 배당주에 투자해요. 분배금뿐 아니라 가격·환율 변화도 함께 봐야 해요.'};
const questions=[['goal','어떤 것을 먼저 알아보고 싶나요?',[['growth','자산을 꾸준히 키우는 투자'],['income','분배금을 받는 투자'],['learn','아직 몰라요 · 시장부터 이해하기']]],['horizon','이 돈을 언제 사용할 예정인가요?',[['short','1년 이내'],['medium','1년 이후 ~ 3년'],['long','3년보다 나중에']]],['risk','투자금이 줄어들 수 있다는 점은 어떤가요?',[['none','원금 손실은 받아들이기 어려워요'],['cautious','손실 가능성은 알지만 변동이 부담돼요'],['accept','큰 하락도 가능하다는 점을 이해해요']]],['market','어느 시장이 궁금한가요?',[['any','아직 정하지 않았어요'],['korea','국내 시장'],['us','미국 시장']]]];
const terms=[['etf','ETF는 어떤 상품인가요?','여러 자산을 담은 펀드를 거래소에서 주식처럼 사고팔 수 있는 상품이에요. 무엇을 담는지에 따라 위험도 달라져요. 여러 종목을 담아도 원금은 보장되지 않아요.'],['index','대표지수를 따라간다는 뜻','정해진 종목과 비중으로 계산하는 지수의 성과를 따라가려는 거예요. KOSPI200과 S&P 500은 서로 다른 시장을 대표하므로 수익률 차이를 운용 능력 차이로 해석하지 않아요.'],['fee','총보수와 실제 부담 비용','총보수는 운용·관리 등에 드는 정기적인 비용이에요. 기타비용과 매매비용 등이 더 발생할 수 있어요. 연 0.1%는 100만원에 단순 적용하면 1,000원이지만 실제 비용은 자산가치 등에 따라 달라져요.'],['distribution','분배금이 많으면 더 좋은가요?','지급액만으로 판단하기 어려워요. 분배금 지급에 따른 가격 변화도 함께 봐야 해요. 지급 여부와 금액은 바뀔 수 있고, 분배금을 받아도 전체 투자에서는 손실이 날 수 있어요.'],['risk','낮은 변동성은 원금 보장일까요?','아니에요. 채권 ETF도 금리 상승 등으로 가격이 떨어질 수 있어요. 과거 최대낙폭은 관측 기간의 고점 대비 가장 큰 하락이며, 미래 손실의 상한이 아니에요.'],['currency','미국 ETF인데 원화로 사요?','국내 상장 해외 주식 ETF를 원화로 거래할 수 있어요. 환헤지하지 않은 상품은 해외 주가와 환율 변화가 함께 원화 성과에 반영돼요.'],['price','가격 수익률과 총수익률','가격 수익률은 시작과 끝 가격의 변화예요. 분배금 재투자까지 포함한 성과와 구분해야 해요. 이 사이트는 공급자 종가를 사용하며 과거 가격 조정 여부를 독립 검증하지 않았어요.'],['trade','매수 전에 확인할 것','같은 지수를 추종하는지, 자료가 언제 기준인지, 보수와 추가 비용은 무엇인지 살펴봐요. 거래량만으로 유동성을 판단하지 말고 실제 매수·매도 호가 차이와 NAV 대비 가격도 확인해요.']];
terms.push(['nasdaq','S&P500과 나스닥100은 어떻게 다른가요?','두 지수의 구성종목과 업종 비중은 달라요. 나스닥100은 기술·성장 기업의 영향을 크게 받을 수 있어요. 두 상품을 함께 보유해도 같은 종목이 겹칠 수 있으니 이름보다 구성을 확인해요.'],['bonds','단기채는 예금처럼 안전한가요?','만기가 짧아도 금리와 신용 위험이 있어요. 상품마다 국고채·통안채 등 투자 대상과 지수가 다릅니다. 단기채와 국고채3년 ETF의 금리 민감도도 같지 않아요.'],['cash','CD·KOFR 금리형은 무엇인가요?','단기 금리를 비교기준으로 삼는 ETF예요. CD와 KOFR는 서로 다른 금리이며 미래 수익은 고정되어 있지 않아요. 합성 상품은장외파생상품을 활용하므로 거래상대방 위험도 살펴봐야 해요. 은행 예금과 달리 예금자보호나 원금 보장이 없습니다.']);
function heading(k,t,p=''){return `<p class="eyebrow">${k}</p><h1>${t}</h1><p class="muted">${p}</p>`}
function updateNotice(){const s=window.ETF_UPDATE;if(!s||s.state==='not_run')return '자동 수집 실행 이력이 없습니다.';const when=Number.isFinite(Date.parse(s.attemptedAt))?new Date(s.attemptedAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):'확인 불가';return (s.state==='failed'?'최근 갱신 실패 · 마지막 정상 가격을 표시합니다.':'최근 수집 성공 · 휴장일에는 가격 기준일이 그대로일 수 있습니다.')+' 확인 '+esc(when)+' (한국시간) · <a href="https://github.com/wjyi0615/etf-surf/actions">갱신 기록 ↗</a>';}
function notice(){
 if(error)return `<div class="notice warning" role="alert"><strong>${error}</strong><div class="actions"><button type="button" data-retry>다시 불러오기</button><a href="#/learn">ETF 기초 배우기 →</a></div></div>`;
 const stale=Date.now()-Date.parse(funds[0]?.asOf)>7*864e5,failed=window.ETF_UPDATE?.state==='failed';
 return `<details class="data-status ${stale||failed?'warning':''}"><summary>가격 ${esc(funds[0]?.asOf||'미확보')} 기준 · ${failed?'최근 갱신 실패 · 마지막 정상 자료':stale?'7일 이상 지난 자료':'저장된 자료'}<span>기준일·갱신 정보</span></summary><p>실시간 시세가 아닙니다. 기본 정보의 기준일은 항목마다 다릅니다.<br>${updateNotice()}</p><a href="#/data">상품별 자료 갱신 현황 →</a></details>`;
}
function fundamental(e,key){const r=e.metadata[key];if(!r)return '미확보';const v=key==='aum'?F.number(Math.round(r.value/1e8))+'억원':key==='expenseRatio'?'연 '+(r.value*100).toFixed(4)+'%':esc(r.value);return `${v}<small>${r.asOf?esc(r.asOf)+' 자료':'자료 기준일 미표기'}${r.asOf&&Date.now()-Date.parse(r.asOf)>31*864e5?' · 과거 자료':''}</small><small><a href="${url(r.sourceUrl)}" target="_blank" rel="noopener noreferrer">공식 출처 ↗</a> · 확인 ${esc(r.checkedAt)}</small>`}
function button(e){return `<button data-select="${e.ticker}" aria-pressed="${selected.has(e.ticker)}">${selected.has(e.ticker)?'비교에서 제외':'비교에 담기'}</button>`}
function bar(){return `<div class="compare-bar ${selected.size?'has-selection':''}" role="region" aria-label="비교 목록"><div><strong>${selected.size} / 3 선택</strong><span>${selected.size?funds.filter(e=>selected.has(e.ticker)).map(e=>esc(e.name)).join(' · '):'함께 살펴볼 ETF를 최대 3개 선택하세요.'}</span></div>${selected.size?'<a href="#/compare">선택한 ETF 비교 →</a>':'<span class="selection-help">목록의 비교 항목을 선택하세요</span>'}</div>`;}
function card(e){const x=R.explanation(e);return `<article class="card"><span class="badge">${categories[e.category]} · ${esc(markets[e.region]||e.region)}</span><h3><a href="#/etf/${e.ticker}">${esc(e.name)}</a></h3><small>${e.ticker} · ${esc(e.issuer)}</small><p>${esc(e.description)}</p><details><summary>왜 살펴볼까요?</summary><p><b>선정 이유</b> · ${esc(x.why)}</p><p class="risk"><b>주요 위험</b> · ${esc(x.risk)}</p><p><b>확인할 지표</b> · ${esc(x.check)}</p></details><small>추종지수 · ${esc(e.benchmark||'미확보')}</small><div class="actions">${button(e)}<a href="#/etf/${e.ticker}">자세히 →</a></div></article>`}
// Home is the catalogue: tabs by what the ETF invests in, cards by tracked index, compare in one tap.
const homeTabs=[
 ['all','전체',null,'등록된 상품을 투자 대상별로, 같은 지수끼리 묶었어요. 추천이나 순위가 아니에요.'],
 ['kr','국내 주식',['kospi','kosdaq'],'한국 거래소에 상장된 기업 주식에 투자해요.'],
 ['us','미국 주식',['sp500','nasdaq'],'미국 기업 주식에 원화로 투자해요. 주가와 함께 원·달러 환율도 영향을 줘요.'],
 ['div','배당',['krdividend','usdividend'],'배당을 많이 주는 기업에 투자해요. 배당이 원금을 지켜주지는 않아요.'],
 ['semi','반도체',['semiconductor','ussemiconductor'],'한 산업에 집중해서 시장 전체보다 크게 움직일 수 있어요.'],
 ['bond','채권',['government','longgovernment','aggregatebond','shortbond','ustreasury'],'이자를 주는 채권에 투자해요. 금리가 오르면 채권 가격은 내려가요.'],
 ['cash','금리형',['rates','sofr'],'짧은 금리를 따라 조금씩 쌓이는 상품이에요. 예금처럼 보호되지는 않아요.'],
 ['gold','금',['gold','goldspot'],'금 가격을 따라가요. 현물과 선물은 구조가 달라요.'],
];
const groupInfo={kospi:['KOSPI200','한국 대표 기업 200개'],kosdaq:['코스닥150','코스닥 대표 기업 150개'],sp500:['S&P 500','미국 대표 기업 500개'],nasdaq:['나스닥100','나스닥 대형 기술·성장 기업 100개'],
 krdividend:['국내 배당','배당 성향이 높은 한국 기업'],usdividend:['미국 배당 다우존스','배당을 꾸준히 준 미국 기업 100개'],semiconductor:['국내 반도체','한국 반도체 기업'],ussemiconductor:['미국 반도체','미국 반도체 기업'],
 government:['국고채 3년','정부가 발행한 3년 만기 채권'],longgovernment:['국고채 10년','금리 변화에 더 민감한 10년 채권'],aggregatebond:['종합채권','국채·회사채를 함께 담은 채권'],shortbond:['단기채','만기가 짧은 채권'],ustreasury:['미국 국채 10년','환헤지한 미국 정부 채권'],
 rates:['CD·KOFR 금리','매일 쌓이는 원화 단기 금리'],sofr:['달러 SOFR 금리','달러 단기 금리 + 원·달러 환율'],gold:['금 선물','금 선물 계약 · 환헤지'],goldspot:['금 현물','KRX 금시장의 실물 금']};
function annualVol(e){const p=e.prices.slice(-253);if(p.length<60)return null;const r=p.slice(1).map((v,i)=>Math.log(v/p[i])),m=r.reduce((a,b)=>a+b,0)/r.length;return Math.sqrt(r.reduce((a,b)=>a+(b-m)**2,0)/(r.length-1)*252);}
function moveTag(list){const v=list.map(annualVol).filter(Number.isFinite).sort((a,b)=>a-b);if(!v.length)return '';const m=v[Math.floor(v.length/2)];
 const [cls,label]=m<.02?['calm','변동 매우 작음']:m<.12?['','변동 작음']:m<.25?['','변동 보통']:['hot','변동 큼'];return `<span class="move-tag ${cls}" title="최근 1년 일간 가격 변동(연율) ${(m*100).toFixed(1)}%">${label}</span>`;}
function sparkline(e,w=112,h=32){const p=e.prices.slice(-253);if(p.length<2)return '<span class="muted small-note">가격 없음</span>';const lo=Math.min(...p),hi=Math.max(...p),x=i=>i/(p.length-1)*w,y=v=>h-2-(v-lo)/((hi-lo)||1)*(h-4);
 return `<svg class="spark ${p.at(-1)>=p[0]?'up':'down'}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${p.map((v,i)=>`${i?'L':'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('')}"/></svg>`;}
function compactButton(e){const on=selected.has(e.ticker);return `<button class="add-compare" data-select="${e.ticker}" data-compact="1" aria-pressed="${on}" aria-label="${esc(e.name)} ${on?'비교에서 빼기':'비교에 담기'}">${on?'✓ 담김':'+ 비교'}</button>`;}
function homeRow(e){const y=e.returns.year;return `<li class="etf-row"><div class="etf-name"><a href="#/etf/${e.ticker}">${esc(e.name)}</a><small>${esc(e.issuer)} · ${e.ticker}</small></div>
 <div class="etf-spark">${sparkline(e)}</div><div class="etf-num"><span>1년</span><b class="${y<0?'neg':''}">${y==null?'—':F.percent(y)}</b></div>
 <div class="etf-num"><span>총보수</span><b>${e.expenseRatio==null?'미확보':(e.expenseRatio*100).toFixed(2)+'%'}</b></div>${compactButton(e)}</li>`;}
function homeGroup(g,list){if(!list.length)return '';const [title,sub]=groupInfo[g]||[g,''];const same=list.length>1&&list.every(e=>e.benchmark&&e.benchmark===list[0].benchmark);
 return `<article class="group-card"><div class="gc-head"><div><h3>${esc(title)} <span class="count">${list.length}</span></h3><p>${esc(sub)} ${moveTag(list)}</p></div>
 ${list.length>1?`<button class="ghost" data-select-group="${g}">${list.length>3?'앞의 3개':list.length+'개 한번에'} 비교 →</button>`:''}</div>
 ${same?'<p class="gc-hint">같은 지수를 따라요. 차이는 운용사·보수·거래량이에요.</p>':''}<ul>${list.map(homeRow).join('')}</ul></article>`;}
function homeState(){const p=new URLSearchParams((location.hash||'').split('?')[1]||'');const tab=homeTabs.some(t=>t[0]===p.get('tab'))?p.get('tab'):'all';return {tab,q:(p.get('q')||'').slice(0,40)};}
function homeGroups(st){
 const pool=st.q?C.filterEtfs(funds,{category:'all',query:st.q,group:'all',region:'all'}):funds;
 const t=homeTabs.find(x=>x[0]===st.tab),gs=st.q||!t[2]?homeTabs.slice(1).flatMap(x=>x[2]):t[2];
 const html=gs.map(g=>homeGroup(g,pool.filter(e=>e.group===g))).join('');
 return html||`<div class="empty panel"><h2>"${esc(st.q)}"에 맞는 상품이 없어요</h2><p>상품명, 운용사, 종목코드, 지수 이름으로 찾아보세요.</p></div>`;
}
function home(){const st=homeState(),t=homeTabs.find(x=>x[0]===st.tab);
 const counts=Object.fromEntries(homeTabs.map(([k,,gs])=>[k,gs?funds.filter(e=>gs.includes(e.group)).length:funds.length]));
 return `<section class="home-intro"><div><p class="eyebrow">ETF SURF</p><h1>무엇에 투자하는지부터<br>골라보세요</h1></div>
 <label class="home-search"><span aria-hidden="true">🔍</span><input id="home-q" type="search" value="${esc(st.q)}" placeholder="상품명, 운용사, 종목코드" aria-label="ETF 검색" autocomplete="off"></label></section>
 ${notice()}<div class="home-tabs" role="navigation" aria-label="투자 대상">${homeTabs.map(([k,l])=>`<a href="#/?tab=${k}" ${k===st.tab&&!st.q?'aria-current="true"':''}>${l} <span>${counts[k]}</span></a>`).join('')}</div>
 <p class="tab-desc">${st.q?`"${esc(st.q)}" 검색 결과예요.`:esc(t[3])}</p><div id="home-groups" class="home-groups">${homeGroups(st)}</div>
 <p class="home-more"><a href="#/explore">표로 보기·상세 필터 →</a> <a href="#/learn">처음이라면 기초부터 →</a></p>`;}
// URL-backed choices survive refresh and browser back without storing a profile.
function discoveryState(){
 const params=new URLSearchParams((location.hash||'').split('?')[1]||'');
 const topic=Object.hasOwn(topics,params.get('topic'))?params.get('topic'):'all';
 const asset=['equity','bonds','commodity','theme','cash'].includes(params.get('asset'))?params.get('asset'):'all';
 const market=Object.hasOwn(markets,params.get('market'))?params.get('market'):'all';
 // Old asset/group URLs keep their original meaning, including dividend under equity.
 const pool=topicFunds(topic).filter(e=>topic!=='all'||asset==='all'||e.category===asset||(asset==='equity'&&e.category==='theme'));
 const base=pool.filter(e=>market==='all'||e.region===market);
 const names={...groups,government:'국고채',shortbond:'단기채',sp500:'S&P500',nasdaq:'나스닥100',cd:'CD',kofr:'KOFR'};
 const options=Object.fromEntries(base.map(e=>[subtype(e),names[subtype(e)]]));
 const chosen=params.get('group');
 return {topic,asset,market,group:Object.hasOwn(options,chosen)?chosen:chosen==='rates'&&base.some(e=>e.group==='rates')?'rates':'all',options,base,pool};
}
function guide(){
 const d=discoveryState(),list=d.base.filter(e=>d.group==='all'||subtype(e)===d.group||e.group===d.group);
 const title=topics[d.topic]?.title||categories[d.asset]||'모든 주제';
 const availableMarkets=Object.fromEntries(Object.entries(markets).filter(([key])=>d.pool.some(e=>e.region===key)));
 const labels=[title,markets[d.market]||'시장 전체',d.options[d.group]||groups[d.group]||'세부 유형 전체'];
 return heading('FIND YOUR ETF','이해하면서, 직접 골라보세요','주제를 고르고, 구조와 위험을 읽으며 관심 있는 ETF를 찾아보세요.')+notice()+`
 <section class="panel topic-filter"><div><p class="eyebrow">현재 살펴보는 주제</p><h2>${esc(title)}</h2><p class="muted">${esc(topics[d.topic]?.description||'정하지 않은 조건은 전체로 두어도 괜찮아요.')}</p></div>
 <form novalidate id="discovery"><div class="form-grid">${filterSelect('topic','관심 있는 주제',Object.fromEntries(Object.entries(topics).map(([k,t])=>[k,t.title])),d.topic)}${filterSelect('market','투자 대상 시장',availableMarkets,d.market)}</div><small>모두 국내 상장 ETF예요. 시장은 거래소가 아닌 투자 대상의 지역입니다.</small><div class="actions"><button type="submit">선택한 조건 적용</button><a href="#/guide">조건 초기화</a></div></form></section>
 <section class="section"><div class="section-head"><h2>${esc(title)}${d.topic==='all'?'의 투자 방식':'에서 무엇을 살펴볼까요?'}</h2><a href="${discoveryLink(d,'all')}" ${d.group==='all'?'aria-current="true"':''}>세부 유형 전체 보기</a></div><p class="muted">한 줄 소개부터 읽고, 궁금한 구조와 위험을 펼쳐보세요. 등록된 상품이 있는 유형만 표시합니다.</p>
 <div class="subtype-grid">${Object.entries(d.options).map(([key,name])=>{const e=d.base.find(e=>subtype(e)===key),g=R.productGuide(e),active=d.group===key;return `<article class="subtype-card ${active?'is-selected':''}"><div class="subtype-heading"><h3>${esc(name)}</h3>${active?'<span class="selected-label">선택됨</span>':''}</div><p>${esc(e.description)}</p><details><summary>구조·위험 펼쳐보기</summary><p><b>투자 대상</b><br>${esc(g.target)}</p><p><b>영향 요인</b><br>${esc(g.drivers)}</p><p><b>확인할 점</b><br>${esc(g.check)}</p></details><a class="button secondary" href="${discoveryLink(d,key)}" ${active?'aria-current="true"':''}>해당 ETF 보기 →<span class="sr-only"> ${esc(name)}</span></a></article>`;}).join('')}</div></section>
 <section class="section" aria-labelledby="matching-etfs"><h2 id="matching-etfs">일치하는 ETF ${list.length}개</h2><p class="notice">${labels.map(esc).join(' · ')}<br>선택한 조건에 일치하는 등록 상품 전체입니다. 추천 점수나 우수 상품 순위가 아닙니다.</p>${bar()}${list.length?catalogTable(list):error?'':'<div class="empty"><h3>이 조건에 맞는 등록 상품이 없어요</h3><p>시장 조건을 풀거나 다른 주제를 살펴보세요.</p><a href="'+discoveryLink({...d,market:'all'},'all')+'">시장 전체로 보기 →</a></div>'}<p class="muted">상품명을 누르면 실제 구성과 자료 기준일을 볼 수 있어요. 비교할 상품은 직접 선택하세요.</p></section>`;
}
function discoveryLink(d,group){return '#/guide?'+new URLSearchParams({...(d.topic&&d.topic!=='all'?{topic:d.topic}:{asset:d.asset||'all'}),market:d.market||'all',group,view:catalogView}).toString();}
function types(){
 const key=(location.hash||'').split('/')[2];
 const messages={soon:'곧 쓸 돈이라면 가격 하락으로 필요한 금액이 부족해질 수 있어요. 지금은 매수 후보를 고르기보다 투자 구조를 알아봐요.',later:'오래 투자할 수 있어도 손실 가능성은 남아요. 무엇을 담는 상품인지부터 살펴봐요.',unknown:'아직 사용 시점을 몰라도 괜찮아요. 아래 설명을 읽고 투자 대상을 이해하는 것부터 시작해요.'};
 if(!messages[key])return guide();
 return heading('02 / UNDERSTAND','상품 이름보다, 투자 대상부터',messages[key])+`<div class="learn-grid"><article class="panel"><h2>주식형 · 여러 기업에 투자</h2><p>기업들의 주식을 담아요. ETF마다 기업과 업종의 비중이 달라요.</p><h3>기대할 수 있는 점</h3><p>여러 기업의 성장과 배당에 참여할 수 있어요. 성과나 배당은 보장되지 않아요.</p><p class="risk"><b>손실 가능성</b> · 기업 실적과 주식시장 변화로 가격이 떨어질 수 있어요. 여러 기업에 나눠 담아도 시장 하락 위험은 남아요.</p><a href="#/learn/index">지수와 분산투자 이해하기 →</a></article><article class="panel"><h2>채권형 · 정부·기업의 채권에 투자</h2><p>정부나 기업 등이 발행한 채권을 담아요. 발행 주체와 만기에 따라 특성이 달라요.</p><h3>기대할 수 있는 점</h3><p>채권에서 발생하는 이자 수익에 참여할 수 있어요. ETF의 가격과 지급되는 분배금은 변할 수 있어요.</p><p class="risk"><b>손실 가능성</b> · 금리 상승이나 발행자의 신용 악화로 손실이 날 수 있어요. 예금처럼 원금이 보장되지 않아요.</p><a href="#/learn/bonds">채권의 만기와 위험 이해하기 →</a></article></div><section class="panel section"><h2>오늘은 이 차이만 기억해요</h2><p>주식형은 어떤 기업을 담는지, 채권형은 누가 발행한 어떤 만기의 채권을 담는지 살펴봐요. 두 유형 모두 손실이 가능해요.</p><div class="actions"><a class="button" href="#/learn">ETF 기초 더 읽기 →</a><a href="#/guide">처음 질문으로 돌아가기</a><a href="#/explore">직접 상품 둘러보기</a></div></section>`;
}
function questionnaire(){return heading('FIND YOUR DIRECTION','어디로 떠나고 싶나요?','정답은 없어요. 네 가지 답변으로 살펴볼 후보를 좁혀볼게요.')+`<form novalidate id="guide" class="panel"><div class="form-grid">${questions.map(([key,label,opts],i)=>`<fieldset><legend>${i+1}. ${label}</legend><p id="error-${key}" class="field-error" role="alert"></p><p class="muted">${{goal:"관심 있는 투자 방식을 이해하기 위한 질문이에요.",horizon:"가까운 시일에 쓸 돈인지 먼저 확인해요. 투자 기간이 길어도 손실은 생길 수 있어요.",risk:"손실 가능성을 어떻게 느끼는지 돌아봐요. 이 답변만으로 위험 감수 능력을 판단하지 않아요.",market:"관심 시장을 반영해 학습 후보를 좁혀요."}[key]}</p>${opts.map(([value,text])=>`<label class="choice"><input type="radio" name="${key}" value="${value}" aria-describedby="error-${key}" required ${answers[key]===value?'checked':''}><span>${text}</span></label>`).join('')}</fieldset>`).join('')}</div><div class="actions"><button type="submit">어떤 유형부터 볼지 알아보기 →</button><a href="#/method">후보 선정 기준</a></div><p class="muted">답변은 현재 열린 페이지에서만 사용해요. 새로고침하면 지워집니다. 개인별 투자 적합성을 판정하는 설문은 아닙니다.</p></form>`}
function scenarioBox(list){list=list.filter(e=>e.prices.length>=2);if(!list.length)return '';return `<section class="panel section"><h2>투자 시나리오를 살펴볼까요?</h2><p>과거 종가로 매달 같은 금액을 넣었다면 어떻게 보였는지 계산합니다. 미래 수익률이나 매수 권유가 아닙니다.</p><form novalidate id="scenario" class="form-grid"><label>ETF<select name="ticker">${list.map(e=>`<option value="${e.ticker}">${esc(e.name)}</option>`).join('')}</select></label><label>매월 투자금액 (원)<input name="monthly" type="number" min="1000" max="100000000" step="1000" value="100000" aria-describedby="monthly-help monthly-error" required><small id="monthly-help">1,000원~1억원 · 1,000원 단위</small><span id="monthly-error" class="field-error" role="alert"></span></label><label>월 납입 횟수<select name="months"><option value="12">12회</option><option value="36">36회</option><option value="60">60회</option></select></label><div class="actions"><button type="submit">과거 결과 계산하기</button></div></form><div id="scenario-result" aria-live="polite"></div><p class="muted">정수 단위 매수와 잔여 현금만 반영합니다. 분배금·세금·거래비용은 계산하지 않으며 공급자의 과거 가격 조정 여부는 미검증입니다.</p></section>`}
function answerSummary(){return `<section class="panel section"><p class="eyebrow">01 / MY ANSWERS</p><h2>내 답변부터 돌아봐요</h2><dl class="answer-summary">${questions.map(([k,label,opts])=>`<div><dt>${esc(label)}</dt><dd>${esc(opts.find(([v])=>v===answers[k])?.[1])}</dd></div>`).join('')}</dl><div class="actions"><a href="#/questionnaire">답변 바꾸기 →</a><a href="#/method">후보 선정 기준</a></div><p class="muted">이 답변으로 투자 적합성이나 안전성을 판정하지 않아요.</p></section>`;}
function understandingCheck(){return `<section class="panel section"><p class="eyebrow">BEFORE YOU DECIDE</p><h2>선택 전에, 세 가지를 설명할 수 있나요?</h2><p>헷갈리는 항목은 설명을 다시 읽어보세요. 모두 이해해도 손실 가능성이 사라지지는 않아요.</p><ul class="check-links"><li><a href="#/learn/etf">무엇에 투자하는 상품인지 알고 있나요? →</a></li><li><a href="#/learn/risk">어떤 이유로 손실이 날 수 있는지 알고 있나요? →</a></li><li><a href="#/learn/trade">비용과 자료 기준일을 확인했나요? →</a></li></ul></section>`;}
function result(){
 let r;try{r=R.recommend(answers,funds)}catch{return heading('START HERE','먼저 나의 방향을 알려주세요')+'<a class="button" href="#/questionnaire">질문에 답하기 →</a>';}
 const intro=`<div class="result-head"><p class="eyebrow">YOUR NEXT STEP</p><h1>상품보다, 투자 유형부터 이해해요</h1><p>내 답변 → 유형 이해 → 후보 탐색 → 비교</p></div>`+answerSummary();
 if(r.kind!=='candidates')return intro+`<section class="panel section"><h2>${esc(r.title)}</h2><p>${esc(r.reason)}</p><p>${r.kind==='pause'?'지금 필요한 돈과 투자할 돈을 구분하고, ETF의 손실 가능성부터 알아봐요.':'조건에 맞는 상품이 등록되지 않았다는 뜻이에요. 시장에 상품이 없거나 투자할 수 없다는 뜻은 아니에요.'}</p><a class="button" href="#/learn">ETF 기초 배우기 →</a></section>`;
 const e=r.funds[0],x=R.explanation(e),lesson=e.category==='bonds'?'risk':e.strategy==='dividend'?'distribution':'index';
 const type=e.category==='bonds'?'국고채 ETF':e.strategy==='dividend'?'배당 전략 ETF':'대표지수 주식 ETF';
 const target=e.category==='bonds'?'국내 국고채에 투자하며 채권 가격과 금리의 관계를 살펴보는 유형이에요.':e.strategy==='dividend'?'배당 전략에 따라 주식을 담아요. 가격 변화와 지급받은 분배금을 함께 살펴봐요.':'KOSPI200이나 S&P 500처럼 여러 기업으로 구성된 지수를 따라가려는 유형이에요. 지수마다 투자 시장과 구성은 달라요.';
 const difference=e.category==='bonds'?'주식 ETF가 기업의 주가에 영향을 받는다면, 채권 ETF는 금리와 보유 채권의 특성을 살펴봐야 해요.':e.strategy==='dividend'?'대표지수형과 달리 배당 전략에 따라 종목을 골라요. 분배금이 많다는 이유만으로 더 좋은 성과는 아니에요.':'한 산업에 집중하는 ETF와 달리 여러 산업을 담는 지수를 살펴봐요. 여러 종목을 담아도 시장 하락 위험은 남아요.';
 const list=r.funds.slice(0,3);
 const peer=R.peers(e,list)[0];
 return intro+`<section class="panel section"><p class="eyebrow">02 / UNDERSTAND</p><h2>먼저 ${type}를 알아보세요</h2><p>${target}</p><h3>왜 이 유형부터 볼까요?</h3><p>${esc(r.reason)}</p><p class="risk"><b>손실이 날 수 있는 이유</b><br>${esc(x.risk)}${e.strategy==='dividend'?' 분배금의 지급 여부와 규모도 보장되지 않아요.':''}${r.funds.some(f=>f.region==='us')?' 미국 주식 상품은 환율 변화도 확인해야 해요.':''}</p><h3>다른 유형과 무엇이 다른가요?</h3><p>${difference}</p><a href="#/learn/${lesson}">관련 개념 더 알아보기 →</a></section>
 <section class="section"><p class="eyebrow">03 / EXPLORE</p><h2>이제 상품을 살펴볼까요?</h2><p>조건에 맞는 등록 상품 ${r.funds.length}개 중 ${list.length}개를 먼저 보여드려요. 종목코드 순서이며 우수 상품이나 추천 순위가 아닙니다.</p>${notice()}<div class="grid">${list.map(card).join('')}</div>${r.funds.length>3?`<details class="panel section"><summary>나머지 후보 ${r.funds.length-3}개도 보기</summary><div class="grid section">${r.funds.slice(3).map(card).join('')}</div></details>`:''}</section>
 <section class="panel section"><p class="eyebrow">04 / COMPARE</p><h2>처음에는 두 상품만 비교해요</h2>${peer?`<p>같은 ${esc(e.benchmark||'미확보')} 지수를 따르는 ${esc(e.name)}과 ${esc(peer.name)}을 비교하며 비용과 자료 기준일을 읽어보세요.</p><button data-peer="${e.ticker}:${peer.ticker}">두 상품 비교하기 →</button><p class="muted">종목코드 순으로 고른 학습 예시예요. 기존 비교 선택을 이 두 상품으로 바꿉니다.</p>`:'<p>현재 후보에는 같은 지수·유형으로 비교할 두 상품이 없어요. 먼저 상품 구조와 위험을 읽어보세요.</p><a href="#/etf/'+e.ticker+'">후보 상세 이해하기 →</a>'}</section>
 <details class="panel section"><summary>이해했다면, 과거 투자 시나리오 체험하기</summary>${scenarioBox(r.funds)}</details>${understandingCheck()}`;
}
function filterSelect(name,label,options,value){return `<label>${label}<select name="${name}"><option value="all">전체</option>${Object.entries(options).map(([k,v])=>`<option value="${k}" ${k===value?'selected':''}>${v}</option>`).join('')}</select></label>`;}
/** Compact catalog; product links retain native keyboard and new-tab behavior. */
function catalogTable(list){
 const performance=catalogView==='returns';
 const labels=performance?['1개월','3개월','1년']:['최근 종가','총보수','1년 가격수익률'];
 return `<section class="catalog" aria-label="ETF 목록"><div class="catalog-views" role="group" aria-label="목록 표시 항목"><button data-view="basic" aria-pressed="${!performance}">기본정보</button><button data-view="returns" aria-pressed="${performance}">가격 수익률</button></div><p class="muted catalog-note">총보수는 항목별 기준일의 과거 자료이며 추가 비용이 발생할 수 있어요. 최신 비용·출처는 상품 상세에서 확인하세요.</p><div class="table-wrap catalog-table" tabindex="0" role="region" aria-label="ETF 상품 목록"><table><caption>상품명을 눌러 자세히 알아보세요.</caption><thead><tr><th scope="col">상품</th><th scope="col">특성</th>${labels.map(t=>`<th scope="col">${t}</th>`).join('')}<th scope="col">비교</th></tr></thead><tbody>${list.map(e=>{
 const values=performance?['month','quarter','year'].map(k=>F.percent(e.returns[k])):[F.money(e.price),Number.isFinite(e.expenseRatio)?'연 '+(e.expenseRatio*100).toFixed(4)+'%':'미확보',F.percent(e.returns.year)];
 return `<tr><th scope="row"><a class="product-name" href="#/etf/${e.ticker}">${esc(e.name)} →</a><small>${e.ticker} · ${esc(e.issuer)}</small>${e.reading&&e.prices.length<2?'<small>설명 자료 · 가격 미확보</small>':''}</th><td class="product-tags"><span class="badge">${esc(categories[e.category])}</span><span class="badge">${esc(groups[e.group]||e.benchmark)}</span></td>${values.map((v,i)=>`<td class="numeric" data-label="${labels[i]}">${v}</td>`).join('')}<td class="compare-cell"><label class="compare-check"><input type="checkbox" data-select="${e.ticker}" ${selected.has(e.ticker)?'checked':''} aria-label="${esc(e.name)} 비교 선택"><span>비교</span></label></td></tr>`;
 }).join('')}</tbody></table></div><p class="muted catalog-note">공급자 종가의 가격 변화입니다. 분배금 재투자 수익률이 아니며 상품별 관측 기간이 다를 수 있어요.</p></section>`;
}
function explore(){
 const list=C.filterEtfs(funds,{category,query,group,region});
 return heading('EXPLORE','어떤 ETF가 있을까요?',`등록된 ${funds.length}개 상품을 유형과 시장으로 살펴봐요. 전체 시장이나 우수 상품 순위가 아닙니다.`)+notice()
 +`<div class="topic-links" aria-label="투자 유형 바로가기">${Object.entries(groups).map(([k,v])=>`<a href="#/explore/${k}">${v}</a>`).join('')}</div>${groupNotes[group]?`<p class="notice">${groupNotes[group]}</p>`:''}
 <form novalidate class="filters" id="filters">${filterSelect('category','종류',categories,category)}${filterSelect('group','세부 유형',groups,group)}${filterSelect('region','투자 시장',markets,region)}<div class="search-field"><label for="catalog-search">상품 검색</label><div class="search-control"><input id="catalog-search" type="search" name="query" value="${esc(query)}" placeholder="상품명, 운용사, 지수, 종목코드"><button type="button" class="clear-search" data-clear-search aria-label="검색어 지우기" ${query?'':'hidden'}>×</button></div></div><button type="submit">찾기</button><a href="#/explore/all">필터 초기화</a></form>`
 +bar()+`<p class="result-count" tabindex="-1" role="status">${list.length}개 상품 <span>· 국내 상장 ETF · 상품명에서 상세 설명 보기</span></p>`+(list.length?catalogTable(list):'')
 +(!list.length?'<div class="empty"><h2>검색 결과가 없어요</h2><p>다른 검색어나 유형·시장을 선택해 보세요.</p><a class="button secondary" href="#/explore/all">전체 상품 다시 보기</a></div>':'');
}
function chart(list){if(list.some(e=>e.prices.length<2))return '<p class="notice">가격 미확보 상품이 포함되어 가격 차트와 공통 기간 성과를 계산하지 않습니다. 상품 설명과 기본 정보는 비교할 수 있어요.</p>';const series=R.comparison(list);if(!series.length)return '<p>선택한 상품 모두의 공통 1년 가격 이력이 충분하지 않습니다.</p>';const vals=series.flatMap(s=>s.p.values);let lo=Math.min(0,...vals),hi=Math.max(0,...vals);if(hi===lo)hi=lo+.01;const pad=(hi-lo)*.12;lo-=pad;hi+=pad;const x=i=>64+i*796/(series[0].p.values.length-1),y=v=>250-(v-lo)/(hi-lo)*220;const colors=seriesColors;return `<div class="chart-scroll" tabindex="0" role="region" aria-label="ETF 가격 차트 · 가로 스크롤"><svg class="chart" viewBox="0 0 900 300" role="img" aria-label="최근 1년 공통 거래일의 가격 누적수익률">${[0,.25,.5,.75,1].map(t=>{const v=lo+(hi-lo)*t;return `<line x1="64" y1="${y(v)}" x2="860" y2="${y(v)}" stroke="#dce2e8"/><text x="54" y="${y(v)+4}" text-anchor="end" font-size="12" fill="#586979">${(v*100).toFixed(1)}%</text>`}).join('')}${series.map((s,j)=>`<polyline fill="none" stroke="${colors[j]}" stroke-dasharray="${['none','8 3','3 3'][j]}" stroke-width="2.5" points="${s.p.values.map((v,i)=>x(i).toFixed(1)+','+y(v).toFixed(1)).join(' ')}"/>`).join('')}<text x="64" y="280" font-size="12" fill="#586979">${series[0].p.dates[0]}</text><text x="860" y="280" font-size="12" text-anchor="end" fill="#586979">${series[0].p.dates.at(-1)}</text></svg></div><div class="legend">${series.map((s,i)=>`<span style="--color:${colors[i]}">${esc(s.e.name)}</span>`).join('')}</div><p class="muted">${series[0].p.dates[0]} ~ ${series[0].p.dates.at(-1)} · 공통 시작일 가격 = 0%. 분배금 재투자 성과가 아니며, 공급자 가격 조정 이력은 미검증입니다.</p>`}
/** Series colours shared by the chart, title, summary cards and table so one ETF keeps one colour. */
const seriesColors=['#355b7d','#b56318','#7353a1'];
const comparePresets=[['금 현물 vs 금 선물','411060,132030'],['S&P500 vs 나스닥100','360750,133690'],['국내 배당 vs 미국 배당','161510,446720'],['CD 금리 vs KOFR 금리','459580,423160'],['KODEX 200 vs TIGER 200','069500,102110'],['국고채 3년 vs 10년','114260,471230']];
function presetButtons(){return `<section class="presets"><h2>자주 헷갈리는 비교</h2><p class="muted">눌러서 바로 비교해 보세요.</p><div>${comparePresets.filter(([,t])=>t.split(',').every(id=>funds.some(e=>e.ticker===id))).map(([l,t])=>`<button class="ghost" data-preset="${t}">${esc(l)}</button>`).join('')}</div></section>`;}
const plain=html=>String(html).replace(/<small>.*?<\/small>/g,'').replace(/<[^>]+>/g,'').trim();
function mainFactor(e){const m=window.ETF_FACTORS?.etfs?.[e.ticker];if(!m)return '분석 제외';if(m.factorProxy)return '요인 기준 상품';if(!m.show)return '요인으로 잘 설명되지 않음';
 const [id,v]=Object.entries(m.shares).sort((a,b)=>b[1]-a[1])[0];return `${window.ETF_FACTORS.factors.find(f=>f.id===id)?.label||id} ${(v*100).toFixed(0)}%`;}
function summaryCards(list,metrics){
 const dot=i=>`<i class="cmp-dot" style="background:${seriesColors[i]}"></i>`;
 const lines=f=>list.map((e,i)=>`<li>${dot(i)}<span>${esc(e.name)}</span><b>${f(e)}</b></li>`).join('');
 const sameIndex=list.every(e=>e.benchmark&&e.benchmark===list[0].benchmark);
 const target=sameIndex?`<p>모두 <b>${esc(list[0].benchmark)}</b>를 따라요. 차이는 운용사·보수·거래량이에요.</p>`:`<ul>${lines(e=>esc(groupInfo[e.group]?.[1]||e.benchmark||'미확보'))}</ul>`;
 const moved=list.every(e=>metrics.has(e.ticker))?`<ul>${lines(e=>`${F.percent(metrics.get(e.ticker).total)} <small>최대 ${F.percent(metrics.get(e.ticker).mdd)}</small>`)}</ul>`:'<p>공통 1년 가격 이력이 부족해 계산하지 않았어요.</p>';
 const cost=`<ul>${lines(e=>e.expenseRatio==null?'미확보':`연 ${(e.expenseRatio*100).toFixed(2)}%`)}</ul>`;
 const driver=`<ul>${lines(e=>esc(mainFactor(e)))}</ul>`;
 const card=(title,body,note='')=>`<div class="sum-card"><h3>${title}</h3>${body}${note?`<p class="muted small-note">${note}</p>`:''}</div>`;
 return `<section class="summary" aria-label="한눈에 보는 차이">${card(sameIndex?'투자 대상이 같아요':'투자 대상이 달라요',target)}${card('지난 1년 가격 변화',moved,'공통 거래일 기준 · 최대는 최대 하락폭')}${card('비용 (총보수)',cost,'다른 비용은 상세에서 확인')}${card('주로 반응한 요인',driver,'과거 주간 변동 설명 비중')}</section>`;
}
function compare(){const list=funds.filter(e=>selected.has(e.ticker)),metrics=new Map(R.comparison(list).map(x=>[x.e.ticker,x.p]));
 if(!list.length)return heading('SIDE BY SIDE','차이를 이해하는 비교','최대 3개를 같은 기준으로 살펴보세요.')+notice()+'<div class="empty panel"><h2>아직 담은 ETF가 없어요</h2><p>첫 화면에서 <b>+ 비교</b>를 누르거나, 아래 조합을 바로 열어보세요.</p><a class="button" href="#/">ETF 목록 보기 →</a></div>'+presetButtons();
 const rowsDef=[['운용사',e=>esc(e.issuer)],['추종지수',e=>esc(e.benchmark||"미확보")],['총보수',e=>fundamental(e,'expenseRatio')],['순자산',e=>fundamental(e,'aum')],['최근 종가',e=>F.money(e.price)],['거래량',e=>(e.volume==null?'미확보':F.number(e.volume)+'좌')],['1년 가격 수익률',e=>F.percent(metrics.get(e.ticker)?.total)],['1년 최대낙폭',e=>F.percent(metrics.get(e.ticker)?.mdd)],['분배금 내역',e=>e.distributions.length?'일부 확인 · 상세에서 조회':'미확보']];
 const table=rowsDef.map(([k,f])=>{const v=list.map(f),diff=list.length>1&&new Set(v.map(plain)).size>1;return `<tr class="${diff?'is-diff':''}"><th scope="row">${k}${diff?'<i class="diff-badge">다름</i>':''}</th>${v.map(x=>`<td>${x}</td>`).join('')}</tr>`;}).join('');
 return `<p class="eyebrow">SIDE BY SIDE</p><h1 class="cmp-title">${list.map((e,i)=>`<span style="--c:${seriesColors[i]}">${esc(e.name)}</span>`).join('<em>vs</em>')}</h1>`+notice()
 +`<div class="actions cmp-chips">${list.map(e=>`<button class="secondary" data-select="${e.ticker}" aria-label="${esc(e.name)} 비교에서 제외">${esc(e.name)} ×</button>`).join('')}${list.length<3?'<a href="#/">+ 상품 더 담기</a>':''}</div>`
 +(list.length<2?'<p class="notice">하나 더 담으면 차이를 나란히 보여줘요.</p>':summaryCards(list,metrics))
 +`<p class="notice warning">${new Set(list.map(e=>e.benchmark)).size>1?'서로 다른 지수·자산을 비교하고 있어요. 수익률 차이는 운용 능력 순위가 아닙니다.':'같은 지수를 추종해도 보수·분배금·거래가격은 달라질 수 있어요.'} 기본 정보는 서로 다른 기준일의 과거 자료이며 현재 비용·규모 순위를 의미하지 않습니다.</p>`
 +`<section class="panel"><h2>최근 1년 가격 흐름</h2>${chart(list)}<div class="table-wrap" tabindex="0" role="region" aria-label="상세 자료 표 · 가로 스크롤"><table class="cmp-table"><caption>선택한 ETF 비교 · <span class="diff-badge">다름</span> 표시는 값이 서로 다른 항목</caption><thead><tr><th scope="col">항목</th>${list.map((e,i)=>`<th scope="col"><i class="cmp-dot" style="background:${seriesColors[i]}"></i><a href="#/etf/${e.ticker}">${esc(e.name)}</a></th>`).join('')}</tr></thead><tbody>${table}</tbody></table></div><p class="muted">총보수에는 모든 거래 비용이 포함되지 않습니다. 거래량만으로 체결 품질을 판단할 수 없어요.</p></section>`+presetButtons();}
function descriptionStatus(e){
 if(!e.reading)return '';
 return `<section class="notice" aria-label="설명 자료 확인 상태"><strong>${e.prices.length<2?'설명 자료 · 가격 미확보':'설명 자료 기준일'}</strong><p>자료 기준일 ${esc(e.sourceAsOf||'미확보')} · 출처 확인일 ${esc(e.checkedAt)}<br>${esc(compositionAge({asOf:e.sourceAsOf}))}. 현재 명칭·구성·비용은 최신 공식 자료에서 다시 확인하세요.</p><a href="${url(e.sourceUrl)}" target="_blank" rel="noopener noreferrer">설명의 공식 근거 ↗</a></section>`;
}
function detail(ticker){const e=funds.find(x=>x.ticker===ticker);if(!e)return heading('NOT FOUND','상품을 찾지 못했어요')+'<a href="#/explore">탐색으로 돌아가기</a>';const h=e.distributionHistory;return `<a class="back-link" href="${esc(lastCatalog)}">← 목록으로 돌아가기</a>`+heading('ETF OVERVIEW',esc(e.name),`${e.ticker} · ${esc(e.issuer)}`)+notice()+`<p class="notice">${esc(e.description)}</p>${descriptionStatus(e)}<div class="actions">${button(e)}<a href="#/compare">비교 보기 →</a><a href="${url(e.sourceUrl)}" target="_blank" rel="noopener noreferrer">상품 공식 자료 ↗</a></div>${detailGuide(e)}${composition(e)}${nameGuide(e)}<section class="panel section"><h2>상품 기본 정보</h2><dl>${[['유형',esc(e.productType)],['추종지수',esc(e.benchmark)],['최근 종가',F.money(e.price)]].map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl><a href="#/learn/fee">보수 읽는 법 →</a></section><section class="panel section"><h2>최근 1년 가격 흐름</h2>${chart([e])}</section><section class="panel section"><h2>확인한 분배금 내역</h2>${h?`<p>전체 지급 이력이 아닌 일부 내역입니다. 세전 1좌당 금액이며 지급 기준일은 분배락일과 다릅니다.</p><p class="source">확인 ${esc(h.checkedAt)} · <a href="${url(h.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(h.sourceName)} ↗</a></p><div class="table-wrap" tabindex="0" role="region" aria-label="상세 자료 표 · 가로 스크롤"><table><caption>${esc(e.name)} 일부 지급 내역</caption><thead><tr><th>지급 기준일</th><th>실제 지급일</th><th>1좌당 금액</th></tr></thead><tbody>${[...e.distributions].reverse().map(d=>`<tr><td>${d.recordDate}</td><td>${d.paymentDate}</td><td>${F.money(d.amountPerShare)}</td></tr>`).join('')}</tbody></table></div>`:'<p>분배금 자료 미확보. 지급액이 0원이라는 뜻은 아닙니다.</p>'}<p class="muted">이 내역으로 연간 분배율을 계산하지 않으며 가격 차트에도 합산하지 않습니다.</p><a href="#/learn/distribution">분배금 이해하기 →</a></section>${dataAvailability(e)}${similarProducts(e)}${movedTogether(e)}${factorSection(e)}`}
/** Only a dated, validated fund-specific snapshot is rendered as holdings. */
/** Explain only terms present in the registered product name. */
function nameGuide(e){
 const terms=[['미국','미국 시장을 투자 대상으로 삼는다는 뜻이에요. 국내 상장 여부와 투자 지역은 달라요.'],['선물','현물을 직접 보유하는 대신 선물 계약을 활용해요. 계약 교체 비용 등으로 현물 수익률과 달라질 수 있어요.'],['(H)','환율 변동 영향을 줄이는 환헤지 전략을 뜻해요. 환율 영향을 완전히 없애거나 원금을 보장하지는 않아요.'],['합성','주로 거래 상대방과의 파생상품 계약으로 목표 수익률을 구현해요. 계약 상대방 위험도 확인해요.'],['액티브','비교지수 대비 초과성과 등을 목표로 운용 판단을 반영해요. 실제 운용 목표는 설명서에서 확인해요.'],['단기채권','만기가 짧은 채권에 투자해요. 금리와 발행자의 신용 위험이 남아 있어요.']];
 return `<section class="panel section"><h2>ETF 이름 풀어보기</h2><p><b>${esc(e.name.split(' ')[0])}</b>는 ${esc(e.issuer)}의 ETF 브랜드예요.</p><dl>${terms.filter(([term])=>e.name.includes(term)).map(([term,text])=>`<div><dt>${esc(term)}</dt><dd>${esc(text)}</dd></div>`).join('')}<div><dt>투자 기준</dt><dd>${esc(e.benchmark||'미확보')}</dd></div></dl><small>이름은 첫 단서예요. 정확한 투자 대상과 운용 방식은 <a href="${url(e.sourceUrl)}" target="_blank" rel="noopener noreferrer">공식 상품 자료 ↗</a>에서 확인해요.</small></section>`;
}
/** Age uses the source date, never the date on which we checked the source. */
function compositionAge(h, today=new Date()){
 const age=Math.floor((today.getTime()-Date.parse(h?.asOf))/86400000);
 if(!Number.isFinite(age)||age<0)return '자료 기준일 확인 필요';
 return age>=180?'오래된 자료 · 기준일로부터 180일 이상 경과':'과거 자료 · 현재 구성과 다를 수 있어요';
}
function composition(e){
 const h=window.ETF_FUNDAMENTALS?.holdings?.[e.ticker];
 const valid=h&&/^\d{4}-\d{2}-\d{2}$/.test(h.asOf)&&Number.isFinite(Date.parse(h.asOf))&&h.asOf<=h.checkedAt&&/^https:\/\//.test(h.sourceUrl)&&typeof h.complete==='boolean'&&Array.isArray(h.items)&&h.items.length>0&&h.items.every(x=>typeof x.name==='string'&&Number.isFinite(x.weight)&&x.weight>=0&&x.weight<=100)&&h.items.reduce((v,x)=>v+x.weight,0)<=100;
 const reading='<p class="muted">앞에서 읽은 투자 대상이 자료에 어떻게 나타나는지 확인해 보세요.</p>';
 const dated=h?`<p class="notice"><b>${esc(compositionAge(h))}</b><br>자료 기준일 ${esc(h.asOf)} · 출처 확인일 ${esc(h.checkedAt)}<br><small>180일은 이 사이트의 재확인 표시 기준입니다. 최근 자료도 현재 구성을 보장하지 않아요.</small></p>`:'';
 if(h?.kind==='structure'&&/^https:\/\//.test(h.sourceUrl)&&Number.isFinite(Date.parse(h.asOf)))return `<section class="panel section"><p class="eyebrow">04 / EVIDENCE</p><h2>구성자료로 확인해요</h2>${dated}${reading}<p>${esc(h.note)}</p><p class="muted">실제 편입 비중표가 아닌 공식 자료의 투자 구조 설명입니다. 가격 갱신으로 이 자료가 자동 갱신되지는 않아요.</p><a href="${url(h.sourceUrl)}" target="_blank" rel="noopener noreferrer">구성 방식 공식 자료 ↗</a></section>`;
 return `<section class="panel section"><p class="eyebrow">04 / EVIDENCE</p><h2>구성자료로 확인해요</h2>${reading}${dated}${valid?`<p>비중은 공식 자료에 표시된 구성 비율이에요. ${e.group==='goldspot'?'금 현물 보유 비중이에요. 선물처럼 계약을 교체하지 않지만 보관비용이 들어요.':e.category==='commodity'?'선물 비중은 현물 보유 비중과 다르며 계약 교체가 필요해요.':e.category==='cash'?'합성 금리형은 담보·편입 자산과 수익률을 교환하는 계약을 함께 봐야 해요.':e.category==='bonds'?'채권은 비중뿐 아니라 만기와 금리 민감도를 함께 봐야 해요.':'같은 비율로 주가가 움직여도 비중이 큰 종목의 영향이 더 클 수 있어요.'}</p><ol class="holdings-list">${h.items.map(x=>`<li><div><span>${esc(x.name)}</span><b>${x.weight.toFixed(2)}%</b></div><meter min="0" max="100" value="${x.weight}" aria-label="${esc(x.name)} 비중 ${x.weight}%">${x.weight}%</meter></li>`).join('')}</ol><p class="muted">${h.complete?`공시 기준일의 구성 전체(${h.items.length}개 항목)입니다. 이후 구성은 바뀔 수 있어요.`:`공식 자료에서 확인한 ${h.items.length}개 항목입니다. 전체 구성은 아니며 종목과 비중은 바뀔 수 있어요.`} 가격 갱신과 별도로 확인한 자료입니다. ${esc(h.note||'')}</p><a href="${url(h.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(h.sourceName)} ↗</a>`:`<p class="notice">기준일이 확인된 구성종목·비중 자료는 아직 확보하지 못했어요.</p><p>${e.category==='cash'?'합성 ETF는 담보 자산만 보고 투자 대상을 판단하기 어려워요. 비교지수와 장외파생상품 계약을 함께 확인해요.':e.category==='commodity'?'선물 ETF는 기업 목록보다 선물 계약의 만기와 교체 방식을 살펴봐요.':e.category==='bonds'?'채권은 발행 주체·만기·신용도와 편입 비중을 함께 살펴봐요.':'공식 자료의 구성종목과 상위 종목 비중을 함께 확인해요. 같은 지수를 따르는 다른 ETF의 비중을 이 상품의 비중으로 대신하지 않습니다.'}</p><a href="${url(e.sourceUrl)}" target="_blank" rel="noopener noreferrer">공식 상품 자료에서 구성 확인 ↗</a>`}</section>`;
}
function detailGuide(e){
 const g=R.productGuide(e);
 return `<section class="panel section"><p class="eyebrow">UNDERSTAND THIS ETF</p><h2 id="reading-title">어디에 투자하는 ETF인가요?</h2><div class="feature-grid"><div><small>투자 유형</small><strong>${esc(groups[e.group]||categories[e.category])}</strong></div><div><small>투자 시장</small><strong>${esc(markets[e.region]||e.region)}</strong></div><div><small>추종지수</small><strong>${esc(e.benchmark||'미확보')}</strong></div></div><ol class="reading-flow"><li><span class="reading-step" aria-hidden="true">01</span><div><h3>어디에 투자하나요?</h3><p>${esc(g.target)}</p></div></li><li><span class="reading-step" aria-hidden="true">02</span><div><h3>어떤 영향을 받나요?</h3><p>${esc(g.drivers)}</p></div></li><li><span class="reading-step" aria-hidden="true">03</span><div><h3>무엇을 주의해야 하나요?</h3><p>${esc(R.explanation(e).risk)}</p><details><summary>매수 전 확인할 항목</summary><p>${esc(g.check)}</p></details></div></li></ol><p class="muted">상품 구조에 대한 설명이며 오늘의 등락 원인을 분석한 결과는 아닙니다.</p><a href="#/learn/${g.lesson}">관련 개념 배우기 →</a><details class="detail-reading" id="evidence"><summary>설명의 근거자료 확인하기</summary><p><a href="${url(e.sourceUrl)}" target="_blank" rel="noopener noreferrer">상품 공식 자료 ↗</a> · 투자 대상·추종지수·상품 구조</p>${e.asOf?`<p><a href="https://finance.naver.com/item/main.naver?code=${e.ticker}" target="_blank" rel="noopener noreferrer">NAVER 가격 자료 ↗</a> · 종가·거래량</p>`:'<p>가격·거래량 미확보</p>'}<dl>${['expenseRatio','aum','inceptionDate'].map((key,i)=>`<div><dt>${['총보수','순자산','상장일'][i]}</dt><dd>${fundamental(e,key)}</dd></div>`).join('')}</dl><p class="muted">각 자료의 기준일과 확인일을 함께 살펴보세요.</p></details></section>`;
}

function dataAvailability(e){
 const history=e.distributionHistory;
 return `<section class="panel section"><h2>어디까지 확인된 자료인가요?</h2><a href="#/data?ticker=${e.ticker}">이 상품의 갱신 현황 →</a><dl><div><dt>가격·거래량</dt><dd>${e.asOf?esc(e.asOf)+' 기준 · NAVER 종가':'미확보 · 설명 자료만 제공'}<small>실시간 시세가 아닙니다.</small></dd></div>${['expenseRatio','aum','inceptionDate'].map((key,i)=>`<div><dt>${['총보수','순자산','상장일'][i]}</dt><dd>${fundamental(e,key)}</dd></div>`).join('')}<div><dt>분배금</dt><dd>${history?`일부 ${e.distributions.length}건 확인<small>지급 기준일 ${e.distributions[0].recordDate} ~ ${e.distributions.at(-1).recordDate}</small><small>확인 ${history.checkedAt} · <a href="${url(history.sourceUrl)}" target="_blank" rel="noopener noreferrer">공식 지급 내역 ↗</a></small>`:'미확보 · 지급액이 0원이라는 뜻이 아닙니다.'}</dd></div><div><dt>NAV·추적오차</dt><dd>미확보 · 계산하지 않습니다.</dd></div></dl><p class="muted">가격 갱신은 보수·순자산·분배금 확인일을 갱신하지 않습니다. 과거 자료를 현재 값으로 판단하지 말고 공식 자료를 다시 확인해 주세요.</p></section>`;
}
/** Show sourced snapshots without inferring policies from names or payment events. */
function peerComposition(e){
 const h=window.ETF_FUNDAMENTALS?.holdings?.[e.ticker];
 if(!h||!/^https:\/\//.test(h.sourceUrl||'')||!Number.isFinite(Date.parse(h.asOf)))return '미확보';
 const valid=h.kind!=='structure'&&Array.isArray(h.items)&&h.items.length&&h.items.every(x=>typeof x.name==='string'&&Number.isFinite(x.weight)&&x.weight>=0&&x.weight<=100)&&h.items.reduce((sum,x)=>sum+x.weight,0)<=100;
 return `${valid?`일부 ${h.items.length}개 항목 확인<ul>${h.items.slice(0,3).map(x=>`<li>${esc(x.name)} ${x.weight.toFixed(2)}%</li>`).join('')}</ul>`:'편입 종목·비중 미확보 · 투자 구조 설명만 확인'}<small>자료 기준일 ${esc(h.asOf)} · 확인 ${esc(h.checkedAt||'미확보')}</small><small>${esc(compositionAge(h))}</small><a href="${url(h.sourceUrl)}" target="_blank" rel="noopener noreferrer">구성 출처 ↗</a>`;
}
function peerDifferences(e,other){
 const rows=[
  ['총보수',x=>fundamental(x,'expenseRatio')],
  ['순자산',x=>fundamental(x,'aum')],
  ['기타비용·거래비용',()=> '미확보'],
  ['환헤지 정책',()=> '미확보 · 상품명만으로 판정하지 않아요.'],
  ['분배 방식·주기',x=>'미확보'+(x.distributionHistory?`<small>일부 지급 ${x.distributions.length}건 확인 · 정기 지급 정책을 뜻하지 않아요.</small><a href="${url(x.distributionHistory.sourceUrl)}" target="_blank" rel="noopener noreferrer">확인한 지급 내역 ↗</a>`:' · 지급액이 0원이라는 뜻은 아니에요.')],
  ['확인한 구성',peerComposition]
 ];
 return `<details class="peer-differences"><summary>비용·환헤지·분배·구성 차이 보기</summary><p>같은 지수를 따라도 실제 비용과 운용 방식은 다를 수 있어요. 확인된 자료를 나란히 읽어보세요.</p><div class="table-wrap" tabindex="0" role="region" aria-label="${esc(e.name)}과 ${esc(other.name)} 특성 비교 · 가로 스크롤"><table><caption>같은 지수 ETF의 확인 자료 비교</caption><thead><tr><th scope="col">확인 항목</th><th scope="col">${esc(e.name)}<small>현재 상품</small></th><th scope="col">${esc(other.name)}</th></tr></thead><tbody>${rows.map(([label,render])=>`<tr><th scope="row">${label}</th><td>${render(e)}</td><td>${render(other)}</td></tr>`).join('')}</tbody></table></div><p class="muted">총보수는 전체 비용이 아닙니다. 자료 기준일이 다르면 현재의 비용 차이로 해석하지 마세요. 구성은 일부 과거 자료로, 같은 날짜의 전체 내역이 아니므로 종목 중복률이나 운용 차이를 계산하지 않습니다.</p><p class="muted">환헤지 정책·분배 주기는 확인된 항목별 자료가 없어 미확보로 표시합니다. 미확보는 두 상품의 정책이 같다는 뜻이 아닙니다.</p><div class="actions"><a href="${url(e.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(e.name)} 공식 자료 ↗</a><a href="${url(other.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(other.name)} 공식 자료 ↗</a></div></details>`;
}
function similarProducts(e){
 const list=R.peers(e,funds);
 return `<section class="panel section"><h2>같은 지수의 ETF 비교하기</h2><p>추종지수·자산 종류·지역·전략·상품유형이 같은 등록 상품만 연결합니다. 성과 순위가 아닙니다. 총보수·규모·자료 기준일을 확인한 뒤 두 상품을 비교해요. 총보수는 전체 투자 비용과 다르며, 기준일이 다른 수치로 우열을 판단하지 않아요.</p>${list.length?list.map(x=>`<div class="peer-row"><div><a href="#/etf/${x.ticker}">${esc(x.name)}</a><small> · ${esc(x.issuer)}</small><p>같은 투자 기준: ${esc(x.benchmark)}</p>${peerDifferences(e,x)}</div><button class="secondary" data-peer="${e.ticker}:${x.ticker}" aria-label="${esc(e.name)}과 ${esc(x.name)} 비교">이 상품과 비교 →</button></div>`).join(''):'<p class="notice">현재 등록 목록에는 같은 기준의 다른 상품이 없습니다. 시장에 비교 상품이 없다는 뜻은 아닙니다.</p><a href="#/explore">전체 등록 상품 둘러보기 →</a>'}${list.length?'<p class="muted">버튼을 누르면 기존 비교 목록을 이 두 상품으로 바꿉니다.</p>':''}</section>`;
}
function comparePair(value){
 const [first,second]=String(value).split(':'),e=funds.find(x=>x.ticker===first);
 if(!e||!R.peers(e,funds).some(x=>x.ticker===second))return false;
 selected=new Set([first,second]);location.hash='#/compare';return true;
}
function learn(){return heading('SURF SCHOOL','처음이라 궁금한 것들','상품을 고르기 전에, 한 가지씩 이해해 봐요.')+topicCards()+`<a class="panel section corr-entry" href="#/correlation"><p class="eyebrow">DATA LESSON</p><h2>가격이 함께 움직인 정도 →</h2><p>등록 ETF끼리 최근 1년 동안 얼마나 같은 방향으로 움직였는지 지도로 봐요.</p></a><div class="learn-grid">${terms.map(([id,t,b],i)=>`<article class="panel" id="term-${id}"><p class="eyebrow">LESSON ${String(i+1).padStart(2,'0')}</p><h2>${t}</h2><p>${b}</p></article>`).join('')}</div><p class="notice">상품별 위험은 공식 설명서를 확인하세요. <a href="#/method">이 사이트의 출처와 계산 기준 →</a></p>`}
/** Co-movement data from scripts/build_similarity.py; never computed in the browser. */
let S=window.ETF_SIMILARITY;
function simIndex(){return S&&Array.isArray(S.tickers)?Object.fromEntries(S.tickers.map((t,i)=>[t,i])):{};}
function fundName(t){return funds.find(e=>e.ticker===t)?.name||t;}
function corrColor(v){const t=Math.max(-1,Math.min(1,v)),c=t>=0?[53,91,125]:[201,144,68],a=Math.abs(t);return `rgb(${c.map(x=>Math.round(255+(x-255)*a)).join(',')})`;}
function corrWords(v){return v>=.9?'거의 함께 움직였어요':v>=.6?'대체로 같은 방향이었어요':v>=.3?'약하게 같은 방향이었어요':v>-.3?'관련이 적었어요':'반대로 움직인 편이에요';}
const exclusionText={low_volatility:'가격 변동이 연 1% 미만이라 상관계수가 의미 없는 잡음이 돼요',short_history:'상장 후 기간이 짧아 1년 비교에 필요한 주간 자료가 부족해요',no_prices:'가격 자료가 없어요'};
function corrBasis(){return `<p class="notice">가격 기준 ${esc(S.start)} ~ ${esc(S.end)} · 최근 ${S.weeks}주 주간 종가 변화 · 분배금 재투자 미반영 · 매일 가격 갱신 때 다시 계산해요.</p>`;}
function correlationPage(){
 const intro=heading('LEARN · CORRELATION','가격이 함께 움직인 정도','최근 1년 동안 주간 가격 변화가 얼마나 같은 방향이었는지(상관계수)를 보여줘요.');
 if(!S?.tickers?.length)return intro+'<p class="notice">상관 자료를 불러오지 못했어요.</p>';
 const n=S.tickers.length,names=S.tickers.map(fundName),cell=19,L=200,T=200;
 let svg=`<svg width="${L+n*cell+88}" height="${T+n*cell+4}" role="img" aria-label="등록 ETF ${n}개의 가격 상관 히트맵">`;
 names.forEach((nm,i)=>{svg+=`<text x="${L-6}" y="${T+i*cell+cell*.7}" text-anchor="end">${esc(nm)}</text><text transform="translate(${L+i*cell+cell*.7},${T-6}) rotate(-55)">${esc(nm)}</text>`;});
 S.corr.forEach((row,i)=>row.forEach((v,j)=>{svg+=Number.isFinite(v)?`<rect class="corr-cell" data-i="${i}" data-j="${j}" x="${L+j*cell}" y="${T+i*cell}" width="${cell}" height="${cell}" fill="${corrColor(v)}"><title>${esc(names[i])} · ${esc(names[j])}: ${v.toFixed(2)}</title></rect>`:`<rect x="${L+j*cell}" y="${T+i*cell}" width="${cell}" height="${cell}" fill="#f1f3f5"><title>계산 불가</title></rect>`;}));
 const params=new URLSearchParams((location.hash||'').split('?')[1]||''),base=S.tickers.includes(params.get('base'))?params.get('base'):S.tickers[0],bi=simIndex()[base];
 const rows=S.corr[bi].map((v,j)=>[v,j]).filter(([v,j])=>j!==bi&&Number.isFinite(v)).sort((a,b)=>b[0]-a[0]);
 const excluded=S.excluded.map(x=>`<li>${esc(fundName(x.ticker))} · ${esc(exclusionText[x.reason]||x.reason)}${Number.isFinite(x.annualVol)?` (연 변동 ${(x.annualVol*100).toFixed(2)}%)`:''}</li>`).join('');
 return intro+`<p class="muted" style="max-width:760px">1에 가까우면 함께 오르내렸고, 0 근처면 관련이 적었어요. <b>비슷하게 움직였다고 구성이 같은 것은 아니에요.</b> 추천이나 순위가 아니며 앞으로도 같게 움직인다는 뜻이 아니에요.</p>${corrBasis()}
 <section class="panel section corr-desktop"><div class="corr-wrap"><div class="corr-map" tabindex="0" role="region" aria-label="상관 히트맵 · 가로 스크롤">${svg}</svg></div>
 <aside><h2>읽는 법</h2><div class="corr-scale">${Array.from({length:21},(_,i)=>`<span style="background:${corrColor(i/10-1)}"></span>`).join('')}</div><div class="corr-scale-l"><span>−1 반대로</span><span>0 관련 적음</span><span>+1 함께</span></div>
 <div id="corr-pair" class="notice" aria-live="polite">칸에 마우스를 올리면 두 상품의 값이 보여요. 누르면 두 상품을 비교해요.</div>
 <p class="muted small-note">비슷하게 움직인 상품끼리 가까이 오도록 정렬했어요. 대각선을 따라 진하게 뭉친 블록이 함께 움직인 그룹이에요.</p></aside></div></section>
 <section class="panel section corr-mobile"><p class="muted small-note">가운데 선이 0이에요. 오른쪽은 함께, 왼쪽은 반대로 움직였어요.</p><label class="corr-pick">기준 상품<select id="corr-base">${S.tickers.map(t=>`<option value="${t}"${t===base?' selected':''}>${esc(fundName(t))}</option>`).join('')}</select></label>
 <ol class="corr-bars">${rows.map(([v,j])=>`<li><a href="#/etf/${S.tickers[j]}">${esc(names[j])}</a><b>${v.toFixed(2)}</b><span class="corr-bar" aria-hidden="true"><i style="${v>=0?`left:50%;width:${v*50}%`:`right:50%;width:${-v*50}%`};background:${corrColor(v>=0?Math.max(v,.35):Math.min(v,-.35))}"></i></span></li>`).join('')}</ol></section>
 <section class="panel section"><h2>계산에서 뺀 상품 ${S.excluded.length}개</h2><p>금리형·단기채는 따르는 금리와 비용으로 비교해요. <a href="#/guide?topic=cash">금리형 살펴보기 →</a></p><ul>${excluded}</ul></section>
 <p class="notice">같은 지수 상품끼리는 상관이 ${S.peerMin} 이상이어야 정상이에요. 이 기준은 가격 자료가 깨지지 않았는지 확인하는 데도 써요. <a href="#/method">계산 기준 →</a></p>`;
}
function movedTogether(e){
 const idx=simIndex();if(!S||!S.tickers)return '';
 const head='<section class="panel section"><h2>비슷하게 움직인 다른 상품</h2>';
 const ex=S.excluded.find(x=>x.ticker===e.ticker);
 if(ex)return head+`<p class="notice">이 상품은 가격 상관 비교에서 뺐어요. ${esc(exclusionText[ex.reason]||ex.reason)}.</p></section>`;
 if(!(e.ticker in idx))return '';
 const peers=new Set(R.peers(e,funds).map(x=>x.ticker)),i=idx[e.ticker];
 const list=S.corr[i].map((v,j)=>[v,S.tickers[j]]).filter(([v,t])=>t!==e.ticker&&!peers.has(t)&&Number.isFinite(v)&&v>=.8).sort((a,b)=>b[0]-a[0]).slice(0,3);
 const body=list.length?list.map(([v,t])=>{const x=funds.find(f=>f.ticker===t);return `<div class="peer-row"><div><a href="#/etf/${t}">${esc(x?.name||t)}</a><small> · ${esc(x?.issuer||'')}</small><p>상관 ${v.toFixed(2)} · ${corrWords(v)}<br><small>${e.benchmark&&x?.benchmark?`투자 기준이 달라요: ${esc(e.benchmark)} / ${esc(x.benchmark)}`:`투자 기준: ${esc(e.benchmark||'미확보')} / ${esc(x?.benchmark||'미확보')} · 같은 지수인지 확인되지 않았어요`}</small></p></div><button class="secondary" data-corr-pair="${e.ticker}:${t}">두 상품 비교 →</button></div>`;}).join(''):'<p>최근 1년 동안 상관 0.8 이상으로 함께 움직인 다른 상품이 없어요.</p>';
 return head+`<p>같은 지수로 확인된 상품(위 목록)을 빼고, 최근 1년 주간 가격이 상관 0.8 이상으로 함께 움직인 상품을 최대 3개 보여줘요. 움직임이 비슷해도 투자 대상과 위험은 다를 수 있고, 추천이 아니에요.</p>${body}<a href="#/correlation?base=${e.ticker}">전체 상관 지도에서 보기 →</a></section>`;
}
function selectPair(a,b){if(a===b||!funds.some(e=>e.ticker===a)||!funds.some(e=>e.ticker===b))return;selected=new Set([a,b]);notify('두 상품을 비교 목록에 담았어요.');location.hash='#/compare';}
/** Factor exposure model from scripts/build_factors.py; explains past movement, never predicts. */
let FX=window.ETF_FACTORS;
const pct1=v=>`${(v*100).toFixed(1)}%`;
function factorSection(e){
 if(!FX?.etfs)return '';
 const head='<section class="panel section factor-card"><div class="factor-head"><h2>이 상품을 움직인 요인</h2><span class="badge">ML 요인 분석</span></div>';
 const foot=`<p class="muted small-note">${esc(FX.start)} ~ ${esc(FX.end)} 주간 가격으로 과거 관계를 설명한 모델이에요. 앞으로의 움직임을 예측하거나 추천하지 않아요. <a href="#/method">계산 기준 →</a></p></section>`;
 const ex=FX.excluded.find(x=>x.ticker===e.ticker);
 if(ex)return head+`<p class="notice">${ex.reason==='short_history'?`상장 후 주간 자료가 ${ex.weeks}주라 요인 분석에 필요한 104주에 못 미쳐요.`:ex.reason==='low_volatility'?'가격 변동이 연 1% 미만이라 요인 분석에서 뺐어요. 금리형·단기채는 따르는 금리와 비용으로 비교해요.':'가격 자료가 없어 요인 분석에서 뺐어요.'}</p>`+foot;
 const m=FX.etfs[e.ticker];if(!m)return '';
 const label=id=>FX.factors.find(f=>f.id===id)?.label||id;
 if(m.factorProxy){const ids=FX.factors.filter(f=>f.proxies[0]===e.ticker).map(f=>label(f.id));return head+`<p>이 상품은 ${ids.length?ids.map(x=>`‘${esc(x)}’`).join(', ')+' 요인을 만드는 ':'요인 계산의 '}기준 상품이에요. 다른 상품이 이 요인에 얼마나 반응했는지 재는 데 써요.</p>`+foot;}
 if(!m.show)return head+`<p>다섯 가지 시장 요인으로는 이 상품의 움직임을 잘 설명하지 못했어요. 새 기간에서의 설명력(표본 밖 R²)은 ${m.r2OutOfSample.toFixed(2)}, 표시 기준은 ${FX.showR2} 이상이에요. 개별 종목이나 업종처럼 다른 요인의 영향이 커요.</p>`+foot;
 const rows=FX.factors.map(f=>[f.id,m.shares[f.id]]).sort((a,b)=>b[1]-a[1]);
 const [top]=rows,beta=m.betas[top[0]],dir=beta>=0?'같은':'반대';
 const parts=[...rows.filter(([,v])=>v>=.005).map(([id,v])=>({id,name:label(id),v})),{id:'rest',name:'요인으로 설명되지 않는 부분',v:Math.max(0,1-m.r2InSample)}];
 const total=parts.reduce((a,p)=>a+p.v,0)||1,tiny=rows.filter(([,v])=>v<.005).map(([id])=>label(id));
 const seg=parts.map(p=>{const w=p.v/total*100,txt=w>=9?pct1(p.v):'';return `<span class="seg-part f-${p.id}" style="flex-basis:${w.toFixed(2)}%" tabindex="0" title="${esc(p.name)} ${pct1(p.v)}" aria-label="${esc(p.name)} ${pct1(p.v)}">${txt}</span>`;}).join('');
 const legend=parts.map(p=>`<li><i class="f-${p.id}"></i>${esc(p.name)}${p.v/total*100<9?` <b>${pct1(p.v)}</b>`:''}</li>`).join('');
 const fmt2=v=>(v<=-.005?'−':'')+Math.abs(v).toFixed(2);
 const table=FX.factors.map(f=>`<tr><th scope="row">${esc(f.label)}</th><td>${m.shares[f.id]<=-.0005?'−':''}${pct1(Math.abs(m.shares[f.id]))}</td><td>${fmt2(m.betas[f.id])}</td><td>${fmt2(m.recentBetas[f.id])}</td></tr>`).join('');
 return `<section class="panel section factor-card"><div class="factor-head"><h2>이 상품을 움직인 요인</h2><span class="badge">ML 요인 분석</span></div>
 <div class="factor-hero"><div class="factor-figure"><strong>${pct1(m.r2InSample)}</strong><span>다섯 가지 시장 요인으로 설명된 주간 가격 변동</span></div>
 <p class="factor-lead"><i class="f-${top[0]}" aria-hidden="true"></i>가장 큰 요인은 <b>${esc(label(top[0]))}</b>이에요. ${esc(label(top[0]))}이 1% 움직일 때 이 상품은 평균 <b>${Math.abs(beta).toFixed(2)}%</b> ${dir} 방향으로 움직였어요.</p></div>
 <div class="seg" role="img" aria-label="주간 가격 변동의 구성: ${parts.map(p=>`${esc(p.name)} ${pct1(p.v)}`).join(', ')}">${seg}</div>
 <ul class="seg-legend">${legend}</ul>${tiny.length?`<p class="muted small-note">영향이 거의 없었던 요인: ${tiny.map(esc).join(', ')}</p>`:''}
 <div class="factor-stats"><div><span>새 기간 예측 설명력</span><strong>${m.r2OutOfSample.toFixed(2)}</strong><small>학습에 쓰지 않은 기간에서 잰 R²</small></div><div><span>기준 모델</span><strong>${fmt2(m.baselineR2OutOfSample)}</strong><small>국내 주식 하나만 쓴 모델의 같은 지표</small></div></div>
 ${m.driftFlag?`<p class="notice">최근 ${FX.driftWeeks}주의 요인 민감도가 전체 기간과 크게 달라졌어요. 최근 시장에서는 관계가 바뀌었을 수 있어요.</p>`:''}
 <details><summary>숫자로 보기</summary><div class="table-wrap"><table><caption>요인별 설명 비중과 민감도</caption><thead><tr><th scope="col">요인</th><th scope="col">설명 비중</th><th scope="col">민감도 β (전체)</th><th scope="col">민감도 β (최근 ${FX.driftWeeks}주)</th></tr></thead><tbody>${table}</tbody></table></div><p class="muted small-note">민감도는 요인이 1% 움직일 때 이 상품이 평균 몇 % 움직였는지예요. 채권처럼 변동이 작은 요인은 민감도 숫자가 커 보여도 실제 영향은 설명 비중으로 보는 게 정확해요.</p></details>`+foot.replace('<p class="muted small-note">','<p class="muted small-note factor-foot">');
}
function method(){return heading('OUR COMPASS','정보 제공 기준과 한계','상품의 구조와 공개 자료를 이해하고 직접 비교하는 학습 도구입니다.')+`<section class="panel"><h2>무엇을 제공하나요?</h2><p>사용자가 선택한 주제·시장·지수에 일치하는 등록 상품을 표시합니다. 개인의 재산, 투자 기간, 손실 수용도에 따라 적합성을 판단하거나 상품을 추천하지 않습니다.</p><p>매수·매도 시점, 투자 비중, 목표 수익률을 제시하지 않으며 주문·계좌 연결·가입 중개 기능을 제공하지 않습니다. 현재 유료 자문, 상품 제휴 수수료, 대가성 노출 순위는 없습니다.</p><p>비교 기준과 자료 시점은 화면에 표시합니다. 성과 순위가 아니며 과거 수익률은 미래 성과를 보장하지 않습니다. 공식 자료 링크는 원문 확인을 위한 것입니다.</p><p>설문 기반 후보 선정 기능은 중단했습니다. 이 안내만으로 법적 적합성을 보장하는 것은 아니며, 수익화·개인화·거래 연결을 추가하기 전에 별도 검토가 필요합니다.</p></section><section class="panel section"><h2>자료와 계산의 범위</h2><p>추가 설명 상품은 가격·보유비중·현재 비용을 확보한 상품과 구분합니다. 오래된 공식 자료 기반 설명은 최신 정책을 재확인해야 합니다. 설명 자료가 있다는 사실이 데이터 재배포 허가를 뜻하지 않습니다.</p><p>NAVER 일별 종가·거래량의 저장 자료를 사용합니다. 가격은 ${funds[0]?.asOf||'미확보'} 기준이며 평일 한국시간 19:23 예약 갱신 설정이 있으며, 실제 실행 상태는 가격 안내와 갱신 기록에서 확인할 수 있습니다. 기본 정보는 2026-09-24~25에 수동 확인한 운용사·거래소 자료로, 각 항목에 원래 기준일을 표시합니다.</p><p>상품별 가격 이력을 따로 보관하며 비교는 선택한 상품 모두에 있는 거래일만 사용합니다. 최근 1년은 공통 마지막 관측일에서 달력상 12개월 전 이하의 가장 가까운 관측 종가를 기준으로 합니다. 수익률 = 마지막 가격 ÷ 시작 가격 − 1. 최대낙폭 = 각 가격 ÷ 그때까지 최고 가격 − 1의 최솟값입니다.</p><p>가격 상관은 최근 52주 동안 각 주 마지막 종가의 로그 변화로 계산한 피어슨 상관계수입니다. 미국 자산 상품은 국내 장 마감 시각과 미국 거래 시간이 달라 일간 비교가 왜곡되므로 주간으로 계산합니다. 주간 변동이 연 1% 미만인 금리형·단기채와 26주 미만 자료는 제외합니다. 같은 지수 상품끼리 0.98 미만이면 가격 자료 오류를 의심합니다. <a href="#/correlation">가격 상관 지도 →</a></p><p>요인 분석은 상품의 주간 로그 수익률을 국내 주식(KODEX 200), 미국 주식(TIGER 미국S&amp;P500 − 원·달러), 원·달러(TIGER 미국달러SOFR금리액티브), 국내 채권(KODEX 국고채3년), 금(ACE KRX금현물 − 원·달러) 다섯 요인에 회귀한 결과입니다. 요인을 표준화한 Ridge 회귀를 쓰고, 페널티는 시간 순서를 지키는 walk-forward 검증으로 고릅니다. 모델의 표본 밖 설명력 중앙값이 국내 주식 하나만 쓴 기준 모델보다 높을 때만 결과를 바꾸고, 상품별로는 표본 밖 R²가 0.3 이상일 때만 표시합니다. 막대는 각 요인이 설명한 분산 비중(β × 공분산 ÷ 분산)입니다. 과거 관계의 설명이며 예측이나 추천이 아닙니다.</p><p>분배금 재투자, 세금, 거래비용은 별도 계산하지 않습니다. 가격 조정 이력은 독립 검증하지 않아 경제적 총수익률로 해석할 수 없습니다. NAV·지수 시계열이 없어 추적오차도 계산하지 않습니다.</p><p>보수·순자산의 자료 날짜는 상품마다 다르고 일부는 수년 전 자료입니다. 현재 값은 링크된 공식 자료에서 다시 확인하세요. 미확보를 0으로 대체하지 않습니다.</p><p>답변과 비교 목록은 현재 페이지의 메모리에서만 처리합니다. 로그인·서버 저장·분석 추적 도구가 없습니다.</p></section><section class="panel section"><h2>상품별 공식 출처</h2>${funds.map(e=>`<p><a href="${url(e.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(e.name)} ↗</a> · <a href="#/etf/${e.ticker}">항목별 기준일 확인</a></p>`).join('')}</section>`}
function dataStatus(){
 const H=window.ETFHealth;
 if(!H)return heading('DATA STATUS','갱신 현황을 불러오지 못했어요')+'<button data-retry>다시 불러오기</button>';
 const params=new URLSearchParams(location.hash.split('?')[1]||''),ticker=params.get('ticker');
 const search=params.get('query')||'',state=params.get('state')||'all';
 const rows=H.rows(funds,window.ETF_FUNDAMENTALS),shown=rows.filter(r=>(!ticker||r.ticker===ticker)&&(!search||(r.name+' '+r.ticker).toLowerCase().includes(search.toLowerCase()))&&(state==='all'||r.status===state));
 const grouped=new Map();for(const r of shown){if(!grouped.has(r.ticker))grouped.set(r.ticker,[]);grouped.get(r.ticker).push(r);}
 const matches=funds.filter(e=>grouped.has(e.ticker)),pages=Math.max(1,Math.ceil(matches.length/20));
 const page=Math.min(pages,Math.max(1,Math.floor(Number(params.get('page'))||1))),visible=matches.slice((page-1)*20,page*20);
 const pageLink=n=>{const p=new URLSearchParams(params);p.set('page',n);return '#/data?'+p;};
 const filters=`<form novalidate id="health-filters" class="panel filters"><label>상품명·종목코드<input name="search" value="${esc(search)}" type="search" placeholder="예: KODEX 또는 069500"></label>${filterSelect('state','자료 상태',Object.fromEntries(['재확인 필요','미확보','날짜 확인 필요','출처 확인 필요','기록 확인'].map(s=>[s,s])),state)}${ticker?`<input type="hidden" name="ticker" value="${esc(ticker)}">`:''}<button type="submit">검색</button><a href="#/data">전체 보기</a></form>`;
 const pagination=`<nav class="actions" aria-label="자료 목록 페이지">${page>1?`<a href="${pageLink(page-1)}">← 이전</a>`:''}<span>${page} / ${pages} 페이지 · ${matches.length}개 상품 · 페이지당 최대 20개</span>${page<pages?`<a href="${pageLink(page+1)}">다음 →</a>`:''}</nav>`;
 const counts=rows.reduce((out,r)=>(out[r.status]=(out[r.status]||0)+1,out),{});
 return heading('DATA STATUS','자료 갱신 현황','기준일은 자료가 나타내는 시점, 확인일은 출처를 열어 확인한 날입니다.')+notice()+filters+`<section class="panel section"><h2>자동 가격 갱신과 수동 자료 확인</h2><p>등록된 모든 상품의 일별 종가를 자동 수집합니다. 상장일이 늦은 상품은 상장 이후 가격만 있습니다. 보수·순자산·구성·분배 자료는 공식 원문을 수동 확인하며, 가격 수집으로 날짜를 변경하지 않습니다.</p><p>총보수·순자산은 기준일 31일, 구성·정책은 180일, 분배금 내역은 확인일 31일이 지나면 재확인이 필요합니다. 상장일은 고정 정보여서 기간 만료가 없습니다.</p><small>사이트 관리 기준이며 자료 정확성이나 최신성을 보장하는 기준은 아닙니다. ‘기록 확인’도 실시간 자료를 뜻하지 않습니다.</small><p>점검일 ${H.today()} (한국시간) · ${Object.entries(counts).map(([s,n])=>esc(s)+' '+n+'건').join(' · ')}</p></section><section class="section"><h2>${ticker?'선택 상품':'등록 상품 전체'} · ${shown.length}개 항목</h2>${ticker?'<a href="#/data">전체 상품 현황 보기 →</a>':''}${pagination}${visible.map(e=>`<details class="panel section" ${ticker?'open':''}><summary>${esc(e.name)} · ${grouped.get(e.ticker).filter(r=>r.status!=='기록 확인').length}개 항목 확인 필요</summary><a href="#/etf/${e.ticker}">상품 상세 →</a><dl class="health-list">${grouped.get(e.ticker).map(r=>`<div><dt>${r.label}</dt><dd><strong>${r.status}</strong><small>자료 기준일 ${esc(r.asOf||'미확보')} · 출처 확인일 ${esc(r.checkedAt||'미확보')}${r.basis==='checkedAt'?' · 확인일로 점검':''}</small>${r.sourceUrl?`<a href="${url(r.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(r.sourceName||'출처 확인 필요')} ↗</a>`:''}</dd></div>`).join('')}</dl></details>`).join('')||'<p class="empty">등록된 상품이 없습니다. <a href="#/data">전체 현황 보기</a></p>'}</section>`;
}
function readCatalogState(arg='') {
 const params=new URLSearchParams((location.hash||'').split('?')[1]||'');
 category=Object.hasOwn(categories,params.get('category'))?params.get('category'):Object.hasOwn(categories,arg)?arg:'all';
 group=Object.hasOwn(groups,params.get('group'))?params.get('group'):Object.hasOwn(groups,arg)?arg:'all';
 region=Object.hasOwn(markets,params.get('region'))?params.get('region'):'all';
 query=params.get('query')||'';
 catalogView=params.get('view')==='returns'?'returns':'basic';
 lastCatalog=location.hash;
}
function catalogLink(data){return '#/explore?'+new URLSearchParams({category:data.category||'all',group:data.group||'all',region:data.region||'all',query:(data.query||'').trim(),view:catalogView}).toString();}
function render(focus=true){
 const [,route='',arg='']=(location.hash||'#/').split('?')[0].split('/');
 if(route==='explore')readCatalogState(arg);
 if(route==='compare')readCompareParam();
 if(route==='guide'){lastCatalog=location.hash;catalogView=new URLSearchParams((location.hash||'').split('?')[1]||'').get('view')==='returns'?'returns':'basic';}
 const retired=()=>heading('ETF INFORMATION','설문 기반 상품 추천은 제공하지 않습니다','투자 목적·기간·손실 수용도에 따른 상품 선정 기능은 중단했습니다. 관심 있는 투자 주제로 직접 탐색하세요.')+'<a class="button" href="#/guide">투자 주제 살펴보기 →</a>';
 main.innerHTML=({guide,types,questionnaire:retired,result:retired,explore,compare,learn,correlation:correlationPage,method,data:dataStatus}[route]|| (route==='etf'?()=>detail(arg):route===''?home:()=>heading('NOT FOUND','페이지를 찾지 못했어요')+'<a href="#/">홈으로 돌아가기</a>'))();
 document.title=(main.querySelector('h1')?.textContent||'나의 첫 ETF, 이해하고 선택하기')+' · ETF Surf';
 document.getElementById('count').textContent=selected.size;
 renderTray();
 document.querySelectorAll('nav a').forEach(a=>{if(a.hash.split('?')[0]==='#/'+(route==='etf'?'':route==='result'||route==='questionnaire'||route==='guide'||route==='types'||route==='correlation'?'learn':route==='explore'?'':route))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 if(focus)main.focus({preventScroll:true});
 if(route==='learn'&&arg){document.getElementById('term-'+arg)?.scrollIntoView()}else if(focus)window.scrollTo(0,0);
}
let toastTimer;function notify(text){clearTimeout(toastTimer);document.getElementById('toast').textContent=text;toastTimer=setTimeout(()=>document.getElementById('toast').textContent='',3500)}
/** Compare state lives in the URL (#/compare?t=a,b) so refresh and shared links keep it. */
function compareHash(){return '#/compare'+(selected.size?'?t='+[...selected].join(','):'');}
function readCompareParam(){const t=new URLSearchParams((location.hash||'').split('?')[1]||'').get('t');if(t==null)return;
 const ids=[...new Set(t.split(','))].filter(id=>funds.some(e=>e.ticker===id)).slice(0,3);selected=new Set(ids);}
function setSelection(ids,message){selected=new Set(ids.filter(id=>funds.some(e=>e.ticker===id)).slice(0,3));history.replaceState(null,'',compareHash());if(location.hash.split('?')[0]!=='#/compare')location.hash=compareHash();else render(false);if(message)notify(message);}
function renderTray(){const el=document.getElementById('tray');if(!el)return;const onCompare=(location.hash||'').startsWith('#/compare');
 const nav=document.querySelector?.('nav a[href^="#/compare"]');if(nav)nav.setAttribute('href',compareHash());
 if(!selected.size||onCompare){el.hidden=true;el.innerHTML='';return;}
 const list=funds.filter(e=>selected.has(e.ticker));el.hidden=false;
 el.innerHTML=`<div class="tray-in"><strong>비교 ${list.length}/3</strong><div class="tray-chips">${list.map(e=>`<span class="chip">${esc(e.name)}<button data-select="${e.ticker}" aria-label="${esc(e.name)} 비교에서 빼기">×</button></span>`).join('')}</div><a class="button" href="${compareHash()}">${list.length<2?'1개 더 담으면 비교해요':'비교하기 →'}</a></div>`;}
// Updating selection in place preserves expanded explanations and unfinished form inputs.
function updateSelection(){
 document.getElementById('count').textContent=selected.size;
 main.querySelectorAll('[data-select]').forEach(control=>{
  const chosen=selected.has(control.dataset.select);
  if(control.type==='checkbox')control.checked=chosen;
  else if(control.dataset.compact){control.setAttribute('aria-pressed',chosen);control.textContent=chosen?'✓ 담김':'+ 비교';}
  else {control.setAttribute('aria-pressed',chosen);control.textContent=chosen?'비교에서 제외':'비교에 담기';}
 });
 renderTray();
 main.querySelectorAll('.compare-bar').forEach(node=>{node.outerHTML=bar();});
}
function toggleSelection(id){
 if(!funds.some(e=>e.ticker===id))return;
 const removing=selected.has(id);
 if(removing)selected.delete(id);
 else if(selected.size<3)selected.add(id);
 else {updateSelection();notify('최대 3개까지 비교할 수 있어요. 먼저 하나를 제외해 주세요.');return;}
 if((location.hash||'').split('?')[0]==='#/compare'){
  history.replaceState(null,'',compareHash());
  const y=window.scrollY;render(false);window.scrollTo(0,y);
  (main.querySelector('[data-select]')||main.querySelector('.empty a'))?.focus({preventScroll:true});
 }else updateSelection();
 notify(`${funds.find(e=>e.ticker===id).name} ${removing?'비교에서 제외했어요.':'비교에 담았어요.'} 현재 ${selected.size}개 선택.`);
}
main.addEventListener('click',event=>{
 if(event.target.closest('[data-retry]')){location.reload();return;}
 const corrCell=event.target.closest('rect.corr-cell');if(corrCell){selectPair(S.tickers[corrCell.dataset.i],S.tickers[corrCell.dataset.j]);return;}
 const corrPair=event.target.closest('[data-corr-pair]');if(corrPair){selectPair(...corrPair.dataset.corrPair.split(':'));return;}
 if(event.target.closest('[data-clear-search]')){
  const input=main.querySelector('[name="query"]');input.value='';query='';
  const data=Object.fromEntries(new FormData(document.getElementById('filters')));
  history.pushState(null,'',catalogLink(data));render(false);
  main.querySelector('[name="query"]')?.focus({preventScroll:true});return;
 }
 const view=event.target.closest('[data-view]');
 if(view){
  catalogView=view.dataset.view==='returns'?'returns':'basic';
  const params=new URLSearchParams((location.hash||'').split('?')[1]||'');params.set('view',catalogView);
  history.replaceState(null,'',(location.hash||'#/').split('?')[0]+'?'+params);
  lastCatalog=location.hash;
  const list=location.hash.startsWith('#/guide')?(()=>{const d=discoveryState();return d.base.filter(e=>d.group==='all'||subtype(e)===d.group||e.group===d.group);})():C.filterEtfs(funds,{category,query,group,region});
  view.closest('.catalog').outerHTML=catalogTable(list);
  main.querySelector(`[data-view="${catalogView}"]`)?.focus({preventScroll:true});return;
 }
 if(event.target.closest('[data-evidence]')){event.preventDefault();document.getElementById('evidence')?.scrollIntoView();return;}
 const peer=event.target.closest('[data-peer]');if(peer){comparePair(peer.dataset.peer);return;}
 const grp=event.target.closest('[data-select-group]');
 if(grp){const ids=funds.filter(e=>e.group===grp.dataset.selectGroup).map(e=>e.ticker);const left=ids.slice(3).map(id=>funds.find(e=>e.ticker===id).name);
  setSelection(ids,left.length?`최대 3개까지 비교해요. ${left.join(', ')}은(는) 빠졌어요. 비교 화면에서 바꿀 수 있어요.`:'');return;}
 const preset=event.target.closest('[data-preset]');if(preset){setSelection(preset.dataset.preset.split(','));return;}
 const control=event.target.closest('button[data-select]');if(control)toggleSelection(control.dataset.select);
});
main.addEventListener('input',event=>{
 if(event.target.id!=='home-q')return;
 const q=event.target.value.trim().slice(0,40),st={...homeState(),q};
 const params=new URLSearchParams();if(st.tab!=='all')params.set('tab',st.tab);if(q)params.set('q',q);
 history.replaceState(null,'','#/'+(params.toString()?'?'+params:''));
 const box=document.getElementById('home-groups');if(box)box.innerHTML=homeGroups(st);
 main.querySelector('.tab-desc')&&(main.querySelector('.tab-desc').textContent=q?`"${q}" 검색 결과예요.`:homeTabs.find(x=>x[0]===st.tab)[3]);
});
document.getElementById('tray')?.addEventListener('click',event=>{const b=event.target.closest('button[data-select]');if(b)toggleSelection(b.dataset.select);});
main.addEventListener('change',event=>{
 if(event.target.id==='corr-base'){location.hash='#/correlation?base='+encodeURIComponent(event.target.value);return;}
 if(event.target.matches('input[data-select]'))toggleSelection(event.target.dataset.select);
 if(event.target.closest('#discovery')&&event.target.name==='topic'){
  const select=event.target.form.elements.market;
  const available=Object.entries(markets).filter(([key])=>topicFunds(event.target.value).some(e=>e.region===key));
  select.innerHTML='<option value="all">전체</option>'+available.map(([key,label])=>`<option value="${key}">${label}</option>`).join('');
 }
});
main.addEventListener('input',event=>{
 if(event.target.name==='query')main.querySelector('[data-clear-search]').hidden=!event.target.value;
 if(event.target.closest('#guide')){
  const form=document.getElementById('guide');answers=Object.fromEntries(new FormData(form));
  const key=event.target.name;
  if(event.target.getAttribute('aria-invalid')==='true'){
   document.getElementById('error-'+key).textContent='';
   form.querySelectorAll(`[name="${key}"]`).forEach(input=>input.setAttribute('aria-invalid','false'));
  }
 }
 if(event.target.name==='monthly'&&event.target.getAttribute('aria-invalid')==='true')validateForm(event.target.form,Object.fromEntries(new FormData(event.target.form)),false);
});
main.addEventListener('mouseover',event=>{
 const c=event.target.closest('rect.corr-cell'),box=document.getElementById('corr-pair');if(!c||!box)return;
 const i=+c.dataset.i,j=+c.dataset.j,v=S.corr[i][j];
 box.innerHTML=`<b>${esc(fundName(S.tickers[i]))}</b><br>· <b>${esc(fundName(S.tickers[j]))}</b><div class="corr-big">${v.toFixed(2)}</div>${i===j?'같은 상품':corrWords(v)}${i===j?'':'<br><small>칸을 누르면 두 상품을 비교해요.</small>'}`;
});
main.addEventListener('compositionstart',()=>{composing=true;});
main.addEventListener('compositionend',()=>{composing=false;});
main.addEventListener('keydown',event=>{if(event.key==='Enter'&&(event.isComposing||composing))event.preventDefault();});
function showScenario(data){const out=document.getElementById('scenario-result');if(!out)return;try{const e=funds.find(x=>x.ticker===data.ticker),s=R.scenario(e,{monthly:Number(data.monthly),months:Number(data.months)});if(!s){out.innerHTML='<p class="notice warning">선택한 기간의 가격 이력이 부족합니다.</p>';return}out.innerHTML=`<div class="scenario-output"><h3>${esc(e.name)} · 과거 ${s.monthCount}회 납입</h3><dl><div><dt>누적 투자금</dt><dd>${F.money(s.invested)}</dd></div><div><dt>마지막 평가금액</dt><dd>${F.money(s.value)}</dd></div><div><dt>손익</dt><dd>${F.money(s.profit)} (${F.percent(s.return)})</dd></div><div><dt>시나리오 최대낙폭</dt><dd>${F.percent(s.mdd)}</dd></div><div><dt>보유 수량 · 잔여 현금</dt><dd>${F.number(s.units)}좌 · ${F.money(s.cash)}</dd></div></dl><p class="muted">계산 기간 ${s.start} ~ ${s.end}. 첫 달 첫 관측 거래일부터 매월 첫 관측 거래일 종가로 매수합니다. 같은 금액을 과거에 투자했다는 가상 계산이며 실제 체결 내역이 아닙니다.</p></div>`}catch(e){out.innerHTML=`<p class="notice warning">${esc(e.message)}</p>`}}
function validateForm(form,data,focus=true){
 let first;
 if(form.id==='guide')questions.forEach(([key])=>{
  const missing=!data[key],message=document.getElementById('error-'+key);
  message.textContent=missing?'한 가지 답변을 선택해 주세요.':'';
  form.querySelectorAll(`[name="${key}"]`).forEach(input=>{input.setAttribute('aria-invalid',missing);if(missing&&!first)first=input;});
 });
 if(form.id==='scenario'){
  const input=form.elements.monthly,value=Number(data.monthly);
  const invalid=!data.monthly||!Number.isFinite(value)||value<1000||value>100000000||value%1000!==0;
  input.setAttribute('aria-invalid',invalid);
  document.getElementById('monthly-error').textContent=invalid?'1,000원부터 1억원까지 1,000원 단위로 입력해 주세요.':'';
  if(invalid)first=input;
 }
 if(first){if(focus)first.focus();return false;}return true;
}
main.addEventListener('submit',event=>{
 event.preventDefault();if(composing)return;
 const form=event.target,data=Object.fromEntries(new FormData(form));
 if(!validateForm(form,data))return;
 if(form.id==='health-filters'){location.hash='#/data?'+new URLSearchParams({query:data.search.trim(),state:data.state,...(data.ticker?{ticker:data.ticker}:{})});}
 else if(form.id==='discovery'){location.hash=discoveryLink({topic:data.topic,market:data.market},'all');}
 else if(form.id==='guide'){answers={};location.hash='#/guide';}
 else if(form.id==='filters'){
  history.pushState(null,'',catalogLink(data));render(false);
  main.querySelector('.result-count')?.focus({preventScroll:true});
 }else if(form.id==='scenario')showScenario(data);
});
window.addEventListener('hashchange',()=>render());render(false);

document.querySelector('[data-skip]')?.addEventListener('click',event=>{event.preventDefault();main.focus();main.scrollIntoView();});
