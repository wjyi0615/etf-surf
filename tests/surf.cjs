const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx={window:{},console,Date,URLSearchParams};vm.createContext(ctx);
for(const f of ['prices','fundamentals','data-core','rules','data-health','similarity','factors'])vm.runInContext(fs.readFileSync(`docs/${f}.js`,'utf8'),ctx);
const C=ctx.window.ETFCore,R=ctx.window.SurfRules,funds=C.catalog(ctx.window.ETF_DATA);
assert.equal(funds.length,20);
let cases=0;
for(const goal of R.choices.goal)for(const horizon of R.choices.horizon)for(const risk of R.choices.risk)for(const market of R.choices.market){
 const result=R.recommend({goal,horizon,risk,market},funds);cases++;
 if(horizon==='short'||risk==='none')assert.equal(result.funds.length,0);
 else if(risk==='cautious')assert.ok(result.funds.every(e=>e.category==='bonds'));
 else {assert.ok(result.funds.every(e=>e.category==='equity'));if(market!=='any')assert.ok(result.funds.every(e=>e.region===market));if(goal==='income')assert.ok(result.funds.every(e=>e.strategy==='dividend'));}
 assert.ok(result.funds.every(e=>!['commodity','theme'].includes(e.category)));
}
assert.throws(()=>R.recommend({},funds));
assert.throws(()=>R.recommend({goal:'growth',horizon:'long',risk:'invented',market:'any'},funds));
assert.equal(R.recommend({goal:'income',horizon:'long',risk:'accept',market:'us'},funds).funds.length,3);
assert.equal(R.recommend({goal:'growth',horizon:'long',risk:'accept',market:'any'},[]).funds.length,0);
// Dates and drawdown: zero-based price path, no deposits/distributions.
const synthetic={dates:['2024-01-01','2024-06-01','2025-01-01'],prices:[100,120,90]};
assert.ok(Math.abs(R.performance(synthetic).mdd+.25)<1e-10);
assert.ok(Math.abs(R.performance(synthetic).total+.1)<1e-10);
assert.equal(R.performance({dates:['2025-01-01','2025-02-01'],prices:[100,101]}),null);
for(const e of funds){const p=R.performance(e);assert.ok(Number.isFinite(p.total));assert.ok(p.mdd<=0);}
const scenario=R.scenario(funds.find(e=>e.ticker==='069500'),{monthly:100000,months:12});
assert.equal(scenario.monthCount,12);
assert.ok(scenario.invested===1200000 && Number.isFinite(scenario.value));
assert.equal(R.scenario(funds[0],{monthly:100000,months:36}).invested,3600000);
assert.equal(R.scenario(funds[0],{monthly:100000,months:60}),null);
assert.ok(scenario.start<=scenario.end);
assert.throws(()=>R.scenario(funds[0],{monthly:100,months:12}));
assert.throws(()=>R.scenario(funds[0],{monthly:100000,months:24}));
const elements={main:{innerHTML:'',focus(){},addEventListener(){},querySelector(){return null},querySelectorAll(){return []}},count:{},toast:{}};
Object.assign(ctx,{document:{getElementById:id=>elements[id]||null,querySelectorAll:()=>[],querySelector:()=>null},location:{hash:'#/'},history:{replaceState(){}},setTimeout:()=>0,clearTimeout(){}});
Object.assign(ctx.window,{addEventListener(){},scrollTo(){}});
vm.runInContext(fs.readFileSync('docs/app.js','utf8'),ctx);
assert.ok(elements.main.innerHTML.includes('무엇에 투자하는지부터'));assert.ok(elements.main.innerHTML.includes('class="etf-row"'));
ctx.window.ETF_UPDATE={state:'failed',attemptedAt:'2026-09-25T10:00:00Z'};
assert.ok(vm.runInContext('notice()',ctx).includes('마지막 정상 가격'));
assert.equal((fs.readFileSync('docs/index.html','utf8').match(/<!doctype html>/gi)||[]).length,1);
assert.ok(!fs.readFileSync('docs/index.html','utf8').includes('#/basket'));
for(const route of ['guide','explore','compare','learn','method','result','missing']){ctx.location.hash='#/'+route;vm.runInContext('render(false)',ctx);assert.ok(elements.main.innerHTML.length>20);}
vm.runInContext("answers={goal:'growth',horizon:'long',risk:'accept',market:'korea'}",ctx);
for(const route of ['result','questionnaire']){
 ctx.location.hash='#/'+route;vm.runInContext('render(false)',ctx);
 assert.ok(elements.main.innerHTML.includes('설문 기반 상품 추천은 제공하지 않습니다'));
 assert.ok(!elements.main.innerHTML.includes('KODEX 200'));
 assert.ok(!elements.main.innerHTML.includes('<form'));
}
for(const e of funds){ctx.location.hash='#/etf/'+e.ticker;vm.runInContext('render(false)',ctx);assert.ok(elements.main.innerHTML.includes(e.ticker));}
ctx.location.hash='#/etf/360750';vm.runInContext('render(false)',ctx);assert.ok(elements.main.innerHTML.includes('0.0068%'));
vm.runInContext("selected.add('069500');selected.add('114260');selected.add('161510')",ctx);
ctx.location.hash='#/compare';vm.runInContext('render(false)',ctx);assert.ok(elements.main.innerHTML.includes('<polyline'));assert.ok(elements.main.innerHTML.includes('서로 다른'));
// Invalid snapshot still leaves lessons available.
const invalid={...ctx.window.ETF_DATA,dates:[]};assert.throws(()=>C.catalog(invalid));
const kodex=funds.find(e=>e.ticker==='069500');
assert.equal(R.peers(kodex,funds).length,3);
assert.equal(R.peers(funds.find(e=>e.ticker==='132030'),funds).length,0);
assert.equal(R.peers(kodex,[{...kodex,ticker:'999999',productType:'레버리지'}]).length,0);
assert.equal(R.peers(kodex,[{...kodex,ticker:'999999',benchmark:'다른 지수'}]).length,0);
vm.runInContext("selected=new Set(['114260','132030','161510'])",ctx);
assert.equal(vm.runInContext("comparePair('069500:102110')",ctx),true);
assert.equal(ctx.location.hash,'#/compare');
assert.equal(vm.runInContext("selected.size",ctx),2);
assert.equal(vm.runInContext("comparePair('069500:132030')",ctx),false);
assert.equal(vm.runInContext("comparePair('999999:102110')",ctx),false);
for(const e of funds){
 ctx.location.hash='#/etf/'+e.ticker;vm.runInContext('render(false)',ctx);
 assert.ok(elements.main.innerHTML.includes('어떤 영향을 받나요?'));
 assert.ok(elements.main.innerHTML.includes('어디까지 확인된 자료'));
}
ctx.location.hash='#/etf/132030';vm.runInContext('render(false)',ctx);
assert.ok(elements.main.innerHTML.includes('선물'));
assert.ok(elements.main.innerHTML.includes('같은 기준의 다른 상품이 없습니다'));
ctx.location.hash='#/etf/161510';vm.runInContext('render(false)',ctx);
assert.ok(elements.main.innerHTML.includes('일부 8건 확인'));
for(const file of ['index.html','style.css','icon.svg','app.js','rules.js','data-core.js','prices.js','fundamentals.js'])assert.ok(fs.statSync('docs/'+file).size>0);
console.log(`${cases} questionnaire combinations; missing/conflicting inputs; price drawdown; all ETF details; routes and comparison passed.`);
// Every questionnaire outcome keeps the beginner path honest, including no candidates.
for(const goal of R.choices.goal)for(const horizon of R.choices.horizon)for(const risk of R.choices.risk)for(const market of R.choices.market){
 const a={goal,horizon,risk,market},r=R.recommend(a,funds);
 vm.runInContext('answers='+JSON.stringify(a),ctx);
 const html=vm.runInContext('result()',ctx);
 assert.ok(html.includes('내 답변부터 돌아봐요'));
 if(r.kind!=='candidates'){assert.ok(!html.includes('data-peer='));assert.ok(!html.includes('id="scenario"'));}
 else {
  assert.ok(html.indexOf('02 / UNDERSTAND')<html.indexOf('03 / EXPLORE'));
  assert.ok(html.indexOf('03 / EXPLORE')<html.indexOf('04 / COMPARE'));
  assert.ok(html.includes('선택 전에, 세 가지'));
  const beforeMore=html.split('나머지 후보')[0];
  assert.equal((beforeMore.match(/<article class="card">/g)||[]).length,Math.min(3,r.funds.length));
  for(const fund of r.funds)assert.ok(html.includes(fund.ticker));
  const pairs=[...html.matchAll(/data-peer="([^"]+)"/g)];
  for(const [,pair] of pairs){const [a,b]=pair.split(':');assert.ok(R.peers(funds.find(e=>e.ticker===a),r.funds).some(e=>e.ticker===b));}
 }
}
console.log('Beginner result flow: all answer combinations, hidden extra candidates and valid peer pairs passed.');
// Expanded taxonomy, peer identity and differing listing dates.
assert.equal(C.filterEtfs(funds,{group:'sp500'}).length,3);
assert.equal(C.filterEtfs(funds,{group:'nasdaq'}).length,2);
assert.equal(C.filterEtfs(funds,{group:'usdividend',region:'us'}).length,3);
assert.equal(C.filterEtfs(funds,{category:'cash'}).length,2);
assert.equal(C.filterEtfs(funds,{group:'sp500',region:'korea'}).length,0);
for(const group of ['sp500','nasdaq','usdividend']){
 const list=C.filterEtfs(funds,{group});
 assert.equal(R.peers(list[0],funds).length,list.length-1);
 const aligned=R.comparison(list);
 assert.equal(aligned.length,list.length);
 assert.ok(aligned.every(s=>JSON.stringify(s.p.dates)===JSON.stringify(aligned[0].p.dates)));
}
assert.equal(R.peers(funds.find(e=>e.ticker==='459580'),funds).length,0);
assert.equal(R.peers(funds.find(e=>e.ticker==='153130'),funds).length,0);
assert.equal(R.scenario(funds.find(e=>e.ticker==='489250'),{monthly:100000,months:36}),null);
assert.equal(funds[0].dates[0],'2022-12-29');
assert.equal(funds.find(e=>e.ticker==='489250').dates[0],'2024-08-13');
const shifted=[{dates:['2024-01-01','2024-06-01','2025-01-01'],prices:[100,200,150]},{dates:['2024-01-01','2024-07-01','2025-01-01'],prices:[100,20,120]}];
const shared=R.comparison(shifted);
assert.equal(shared[0].p.dates.length,2);
assert.equal(shared[0].p.mdd,0); // Non-common intermediate observations are excluded.
assert.equal(R.comparison([shifted[0],{dates:['2024-12-01','2025-01-01'],prices:[100,110]}]).length,0);
for(const topic of ['sp500','nasdaq','usdividend','shortbond','rates']){
 ctx.location.hash='#/explore/'+topic;vm.runInContext('render(false)',ctx);
 assert.equal((elements.main.innerHTML.match(/class="product-name"/g)||[]).length,C.filterEtfs(funds,{group:topic}).length);
}
assert.ok(R.productGuide(funds.find(e=>e.ticker==='489250')).target.includes('미국'));
assert.ok(R.productGuide(funds.find(e=>e.ticker==='153130')).target.includes('짧은'));
assert.ok(R.productGuide(funds.find(e=>e.ticker==='423160')).target.includes('합성'));
console.log('Expanded catalog filters, same-index peers, listing dates and common-calendar metrics passed.');

