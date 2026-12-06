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
    c.used++;await store.set({config:c});
  }
  if(m.op==='refund'&&m.id===c.id&&c.used){c.used--;await store.set({config:c})}
  return c;
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
  if(s.frameId!==0||s.origin!=='https://muse.ai')return;
  queue=queue.then(()=>handle(m,s)).then(reply,()=>reply(null)).catch(()=>{});
  return true;
});
