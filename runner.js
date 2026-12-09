function destination(b){
  const selector='button,[role="button"]';
  const label=e=>e.innerText?.trim();
  const visible=e=>e.checkVisibility({opacityProperty:true,visibilityProperty:true});
  const pattern=/^允许\s*Muse\s*打开与\s*([a-z0-9.-]+)\s*的直接连接\s*[?？]\s*[“"]始终允许[”"]\s*仅适用于\s*\1\s*的端口\s*([1-9]\d{0,4})\s*[。.]\s/i;
      let p=b.parentElement;
      for(let i=0;p&&p!==document.body&&i<8;i++,p=p.parentElement){
        const t=label(p);
        if(!t||t.length>2500)break;
        const m=pattern.exec(t);
        if(!m)continue;
        const buttons=[...p.querySelectorAll(selector)].filter(visible).map(label);
        if(!['允许一次','总是允许此站点','拒绝'].every(x=>buttons.filter(y=>y===x).length===1)
          || /直接连接|仅适用于/.test(t.slice(m[0].length))
          || !/允许一次\s*总是允许此站点\s*拒绝$/.test(t))break;
return [m[1].toLowerCase(),m[2]];
  }
}
let key=crypto.randomUUID(),url=location.href,count=0,busy=false;
// A rendered button can be reused for successive permission cards.
const seen=new WeakMap();
function requestHeading(button){
  for(let node=button.parentElement,depth=0;node&&node!==document.body&&depth<8;node=node.parentElement,depth++){
    const text=node.innerText?.trim() || '';
    if(text.length>2500)break;
    const heading=/^允许\s*Muse[^?？]{1,350}[?？]/i.exec(text);
    if(heading)return heading[0];
  }
  return '';
}
function reset(){key=crypto.randomUUID();url=location.href;count=0}
function current(){if(url!==location.href)reset();return key}
window.navigation?.addEventListener('currententrychange',current);
window.addEventListener('pagehide',reset);
function matches(rule,[host,port]){
  const [h,p]=rule.split(':');
  return (!p||p===port)&&(h.startsWith('*.')?host.endsWith(h.slice(1)):host===h);
}
function eligible(b){
  if(b.innerText?.replace(/\s/g,'')!=='允许一次'){seen.delete(b);return false}
  return b.isConnected&&!b.matches(':disabled')&&
    !b.closest('[aria-disabled="true"],[aria-hidden="true"],[inert]')&&
    b.checkVisibility({opacityProperty:true,visibilityProperty:true});
}
const send=(op,extra={})=>chrome.runtime.sendMessage({op,key:current(),...extra});
function allowed(b,c){
  if(!eligible(b))return false;
  if(c.mode==='domain'){
    const dest=destination(b);
    return dest&&c.rules.some(r=>matches(r,dest));
  }
  return c.mode==='session'||c.mode==='all';
}
let wake;
async function scan(){
  if(busy)return;
  busy=true;
  try{
    const k=current(),c=await send('state');
    if(current()!==k)return;
    display(c);
    clearTimeout(wake);
    if(c?.due>Date.now()){wake=setTimeout(schedule,c.due-Date.now());return}
    if(!c||c.limit&&c.used>=c.limit)return;
    for(const b of document.querySelectorAll('button,[role="button"]')){
      if(!allowed(b,c))continue;
      const signature=requestHeading(b);
      const previous=seen.get(b);
      if(previous?.run===c.id&&previous.heading===signature){
        display(c,'已点击，等待 Muse 更新请求');
        continue;
      }
      const ticket=await send('take',{id:c.id});
      if(!ticket)return;
      if(ticket.wait){display({...c,due:ticket.wait});wake=setTimeout(schedule,Math.max(0,ticket.wait-Date.now()));return}
      const receipt={id:c.id,key:k,lock:ticket.lock};
      const live=await send('state');
      if(current()!==k||live?.id!==c.id||live.lock!==ticket.lock||!allowed(b,c)||requestHeading(b)!==signature||Date.now()>=ticket.expires){
        await send('refund',receipt);return;
      }
      seen.set(b,{run:c.id,heading:signature});b.click();display(live);await send('done',receipt);
      schedule();return;
    }
  }catch(error){
    if(!chrome.runtime?.id){observer.disconnect();clearInterval(timer);host.remove()}
    else $('#err').textContent='读取批准状态失败 · '+error.message;
  }
  finally{busy=false}
}
// MessageChannel does not depend on animation frames or foreground timers.
const channel=new MessageChannel();
let pending=false;
function schedule(){if(!pending){pending=true;channel.port2.postMessage(0)}}
channel.port1.onmessage=()=>{pending=false;scan()};
const observer=new MutationObserver(schedule);
const timer=setInterval(schedule,3000);