ctx.location.hash='#/explore/all';vm.runInContext('render(false)',ctx);
assert.equal((elements.main.innerHTML.match(/class="product-name"/g)||[]).length,20);
for(const e of funds)assert.ok(elements.main.innerHTML.includes(`href="#/etf/${e.ticker}"`));
ctx.location.hash='#/explore?view=returns';vm.runInContext("render(false)",ctx);
assert.ok(elements.main.innerHTML.includes('1개월'));
assert.ok(elements.main.innerHTML.includes('분배금 재투자 수익률이 아니며'));

const holdingHtml=vm.runInContext("composition(funds.find(e=>e.ticker==='069500'))",ctx);
assert.ok(holdingHtml.includes('2026-03-31'));
assert.equal((holdingHtml.match(/<meter /g)||[]).length,10);
assert.ok(vm.runInContext("composition({...funds[0],ticker:'999999'})",ctx).includes('아직 확보하지'));
ctx.window.ETF_FUNDAMENTALS.holdings['069500'].items[0].weight=101;
assert.ok(vm.runInContext("composition(funds.find(e=>e.ticker==='069500'))",ctx).includes('아직 확보하지'));

for(const e of funds){
 const h=ctx.window.ETF_FUNDAMENTALS.holdings[e.ticker];
 assert.ok(h && h.asOf && h.sourceUrl.startsWith('https://'));
 if(e.ticker==='069500')continue; // Invalid-value fixture above deliberately mutates this snapshot.
 const html=vm.runInContext(`composition(funds.find(e=>e.ticker==='${e.ticker}'))`,ctx);
 assert.ok(!html.includes('아직 확보하지'));
 assert.equal((html.match(/<meter /g)||[]).length,h.items.length);
 if(h.kind==='structure')assert.ok(html.includes('실제 편입 비중표가 아닌'));
}
console.log('All 20 ETFs: 17 composition snapshots and 3 sourced structure descriptions passed.');
// Source age boundaries and conditional name explanations.
assert.match(vm.runInContext("compositionAge({asOf:'2026-01-01'},new Date('2026-06-30'))",ctx),/180일/);
assert.doesNotMatch(vm.runInContext("compositionAge({asOf:'2026-01-01'},new Date('2026-06-29'))",ctx),/180일/);
assert.match(vm.runInContext("compositionAge({asOf:'invalid'})",ctx),/확인 필요/);
for(const e of funds){
 const html=vm.runInContext(`nameGuide(funds.find(e=>e.ticker==='${e.ticker}'))`,ctx);
 assert.ok(html.includes('ETF 이름 풀어보기'));
 assert.equal(html.includes('환헤지 전략'),e.name.includes('(H)'));
 assert.equal(html.includes('계약 상대방 위험'),e.name.includes('합성'));
 const composition=vm.runInContext(`composition(funds.find(e=>e.ticker==='${e.ticker}'))`,ctx);
 assert.ok(composition.includes('자료 기준일'));
 const guide=vm.runInContext(`detailGuide(funds.find(e=>e.ticker==='${e.ticker}'))`,ctx);
 for(const label of ['어디에 투자하나요?','어떤 영향을 받나요?','무엇을 주의해야 하나요?'])assert.ok(guide.includes(label));
 assert.ok(guide.includes(R.explanation(e).risk));
 const detail=vm.runInContext(`detail('${e.ticker}')`,ctx);
 assert.ok(detail.indexOf('reading-title')<detail.indexOf('04 / EVIDENCE'));
 assert.ok(detail.indexOf('04 / EVIDENCE')<detail.indexOf('ETF 이름 풀어보기'));
}
console.log('Name explanations and source-age boundary checks passed.');
for(const choice of ['soon','later','unknown']){
 ctx.location.hash='#/types/'+choice;vm.runInContext('render(false)',ctx);
 for(const text of ['주식형','채권형','기대할 수 있는 점','손실 가능성'])assert.ok(elements.main.innerHTML.includes(text));
 assert.ok(!elements.main.innerHTML.includes('data-select='));
}
ctx.location.hash='#/types/invalid';vm.runInContext('render(false)',ctx);
assert.ok(elements.main.innerHTML.includes('관심 있는 주제'));
console.log('Three beginner paths and invalid-path fallback passed.');

