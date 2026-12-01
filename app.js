(() => {
  'use strict';
  const W = 1200, H = 800;
  const canvas = document.getElementById('drawingCanvas');
  const ctx = canvas.getContext('2d');
  canvas.width = W; canvas.height = H;

  const $ = id => document.getElementById(id);
  const fields = ['drawingName','client','project','address','section','drawingDate','material','color','notes'];
  const els = Object.fromEntries(fields.map(id => [id, $(id)]));
  const toolButtons = [...document.querySelectorAll('[data-tool]')];
  const helpText = {
    select:'Touchez un élément pour le sélectionner, puis faites-le glisser. Les poteaux, leurs flèches et leur cote se déplacent ensemble.',
    pen:'Glissez le doigt ou la souris pour dessiner librement.', line:'Glissez pour tracer une ligne droite.',
    arrow:'Glissez pour tracer une flèche.', measure:'Glissez pour créer une cote, puis inscrivez sa valeur.',
    text:'Touchez le plan puis inscrivez le texte.', column:'Touchez le plan pour déposer une colonne (carré avec X).',
    post3:'Touchez le plan pour déposer un poteau vide coté 3 po.', post175:'Touchez le plan pour déposer un poteau vide coté 1,75 po.',
    eraser:'Touchez un élément pour l’effacer.'
  };

  const blank = () => ({
    id:null, schemaVersion:2, createdAt:new Date().toISOString(), updatedAt:new Date().toISOString(),
    meta:{drawingName:'',client:'',project:'',address:'',section:'',drawingDate:new Date().toISOString().slice(0,10),material:'Aluminium',color:'',notes:''},
    elements:[], grid:true
  });
  let doc = blank();
  let tool = 'select', selectedId = null, active = null, history = [], future = [], saveTimer, toastTimer;

  function uid(){ return (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`); }
  function clone(v){ return JSON.parse(JSON.stringify(v)); }
  function now(){ return new Date().toISOString(); }
  function pointFromEvent(e){ const r=canvas.getBoundingClientRect(); return {x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height}; }
  function distanceToSegment(p,a,b){ const dx=b.x-a.x,dy=b.y-a.y,l2=dx*dx+dy*dy;if(!l2)return Math.hypot(p.x-a.x,p.y-a.y);let t=((p.x-a.x)*dx+(p.y-a.y)*dy)/l2;t=Math.max(0,Math.min(1,t));return Math.hypot(p.x-(a.x+t*dx),p.y-(a.y+t*dy)); }
  function symbolSize(kind){ return kind==='post175'?34:52; }

  function arrowHead(c, from, to, size=12){
    const a=Math.atan2(to.y-from.y,to.x-from.x), spread=.55;
    c.beginPath(); c.moveTo(to.x,to.y); c.lineTo(to.x-size*Math.cos(a-spread),to.y-size*Math.sin(a-spread));
    c.moveTo(to.x,to.y); c.lineTo(to.x-size*Math.cos(a+spread),to.y-size*Math.sin(a+spread)); c.stroke();
  }
  function drawGrid(){
    if(!doc.grid) return;
    ctx.save(); ctx.strokeStyle='#e6edf3';ctx.lineWidth=1;
    for(let x=0;x<=W;x+=25){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();}
    for(let y=0;y<=H;y+=25){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
    ctx.strokeStyle='#d2dee8';
    for(let x=0;x<=W;x+=100){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();}
    for(let y=0;y<=H;y+=100){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
    ctx.restore();
  }
  function drawSymbol(e){
    const s=symbolSize(e.kind), half=s/2, selected=e.id===selectedId;
    ctx.save(); ctx.strokeStyle=e.color||'#102a43';ctx.fillStyle='#fff';ctx.lineWidth=e.width||3;
    ctx.fillRect(e.x-half,e.y-half,s,s);ctx.strokeRect(e.x-half,e.y-half,s,s);
    if(e.kind==='column'){
      ctx.beginPath();ctx.moveTo(e.x-half,e.y-half);ctx.lineTo(e.x+half,e.y+half);ctx.moveTo(e.x+half,e.y-half);ctx.lineTo(e.x-half,e.y+half);ctx.stroke();
    } else {
      const dimY=e.y+half+25, label=e.kind==='post3'?'3 po':'1,75 po';
      ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(e.x-half,e.y+half+3);ctx.lineTo(e.x-half,dimY+7);ctx.moveTo(e.x+half,e.y+half+3);ctx.lineTo(e.x+half,dimY+7);ctx.stroke();
      ctx.beginPath();ctx.moveTo(e.x-half,dimY);ctx.lineTo(e.x+half,dimY);ctx.stroke();
      arrowHead(ctx,{x:e.x+half,y:dimY},{x:e.x-half,y:dimY},8);arrowHead(ctx,{x:e.x-half,y:dimY},{x:e.x+half,y:dimY},8);
      ctx.font='700 18px system-ui';ctx.textAlign='center';ctx.textBaseline='top';
      const tw=ctx.measureText(label).width;ctx.fillStyle='#fff';ctx.fillRect(e.x-tw/2-4,dimY+7,tw+8,22);ctx.fillStyle=e.color||'#102a43';ctx.fillText(label,e.x,dimY+7);
    }
    if(selected){ctx.strokeStyle='#e67700';ctx.lineWidth=2;ctx.setLineDash([7,5]);const extra=e.kind==='column'?9:38;ctx.strokeRect(e.x-half-9,e.y-half-9,s+18,s+18+extra);}
    ctx.restore();
  }
  function drawElement(e){
    ctx.save();ctx.strokeStyle=e.color||'#102a43';ctx.fillStyle=e.color||'#102a43';ctx.lineWidth=e.width||3;ctx.lineCap='round';ctx.lineJoin='round';
    if(e.type==='stroke'){
      if(e.points.length){ctx.beginPath();ctx.moveTo(e.points[0].x,e.points[0].y);for(const p of e.points.slice(1))ctx.lineTo(p.x,p.y);ctx.stroke();}
    } else if(['line','arrow','measure'].includes(e.type)){
      ctx.beginPath();ctx.moveTo(e.a.x,e.a.y);ctx.lineTo(e.b.x,e.b.y);ctx.stroke();
      if(e.type==='arrow') arrowHead(ctx,e.a,e.b,14);
      if(e.type==='measure'){
        arrowHead(ctx,e.b,e.a,12);arrowHead(ctx,e.a,e.b,12);
        const mx=(e.a.x+e.b.x)/2,my=(e.a.y+e.b.y)/2;
        if(e.label){ctx.font='700 20px system-ui';ctx.textAlign='center';ctx.textBaseline='bottom';const tw=ctx.measureText(e.label).width;ctx.fillStyle='#fff';ctx.fillRect(mx-tw/2-5,my-27,tw+10,25);ctx.fillStyle=e.color||'#102a43';ctx.fillText(e.label,mx,my-4);}
      }
      if(e.id===selectedId){ctx.fillStyle='#e67700';for(const p of [e.a,e.b]){ctx.beginPath();ctx.arc(p.x,p.y,7,0,Math.PI*2);ctx.fill();}}
    } else if(e.type==='text'){
      ctx.font=`700 ${e.size||22}px system-ui`;ctx.textBaseline='top';ctx.fillText(e.text,e.x,e.y);
      if(e.id===selectedId){const w=ctx.measureText(e.text).width;ctx.strokeStyle='#e67700';ctx.setLineDash([6,4]);ctx.strokeRect(e.x-5,e.y-5,w+10,(e.size||22)+10);}
    } else if(e.type==='symbol') drawSymbol(e);
    ctx.restore();
  }
  function render(){ ctx.clearRect(0,0,W,H);ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);drawGrid();for(const e of doc.elements)drawElement(e); }

  function snapshot(){ history.push(JSON.stringify(doc.elements)); if(history.length>60)history.shift();future=[];updateUndo(); }
  function updateUndo(){ $('undoBtn').disabled=!history.length;$('redoBtn').disabled=!future.length;$('deleteBtn').disabled=!selectedId; }
  function undo(){ if(!history.length)return;future.push(JSON.stringify(doc.elements));doc.elements=JSON.parse(history.pop());selectedId=null;changed();updateUndo(); }
  function redo(){ if(!future.length)return;history.push(JSON.stringify(doc.elements));doc.elements=JSON.parse(future.pop());selectedId=null;changed();updateUndo(); }

  function currentColor(){return $('strokeColor').value;} function currentWidth(){return Number($('strokeWidth').value);}
  function selectTool(name){ tool=name;toolButtons.forEach(b=>b.classList.toggle('active',b.dataset.tool===name));$('canvasHelp').textContent=helpText[name];canvas.style.cursor=name==='select'?'default':name==='eraser'?'not-allowed':'crosshair'; }
  function hitTest(p){
    for(let i=doc.elements.length-1;i>=0;i--){const e=doc.elements[i];
      if(e.type==='symbol'){const s=symbolSize(e.kind), extra=e.kind==='column'?12:48;if(Math.abs(p.x-e.x)<=s/2+16&&p.y>=e.y-s/2-16&&p.y<=e.y+s/2+extra)return e;}
      else if(e.type==='text'){ctx.font=`700 ${e.size||22}px system-ui`;if(p.x>=e.x-10&&p.x<=e.x+ctx.measureText(e.text).width+10&&p.y>=e.y-10&&p.y<=e.y+(e.size||22)+10)return e;}
      else if(['line','arrow','measure'].includes(e.type)&&distanceToSegment(p,e.a,e.b)<18)return e;
      else if(e.type==='stroke'&&e.points.some((q,j)=>j&&distanceToSegment(p,e.points[j-1],q)<16))return e;
    } return null;
  }
  function translate(e,dx,dy){
    if(e.type==='symbol'||e.type==='text'){e.x+=dx;e.y+=dy;}
    else if(['line','arrow','measure'].includes(e.type)){e.a.x+=dx;e.a.y+=dy;e.b.x+=dx;e.b.y+=dy;}
    else if(e.type==='stroke')for(const p of e.points){p.x+=dx;p.y+=dy;}
  }

  canvas.addEventListener('pointerdown', e => {
    e.preventDefault();canvas.setPointerCapture(e.pointerId);const p=pointFromEvent(e), hit=hitTest(p);
    if(tool==='select'){
      selectedId=hit?.id||null;updateUndo();
      if(hit){snapshot();active={kind:'move',id:hit.id,last:p};}
    } else if(tool==='eraser'){
      if(hit){snapshot();doc.elements=doc.elements.filter(x=>x.id!==hit.id);selectedId=null;changed();}
    } else if(['column','post3','post175'].includes(tool)){
      snapshot();const kind=tool==='column'?'column':tool==='post3'?'post3':'post175';const item={id:uid(),type:'symbol',kind,x:p.x,y:p.y,color:currentColor(),width:Math.max(2,currentWidth())};doc.elements.push(item);selectedId=item.id;changed();
    } else if(tool==='text'){
      const text=prompt('Texte à ajouter :','');if(text?.trim()){snapshot();const item={id:uid(),type:'text',x:p.x,y:p.y,text:text.trim(),size:22,color:currentColor()};doc.elements.push(item);selectedId=item.id;changed();}
    } else if(tool==='pen'){
      snapshot();const item={id:uid(),type:'stroke',points:[p],color:currentColor(),width:currentWidth()};doc.elements.push(item);active={kind:'draw',id:item.id};render();
    } else if(['line','arrow','measure'].includes(tool)){
      snapshot();const item={id:uid(),type:tool,a:p,b:{...p},label:'',color:currentColor(),width:currentWidth()};doc.elements.push(item);active={kind:'shape',id:item.id};render();
    }
    render();
  });
  canvas.addEventListener('pointermove', e => {
    if(!active)return;e.preventDefault();const p=pointFromEvent(e),item=doc.elements.find(x=>x.id===active.id);if(!item)return;
    if(active.kind==='move'){translate(item,p.x-active.last.x,p.y-active.last.y);active.last=p;}
    else if(active.kind==='draw')item.points.push(p);else if(active.kind==='shape')item.b=p;render();
  });
  canvas.addEventListener('pointerup', e => {
    if(!active)return;const item=doc.elements.find(x=>x.id===active.id),kind=active.kind;active=null;
    if(kind==='shape'&&item&&item.type==='measure'){const label=prompt('Valeur de la mesure (ex. 48 po) :','');item.label=label?.trim()||'';}
    changed();
  });
  canvas.addEventListener('pointercancel',()=>{if(active){active=null;changed();}});

  function gather(){ for(const id of fields)doc.meta[id]=els[id].value;doc.grid=$('gridToggle').checked;doc.updatedAt=now();return clone(doc); }
  function load(data){
    doc={...blank(),...clone(data),meta:{...blank().meta,...(data.meta||{})},elements:Array.isArray(data.elements)?clone(data.elements):[]};
    for(const id of fields)els[id].value=doc.meta[id]||'';$('gridToggle').checked=doc.grid!==false;selectedId=null;history=[];future=[];updateUndo();render();autoSave();
  }
  function changed(){doc.updatedAt=now();render();scheduleAutoSave();}
  function scheduleAutoSave(){clearTimeout(saveTimer);$('saveStatus').textContent='Sauvegarde…';saveTimer=setTimeout(autoSave,450);}
  function autoSave(){try{CroquisStorage.saveDraft(gather());$('saveStatus').textContent=`Sauvegarde automatique locale · ${new Date().toLocaleTimeString('fr-CA',{hour:'2-digit',minute:'2-digit'})}`;}catch(err){$('saveStatus').textContent='La sauvegarde locale a échoué';console.error(err);}}
  for(const id of fields)els[id].addEventListener('input',scheduleAutoSave);
  $('gridToggle').addEventListener('change',()=>{doc.grid=$('gridToggle').checked;changed();});
  $('strokeWidth').addEventListener('input',()=>{$('strokeWidthValue').value=$('strokeWidth').value;});
  toolButtons.forEach(b=>b.addEventListener('click',()=>selectTool(b.dataset.tool)));
  $('undoBtn').addEventListener('click',undo);$('redoBtn').addEventListener('click',redo);
  $('deleteBtn').addEventListener('click',()=>{if(!selectedId)return;snapshot();doc.elements=doc.elements.filter(e=>e.id!==selectedId);selectedId=null;changed();updateUndo();});

  function confirmAction(title,message){return new Promise(resolve=>{const d=$('confirmDialog');$('confirmTitle').textContent=title;$('confirmMessage').textContent=message;d.showModal();d.addEventListener('close',()=>resolve(d.returnValue==='ok'),{once:true});});}
  $('clearBtn').addEventListener('click',async()=>{if(doc.elements.length&&await confirmAction('Effacer le plan','Supprimer tous les éléments du plan?')){snapshot();doc.elements=[];selectedId=null;changed();}});
  $('newBtn').addEventListener('click',async()=>{if(await confirmAction('Nouveau croquis','Créer un nouveau croquis? Le brouillon actuel sera remplacé.')){CroquisStorage.clearDraft();load(blank());selectTool('select');toast('Nouveau croquis créé.');}});

  async function saveDrawing(){
    gather();if(!doc.id)doc.id=uid();if(!doc.createdAt)doc.createdAt=now();doc.updatedAt=now();
    if(!doc.meta.drawingName.trim())doc.meta.drawingName=`Croquis ${doc.meta.client||doc.meta.project||new Date().toLocaleDateString('fr-CA')}`;
    els.drawingName.value=doc.meta.drawingName;
    try{await CroquisStorage.put({id:doc.id,name:doc.meta.drawingName,client:doc.meta.client,project:doc.meta.project,drawingDate:doc.meta.drawingDate,createdAt:doc.createdAt,updatedAt:doc.updatedAt,data:clone(doc)});autoSave();toast('Croquis enregistré sur cet appareil.');}
    catch(err){console.error(err);toast('Impossible d’enregistrer le croquis.');}
  }
  $('saveBtn').addEventListener('click',saveDrawing);

  function toast(message){clearTimeout(toastTimer);$('toast').textContent=message;$('toast').classList.add('show');toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2600);}
  function formatDate(value){if(!value)return '—';try{return new Date(`${value}T12:00:00`).toLocaleDateString('fr-CA');}catch{return value;}}
  async function renderLibrary(){
    let items=await CroquisStorage.list(),q=$('librarySearch').value.trim().toLowerCase(),sort=$('librarySort').value;
    if(q)items=items.filter(i=>[i.name,i.client,i.project].some(v=>(v||'').toLowerCase().includes(q)));
    items.sort((a,b)=>sort==='name-asc'?(a.name||'').localeCompare(b.name||'','fr'):sort==='date-desc'?(b.drawingDate||'').localeCompare(a.drawingDate||''):(b.updatedAt||'').localeCompare(a.updatedAt||''));
    const list=$('libraryList');list.replaceChildren();
    if(!items.length){const e=document.createElement('div');e.className='empty';e.textContent='Aucun croquis local trouvé.';list.append(e);return;}
    for(const item of items){const row=document.createElement('article');row.className='library-item';
      const info=document.createElement('div'),h=document.createElement('h3'),p=document.createElement('p');h.textContent=item.name||'Croquis sans nom';p.textContent=`${item.client||'Client non indiqué'} · ${item.project||'Chantier non indiqué'} · ${formatDate(item.drawingDate)}`;info.append(h,p);
      const actions=document.createElement('div');actions.className='library-actions';
      const open=button('Ouvrir','btn primary'),dup=button('Dupliquer','btn'),del=button('Supprimer','btn danger-outline');
      open.onclick=()=>{$('libraryDialog').close();load(item.data);selectTool('select');toast('Croquis ouvert.');};
      dup.onclick=async()=>{const copy=clone(item.data);copy.id=uid();copy.createdAt=copy.updatedAt=now();copy.meta.drawingName=`${copy.meta.drawingName||'Croquis'} – copie`;await CroquisStorage.put({id:copy.id,name:copy.meta.drawingName,client:copy.meta.client,project:copy.meta.project,drawingDate:copy.meta.drawingDate,createdAt:copy.createdAt,updatedAt:copy.updatedAt,data:copy});renderLibrary();};
      del.onclick=async()=>{if(await confirmAction('Supprimer le croquis',`Supprimer « ${item.name||'ce croquis'} » de cet appareil?`)){await CroquisStorage.remove(item.id);renderLibrary();}};
      actions.append(open,dup,del);row.append(info,actions);list.append(row);
    }
  }
  function button(text,cls){const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=text;return b;}
  $('libraryBtn').addEventListener('click',async()=>{$('libraryDialog').showModal();await renderLibrary();});
  $('librarySearch').addEventListener('input',renderLibrary);$('librarySort').addEventListener('change',renderLibrary);
  $('exportBtn').addEventListener('click',async()=>{const payload=await CroquisStorage.exportAll();downloadBlob(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),`sauvegarde-croquis-${new Date().toISOString().slice(0,10)}.json`);});
  $('importInput').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;try{const count=await CroquisStorage.importAll(JSON.parse(await file.text()));toast(`${count} croquis importé${count>1?'s':''}.`);renderLibrary();}catch(err){toast(err.message||'Importation impossible.');}e.target.value='';});

  function drawExport(){const prior=selectedId;selectedId=null;render();const url=canvas.toDataURL('image/png');selectedId=prior;render();return url;}
  $('downloadPngBtn').addEventListener('click',()=>{canvas.toBlob(blob=>downloadBlob(blob,`${safeName(doc.meta.drawingName||'croquis-rampe')}.png`),'image/png');});
  function safeName(v){return v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'').toLowerCase();}
  function downloadBlob(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
  $('finalizeBtn').addEventListener('click',()=>{
    gather();$('finalName').textContent=doc.meta.drawingName||'Croquis sans nom';
    const values=[['Client',doc.meta.client],['Chantier / projet',doc.meta.project],['Adresse',doc.meta.address],['Section / étage',doc.meta.section],['Date',formatDate(doc.meta.drawingDate)],['Matériau',doc.meta.material],['Couleur',doc.meta.color]];
    const dl=$('finalInfo');dl.replaceChildren();for(const [k,v] of values){const wrap=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k;dd.textContent=v||'—';wrap.append(dt,dd);dl.append(wrap);}
    $('finalNotes').textContent=doc.meta.notes||'Aucune note.';$('finalImage').src=drawExport();$('editorView').classList.add('hidden');$('finalView').classList.remove('hidden');window.scrollTo(0,0);autoSave();
  });
  $('backBtn').addEventListener('click',()=>{$('finalView').classList.add('hidden');$('editorView').classList.remove('hidden');render();});
  $('printBtn').addEventListener('click',()=>window.print());

  window.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo();}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();redo();}else if((e.key==='Delete'||e.key==='Backspace')&&selectedId&&!['INPUT','TEXTAREA'].includes(document.activeElement.tagName)){$('deleteBtn').click();}});
  window.addEventListener('resize',render);
  if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./service-worker.js').catch(console.warn));

  const draft=CroquisStorage.loadDraft();load(draft&&draft.schemaVersion>=2?draft:blank());selectTool('select');
})();
