// Turns the read-only audit JSON into a Markdown report for the job summary and the tracking issue.
// Usage: node scripts/audit_data.cjs > audit.json; node scripts/audit_report.cjs audit.json [docs/similarity.js]
const fs=require('node:fs');
const BLOCKING=['출처 확인 필요','날짜 확인 필요'],STALE='재확인 필요';
function report(audit,similarity=null){
 const blocking=audit.rows.filter(r=>BLOCKING.includes(r.status)),stale=audit.rows.filter(r=>r.status===STALE);
 const peers=(similarity?.peerChecks||[]).filter(c=>!c.ok);
 const cell=v=>v==null?'—':String(v).replaceAll('|','\\|');
 const table=rows=>['| 코드 | 상품 | 항목 | 상태 | 자료 기준일 | 확인일 | 출처 |','|---|---|---|---|---|---|---|',
  ...rows.map(r=>`| ${cell(r.ticker)} | ${cell(r.name)} | ${cell(r.label)} | ${cell(r.status)} | ${cell(r.asOf)} | ${cell(r.checkedAt)} | ${r.sourceUrl?`[${cell(r.sourceName)}](${r.sourceUrl})`:'—'} |`)].join('\n');
 const counts=Object.entries(audit.summary).map(([k,v])=>`${k} ${v}`).join(' · ');
 const lines=[`# ETF Surf 자료 점검 (${audit.evaluatedOn})`,'',`요약: ${counts}`,'',
  '이 보고서는 읽기 전용 점검 결과입니다. 공식 자료를 다시 확인한 뒤 `docs/fundamentals.js`의 값·기준일·확인일을 고쳐야 해결됩니다.',''];
 lines.push(`## 출처·날짜 오류 (${blocking.length})`,'',blocking.length?table(blocking):'없음','');
 if(similarity)lines.push(`## 같은 지수 상품의 가격 일관성 (${peers.length})`,'',`같은 지수를 따르는 상품끼리 최근 ${similarity.weeks}주 주간 상관이 ${similarity.peerMin} 미만이면 가격 자료 오류(잘못된 코드, 미반영 분할 등)를 의심합니다. 기준 ${similarity.start} ~ ${similarity.end}.`,'',
  peers.length?['| 상품 A | 상품 B | 지수 | 상관 |','|---|---|---|---|',...peers.map(c=>`| ${c.pair[0]} | ${c.pair[1]} | ${cell(c.benchmark)} | ${c.corr??'계산 불가'} |`)].join('\n'):'모두 정상','');
 lines.push(`## 기준일이 지나 재확인이 필요한 항목 (${stale.length})`,'',stale.length?table(stale):'없음','');
 return {markdown:lines.join('\n'),needsAttention:blocking.length+stale.length+peers.length>0,blocking:blocking.length+peers.length,stale:stale.length};
}
if(require.main===module){
 const file=process.argv[2];if(!file)throw new Error('Expected audit JSON path');
 const simFile=process.argv[3],similarity=simFile&&fs.existsSync(simFile)?JSON.parse(fs.readFileSync(simFile,'utf8').replace(/^window\.ETF_SIMILARITY = /,'').trim().replace(/;$/,'')):null;
 const r=report(JSON.parse(fs.readFileSync(file,'utf8')),similarity);
 process.stdout.write(r.markdown);
 if(process.env.GITHUB_OUTPUT)fs.appendFileSync(process.env.GITHUB_OUTPUT,`needs_attention=${r.needsAttention}\nblocking=${r.blocking}\nstale=${r.stale}\n`);
}
module.exports={report};