for(const asset of ['all','equity','bonds','commodity','cash'])for(const market of ['all','korea','us','global']){
 ctx.location.hash='#/guide?asset='+asset+'&market='+market;
 vm.runInContext('render(false)',ctx);
 const state=vm.runInContext('discoveryState()',ctx);
 assert.ok(state.base.every(e=>(asset==='all'||e.category===asset||(asset==='equity'&&e.category==='theme'))&&(market==='all'||e.region===market)));
 assert.equal((elements.main.innerHTML.match(/class="product-name"/g)||[]).length,state.base.length);
}
ctx.location.hash='#/guide?asset=equity&market=us&group=sp500';vm.runInContext('render(false)',ctx);
assert.equal((elements.main.innerHTML.match(/class="product-name"/g)||[]).length,3);
ctx.location.hash='#/guide?asset=bonds&market=korea&group=sp500';
assert.equal(vm.runInContext('discoveryState().group',ctx),'all');
console.log('Self-directed filters, invalid combinations and exact candidate counts passed.');

// URL is the source of truth for the committed catalog state.
ctx.location.hash='#/explore?category=equity&region=us&group=sp500&query=TIGER&view=returns';
vm.runInContext('render(false)',ctx);
assert.equal((elements.main.innerHTML.match(/class="product-name"/g)||[]).length,1);
assert.ok(elements.main.innerHTML.includes('1개월'));
assert.ok(elements.main.innerHTML.includes('검색어 지우기'));
ctx.location.hash='#/etf/360750';vm.runInContext('render(false)',ctx);
assert.ok(elements.main.innerHTML.includes('query=TIGER'));
ctx.location.hash='#/explore?category=__proto__&group=constructor&region=invalid&view=invalid';
vm.runInContext('render(false)',ctx);
assert.equal(vm.runInContext('category',ctx),'all');
assert.equal(vm.runInContext('group',ctx),'all');
assert.equal(vm.runInContext('catalogView',ctx),'basic');
assert.equal((elements.main.innerHTML.match(/class="product-name"/g)||[]).length,20);
ctx.location.hash='#/guide?asset=equity&market=us&group=sp500&view=returns';
vm.runInContext('render(false)',ctx);
assert.ok(elements.main.innerHTML.includes('1개월'));
// Selection does not re-render the page and cannot exceed the existing limit.
const beforeSelection=elements.main.innerHTML;
vm.runInContext("selected=new Set();toggleSelection('069500');toggleSelection('102110');toggleSelection('148020');toggleSelection('152100')",ctx);
assert.equal(vm.runInContext('selected.size',ctx),3);
assert.equal(vm.runInContext("selected.has('152100')",ctx),false);
assert.equal(elements.main.innerHTML,beforeSelection);
assert.match(elements.toast.textContent,/최대 3개/);
vm.runInContext("toggleSelection('102110')",ctx);
assert.equal(vm.runInContext('selected.size',ctx),2);
assert.match(elements.toast.textContent,/제외/);
assert.ok(vm.runInContext('questionnaire()',ctx).includes('novalidate'));
assert.ok(vm.runInContext('scenarioBox(funds)',ctx).includes('monthly-error'));
console.log('URL filter restoration, invalid parameters, view persistence and in-place selection limit passed.');

