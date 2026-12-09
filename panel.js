const host=document.createElement('div');
host.style.cssText='all:initial;position:fixed;right:20px;top:86px;z-index:2147483647';
const root=host.attachShadow({mode:'closed'});
root.innerHTML=`<style>
*{box-sizing:border-box}article{font:14px/1.55 system-ui;color:#182d41;background:white;border:1px solid #dce5eb;border-radius:22px;box-shadow:0 12px 44px #10284130;width:min(320px,96vw);max-height:96vh;overflow:auto}
header,footer,label{display:flex;align-items:center;gap:9px}
header{background:#17344b;color:white;padding:12px 16px;cursor:grab;touch-action:none;user-select:none}
header:active{cursor:grabbing}i{width:9px;height:9px;background:#afbcc8;border-radius:50%}
button,select,input,textarea{font:inherit;border:1px solid #d4dfe6;border-radius:12px;padding:9px;color:inherit;background:#f6f9fb}
button,select{cursor:pointer}button:hover{filter:brightness(.93)}
header button{margin-left:auto;background:#345269;border:none;padding:3px 10px}
section{padding:16px}select,textarea{width:100%}textarea{resize:vertical;font-size:12px}
p,small{font-size:12px;color:#52677a}label{margin:12px 0}input{width:90px}
output{display:block;background:#edf6f6;padding:10px;border-radius:12px;margin-bottom:12px;font-size:13px}
footer button{flex:1}#start{background:#087972;color:white;border-color:#087972}#err{color:#ab3434}
article:has(section[hidden]){width:min(266px,96vw)}
</style><article><header><i></i><b>Muse Auto Approve</b><button id="fold">收起</button></header>
<section><output>正在读取状态</output>
<select aria-label="批准范围"><option value="session">会话允许 · 当前页</option><option value="all">全允许 · 所有 Muse 聊天</option><option value="domain">域名允许 · 所有 Muse 聊天</option></select>
<p></p><textarea hidden rows="3" placeholder="example.com:443" aria-label="域名清单"></textarea>
<label>批准次数 <select id="cap" style="width:108px"><option value="n">限次数</option><option value="any">无限制</option></select><input type="number" min="1" value="10" aria-label="次数"></label>
<label>批准间隔 <select id="pace" style="width:160px"><option value="now">立即批准</option><option value="fixed">固定间隔</option><option value="random">随机间隔</option></select></label>
<div id="times" hidden style="margin-bottom:12px"><input id="lo" aria-label="固定或最短秒数" type="number" min="1" value="3"> <span id="range">至 <input id="hi" aria-label="最长秒数" type="number" min="1" value="8"></span> 秒<br><small>首条也等待，所有适用页面共用间隔。</small></div>
<footer><button id="start">启动 / 重置</button><button id="stop">全部停止</button></footer>
<small>只点“允许一次”。启动会替换原模式并重新计数。收起或切到其他标签页仍会运行。</small><div id="err"></div></section></article>`;
document.documentElement.append(host);
const $=s=>root.querySelector(s),mode=$('select'),cap=$('#cap'),rules=$('textarea'),num=$('input');
const names={session:'会话允许',all:'全允许',domain:'域名允许'};
const pace=$('#pace'),lo=$('#lo'),hi=$('#hi');
pace.onchange=options;
function options(){
  $('#times').hidden=pace.value==='now';
  $('#range').hidden=pace.value!=='random';
  rules.hidden=mode.value!=='domain';num.hidden=cap.value==='any';
  $('p').textContent={session:'包括敏感请求。刷新或网址变化即停止。切换聊天若网址不变，请先停止。',all:'所有 Muse 标签页共用次数，包括后来打开的聊天和敏感请求。',domain:'仅直连请求，每行一个域名，可加端口。省略端口不限端口。*.example.com 仅含子域名。无法核实代理最终去向。'}[mode.value];
}
mode.onchange=cap.onchange=options;
let first=true;
function display(c,detail=''){
  if(first&&c){
    pace.value=c.pace||'now';lo.value=c.min||3;hi.value=c.max||8;
    mode.value=c.mode;cap.value=c.limit?'n':'any';num.value=c.limit||10;
    if(c.rules?.length)rules.value=c.rules.join('\n');
    options();
  }
  first=false;
  const on=c&&(!c.limit||c.used<c.limit);
  $('i').style.background=on?'#58e5bd':'#afbcc8';
  $('output').textContent=c?(on?'运行中':'已达上限')+' · '+names[c.mode]+' · '+c.used+' / '+(c.limit||'∞'):'本页未启用';
  if(on&&c.max)$('output').textContent+=' · '+(c.pace==='random'?c.min+'–':'')+c.max+' 秒';
  if(on&&c.due>Date.now())$('output').textContent+=' · 剩余 '+Math.ceil((c.due-Date.now())/1000)+' 秒';
  else if(on&&detail)$('output').textContent+=' · '+detail;
}
function click(s,fn){$(s).onclick=async e=>{
  if(!e.isTrusted)return;
  $('#err').textContent='';
  try{await fn()}catch(e){$('#err').textContent=e.message}
}}
click('#start',async()=>{
  const k=current(),limit=cap.value==='any'?0:Number(num.value);
  if(cap.value!=='any'&&(!Number.isSafeInteger(limit)||limit<1))throw Error('请输入正整数');
  const min=pace.value==='now'?0:Number(lo.value);
  const max=pace.value==='random'?Number(hi.value):min;
  if(pace.value!=='now'&&(!Number.isInteger(min)||!Number.isInteger(max)||min<1||max<min||max>86400))
    throw Error('请输入 1 至 86400 的整数秒，最长间隔不得小于最短间隔');
  const settings={mode:mode.value,limit,pace:pace.value,min,max};
  if(settings.mode==='domain'){
    settings.rules=rules.value.trim().toLowerCase().split(/\s+/);
    if(!settings.rules.every(r=>/^(?:\*\.)?(?:[a-z0-9-]+\.)+[a-z]{2,63}(?::[1-9]\d{0,4})?$/.test(r)&&!(+r.split(':')[1]>65535)))throw Error('请检查域名和端口');
    chrome.storage.local.set({rules:settings.rules});
  }
  const c=await send('start',{key:k,settings});
  if(!c)throw Error('启动失败，请刷新重试');
  display(c);schedule();
});
click('#stop',async()=>{await send('stop');schedule()});
function fold(v){$('section').hidden=v;$('#fold').textContent=v?'展开':'收起'}
click('#fold',()=>fold(!$('section').hidden));
chrome.runtime.onMessage.addListener(m=>{if(m.open)fold(false)});
function move(x,y){
  host.style.right='auto';
  host.style.left=Math.max(0,Math.min(x,innerWidth-host.offsetWidth))+'px';
  host.style.top=Math.max(0,Math.min(y,innerHeight-host.offsetHeight))+'px';
}
const fit=()=>move(host.offsetLeft,host.offsetTop);
new ResizeObserver(fit).observe(host);
window.addEventListener('resize',fit);
const bar=$('header');
bar.onpointerdown=e=>{
  if(e.button||e.target.closest('button'))return;
  bar.setPointerCapture(e.pointerId);
  const dx=e.clientX-host.offsetLeft,dy=e.clientY-host.offsetTop;
  bar.onpointermove=e=>move(e.clientX-dx,e.clientY-dy);
};
bar.onlostpointercapture=()=>{bar.onpointermove=null;chrome.storage.local.set({pos:[host.offsetLeft,host.offsetTop]})};
chrome.storage.local.get(['rules','pos']).then(s=>{
 if(!rules.value)rules.value=(s.rules||[]).join('\n');
 if(s.pos)move(...s.pos);
});
options();
observer.observe(document,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['disabled','aria-disabled','hidden','class','style']});
document.addEventListener('visibilitychange',schedule);
schedule();
