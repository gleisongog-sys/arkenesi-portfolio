'use strict';
const KEY='arkenesi_caixa_v1';
const $=s=>document.querySelector(s);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const hoje=()=>{const d=new Date();return d.toISOString().slice(0,10)};
const fmtData=iso=>{const d=new Date(iso+'T12:00:00');return d.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'})};
const fmtBRL=v=>'R$ '+Number(v||0).toFixed(2).replace('.',',');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const FORMAS={dinheiro:'Dinheiro',pix:'Pix',cartao:'Cartão'};

function seed(){
  return {
    biz:{nome:'Mercadinho Boa Praça',logo:'MB',cor:'#059669',tema:'auto'},
    products:[
      {id:uid(),nome:'Arroz branco 5kg',codigo:'001',custo:18.9,preco:24.9,estoque:20,minimo:5,unidade:'pct'},
      {id:uid(),nome:'Feijão carioca 1kg',codigo:'002',custo:6.5,preco:9.9,estoque:18,minimo:5,unidade:'pct'},
      {id:uid(),nome:'Açúcar cristal 1kg',codigo:'003',custo:3.8,preco:5.49,estoque:25,minimo:8,unidade:'pct'},
      {id:uid(),nome:'Café torrado 500g',codigo:'004',custo:12,preco:17.9,estoque:12,minimo:4,unidade:'pct'},
      {id:uid(),nome:'Óleo de soja 900ml',codigo:'005',custo:5.2,preco:7.99,estoque:3,minimo:6,unidade:'un'},
      {id:uid(),nome:'Leite integral 1L',codigo:'006',custo:4.1,preco:5.79,estoque:30,minimo:10,unidade:'un'},
      {id:uid(),nome:'Sabão em pó 800g',codigo:'007',custo:8.9,preco:13.9,estoque:2,minimo:5,unidade:'un'},
      {id:uid(),nome:'Refrigerante cola 2L',codigo:'008',custo:6.8,preco:10.9,estoque:15,minimo:4,unidade:'un'}
    ],
    sales:[],
    cash:[]
  };
}
let db;
function load(){ try{ db=JSON.parse(localStorage.getItem(KEY))||null; }catch(e){ db=null; } if(!db||!db.biz||!Array.isArray(db.products)){ db=seed(); save(); } }
function save(){ localStorage.setItem(KEY,JSON.stringify(db)); }
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('show'); setTimeout(()=>t.classList.remove('show'),2200); }

const produto=id=>db.products.find(p=>p.id===id);
const estoqueBaixo=p=>Number(p.estoque)<=Number(p.minimo);
const produtosBaixos=()=>db.products.filter(estoqueBaixo);