// Topic entrances are separate from the unchanged source taxonomy.
for(const [topic,count,keys] of [
 ['equity',9,['kospi','sp500','nasdaq']],['bonds',3,['government','shortbond']],
 ['commodity',1,['gold']],['theme',1,['semiconductor']],
 ['dividend',4,['krdividend','usdividend']],['cash',2,['cd','kofr']]
]){
 ctx.location.hash='#/guide?topic='+topic;vm.runInContext('render(false)',ctx);
 assert.equal((elements.main.innerHTML.match(/class="product-name"/g)||[]).length,count);
 assert.deepEqual(Array.from(vm.runInContext('Object.keys(discoveryState().options)',ctx)).sort(),keys.sort());
 assert.ok(!elements.main.innerHTML.includes('discovery-table'));
}
for(const [group,ticker] of [['cd','459580'],['kofr','423160']]){
 ctx.location.hash='#/guide?topic=cash&group='+group;vm.runInContext('render(false)',ctx);
 assert.equal((elements.main.innerHTML.match(/class="product-name"/g)||[]).length,1);
 assert.ok(elements.main.innerHTML.includes('#/etf/'+ticker));
 assert.ok(elements.main.innerHTML.includes('선택됨'));
 ctx.location.hash='#/etf/'+ticker;vm.runInContext('render(false)',ctx);
 assert.ok(elements.main.innerHTML.includes('topic=cash'));
}
ctx.location.hash='#/guide?topic=bonds&market=us';vm.runInContext('render(false)',ctx);
assert.ok(elements.main.innerHTML.includes('이 조건에 맞는 등록 상품이 없어요'));
ctx.location.hash='#/learn';vm.runInContext('render(false)',ctx);
assert.equal((elements.main.innerHTML.match(/class="topic-card"/g)||[]).length,6,'topic guide entrances moved to 배우기');
console.log('Six topic entrances, actual subtypes, rates split, empty state and detail return passed.');
for(const e of funds)for(const peer of R.peers(e,funds)){
 const html=vm.runInContext(`peerDifferences(funds.find(e=>e.ticker==='${e.ticker}'),funds.find(e=>e.ticker==='${peer.ticker}'))`,ctx);
 for(const label of ['총보수','기타비용·거래비용','환헤지 정책','분배 방식·주기','확인한 구성','미확보','자료 기준일'])assert.ok(html.includes(label));
 assert.ok(html.includes(e.name.replaceAll('&','&amp;')));assert.ok(html.includes(peer.name.replaceAll('&','&amp;')));
 assert.ok(!html.includes('undefined'));assert.ok(!html.includes('NaN'));
}
assert.equal(vm.runInContext("peerComposition({ticker:'missing'})",ctx),'미확보');
console.log('All same-index pairs expose sourced differences and explicit missing fields.');
const H=ctx.window.ETFHealth,record={asOf:'2026-01-01',checkedAt:'2026-02-01',sourceName:'Official',sourceUrl:'https://example.com'};
assert.equal(H.status(null,31,'2026-02-01'),'미확보');
assert.equal(H.status(record,31,'2026-02-01'),'재확인 필요');
assert.equal(H.status(record,31,'2026-02-01','checkedAt'),'기록 확인');
assert.equal(H.status({...record,asOf:'2026-02-30'},31,'2026-03-01'),'날짜 확인 필요');
assert.equal(H.status({...record,checkedAt:'2027-01-01'},31,'2026-03-01'),'날짜 확인 필요');
assert.equal(H.status({...record,sourceUrl:''},31,'2026-03-01'),'출처 확인 필요');
assert.equal(H.status(record,null,'2026-09-27'),'기록 확인');
const raw=JSON.stringify(ctx.window.ETF_FUNDAMENTALS);
assert.equal(H.rows(funds,ctx.window.ETF_FUNDAMENTALS,'2026-09-27').length,140);
assert.equal(JSON.stringify(ctx.window.ETF_FUNDAMENTALS),raw);
ctx.location.hash='#/data?ticker=069500';vm.runInContext('render(false)',ctx);
assert.ok(elements.main.innerHTML.includes('7개 항목'));assert.ok(elements.main.innerHTML.includes('KODEX 200'));
console.log('Freshness boundaries, missing/invalid sources, read-only snapshots and data status route passed.');
ctx.location.hash='#/data?query=069500&state='+encodeURIComponent('미확보');vm.runInContext('render(false)',ctx);
assert.ok(elements.main.innerHTML.includes('3개 항목'));assert.ok(elements.main.innerHTML.includes('1개 상품'));
vm.runInContext('var savedFunds=funds;funds=Array.from({length:1100},(_,i)=>({...savedFunds[0],ticker:String(i).padStart(6,"0")}))',ctx);
ctx.location.hash='#/data?page=55';vm.runInContext('render(false)',ctx);
assert.equal((elements.main.innerHTML.match(/class="health-list"/g)||[]).length,20);
assert.ok(elements.main.innerHTML.includes('55 / 55'));
vm.runInContext('funds=savedFunds',ctx);
// Description-only catalog: never fabricate prices, peer matches or performance.
vm.runInContext(fs.readFileSync('docs/catalog-extra.js','utf8'),ctx);
const extras=ctx.window.ETF_CATALOG_EXTRA,expanded=C.withDescriptions(funds,extras);
assert.equal(expanded.length,funds.length+extras.length);assert.equal(extras.length,13);
assert.ok(expanded.some(e=>e.ticker==='411060'&&e.group==='goldspot'));
assert.equal(C.withDescriptions([],extras).length,13);
assert.throws(()=>C.withDescriptions(funds,[extras[0],extras[0]]));
assert.throws(()=>C.withDescriptions(funds,[{...extras[0],sourceUrl:'javascript:alert(1)'}]));
for(const e of expanded.filter(e=>e.reading)){
 assert.equal(e.price,null);assert.equal(e.prices.length,0);
 assert.equal(R.performance(e),null);assert.equal(R.scenario(e,{monthly:100000,months:12}),null);
 assert.equal(R.comparison([funds[0],e]).length,0);
 assert.equal(R.productGuide(e).target,e.description);
 assert.ok(!R.peers(e,expanded).some(p=>!p.benchmark));
}
vm.runInContext('funds=C.withDescriptions(funds,window.ETF_CATALOG_EXTRA)',ctx);
for(const e of extras){
 const html=vm.runInContext(`detail('${e.ticker}')`,ctx);
 assert.ok(html.includes('설명 자료 · 가격 미확보'));
 assert.ok(html.includes(e.reading.target));assert.ok(html.includes('가격 미확보 상품'));
 assert.ok(!html.includes('undefined'));assert.ok(!html.includes('NaN'));
}
ctx.location.hash='#/explore?query=일본';vm.runInContext('render(false)',ctx);
assert.equal((elements.main.innerHTML.match(/class="product-name"/g)||[]).length,0);
ctx.location.hash='#/guide?topic=bonds&market=us';vm.runInContext('render(false)',ctx);
assert.ok(elements.main.innerHTML.includes('0091C0'));
ctx.location.hash='#/guide?topic=cash&group=kofr';vm.runInContext('render(false)',ctx);
assert.equal((elements.main.innerHTML.match(/class="product-name"/g)||[]).length,2);
vm.runInContext("selected=new Set(['069500','0091C0'])",ctx);
assert.ok(vm.runInContext('compare()',ctx).includes('가격 미확보 상품'));
ctx.location.hash='#/explore?query=존재하지않는상품';vm.runInContext('render(false)',ctx);
assert.ok(elements.main.innerHTML.includes('검색 결과가 없어요'));
assert.ok(fs.readFileSync('docs/index.html','utf8').indexOf('catalog-extra.js')<fs.readFileSync('docs/index.html','utf8').indexOf('app.js'));
console.log('33-product catalog: descriptions, missing-price calculations, alphanumeric routes, markets, topics and mixed comparison passed.');

