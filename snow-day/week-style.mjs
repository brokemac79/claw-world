export const weekStyle=`
#week-set{margin:9px 0 14px}
#casebook #week-open-set{display:block;width:100%;border:1px solid #54a3a6;background:linear-gradient(112deg,#123e48,#102942);border-radius:12px;text-align:left;padding:10px 34px 10px 14px;color:var(--mint);font-size:16px;font-weight:750;position:relative}
#casebook #week-open-set:hover{border-color:var(--mint)}
#week-open-set:after{content:'→';position:absolute;right:12px;top:50%;transform:translateY(-50%);font-size:22px}
#week-open-set small{display:block;color:var(--ice);font-size:13px;font-weight:500;margin-top:3px}
.week-set-dates{display:flex;gap:6px 14px;flex-wrap:wrap;align-items:center;font-size:14px;color:var(--mist);margin:0 0 8px}
#week-set-pair label{display:block;font-size:13px;color:var(--mist);min-width:0}
#casebook #week-set-date,#casebook #week-set-pair select{box-sizing:border-box;min-width:0;min-height:44px;background:#081b2d;color:var(--ice);padding:4px 6px;border-radius:8px;border:1px solid #52718c;font:600 16px Snow,system-ui;color-scheme:dark}
#casebook #week-set-pair select{width:100%;margin-top:3px}
#week-set-message{color:#ffbc94;font-size:14px}
#week-set-message:not(:empty){padding-top:6px}
#view-week.checking-set .week-layout{display:none}
.week-set-sheet{max-width:792px;margin:auto;color:var(--ice);overflow-wrap:anywhere}
.week-set-top,#week-set-list>div{display:flex;align-items:center;justify-content:space-between;gap:12px}
#casebook .week-set-top :is(h1,h2,h3){margin:0;font-size:clamp(21px,4vw,30px);letter-spacing:-.03em}
#casebook .week-set-sheet p{font-size:14px;margin:4px 0 8px;line-height:1.4}
#week-set-list>div{padding:5px 12px;border-bottom:1px solid var(--rule);background:#0b2036}
#week-set-list>div>div{flex:1;min-width:0}
#casebook #week-set-list button{flex:none;white-space:nowrap;min-height:44px}
#week-set-list>div:first-child{border-radius:14px 14px 0 0}
#week-set-list>div:last-child{border-radius:0 0 14px 14px}
#week-set-list small{display:block;color:var(--mist);margin-top:3px;font-size:14px}
#week-set-list b{font-size:15px}
#week-set-list [data-bad=true] small{color:#ffb894}
#week-set-pair{display:grid;grid-template-columns:1fr 1fr;align-items:center;gap:10px;margin:8px 0 10px;font-size:15px}
#week-set-status{color:var(--gold);font-size:18px;font-weight:750}
#week-set-days{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;font-variant-numeric:tabular-nums;margin:8px 0 12px}
#week-set-days>div{border-radius:10px;padding:10px;background:#103438;border-top:3px solid var(--mint);font-size:14px}
#week-set-days [data-off]{background:#192b3d;border-color:#788ca2}
#week-set-days [data-off] strong{color:var(--mist)}
#week-set-days [data-review]{background:#392c2b;border-color:#ffb98e}
#week-set-days span,#week-set-days strong{display:block}
#week-set-days span{color:var(--mist);margin:5px 0}
#week-set-days strong{color:var(--mint)}
#week-set-days [data-review] strong{color:#ffb98e}
#casebook #week-set-apply{width:100%;padding:9px}
#casebook .week-set-sheet :focus-visible,#casebook #week-open-set:focus-visible{outline:2px solid var(--gold);outline-offset:3px}
#casebook .week-set-dates label{display:flex;white-space:nowrap;align-items:center;gap:10px}
@media(min-width:651px){
  #casebook #week-set-pair label{display:flex;align-items:center;gap:8px;white-space:nowrap}
  #casebook #week-set-pair select{flex:1}
}
@media(max-width:650px){
  #week-set-pair,#week-set-days{grid-template-columns:1fr}
  #week-set-days>div{display:grid;align-items:center;grid-template-columns:1.05fr .95fr 1.1fr;gap:6px;padding:6px 9px;border-top:none;border-left:3px solid var(--mint);font-size:13px}
  #week-set-days strong{text-align:right}
  #week-set-days span{margin:0}
  #week-set-list>div{padding:5px 8px;gap:6px}
  #casebook #week-set-list button{font-size:14px}
}
#week-changes{margin:12px 0 6px;padding:0 14px;border:1px solid #386075;border-radius:14px;background:#0a2136;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
#casebook #week-changes details{border:0;margin:0}
#casebook #week-changes summary{padding:12px 0 6px;line-height:1.4;color:var(--mint);font-size:16px}
#week-changes small,#week-changes .week-delta span{display:block;color:var(--ice);font-size:14px;font-weight:500;margin-top:3px}
#casebook #week-changes p{font-size:14px;line-height:1.4;color:var(--mist);margin:6px 0 10px}
#casebook #week-changes .week-delta{display:block;width:100%;margin:4px 0;padding:9px 28px 9px 11px;position:relative;background:#113446;border-radius:9px;font-size:15px;color:var(--mint);text-align:left;white-space:normal}
#casebook #week-changes .week-delta:after{content:'›';position:absolute;top:8px;right:12px;font-size:20px}
#casebook #week-changes .week-delta[data-state=off]{background:#1c3045;color:var(--mist)}
#casebook #week-changes .week-delta[data-state=blocked]{background:#432b31;color:#ffbe96}
#casebook #week-changes .week-delta:hover{background:#20445d}
#casebook #week-changes .under{display:inline-flex;align-items:center;margin-right:14px;padding:0;min-height:44px;font-size:14px}
#casebook #week-changes .under:last-child{margin-right:0}
#casebook #week-changes :focus-visible,#casebook #week-see-changes:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
#casebook #view-week:has(#week-changes:not([hidden]) details[open]) .week-result{position:static}
`