/* ------- Vender (PDV) ------- */
let carrinho=[]; // [{productId, qtd}]
function addToCart(id){
  const p=produto(id); if(!p) return false;
  const item=carrinho.find(i=>i.productId===id);
  const atual=item?item.qtd:0;
  if(atual+1>Number(p.estoque)){ toast('Sem estoque suficiente de '+p.nome+'.'); return false; }
  if(item) item.qtd++; else carrinho.push({productId:id,qtd:1});
  renderVender(); return true;
}
function mudarQtd(id,delta){
  const item=carrinho.find(i=>i.productId===id); if(!item) return;
  const p=produto(id);
  const nova=item.qtd+delta;
  if(nova<=0){ carrinho=carrinho.filter(i=>i.productId!==id); }
  else if(p&&nova>Number(p.estoque)){ toast('Estoque máximo de '+p.nome+': '+p.estoque+'.'); return; }
  else item.qtd=nova;
  renderVender();
}
function totalCarrinho(){ return carrinho.reduce((s,i)=>{ const p=produto(i.productId); return s+(p?Number(p.preco)*i.qtd:0); },0); }
function finalizarVenda(forma){
  forma=FORMAS[forma]?forma:'dinheiro';
  if(!carrinho.length){ toast('A venda está vazia. Toque num produto para adicionar.'); return false; }
  for(const i of carrinho){ const p=produto(i.productId); if(!p||i.qtd>Number(p.estoque)){ toast('Estoque insuficiente para concluir a venda.'); return false; } }
  const total=totalCarrinho();
  const venda={id:uid(),data:hoje(),hora:new Date().toTimeString().slice(0,5),forma,total,
    itens:carrinho.map(i=>{ const p=produto(i.productId); return {productId:p.id,nome:p.nome,qtd:i.qtd,preco:Number(p.preco)}; })};
  for(const i of carrinho){ produto(i.productId).estoque=Number(produto(i.productId).estoque)-i.qtd; }
  db.sales.push(venda);
  db.cash.push({id:uid(),data:hoje(),tipo:'entrada',desc:'Venda ('+FORMAS[forma]+')',valor:total,forma,vendaId:venda.id,auto:true});
  carrinho=[];
  save(); renderTudo();
  toast('Venda de '+fmtBRL(total)+' registrada no caixa.');
  return true;
}
function renderVender(){
  const q=($('#buscaVenda').value||'').toLowerCase();
  const grade=$('#gradeProdutos');
  const lista=db.products.filter(p=>p.nome.toLowerCase().includes(q)||String(p.codigo||'').toLowerCase().includes(q));
  grade.innerHTML= lista.length? lista.map(p=>`<button type="button" class="prod-venda${Number(p.estoque)<=0?' sem-estoque':''}" data-add="${p.id}">
    <span class="nome">${esc(p.nome)}</span>
    <span class="est">Estoque: ${p.estoque} ${esc(p.unidade)}</span>
    ${Number(p.estoque)<=0?'<span class="badge b-esgotado">Esgotado</span>':(estoqueBaixo(p)?'<span class="badge b-baixo">Estoque baixo</span>':'')}
    <span class="preco-v">${fmtBRL(p.preco)}</span></button>`).join('')
    : `<div class="card vazio" style="grid-column:1/-1">Nenhum produto encontrado.</div>`;
  grade.querySelectorAll('[data-add]').forEach(el=>el.addEventListener('click',()=>addToCart(el.dataset.add)));
  const box=$('#listaCarrinho');
  box.innerHTML= carrinho.length? carrinho.map(i=>{ const p=produto(i.productId); if(!p) return '';
    return `<div class="cart-item"><div class="info"><div class="n">${esc(p.nome)}</div><div class="s">${fmtBRL(p.preco)} × ${i.qtd} = ${fmtBRL(Number(p.preco)*i.qtd)}</div></div>
    <div class="qtd-ctrl"><button type="button" class="qtd-btn" data-menos="${p.id}" aria-label="Diminuir">−</button><span class="qtd-num">${i.qtd}</span><button type="button" class="qtd-btn" data-mais="${p.id}" aria-label="Aumentar">+</button></div></div>`; }).join('')
    : `<div class="vazio">Nenhum item. Toque num produto acima para vender.</div>`;
  box.querySelectorAll('[data-menos]').forEach(el=>el.addEventListener('click',()=>mudarQtd(el.dataset.menos,-1)));
  box.querySelectorAll('[data-mais]').forEach(el=>el.addEventListener('click',()=>mudarQtd(el.dataset.mais,1)));
  $('#totalVenda').textContent=fmtBRL(totalCarrinho());
}

