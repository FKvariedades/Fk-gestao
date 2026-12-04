/* FK Gestão 1.3 — complemento do app.js atual, não substitui as telas existentes. */
'use strict';
(() => {
 const extraTabs=['Lotes e validade','Baixa por pedido','Notas por foto'];
 tabs.push(...extraTabs);
 const originalRender=render; let request=0;
 const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const fmtDate=x=>x?x.split('-').reverse().join('/'):'Não informada';
 const dayDiff=x=>x?Math.round((Date.parse(x)-Date.parse(today()))/86400000):Infinity;
 const btn=(label,fn)=>{const b=el('button',label);b.type='button';b.onclick=fn;return b};
 const labelInput=(parent,label,type='text',value='')=>{const l=el('label',label),n=el('input');n.type=type;n.value=value;l.append(n);parent.append(l);return n};
 const select=(parent,label,opts)=>{const l=el('label',label),n=el('select');opts.forEach(([id,name])=>{const op=el('option',name);op.value=id;n.append(op)});l.append(n);parent.append(l);return n};
 const ingredientOptions=()=>[['','Selecione'],...(data.ingredients||[]).map(x=>[x.id,x.name+' ('+x.unit+')'])];
 const productOptions=()=>[['','Selecione'],...(data.products||[]).map(x=>[x.id,x.name])];
 function action(b,fn){b.onclick=async()=>{if(busy||!store)return;busy=true;b.disabled=true;try{await fn();notice('Registro salvo.');await load()}catch(e){notice(e.message||'Não foi possível salvar.')}finally{busy=false;b.disabled=false}};return b}
 const rpc=(name,args)=>db.rpc(name,args).then(check);
 const helper=(parent,text)=>parent.append(el('p',text,'muted'));
 function requireNum(value,min=0){const n=Number(value);if(String(value).trim()===''||!Number.isFinite(n)||n<min)throw Error('Preencha as quantidades e valores corretamente.');return n}
 render=function(){
  originalRender();const seq=++request,s=store,active=tab;if(!s||!extraTabs.includes(active))return;
  const v=$('view');v.append(el('h2',active),btn('Atualizar dados',()=>load().catch(e=>notice(e.message))));
  if(active==='Notas por foto'){notes(v);return;}
  const loading=el('p','Consultando o estoque…','muted');v.append(loading);
  const table=active==='Lotes e validade'?'fk_stock_lots':'fk_stock_debits';
  // Paginação explícita: não perde lotes ou registros quando ultrapassa 1.000.
  (async()=>{const rows=[];for(let offset=0;;offset+=500){const page=check(await db.from(table).select('*').eq('store_id',s.id).order(table==='fk_stock_lots'?'id':'order_id').range(offset,offset+499));rows.push(...page);if(page.length<500)break;}return rows;})().then(rows=>{if(seq!==request||store!==s||tab!==active)return;loading.remove();if(active==='Lotes e validade')lots(v,rows);else orders(v,rows)}).catch(e=>{if(seq===request&&store===s){loading.textContent='Módulo indisponível. Execute a migração 01 no Supabase. '+e.message;}});
 };
 function lots(v,rows){
  const ingredients=data.ingredients||[],active=rows.filter(x=>Number(x.quantity)>0),g=el('div',undefined,'grid');
  metric(g,'Lotes vencidos',active.filter(x=>dayDiff(x.expires_on)<0).length);metric(g,'Vencem em até 7 dias',active.filter(x=>dayDiff(x.expires_on)>=0&&dayDiff(x.expires_on)<=7).length);metric(g,'Sem validade informada',active.filter(x=>!x.expires_on).length);v.append(g);
  helper(v,'Saídas de venda usam primeiro os lotes válidos com vencimento mais próximo. Lotes sem validade exigem conferência física. Para descarte, selecione o lote exato.');
  if(!ingredients.length){helper(v,'Cadastre os ingredientes na aba Estoque primeiro.');return;}
  v.append(form('Entrada com lote e validade',[choice('id','Ingrediente',ingredientOptions().slice(1)),number('qty','Quantidade na unidade base',0.001,'0.001'),{...number('cost','Custo unitário na unidade base (R$)',0,'0.000001'),required:false},{...text('label','Identificação do lote'),required:false},{name:'expiry',label:'Validade (opcional)',type:'date',required:false}],x=>rpc('fk_stock_move_lot',{p_id:x.id,p_delta:requireNum(x.qty,.001),p_reason:'Entrada de lote',p_cost:x.cost===''?null:requireNum(x.cost),p_label:x.label||null,p_expiry:x.expiry||null,p_lot:null})));
  if(active.length)v.append(form('Saída ou descarte de lote',[choice('lot','Lote',active.map(x=>[x.id,(ingredients.find(i=>i.id===x.ingredient_id)?.name||'Item')+' · '+x.label+' · '+num(x.quantity)+' · '+fmtDate(x.expires_on)])),number('qty','Quantidade a retirar',.001,'0.001'),text('reason','Motivo (ex.: vencimento, desperdício, uso manual)')],x=>{const l=active.find(a=>a.id===x.lot);if(!l)throw Error('Lote inválido');return rpc('fk_stock_move_lot',{p_id:l.ingredient_id,p_delta:-requireNum(x.qty,.001),p_reason:x.reason,p_lot:l.id})}));
  v.append(el('h2','Lotes disponíveis'));
  active.sort((a,b)=>dayDiff(a.expires_on)-dayDiff(b.expires_on)||a.label.localeCompare(b.label)).forEach(x=>{const i=ingredients.find(y=>y.id===x.ingredient_id),d=dayDiff(x.expires_on);line(v,(i?.name||'Item')+' · '+x.label,num(x.quantity)+' '+(i?.unit||'')+' · Validade: '+fmtDate(x.expires_on)+(d<0?' · VENCIDO':d<=7?' · Próximo do vencimento':''),d<=7)});
  if(!active.length)helper(v,'Nenhum lote com saldo.');
  v.append(el('h2','Lista de compras sugerida'));
  const low=ingredients.filter(i=>active.filter(x=>x.ingredient_id===i.id&&dayDiff(x.expires_on)>=0).reduce((s,x)=>s+Number(x.quantity),0)<=Number(i.min_qty));
  low.forEach(i=>{const available=active.filter(x=>x.ingredient_id===i.id&&dayDiff(x.expires_on)>=0).reduce((s,x)=>s+Number(x.quantity),0);line(v,i.name,'Saldo utilizável: '+num(available)+' '+i.unit+' · mínimo: '+num(i.min_qty)+' · falta para o mínimo: '+num(Math.max(0,Number(i.min_qty)-available))+' '+i.unit,true)});if(!low.length)helper(v,'Nenhum ingrediente abaixo do mínimo.');
 }
 function orders(v,debits){
  const done=new Set(debits.map(x=>x.order_id)), pending=(data.orders||[]).filter(o=>['novo','aceito'].includes(o.status)&&!done.has(o.id));
  helper(v,'Confirme todos os produtos e adicionais do pedido. Ao iniciar o preparo, o sistema desconta as quantidades das fichas técnicas e registra uma única baixa. Cancelamento após preparo não devolve automaticamente alimentos ao estoque.');
  if(pending.length&&data.products?.length){
   const box=el('div',undefined,'card');v.append(box);const order=select(box,'Pedido',[['','Selecione'],...pending.map(o=>[o.id,o.customer+' · '+o.status+' · '+o.id.slice(0,8)])]);const details=el('p','Selecione um pedido.','muted');box.append(details);const rows=el('div');box.append(rows);const entries=[];
   const add=(id='',qty='')=>{const row=el('div',undefined,'line');rows.append(row);const product=select(row,'Produto ou adicional',productOptions());product.value=id;const q=labelInput(row,'Quantidade de porções','number',qty);q.min='1';q.step='1';const e={product,q,row};entries.push(e);row.append(btn('Remover linha',()=>{entries.splice(entries.indexOf(e),1);row.remove()}));};
   order.onchange=()=>{rows.replaceChildren();entries.length=0;const o=pending.find(x=>x.id===order.value);details.textContent=o?o.summary:'Selecione um pedido.';if(!o)return;add();};
   box.append(btn('+ Produto / adicional',()=>add()));const confirmed=el('label','Conferi todos os itens, quantidades, adicionais e receitas do pedido.');const cb=el('input');cb.type='checkbox';confirmed.prepend(cb);box.append(confirmed);
   box.append(action(btn('Confirmar itens e iniciar preparo',()=>{}),async()=>{if(!order.value||!cb.checked||!entries.length)throw Error('Selecione o pedido e confirme todos os itens.');const items=entries.map(e=>({product_id:e.product.value,qty:requireNum(e.q.value,1)}));if(items.some(x=>!x.product_id||!Number.isInteger(x.qty)))throw Error('Selecione todos os produtos e informe quantidades inteiras.');await rpc('fk_stock_confirm_order',{p_order:order.value,p_items:items});}));
  }else helper(v,'Nenhum pedido novo/aceito disponível para baixa, ou não há produtos cadastrados.');
  v.append(el('h2','Baixas registradas'));debits.sort((a,b)=>b.created_at.localeCompare(a.created_at)).slice(0,100).forEach(x=>{const o=(data.orders||[]).find(y=>y.id===x.order_id);line(v,(o?.customer||'Pedido')+' · '+x.order_id.slice(0,8),new Date(x.created_at).toLocaleString('pt-BR')+' · '+x.items.map(y=>((data.products||[]).find(p=>p.id===y.product_id)?.name||y.product_id)+' × '+y.qty).join(', '))});
 }
 function notes(v){
  helper(v,'Fotografe a nota ou selecione uma imagem. A leitura extrai texto no navegador (OCR). Revise fornecedor, número, quantidades e valores: nenhum saldo é alterado antes da confirmação. A imagem não é enviada ao Supabase.');
  const box=el('div',undefined,'card');v.append(box);const file=labelInput(box,'Foto da nota','file');file.accept='image/jpeg,image/png,image/webp';const status=el('p','A foto é opcional; você também pode lançar a compra manualmente.','muted');box.append(status);const raw=el('textarea');raw.rows=9;raw.placeholder='Texto lido da nota — revise aqui';const rawLabel=el('label','Texto reconhecido');rawLabel.append(raw);box.append(rawLabel);
  const supplier=labelInput(box,'Fornecedor'),ref=labelInput(box,'Referência única / chave da nota'),total=labelInput(box,'Total da nota (R$)','number');total.min='0';total.step='0.01';
  const rows=el('div');box.append(rows);const entries=[];
  function add(id=''){const row=el('div',undefined,'line');rows.append(row);const ing=select(row,'Ingrediente',ingredientOptions());ing.value=id;const qty=labelInput(row,'Quantidade total na unidade base (g, ml ou un)','number');qty.min='.001';qty.step='.001';const cost=labelInput(row,'Valor total deste item (R$)','number');cost.min='0';cost.step='.01';const lot=labelInput(row,'Lote (opcional)'),exp=labelInput(row,'Validade (opcional)','date');const e={ing,qty,cost,lot,exp};entries.push(e);row.append(btn('Remover item',()=>{entries.splice(entries.indexOf(e),1);row.remove()}));}
  const norm=x=>String(x).normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  box.append(btn('Ler foto da nota',async function(){const f=file.files?.[0];if(!f){status.textContent='Escolha uma imagem primeiro.';return;}if(f.size>15*1024*1024){status.textContent='Imagem muito grande. Use uma foto de até 15 MB.';return;}if(!window.Tesseract){status.textContent='Leitor OCR indisponível. Você ainda pode preencher manualmente.';return;}const b=this;let worker;const sessionStore=store;b.disabled=true;try{status.textContent='Carregando leitor de texto…';worker=await Tesseract.createWorker('por',1,{workerPath:'https://cdn.jsdelivr.net/npm/tesseract.js@5.0.0/dist/worker.min.js',corePath:'https://cdn.jsdelivr.net/npm/tesseract.js-core@5.0.0',langPath:'https://tessdata.projectnaptha.com/4.0.0',logger:m=>{if(m.status==='recognizing text')status.textContent='Lendo nota: '+Math.round(m.progress*100)+'%'}});const result=await worker.recognize(f);if(store!==sessionStore)return;raw.value=result.data.text;status.textContent='Leitura concluída. Confira o texto e preencha os dados abaixo.';const normalized=' '+norm(raw.value)+' ';const matched=(data.ingredients||[]).filter(i=>norm(i.name).length>=4&&normalized.includes(' '+norm(i.name)+' ')&&!entries.some(e=>e.ing.value===i.id));matched.forEach(i=>add(i.id));const keyMatch=raw.value.match(/(?:\d[ \t.-]*){44}/);if(!ref.value&&keyMatch){const k=keyMatch[0].replace(/\D/g,'');if(k.length===44)ref.value=k;}if(!matched.length&&!entries.length)add();}catch(e){status.textContent='Não foi possível ler a foto. Tente outra imagem ou preencha manualmente.';}finally{if(worker)await worker.terminate().catch(()=>{});b.disabled=false;}}));
  box.append(btn('+ Adicionar ingrediente',()=>add()));const confirmed=el('label','Conferi a nota e os valores; esta compra ainda não foi lançada no estoque.');const cb=el('input');cb.type='checkbox';confirmed.prepend(cb);box.append(confirmed);
  box.append(action(btn('Registrar compra e atualizar estoque',()=>{}),async()=>{if(!supplier.value.trim()||!ref.value.trim()||!entries.length||!cb.checked)throw Error('Preencha a nota, os itens e confirme a revisão.');const p_lines=entries.map(e=>{const qty=requireNum(e.qty.value,.001),price=requireNum(e.cost.value);if(!e.ing.value)throw Error('Selecione o ingrediente correspondente.');return {ingredient_id:e.ing.value,qty,unit_cost:Math.round(price/qty*1e6)/1e6,label:e.lot.value||null,expires_on:e.exp.value||null}});await rpc('fk_stock_receive',{p_store:store.id,p_supplier:supplier.value.trim(),p_reference:ref.value.trim(),p_total:requireNum(total.value),p_lines});}));
  helper(box,'Exemplo: 5 kg por R$ 30,00 → quantidade 5000 g e valor total 30,00. O sistema calcula o custo unitário e atualiza o custo médio.');
 }
})();
