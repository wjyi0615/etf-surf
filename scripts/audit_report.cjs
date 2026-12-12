// Turns the read-only audit JSON into a Markdown report for the job summary and the tracking issue.
// Usage: node scripts/audit_data.cjs > audit.json; node scripts/audit_report.cjs audit.json [docs/similarity.js docs/factors.js data/model/factor-metrics.csv]
const fs=require('node:fs');
const BLOCKING=['출처 확인 필요','날짜 확인 필요'],STALE='재확인 필요';
function report(audit,similarity=null,factors=null,metrics=null){
 const blocking=audit.rows.filter(r=>BLOCKING.includes(r.status)),stale=audit.rows.filter(r=>r.status===STALE);
 const peers=(similarity?.peerChecks||[]).filter(c=>!c.ok);
 const lastRun=metrics?.at(-1),gateFailed=lastRun&&lastRun.gate_passed!=='true';
 const drift=factors?Object.entries(factors.etfs).filter(([,v])=>v.driftFlag&&!v.factorProxy):[];
 const cell=v=>v==null?'—':String(v).replaceAll('|','\\|');
 const table=rows=>['| 코드 | 상품 | 항목 | 상태 | 자료 기준일 | 확인일 | 출처 |','|---|---|---|---|---|---|---|',
  ...rows.map(r=>`| ${cell(r.ticker)} | ${cell(r.name)} | ${cell(r.label)} | ${cell(r.status)} | ${cell(r.asOf)} | ${cell(r.checkedAt)} | ${r.sourceUrl?`[${cell(r.sourceName)}](${r.sourceUrl})`:'—'} |`)].join('\n');
 const counts=Object.entries(audit.summary).map(([k,v])=>`${k} ${v}`).join(' · ');
 const lines=[`# ETF Surf 자료 점검 (${audit.evaluatedOn})`,'',`요약: ${counts}`,'',
  '이 보고서는 읽기 전용 점검 결과입니다. 공식 자료를 다시 확인한 뒤 `docs/fundamentals.js`의 값·기준일·확인일을 고쳐야 해결됩니다.',''];
 lines.push(`## 출처·날짜 오류 (${blocking.length})`,'',blocking.length?table(blocking):'없음','');
 if(similarity)lines.push(`## 같은 지수 상품의 가격 일관성 (${peers.length})`,'',`같은 지수를 따르는 상품끼리 최근 ${similarity.weeks}주 주간 상관이 ${similarity.peerMin} 미만이면 가격 자료 오류(잘못된 코드, 미반영 분할 등)를 의심합니다. 기준 ${similarity.start} ~ ${similarity.end}.`,'',
  peers.length?['| 상품 A | 상품 B | 지수 | 상관 |','|---|---|---|---|',...peers.map(c=>`| ${c.pair[0]} | ${c.pair[1]} | ${cell(c.benchmark)} | ${c.corr??'계산 불가'} |`)].join('\n'):'모두 정상','');
 if(metrics)lines.push(`## 요인 모델 배포 게이트 (${gateFailed?'실패':'통과'})`,'',lastRun?`최근 학습 ${lastRun.as_of} · ${lastRun.model_version} · 표본 밖 R² 중앙값 ${lastRun.median_r2_oos} / 기준 모델 ${lastRun.baseline_median_r2_oos}.${gateFailed?' 기준 모델보다 낫지 않아 이전 모델을 유지하고 있습니다. 가격 자료와 요인 기준 상품을 확인하세요.':''}`:'학습 기록 없음','');
 if(factors)lines.push(`## 요인 민감도 변화 (참고, ${drift.length})`,'',`최근 ${factors.driftWeeks}주 민감도가 전체 기간과 ${factors.driftLimit} 넘게 다른 상품입니다. 시장 관계 변화일 수 있으며 오류로 보지 않습니다.`,'',drift.length?['| 상품 | 최대 변화 |','|---|---|',...drift.map(([t,v])=>`| ${t} | ${v.drift} |`)].join('\n'):'없음','');
 lines.push(`## 기준일이 지나 재확인이 필요한 항목 (${stale.length})`,'',stale.length?table(stale):'없음','');
 return {markdown:lines.join('\n'),needsAttention:blocking.length+stale.length+peers.length+(gateFailed?1:0)>0,blocking:blocking.length+peers.length+(gateFailed?1:0),stale:stale.length};
}
if(require.main===module){
 const file=process.argv[2];if(!file)throw new Error('Expected audit JSON path');
 const simFile=process.argv[3],similarity=simFile&&fs.existsSync(simFile)?JSON.parse(fs.readFileSync(simFile,'utf8').replace(/^window\.ETF_SIMILARITY = /,'').trim().replace(/;$/,'')):null;
 const jsFile=(f,name)=>f&&fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8').replace(new RegExp('^window\\.'+name+' = '),'').trim().replace(/;$/,'')):null;
 const factors=jsFile(process.argv[4],'ETF_FACTORS'),mf=process.argv[5];
 const metrics=mf&&fs.existsSync(mf)?(([h,...rows])=>rows.filter(Boolean).map(r=>Object.fromEntries(r.split(',').map((v,i)=>[h.split(',')[i],v]))))(fs.readFileSync(mf,'utf8').trim().split('\n')):null;
 const r=report(JSON.parse(fs.readFileSync(file,'utf8')),similarity,factors,metrics);
 process.stdout.write(r.markdown);
 if(process.env.GITHUB_OUTPUT)fs.appendFileSync(process.env.GITHUB_OUTPUT,`needs_attention=${r.needsAttention}\nblocking=${r.blocking}\nstale=${r.stale}\n`);
}
module.exports={report};