/* ------- Produtos ------- */
function renderProdutos(){
  const avisos=$('#avisosEstoque');
  const baixos=produtosBaixos();
  avisos.innerHTML= baixos.length? `<div class="aviso" id="blocoAvisos"><h4>⚠️ Estoque baixo — ${baixos.length} produto(s) no mínimo ou abaixo dele</h4>`+
    baixos.map(p=>`<div class="item"><span>${esc(p.nome)}</span><span><strong>${p.estoque}</strong> ${esc(p.unidade)} (mín. ${p.minimo})</span></div>`).join('')+`</div>` : '';
  const q=($('#buscaProduto').value||'').toLowerCase();
  const box=$('#listaProdutos');
  const lista=db.products.filter(p=>p.nome.toLowerCase().includes(q)||String(p.codigo||'').toLowerCase().includes(q))
    .sort((a,b)=>a.nome.localeCompare(b.nome));
  box.innerHTML= lista.length? lista.map(p=>`<div class="card prod-card" data-prod="${p.id}">
    <div class="linha-flex"><span class="nome">${esc(p.nome)}</span>${Number(p.estoque)<=0?'<span class="badge b-esgotado">Esgotado</span>':(estoqueBaixo(p)?'<span class="badge b-baixo">Estoque baixo</span>':'')}</div>
    <div class="sub">Cód. ${esc(p.codigo||'—')} · Estoque: <strong>${p.estoque} ${esc(p.unidade)}</strong> (mín. ${p.minimo})</div>
    <div class="precos">Custo ${fmtBRL(p.custo)} · Venda <span style="font-weight:800;color:var(--cor)">${fmtBRL(p.preco)}</span></div>
    <div class="prod-acoes">
      <button type="button" class="btn mini ghost" data-entrada="${p.id}">+ Entrada de estoque</button>
      <button type="button" class="btn mini" data-editar="${p.id}">Editar</button>
    </div></div>`).join('')
    : `<div class="card vazio">Nenhum produto encontrado.</div>`;
  box.querySelectorAll('[data-editar]').forEach(el=>el.addEventListener('click',()=>abrirProduto(el.dataset.editar)));
  box.querySelectorAll('[data-entrada]').forEach(el=>el.addEventListener('click',()=>abrirEntrada(el.dataset.entrada)));
}
function abrirProduto(id){
  const p=produto(id);
  $('#dlgProdutoTitulo').textContent=p?'Editar produto':'Novo produto';
  $('#prId').value=p?p.id:''; $('#prNome').value=p?p.nome:''; $('#prCodigo').value=p?(p.codigo||''):'';
  $('#prCusto').value=p?p.custo:0; $('#prPreco').value=p?p.preco:0;
  $('#prEstoque').value=p?p.estoque:0; $('#prMinimo').value=p?p.minimo:0;
  $('#prUnidade').value=p?p.unidade:'un';
  $('#btnExcluirPr').hidden=!p;
  $('#dlgProduto').showModal();
}
function abrirEntrada(id){
  const p=produto(id); if(!p) return;
  $('#enId').value=p.id; $('#enQtd').value=1;
  $('#enProdutoNome').textContent=p.nome+' — estoque atual: '+p.estoque+' '+p.unidade;
  $('#dlgEntrada').showModal();
}

/* ------- Caixa ------- */
function renderCaixa(){
  const dia=$('#dataCaixa').value||hoje();
  const lancs=db.cash.filter(c=>c.data===dia);
  const entradas=lancs.filter(c=>c.tipo==='entrada').reduce((s,c)=>s+Number(c.valor),0);
  const saidas=lancs.filter(c=>c.tipo==='saida').reduce((s,c)=>s+Number(c.valor),0);
  $('#resEntradas').textContent=fmtBRL(entradas);
  $('#resSaidas').textContent=fmtBRL(saidas);
  $('#resSaldo').textContent=fmtBRL(entradas-saidas);
  const vendas=db.sales.filter(v=>v.data===dia);
  const porForma={dinheiro:0,pix:0,cartao:0};
  vendas.forEach(v=>{ porForma[v.forma]=(porForma[v.forma]||0)+Number(v.total); });
  const totalVendas=vendas.reduce((s,v)=>s+Number(v.total),0);
  $('#fechamentoBox').innerHTML=`<div class="card fechamento">
    <div class="linha"><span>Vendas no dia</span><span>${vendas.length}</span></div>
    <div class="linha"><span>Dinheiro</span><span>${fmtBRL(porForma.dinheiro)}</span></div>
    <div class="linha"><span>Pix</span><span>${fmtBRL(porForma.pix)}</span></div>
    <div class="linha"><span>Cartão</span><span>${fmtBRL(porForma.cartao)}</span></div>
    <div class="linha total-f"><span>Total vendido</span><span>${fmtBRL(totalVendas)}</span></div>
    ${vendas.length? vendas.map(v=>`<div class="linha"><span class="muted">${esc(v.hora||'')} · ${v.itens.map(i=>i.qtd+'× '+esc(i.nome)).join(', ')}</span><span>${fmtBRL(v.total)}</span></div>`).join(''):''}
  </div>`;
  const box=$('#listaCaixa');
  box.innerHTML= lancs.length? lancs.slice().reverse().map(c=>`<div class="card lanc"><div class="linha-flex"><div><div class="desc">${esc(c.desc)}</div><div class="sub">${fmtData(c.data)}${c.forma?' · '+FORMAS[c.forma]:''}${c.auto?' · venda':''}</div></div><span class="valor ${c.tipo==='entrada'?'verde':'vermelho'}">${c.tipo==='entrada'?'+':'−'} ${fmtBRL(c.valor)}</span></div></div>`).join('')
    : `<div class="card vazio">Nenhum lançamento neste dia.</div>`;
}

