import {basket, quote, judge, approvedReference, describe} from './replay.mjs';

const app=document.querySelector('#parcel-rehearsal .pr-work');
if (app) start(app);

function start(app) {
  const get=id=>app.querySelector('#pr-'+id);
  const storageKey='cutline.parcel.v1:'+app.dataset.scope;
  const blank=()=>({label:'',products:'',country:'US',state:'',city:'',postcode:''});
  let rows=[blank()], reference=[], last=null;
  function say(message) { get('state').textContent=message; }
  try {
    const saved=JSON.parse(localStorage.getItem(storageKey)||'null');
    if (saved) {
      if (saved.version!==1 || !Array.isArray(saved.rows) || !saved.rows.length || saved.rows.length>6 || !Array.isArray(saved.reference)) throw new Error('format');
      rows=saved.rows; reference=saved.reference;
    }
    say(reference.length ? 'Approved reference loaded. Run these baskets to compare current offers.' : 'Start with an address and basket you already check when shipping rules change.');
  } catch { say('Browser storage is unavailable or unreadable. You can still run and download a comparison.'); }
  let busy=false;
  function resetResult() {
    last=null; get('approve').checked=false;get('save').disabled=true;get('export').disabled=true;
    get('results').replaceChildren();say('Inputs changed. Run the current baskets.');
  }
  const fields=[['label','Basket name',24],['products','Product IDs × quantities',20],['country','Country code',4],['state','State code',6],['city','City (optional)',15],['postcode','Postcode',10]];
  function edit() {
    const wrap=get('baskets');wrap.replaceChildren();
    rows.forEach((row,i)=>{
      const group=document.createElement('fieldset');
      const legend=document.createElement('legend');legend.textContent='Basket '+(i+1);group.append(legend);
      fields.forEach(([key,title,size])=>{
        const label=document.createElement('label'), input=document.createElement('input');
        label.textContent=title; input.size=size;input.value=row[key]||'';input.autocomplete='off';
        input.maxLength=key==='products'?100:key==='country'?2:key==='postcode'?20:64;
        input.addEventListener('input',()=>{row[key]=input.value;resetResult();});
        label.append(document.createElement('br'),input);group.append(label);
      });
      if(rows.length>1) {
        const remove=document.createElement('button');remove.type='button';remove.className='button';remove.textContent='Remove basket';
        remove.addEventListener('click',()=>{rows.splice(i,1);resetResult();edit();});group.append(remove);
      }
      wrap.append(group);
    });
    get('add').disabled=rows.length>=6||busy;
  }
  function render() {
    const wrap=get('results');wrap.replaceChildren();
    for(const row of last) {
      const section=document.createElement('section');const heading=document.createElement('h3');
      heading.textContent=row.test.label+' · '+row.status;section.append(heading);
      for(const [label,data] of [['Approved',row.previous?.value],['Observed',row.value]]) {
        if(!data) continue;
        const line=document.createElement('p'), title=document.createElement('strong');
        title.textContent=label; line.append(title,document.createElement('br'),document.createTextNode(describe(data)));
        section.append(line);
      }
      wrap.append(section);
    }
  }
  get('add').addEventListener('click',()=>{if(rows.length<6){rows.push(blank());resetResult();edit();}});
  get('run').addEventListener('click',async()=>{
    if(busy)return;
    if(!get('consent').checked){say('Confirm the staging environment and synthetic inputs before running.');return;}
    let tests;
    try {
      tests=rows.map(basket);
      if(new Set(tests.map(t=>t.label.toLowerCase())).size!==tests.length)throw new Error('Give each basket a distinct name.');
    } catch(e){say(e.message);return;}
    busy=true;resetResult();get('run').disabled=true;get('add').disabled=true;
    app.querySelectorAll('fieldset').forEach(f=>f.disabled=true);
    const results=[];
    try {
      for(const [i,test] of tests.entries()) {
        say('Running basket '+(i+1)+' of '+tests.length+'…');
        let value;
        try { value=await quote(app.dataset.cart,test); }
        catch(e) { value={error:e.name==='TimeoutError'?'The staging cart timed out. Confirm it manually.':e.message}; }
        const previous=reference.find(entry=>entry.test.label===test.label);
        results.push({test,value,previous,status:judge(test,value,previous),observedAt:new Date().toISOString()});
      }
      last=results;render();get('export').disabled=false;
      say('Finished '+results.length+' basket'+(results.length===1?'':'s')+'. Review the observed offers below.');
    } finally {
      busy=false;get('run').disabled=false;get('add').disabled=rows.length>=6;
      app.querySelectorAll('fieldset').forEach(f=>f.disabled=false);
    }
  });
  get('approve').addEventListener('change',()=>{get('save').disabled=!get('approve').checked||!last||busy;});
  get('save').addEventListener('click',()=>{
    if(!last||!get('approve').checked||busy)return;
    try {
      const next=approvedReference(last);
      localStorage.setItem(storageKey,JSON.stringify({version:1,rows,reference:next}));
      reference=next;get('approve').checked=false;get('save').disabled=true;
      say('Reference saved on this site in this browser. Re-run after changing the staging rules.');
    } catch(e){say('Reference was not saved. '+e.message);}
  });
  get('export').addEventListener('click',()=>{
    if(!last) return;
    const lines=last.map(r=>[r.test.label+' — '+r.status,r.observedAt,
      'Basket: '+r.test.items.map(i=>i.id+'x'+i.quantity).join(', '),
      'Destination: '+Object.values(r.test.destination).filter(Boolean).join(' '),
      'Approved: '+(r.previous?describe(r.previous.value):'No reference'),'Observed: '+describe(r.value)].join('\n'));
    const url=URL.createObjectURL(new Blob(['Parcel Rehearsal · staging comparison\n\n'+lines.join('\n\n')+'\n'],{type:'text/plain'}));
    const link=document.createElement('a');link.href=url;link.download='parcel-rehearsal-comparison.txt';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1500);
  });
  edit();
}
