const store=chrome.storage.session;
let queue=Promise.resolve();
chrome.action.onClicked.addListener(tab=>chrome.tabs.sendMessage(tab.id,{open:true}).catch(()=>{}));
async function handle(m,s){
  let {config:c}=await store.get('config');
  if(m.op==='start'){
    c={...m.settings,tab:s.tab.id,key:m.key,id:crypto.randomUUID(),used:0};
    await store.set({config:c});
  }
  if(m.op==='stop'){await store.remove('config');return null}
  if(!c||c.mode==='session'&&(c.tab!==s.tab.id||c.key!==m.key))return null;
  if(m.op==='take'){
    if(m.id!==c.id||c.limit&&c.used>=c.limit)return null;
    const now=Date.now();
    if(c.lock && now<c.expires)return null;
    if(!c.due && c.max){
      c.due=now+1000*(c.min+Math.floor(Math.random()*(c.max-c.min+1)));
      await store.set({config:c});
    }
    if(now<c.due)return {wait:c.due};
    c.due=0;
    c.lock=crypto.randomUUID();
    c.expires=now+10000;
    c.used++;await store.set({config:c});
  }
  if(['done','refund'].includes(m.op)&&m.id===c.id&&c.lock===m.lock){
    if(m.op==='refund')c.used--;
    c.lock=null;
    await store.set({config:c});
  }
  return c;
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
  if(s.frameId!==0||s.origin!=='https://muse.ai')return;
  queue=queue.then(()=>handle(m,s)).then(reply,()=>reply(null)).catch(()=>{});
  return true;
});