/* ------- Personalização ------- */
function aplicarBiz(){
  document.documentElement.style.setProperty('--cor',db.biz.cor);
  aplicarTema();
  document.querySelector('meta[name=theme-color]').setAttribute('content',db.biz.cor);
  $('#bizName').textContent=db.biz.nome; $('#logoBox').textContent=db.biz.logo||db.biz.nome.slice(0,2).toUpperCase();
  $('#bizNomeInput').value=db.biz.nome; $('#bizLogoInput').value=db.biz.logo||''; $('#bizCorInput').value=db.biz.cor;
  document.title=db.biz.nome+' — Caixa & Estoque';
}
function renderTudo(){ aplicarBiz(); renderVender(); renderProdutos(); renderCaixa(); }

/* ------- Eventos: produto ------- */
$('#formProduto').addEventListener('submit',e=>{
  e.preventDefault();
  const id=$('#prId').value;
  const dados={nome:$('#prNome').value.trim(),codigo:$('#prCodigo').value.trim(),custo:Number($('#prCusto').value)||0,preco:Number($('#prPreco').value)||0,estoque:Number($('#prEstoque').value)||0,minimo:Number($('#prMinimo').value)||0,unidade:$('#prUnidade').value};
  if(!dados.nome){ toast('Informe o nome do produto.'); return; }
  if(id) Object.assign(produto(id),dados); else db.products.push({id:uid(),...dados});
  save(); $('#dlgProduto').close(); renderProdutos(); renderVender(); toast('Produto salvo.');
});
$('#btnExcluirPr').addEventListener('click',()=>{
  const id=$('#prId').value;
  db.products=db.products.filter(p=>p.id!==id);
  carrinho=carrinho.filter(i=>i.productId!==id);
  save(); $('#dlgProduto').close(); renderProdutos(); renderVender(); toast('Produto excluído.');
});
$('#formEntrada').addEventListener('submit',e=>{
  e.preventDefault();
  const p=produto($('#enId').value); const qtd=Number($('#enQtd').value)||0;
  if(!p||qtd<=0){ toast('Quantidade inválida.'); return; }
  p.estoque=Number(p.estoque)+qtd;
  save(); $('#dlgEntrada').close(); renderProdutos(); renderVender(); toast('Entrada registrada: +'+qtd+' '+p.unidade+' de '+p.nome+'.');
});

/* ------- Eventos: venda ------- */
$('#btnFinalizar').addEventListener('click',()=>finalizarVenda($('#formaPag').value));
$('#btnLimparCarrinho').addEventListener('click',()=>{ carrinho=[]; renderVender(); });
$('#buscaVenda').addEventListener('input',renderVender);
$('#buscaProduto').addEventListener('input',renderProdutos);

/* ------- Eventos: caixa ------- */
$('#btnNovoLanc').addEventListener('click',()=>{
  $('#lcTipo').value='entrada'; $('#lcDesc').value=''; $('#lcValor').value=''; $('#lcData').value=$('#dataCaixa').value||hoje();
  $('#dlgLanc').showModal();
});
$('#formLanc').addEventListener('submit',e=>{
  e.preventDefault();
  const dados={tipo:$('#lcTipo').value,desc:$('#lcDesc').value.trim(),valor:Number($('#lcValor').value)||0,data:$('#lcData').value||hoje()};
  if(!dados.desc||dados.valor<=0){ toast('Preencha descrição e valor.'); return; }
  db.cash.push({id:uid(),...dados});
  save(); $('#dlgLanc').close(); $('#dataCaixa').value=dados.data; renderCaixa(); toast('Lançamento salvo.');
});
$('#dataCaixa').addEventListener('change',renderCaixa);