vm.runInContext(fs.readFileSync('docs/fundamentals.js','utf8'),ctx);
for(const e of expanded){
 const h=ctx.window.ETF_FUNDAMENTALS.holdings[e.ticker];
 assert.ok(h && h.sourceUrl && h.asOf && h.checkedAt,e.ticker);
 assert.ok(h.kind==='structure'||h.items.length>0,e.ticker);
 const html=vm.runInContext(`composition(funds.find(e=>e.ticker==='${e.ticker}'))`,ctx);
 assert.ok(html.includes(h.asOf));assert.ok(html.includes(h.sourceUrl.replaceAll("&","&amp;")),e.ticker+" "+h.sourceUrl);
 if(h.kind==='structure')assert.ok(html.includes('실제 편입 비중표가 아닌'));
 else {assert.ok(html.includes('holdings-list'));assert.ok(h.items.reduce((n,x)=>n+x.weight,0)<=100);}
}
assert.ok(!expanded.some(e=>['japan','europe'].includes(e.region)));
assert.equal(Object.values(ctx.window.ETF_FUNDAMENTALS.holdings).filter(h=>h.kind==='structure').length,5);
console.log('All 33 ETFs expose dated composition evidence: 28 holdings lists and 5 structure descriptions.');

// Schema 2 snapshot: one shared calendar, per-ETF start offsets, prices attached to description-first products.
{
 const days=['2026-01-02','2026-01-05','2026-01-06','2026-01-07'];
 const v2={schema_version:2,provider:'NAVER',price_basis:'Vendor Close',as_of:days[3],dates:days,
  universe:[ctx.window.ETF_DATA.universe[0]],
  series:{'069500':{start:0,prices:[100,101,102,103],volume:7},'411060':{start:2,prices:[200,210],volume:3}}};
 const [base]=C.catalog(v2);
 assert.deepEqual(Array.from(base.dates),days);assert.equal(base.volume,7);assert.equal(base.asOf,days[3]);
 const gold=C.withDescriptions([base],extras,v2).find(e=>e.ticker==='411060');
 assert.deepEqual(Array.from(gold.dates),days.slice(2));assert.equal(gold.price,210);assert.equal(gold.provenance.provider,'NAVER');
 assert.ok(gold.reading);assert.equal(gold.expenseRatio,0.0019);assert.equal(gold.inceptionDate,'2021-12-15');assert.equal(gold.metadata.aum.asOf,'2026-12-10');
 assert.equal(C.withDescriptions([base],extras,v2).find(e=>e.ticker==='229200').expenseRatio,null);
 const plain=C.withDescriptions([base],extras,v2).find(e=>e.ticker==='229200');
 assert.equal(plain.prices.length,0);assert.equal(plain.price,null);
 assert.throws(()=>C.catalog({...v2,series:{'069500':{start:1,prices:[100,101,102,103]}}}));
 assert.throws(()=>C.catalog({...v2,series:{'069500':{start:-1,prices:[100]}}}));
 assert.throws(()=>C.catalog({...v2,series:{}}));
 vm.runInContext('funds=C.withDescriptions(C.catalog('+JSON.stringify(v2)+'),window.ETF_CATALOG_EXTRA,'+JSON.stringify(v2)+')',ctx);
 const html=vm.runInContext("detail('411060')",ctx);
 assert.ok(html.includes('설명 자료 기준일'));assert.ok(!html.includes('설명 자료 · 가격 미확보'));
 assert.ok(!html.includes('undefined'));assert.ok(!html.includes('NaN'));
 assert.ok(vm.runInContext("detail('229200')",ctx).includes('설명 자료 · 가격 미확보'));
 console.log('Schema 2 snapshot: shared calendar offsets, priced description-first products and invalid offsets passed.');
}

