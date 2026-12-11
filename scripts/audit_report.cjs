// Turns the read-only audit JSON into a Markdown report for the job summary and the tracking issue.
// Usage: node scripts/audit_data.cjs > audit.json; node scripts/audit_report.cjs audit.json
const fs=require('node:fs');
const BLOCKING=['출처 확인 필요','날짜 확인 필요'],STALE='재확인 필요';
function report(audit){
 const blocking=audit.rows.filter(r=>BLOCKING.includes(r.status)),stale=audit.rows.filter(r=>r.status===STALE);
 const cell=v=>v==null?'—':String(v).replaceAll('|','\\|');
 const table=rows=>['| 코드 | 상품 | 항목 | 상태 | 자료 기준일 | 확인일 | 출처 |','|---|---|---|---|---|---|---|',
  ...rows.map(r=>`| ${cell(r.ticker)} | ${cell(r.name)} | ${cell(r.label)} | ${cell(r.status)} | ${cell(r.asOf)} | ${cell(r.checkedAt)} | ${r.sourceUrl?`[${cell(r.sourceName)}](${r.sourceUrl})`:'—'} |`)].join('\n');
 const counts=Object.entries(audit.summary).map(([k,v])=>`${k} ${v}`).join(' · ');
 const lines=[`# ETF Surf 자료 점검 (${audit.evaluatedOn})`,'',`요약: ${counts}`,'',
  '이 보고서는 읽기 전용 점검 결과입니다. 공식 자료를 다시 확인한 뒤 `docs/fundamentals.js`의 값·기준일·확인일을 고쳐야 해결됩니다.',''];
 lines.push(`## 출처·날짜 오류 (${blocking.length})`,'',blocking.length?table(blocking):'없음','');
 lines.push(`## 기준일이 지나 재확인이 필요한 항목 (${stale.length})`,'',stale.length?table(stale):'없음','');
 return {markdown:lines.join('\n'),needsAttention:blocking.length+stale.length>0,blocking:blocking.length,stale:stale.length};
}
if(require.main===module){
 const file=process.argv[2];if(!file)throw new Error('Expected audit JSON path');
 const r=report(JSON.parse(fs.readFileSync(file,'utf8')));
 process.stdout.write(r.markdown);
 if(process.env.GITHUB_OUTPUT)fs.appendFileSync(process.env.GITHUB_OUTPUT,`needs_attention=${r.needsAttention}\nblocking=${r.blocking}\nstale=${r.stale}\n`);
}
module.exports={report};