/* ------- Navegação ------- */
document.querySelectorAll('.tabbar button').forEach(b=>b.addEventListener('click',()=>{
  document.querySelectorAll('.tabbar button').forEach(x=>x.classList.toggle('ativa',x===b));
  document.querySelectorAll('.view').forEach(v=>v.classList.toggle('ativa',v.id==='view-'+b.dataset.view));
  window.scrollTo({top:0});
}));
$('#btnNovoProdutoTopo').addEventListener('click',()=>abrirProduto(null));
$('#btnNovoProduto').addEventListener('click',()=>abrirProduto(null));
document.querySelectorAll('[data-fechar]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));

/* ------- Personalização e dados ------- */
const CORES=['#059669','#0ea5e9','#7c3aed','#db2777','#ea580c','#111827','#b45309','#0f766e'];
$('#swatches').innerHTML=CORES.map(c=>`<button type="button" style="background:${c}" data-cor="${c}" aria-label="Cor ${c}"></button>`).join('');
$('#swatches').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{ $('#bizCorInput').value=b.dataset.cor; }));
$('#formBiz').addEventListener('submit',e=>{
  e.preventDefault();
  db.biz.nome=$('#bizNomeInput').value.trim()||db.biz.nome;
  db.biz.logo=($('#bizLogoInput').value.trim()||db.biz.nome.slice(0,2)).toUpperCase();
  db.biz.cor=$('#bizCorInput').value; save(); aplicarBiz(); toast('Personalização salva.');
});
$('#btnBackup').addEventListener('click',()=>{
  const blob=new Blob([JSON.stringify(db,null,2)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='caixa-estoque-backup.json'; a.click(); URL.revokeObjectURL(a.href);
});
$('#fileRestore').addEventListener('change',e=>{
  const f=e.target.files[0]; if(!f) return;
  f.text().then(t=>{ try{ const novo=JSON.parse(t); if(!novo.biz||!Array.isArray(novo.products)||!Array.isArray(novo.sales)||!Array.isArray(novo.cash)) throw 0; db=novo; carrinho=[]; save(); renderTudo(); toast('Backup restaurado.'); }catch(_){ toast('Arquivo de backup inválido.'); } });
});
$('#btnReset').addEventListener('click',()=>{ if(confirm('Apagar todos os dados e voltar à demonstração?')){ localStorage.removeItem(KEY); carrinho=[]; load(); $('#dataCaixa').value=hoje(); renderTudo(); toast('Demonstração restaurada.'); } });

/* ------- Início ------- */
load();
$('#dataCaixa').value=hoje();
renderTudo();
if('serviceWorker' in navigator){ navigator.serviceWorker.register('sw.js').catch(()=>{}); }

/* ------- Tema claro/escuro (salvo nas configurações) ------- */
function normalizarTema(){ if(db&&db.biz&&!['auto','claro','escuro'].includes(db.biz.tema)) db.biz.tema='auto'; }
function aplicarTema(){
  normalizarTema(); if(!db||!db.biz) return;
  const mq=window.matchMedia?window.matchMedia('(prefers-color-scheme: dark)'):null;
  const t=db.biz.tema==='escuro'?'escuro':db.biz.tema==='claro'?'claro':(mq&&mq.matches?'escuro':'claro');
  document.documentElement.setAttribute('data-tema',t);
  document.querySelectorAll('#segTema button').forEach(b=>b.classList.toggle('ativa',b.dataset.tema===db.biz.tema));
}
if(window.matchMedia){ const mqT=window.matchMedia('(prefers-color-scheme: dark)'); if(mqT.addEventListener) mqT.addEventListener('change',()=>{ if(db&&db.biz&&(db.biz.tema||'auto')==='auto') aplicarTema(); }); }
document.querySelectorAll('#segTema button').forEach(b=>b.addEventListener('click',()=>{ db.biz.tema=b.dataset.tema; save(); aplicarTema(); toast('Aparência atualizada.'); }));
aplicarTema();