const {report}=require('../scripts/audit_report.cjs');
const row=(status,extra={})=>({ticker:'069500',name:'KODEX 200',label:'총보수',status,asOf:'2026-03-31',checkedAt:'2026-09-24',sourceName:'공식|자료',sourceUrl:'https://example.com',...extra});
let r=report({evaluatedOn:'2026-12-11',summary:{},rows:[row('기록 확인'),row('미확보',{sourceUrl:null})]});
assert.equal(r.needsAttention,false);assert.ok(r.markdown.includes('## 출처·날짜 오류 (0)'));
r=report({evaluatedOn:'2026-12-11',summary:{},rows:[row('날짜 확인 필요',{asOf:null}),row('재확인 필요'),row('기록 확인')]});
assert.equal(r.needsAttention,true);assert.equal(r.blocking,1);assert.equal(r.stale,1);
assert.ok(r.markdown.includes('공식\\|자료'));assert.ok(r.markdown.includes('| — |'));
r=report({evaluatedOn:'2026-12-11',summary:{},rows:[]},{weeks:52,peerMin:.98,start:'a',end:'b',peerChecks:[{pair:['069500','102110'],benchmark:'KOSPI200',corr:.5,ok:false},{pair:['1','2'],corr:.99,ok:true}]});
assert.equal(r.needsAttention,true);assert.equal(r.blocking,1);assert.ok(r.markdown.includes('| 069500 | 102110 | KOSPI200 | 0.5 |'));
r=report({evaluatedOn:'2026-12-11',summary:{},rows:[]},{weeks:52,peerMin:.98,start:'a',end:'b',peerChecks:[{pair:['1','2'],corr:.99,ok:true}]});
assert.equal(r.needsAttention,false);assert.ok(r.markdown.includes('모두 정상'));
r=report({evaluatedOn:'x',summary:{},rows:[]},null,{driftWeeks:52,driftLimit:.5,etfs:{'091160':{driftFlag:true,drift:.9},'069500':{driftFlag:true,factorProxy:true,drift:1}}},[{as_of:'2026-12-11',model_version:'v1',median_r2_oos:'0.75',baseline_median_r2_oos:'0.1',gate_passed:'true'}]);
assert.equal(r.needsAttention,false,'drift alone is informational');assert.ok(r.markdown.includes('| 091160 | 0.9 |'));assert.ok(!r.markdown.includes('| 069500 |'));assert.ok(r.markdown.includes('배포 게이트 (통과)'));
r=report({evaluatedOn:'x',summary:{},rows:[]},null,null,[{as_of:'2026-12-12',model_version:'v1',median_r2_oos:'0.05',baseline_median_r2_oos:'0.1',gate_passed:'false'}]);
assert.equal(r.needsAttention,true);assert.equal(r.blocking,1);assert.ok(r.markdown.includes('이전 모델을 유지'));
console.log('Audit report separates source/date errors from stale records and escapes table cells.');

// Correlation map and detail section use the precomputed similarity file only.
{
 const Sim=ctx.window.ETF_SIMILARITY;
 assert.ok(Sim&&Sim.tickers.length===Sim.corr.length);
 vm.runInContext('funds=C.withDescriptions(C.catalog(window.ETF_DATA),window.ETF_CATALOG_EXTRA,window.ETF_DATA)',ctx);
 ctx.location.hash='#/correlation';vm.runInContext('render(false)',ctx);
 let html=elements.main.innerHTML;
 const finite=Sim.corr.flat().filter(Number.isFinite).length;
 assert.equal((html.match(/class="corr-cell"/g)||[]).length,finite);
 assert.ok(html.includes(`계산에서 뺀 상품 ${Sim.excluded.length}개`));
 assert.ok(html.includes('추천이나 순위가 아니며'));assert.ok(!html.includes('undefined'));assert.ok(!html.includes('NaN'));
 assert.equal((html.match(/<li><a href="#\/etf\//g)||[]).length,Sim.tickers.length-1);
 ctx.location.hash='#/correlation?base=091160';vm.runInContext('render(false)',ctx);
 assert.ok(elements.main.innerHTML.includes('<option value="091160" selected>'));
 ctx.location.hash='#/correlation?base=<script>';vm.runInContext('render(false)',ctx);
 assert.ok(elements.main.innerHTML.includes(`<option value="${Sim.tickers[0]}" selected>`));
 // Detail section on a synthetic fixture so market moves never break the refresh job's tests.
 const fixture={tickers:['091160','091230','069500','102110','360750'],weeks:52,start:'2025-12-08',end:'2026-12-11',peerMin:.98,
  corr:[[1,1,.87,.86,.5],[1,1,.86,.85,.5],[.87,.86,1,1,.4],[.86,.85,1,1,.4],[.5,.5,.4,.4,1]],
  excluded:[{ticker:'423160',reason:'low_volatility',annualVol:.0006}]};
 vm.runInContext('S='+JSON.stringify(fixture),ctx);
 const semi=vm.runInContext("detail('091160')",ctx);
 const shown=[...semi.matchAll(/data-corr-pair="091160:([0-9A-Z]{6})"/g)].map(m=>m[1]);
 assert.deepEqual(shown,['091230','069500','102110']);
 assert.ok(semi.includes('비슷하게 움직인 다른 상품'));assert.ok(semi.includes('같은 지수인지 확인되지 않았어요'));
 assert.ok(semi.includes('투자 기준이 달라요: KRX 반도체 / KOSPI200'));
 const k200=vm.runInContext("detail('069500')",ctx);
 assert.ok(!k200.includes('data-corr-pair="069500:102110"'),'same-benchmark peers are listed above, not here');
 assert.ok(!vm.runInContext("detail('360750')",ctx).includes('data-corr-pair'),'below 0.8 is not shown');
 assert.ok(vm.runInContext("detail('360750')",ctx).includes('함께 움직인 다른 상품이 없어요'));
 assert.ok(vm.runInContext("detail('423160')",ctx).includes('가격 상관 비교에서 뺐어요'));
 vm.runInContext("selectPair('091160','069500')",ctx);
 assert.deepEqual([...vm.runInContext('selected',ctx)].sort(),['069500','091160']);
 assert.equal(ctx.location.hash,'#/compare');
 vm.runInContext("selected=new Set();selectPair('091160','091160')",ctx);assert.equal(vm.runInContext('selected.size',ctx),0);
 vm.runInContext('S=window.ETF_SIMILARITY',ctx);
 const index=fs.readFileSync('docs/index.html','utf8');assert.ok(index.indexOf('similarity.js')<index.indexOf('app.js'));
 console.log('Correlation map, mobile base selection, detail co-movement section and pair selection passed.');
}

// Factor section on a synthetic model: every display branch, no market dependence.
{
 const factors=[['kr_equity','국내 주식',['069500']],['us_equity','미국 주식(달러 기준)',['360750','456610']],['usd','원·달러 환율',['456610']],['kr_bond','국내 채권',['114260']],['gold','금(달러 기준)',['411060','456610']]].map(([id,label,proxies])=>({id,label,proxies}));
 const zero={kr_equity:0,us_equity:0,usd:0,kr_bond:0,gold:0};
 const base={weeks:180,recentBetas:zero,r2InSample:.43,r2OutOfSample:.32,baselineR2OutOfSample:-.06,factorProxy:false,drift:.1,driftFlag:false};
 const fixture={start:'2023-05-08',end:'2026-12-11',showR2:.3,driftWeeks:52,factors,excluded:[{ticker:'423160',reason:'low_volatility',annualVol:.0008},{ticker:'0091C0',reason:'short_history',weeks:68}],
  etfs:{'446720':{...base,show:true,betas:{...zero,us_equity:.54,usd:.84},shares:{...zero,us_equity:.214,usd:.2,kr_equity:-.004}},
   '229200':{...base,show:false,r2OutOfSample:.23,betas:zero,shares:zero},
   '360750':{...base,show:false,factorProxy:true,betas:zero,shares:zero},
   '091160':{...base,show:true,driftFlag:true,r2InSample:.72,betas:{...zero,kr_equity:1.05,kr_bond:-2.76},shares:{...zero,kr_equity:.621,us_equity:.065}}}};
 vm.runInContext('FX='+JSON.stringify(fixture),ctx);
 const sec=t=>{const h=vm.runInContext(`detail('${t}')`,ctx);const i=h.indexOf('이 상품을 움직인 요인');return i<0?'':h.slice(i);};
 const div=sec('446720');
 assert.ok(div.includes('<strong>43.0%</strong>'));assert.ok(div.includes('가장 큰 요인은 <b>미국 주식(달러 기준)</b>'));
 assert.ok(div.includes('평균 <b>0.54%</b> 같은 방향'));
 const parts=[...div.matchAll(/class="seg-part f-([a-z_]+)" style="flex-basis:([0-9.]+)%"/g)].map(m=>[m[1],+m[2]]);
 assert.deepEqual(parts.map(p=>p[0]),['us_equity','usd','rest'],'positive shares in size order, unexplained last, tiny parts dropped');
 assert.ok(Math.abs(parts.reduce((a,p)=>a+p[1],0)-100)<.1);
 assert.ok(div.includes('aria-label="요인으로 설명되지 않는 부분 57.0%"'));
 assert.ok(div.includes('영향이 거의 없었던 요인: 국내 채권, 금(달러 기준), 국내 주식'));
 assert.ok(div.includes('<strong>0.32</strong>'));assert.ok(div.includes('<strong>−0.06</strong>'));
 assert.ok(div.includes('<td>−0.4%</td>'),'negative share stays visible in the table view');
 assert.ok(div.includes('ML 요인 분석'));assert.ok(div.includes('숫자로 보기'));
 assert.ok(div.includes('예측하거나 추천하지 않아요'));assert.ok(!div.includes('관계가 바뀌었을 수'));
 assert.ok(sec('229200').includes('잘 설명하지 못했어요'));assert.ok(!sec('229200').includes('seg-part'));
 assert.ok(sec('360750').includes('‘미국 주식(달러 기준)’ 요인을 만드는 기준 상품'));
 assert.ok(sec('423160').includes('연 1% 미만이라 요인 분석에서 뺐어요'));
 assert.ok(sec('0091C0').includes('68주'));
 assert.ok(sec('091160').includes('관계가 바뀌었을 수 있어요'));
 assert.equal(sec('069500'),'');
 for(const t of ['446720','229200','360750','423160','0091C0','091160']){assert.ok(!sec(t).includes('undefined'));assert.ok(!sec(t).includes('NaN'));}
 vm.runInContext('FX=window.ETF_FACTORS',ctx);
 const real=ctx.window.ETF_FACTORS;assert.ok(real.evaluation.gatePassed);assert.equal(real.factors.length,5);
 const index=fs.readFileSync('docs/index.html','utf8');assert.ok(index.indexOf('factors.js')<index.indexOf('app.js'));
 console.log('Factor section: shares, main-factor sentence, low fit, factor proxy, exclusions and drift notice passed.');
}

// Home catalogue, compare tray and compare page.
{
 vm.runInContext('funds=C.withDescriptions(C.catalog(window.ETF_DATA),window.ETF_CATALOG_EXTRA,window.ETF_DATA);selected=new Set()',ctx);
 const total=vm.runInContext('funds.length',ctx);
 ctx.location.hash='#/';vm.runInContext('render(false)',ctx);let html=elements.main.innerHTML;
 assert.equal((html.match(/class="etf-row"/g)||[]).length,total,'all tab lists every ETF once');
 assert.ok(html.includes(`전체 <span>${total}</span>`));
 const tabGroups=vm.runInContext('homeTabs.slice(1).flatMap(t=>t[2])',ctx),groupsInData=new Set(vm.runInContext('funds.map(e=>e.group)',ctx));
 assert.deepEqual([...groupsInData].filter(g=>!tabGroups.includes(g)),[],'every group belongs to a tab');
 assert.equal(new Set(tabGroups).size,tabGroups.length,'no group appears in two tabs');
 for(const g of groupsInData)assert.ok(vm.runInContext(`groupInfo['${g}']`,ctx),`group label for ${g}`);
 ctx.location.hash='#/?tab=us';vm.runInContext('render(false)',ctx);html=elements.main.innerHTML;
 assert.equal((html.match(/class="etf-row"/g)||[]).length,5);assert.ok(html.includes('aria-current="true">미국 주식'));
 assert.ok(html.includes('같은 지수를 따라요'));assert.ok(html.includes('data-select-group="sp500"'));assert.ok(html.includes('3개 한번에 비교'));
 ctx.location.hash='#/?tab=kr';vm.runInContext('render(false)',ctx);assert.ok(elements.main.innerHTML.includes('앞의 3개 비교'),'4-ETF group says only three fit');
 ctx.location.hash='#/?tab=cash';vm.runInContext('render(false)',ctx);html=elements.main.innerHTML;
 assert.ok(html.includes('변동 매우 작음'));assert.ok(!html.includes('같은 지수를 따라요'),'CD and KOFR products are not called the same index');
 ctx.location.hash='#/?tab=nope&q=%EA%B8%88';vm.runInContext('render(false)',ctx);html=elements.main.innerHTML;
 assert.ok(html.includes('검색 결과'));assert.ok(html.includes('ACE KRX금현물'));assert.ok(!html.includes('KODEX 200<'));
 assert.ok(vm.runInContext("homeGroups({tab:'all',q:'존재하지않는상품'})",ctx).includes('맞는 상품이 없어요'));
 assert.ok(vm.runInContext("homeGroups({tab:'all',q:'<img>'})",ctx).includes('&lt;img&gt;'));
 // compact button toggles in place
 assert.ok(vm.runInContext("compactButton(funds.find(e=>e.ticker==='360750'))",ctx).includes('+ 비교'));
 vm.runInContext("selected.add('360750')",ctx);assert.ok(vm.runInContext("compactButton(funds.find(e=>e.ticker==='360750'))",ctx).includes('✓ 담김'));
 // compare state from URL: invalid, duplicate and 4th tickers dropped
 ctx.location.hash='#/compare?t=360750,133690,360750,999999,069500,102110';vm.runInContext('render(false)',ctx);
 assert.deepEqual([...vm.runInContext('selected',ctx)],['360750','133690','069500']);
 assert.equal(vm.runInContext('compareHash()',ctx),'#/compare?t=360750,133690,069500');
 // summary cards and highlighted differences
 ctx.location.hash='#/compare?t=360750,133690';vm.runInContext('render(false)',ctx);html=elements.main.innerHTML;
 assert.ok(html.includes('투자 대상이 달라요'));assert.ok(html.includes('미국 대표 기업 500개'));assert.ok(html.includes('주로 반응한 요인'));
 assert.ok(html.includes('요인 기준 상품'),'S&P500 is a factor proxy');
 assert.ok(/class="is-diff"><th scope="row">추종지수<i class="diff-badge">다름/.test(html));
 assert.ok(/<tr class=""><th scope="row">운용사<\/th>/.test(html),'same issuer row is not highlighted');
 ctx.location.hash='#/compare?t=069500,102110';vm.runInContext('render(false)',ctx);html=elements.main.innerHTML;
 assert.ok(html.includes('투자 대상이 같아요'));assert.ok(html.includes('<tr class=""><th scope="row">추종지수'));
 ctx.location.hash='#/compare?t=069500';vm.runInContext('render(false)',ctx);assert.ok(elements.main.innerHTML.includes('하나 더 담으면'));
 ctx.location.hash='#/compare?t=';vm.runInContext('render(false)',ctx);html=elements.main.innerHTML;
 assert.ok(html.includes('아직 담은 ETF가 없어요'));assert.ok(html.includes('data-preset="411060,132030"'));
 for(const [,t] of vm.runInContext('comparePresets',ctx))for(const id of t.split(','))assert.ok(vm.runInContext(`funds.some(e=>e.ticker==='${id}')`,ctx),`preset ticker ${id}`);
 // tray renders outside main and hides on the compare page
 elements.tray={hidden:true,innerHTML:'',addEventListener(){}};
 vm.runInContext("selected=new Set(['411060'])",ctx);ctx.location.hash='#/';vm.runInContext('renderTray()',ctx);
 assert.equal(elements.tray.hidden,false);assert.ok(elements.tray.innerHTML.includes('1개 더 담으면'));assert.ok(elements.tray.innerHTML.includes('ACE KRX금현물'));
 vm.runInContext("selected.add('132030');renderTray()",ctx);assert.ok(elements.tray.innerHTML.includes('href="#/compare?t=411060,132030"'));
 ctx.location.hash='#/compare?t=411060,132030';vm.runInContext('renderTray()',ctx);assert.equal(elements.tray.hidden,true);
 vm.runInContext("selected=new Set();renderTray()",ctx);assert.equal(elements.tray.hidden,true);
 delete elements.tray;
 const index=fs.readFileSync('docs/index.html','utf8');assert.ok(index.includes('id="tray"'));assert.ok(!index.includes('>둘러보기<'));
 console.log('Home tabs, index cards, search, compact buttons, URL compare state, summary cards, diff rows, presets and tray passed.');
}
