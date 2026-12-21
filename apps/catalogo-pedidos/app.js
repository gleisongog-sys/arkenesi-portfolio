'use strict';
const KEY='arkenesi_catalogo_v1';
const $=s=>document.querySelector(s);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const fmtBRL=v=>'R$ '+Number(v||0).toFixed(2).replace('.',',');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const STATUS=['novo','preparando','saiu','entregue'];

function seed(){
  return {
    biz:{nome:'Forno & Lenha',logo:'FL',cor:'#b45309',whatsapp:'5588999991000',taxa:5,tema:'auto'},
    items:[
      {id:uid(),nome:'Pizza Margherita',categoria:'Pizzas',desc:'Molho de tomate, mussarela, manjericão fresco e azeite.',preco:38,disponivel:true},
      {id:uid(),nome:'Pizza Calabresa',categoria:'Pizzas',desc:'Calabresa fatiada, cebola roxa, mussarela e orégano.',preco:42,disponivel:true},
      {id:uid(),nome:'Pizza Portuguesa',categoria:'Pizzas',desc:'Presunto, ovo, cebola, ervilha, mussarela e azeitonas.',preco:45,disponivel:true},
      {id:uid(),nome:'Pizza Quatro Queijos',categoria:'Pizzas',desc:'Mussarela, gorgonzola, parmesão e catupiry.',preco:48,disponivel:true},
      {id:uid(),nome:'Refrigerante Lata 350ml',categoria:'Bebidas',desc:'Coca-Cola, Guaraná ou laranja — gelado.',preco:6,disponivel:true},
      {id:uid(),nome:'Suco Natural 500ml',categoria:'Bebidas',desc:'Laranja, maracujá ou limão, feito na hora.',preco:9,disponivel:true},
      {id:uid(),nome:'Pudim de Leite',categoria:'Sobremesas',desc:'Fatia generosa com calda de caramelo.',preco:12,disponivel:true},
      {id:uid(),nome:'Brownie de Chocolate',categoria:'Sobremesas',desc:'Brownie artesanal com castanhas, 120g.',preco:14,disponivel:true}
    ],
    orders:[],
    cart:{}
  };
}
let db;
function load(){ try{ db=JSON.parse(localStorage.getItem(KEY))||null; }catch(e){ db=null; } if(!db||!db.biz||!Array.isArray(db.items)){ db=seed(); save(); } if(!db.cart) db.cart={}; if(!Array.isArray(db.orders)) db.orders=[]; }
function save(){ localStorage.setItem(KEY,JSON.stringify(db)); }
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('show'); setTimeout(()=>t.classList.remove('show'),2200); }

const item=id=>db.items.find(i=>i.id===id);
function categorias(){ const v=[]; db.items.forEach(i=>{ if(!v.includes(i.categoria)) v.push(i.categoria); }); return v; }

/* ------- Carrinho ------- */
function cartEntries(){ return Object.keys(db.cart).map(id=>({item:item(id),qtd:db.cart[id]})).filter(e=>e.item&&e.qtd>0); }
function cartCount(){ return cartEntries().reduce((s,e)=>s+e.qtd,0); }
function cartSubtotal(){ return cartEntries().reduce((s,e)=>s+e.item.preco*e.qtd,0); }
function taxaAtual(){ const el=$('#pedTaxa'); const v=el?Number(el.value):NaN; return isNaN(v)?Number(db.biz.taxa||0):v; }
function cartTotal(){ return cartSubtotal()+taxaAtual(); }
function addCart(id){ if(!item(id)) return; db.cart[id]=(db.cart[id]||0)+1; save(); renderCardapio(); renderPedido(); }
function decCart(id){ if(!db.cart[id]) return; db.cart[id]--; if(db.cart[id]<=0) delete db.cart[id]; save(); renderCardapio(); renderPedido(); }
function setQty(id,qtd){ qtd=Number(qtd)||0; if(qtd<=0) delete db.cart[id]; else db.cart[id]=qtd; save(); renderCardapio(); renderPedido(); }
function removeFromCart(id){ delete db.cart[id]; save(); renderCardapio(); renderPedido(); }

/* ------- Cardápio ------- */
function qtdCtrl(id){
  const q=db.cart[id]||0;
  if(!q) return `<button class="qtd-btn mais" data-add="${id}" aria-label="Adicionar">+</button>`;
  return `<button class="qtd-btn" data-dec="${id}" aria-label="Diminuir">−</button><span class="qtd-num" data-qtd="${id}">${q}</span><button class="qtd-btn mais" data-add="${id}" aria-label="Adicionar">+</button>`;
}
function renderCardapio(){
  const q=($('#buscaItem').value||'').toLowerCase();
  const box=$('#listaCardapio');
  const visiveis=db.items.filter(i=>i.disponivel&&(i.nome+' '+i.categoria+' '+(i.desc||'')).toLowerCase().includes(q));
  if(!visiveis.length){ box.innerHTML=`<div class="card vazio">Nenhum item encontrado.</div>`; renderCartBar(); return; }
  let html='';
  for(const cat of categorias()){
    const doCat=visiveis.filter(i=>i.categoria===cat);
    if(!doCat.length) continue;
    html+=`<div class="cat-titulo">${esc(cat)}</div><div class="lista">`;
    for(const i of doCat){
      html+=`<div class="card item-card"><div class="item-info"><div class="nome">${esc(i.nome)}</div><div class="desc">${esc(i.desc||'')}</div><div class="preco">${fmtBRL(i.preco)}</div></div><div class="qtd-ctrl">${qtdCtrl(i.id)}</div></div>`;
    }
    html+='</div>';
  }
  box.innerHTML=html;
  box.querySelectorAll('[data-add]').forEach(b=>b.addEventListener('click',()=>addCart(b.dataset.add)));
  box.querySelectorAll('[data-dec]').forEach(b=>b.addEventListener('click',()=>decCart(b.dataset.dec)));
  renderCartBar();
}
function renderCartBar(){
  const n=cartCount(), bar=$('#cartBar');
  bar.hidden=n===0;
  $('#cartQtdTxt').textContent=n+(n===1?' item':' itens');
  $('#cartTotalTxt').textContent=fmtBRL(cartSubtotal());
}

/* ------- Pedido (carrinho) ------- */
function renderPedido(){
  const box=$('#listaCarrinho');
  const ent=cartEntries();
  if(!ent.length){
    box.innerHTML=`<div class="card vazio">Carrinho vazio. Volte ao cardápio e toque em + para adicionar itens.</div>`;
  } else {
    box.innerHTML=ent.map(e=>`<div class="card item-card cart-item"><div class="item-info"><div class="nome">${esc(e.item.nome)}</div><div class="sub">${fmtBRL(e.item.preco)} cada · <strong>${fmtBRL(e.item.preco*e.qtd)}</strong></div></div><div class="qtd-ctrl"><button class="qtd-btn" data-pdec="${e.item.id}" aria-label="Diminuir">−</button><span class="qtd-num">${e.qtd}</span><button class="qtd-btn mais" data-padd="${e.item.id}" aria-label="Adicionar">+</button></div><button class="qtd-btn" data-rem="${e.item.id}" aria-label="Remover item" title="Remover">✕</button></div>`).join('');
    box.querySelectorAll('[data-padd]').forEach(b=>b.addEventListener('click',()=>addCart(b.dataset.padd)));
    box.querySelectorAll('[data-pdec]').forEach(b=>b.addEventListener('click',()=>decCart(b.dataset.pdec)));
    box.querySelectorAll('[data-rem]').forEach(b=>b.addEventListener('click',()=>removeFromCart(b.dataset.rem)));
  }
  $('#subtotalTxt').textContent=fmtBRL(cartSubtotal());
  $('#taxaTxt').textContent=fmtBRL(taxaAtual());
  $('#totalTxt').textContent=fmtBRL(cartTotal());
  renderCartBar();
}
function montarMensagem(p){
  const linhas=[`*Pedido — ${db.biz.nome}*`,''];
  p.itens.forEach(i=>{ linhas.push(`${i.qtd}x ${i.nome} — ${fmtBRL(i.preco*i.qtd)}`); });
  linhas.push('',`Subtotal: ${fmtBRL(p.subtotal)}`,`Taxa de entrega: ${fmtBRL(p.taxa)}`,`*Total: ${fmtBRL(p.total)}*`,'',`Nome: ${p.cliente}`,`Endereço: ${p.endereco}`);
  if(p.obs) linhas.push(`Obs.: ${p.obs}`);
  linhas.push(`Pagamento: ${p.pagamento}`);
  return linhas.join('\n');
}
function enviarPedido(){
  const ent=cartEntries();
  if(!ent.length){ toast('Adicione itens ao pedido primeiro.'); return null; }
  const cliente=$('#pedNome').value.trim(), endereco=$('#pedEndereco').value.trim();
  if(!cliente||!endereco){ toast('Preencha nome e endereço.'); return null; }
  const taxa=taxaAtual(), subtotal=cartSubtotal();
  const pedido={
    id:uid(), data:new Date().toISOString(), cliente, endereco,
    obs:$('#pedObs').value.trim(), pagamento:$('#pedPagamento').value,
    itens:ent.map(e=>({itemId:e.item.id,nome:e.item.nome,preco:e.item.preco,qtd:e.qtd})),
    subtotal, taxa, total:subtotal+taxa, status:'novo'
  };
  db.orders.unshift(pedido);
  db.cart={};
  save();
  const numero=String(db.biz.whatsapp||'').replace(/\D/g,'');
  const url='https://wa.me/'+numero+'?text='+encodeURIComponent(montarMensagem(pedido));
  if(typeof window!=='undefined'&&window.open) window.open(url,'_blank');
  renderTudo();
  toast('Pedido salvo! Abrindo o WhatsApp...');
  return pedido;
}

/* ------- Histórico de pedidos ------- */
function renderPedidos(){
  const box=$('#listaPedidos');
  if(!db.orders.length){ box.innerHTML=`<div class="card vazio">Nenhum pedido ainda. Os pedidos enviados pelo WhatsApp aparecem aqui.</div>`; return; }
  box.innerHTML=db.orders.map(p=>{
    const d=new Date(p.data);
    const quando=d.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})+' '+d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
    const itensTxt=p.itens.map(i=>`${i.qtd}x ${esc(i.nome)}`).join(', ');
    return `<div class="card pedido-card"><div class="cab"><span class="quem">${esc(p.cliente)}</span><strong class="preco">${fmtBRL(p.total)}</strong></div>
    <div class="det">${quando} · ${itensTxt}<br>${esc(p.endereco)} · ${esc(p.pagamento)}</div>
    <span class="badge b-${p.status}">${p.status}</span>
    <select data-status="${p.id}" aria-label="Status do pedido">${STATUS.map(s=>`<option value="${s}"${s===p.status?' selected':''}>${s}</option>`).join('')}</select></div>`;
  }).join('');
  box.querySelectorAll('[data-status]').forEach(sel=>sel.addEventListener('change',()=>{
    const p=db.orders.find(o=>o.id===sel.dataset.status); if(p){ p.status=sel.value; save(); renderPedidos(); toast('Status atualizado.'); }
  }));
}

/* ------- Gestão de itens ------- */
function renderItens(){
  const box=$('#listaItens');
  box.innerHTML= db.items.length? db.items.map(i=>`<div class="card gestao-card" data-it="${i.id}"><div class="linha-flex"><span class="nome">${esc(i.nome)}</span><span class="preco">${fmtBRL(i.preco)}</span></div><div class="sub">${esc(i.categoria)}${i.desc?' · '+esc(i.desc):''}</div><span class="badge ${i.disponivel?'b-on':'b-off'}">${i.disponivel?'disponível':'indisponível'}</span></div>`).join('') : `<div class="card vazio">Nenhum item cadastrado.</div>`;
  box.querySelectorAll('[data-it]').forEach(el=>el.addEventListener('click',()=>abrirItem(el.dataset.it)));
  $('#listaCategorias').innerHTML=categorias().map(c=>`<option value="${esc(c)}">`).join('');
}
function abrirItem(id){
  const i=item(id);
  $('#dlgItemTitulo').textContent=i?'Editar item':'Novo item';
  $('#itId').value=i?i.id:''; $('#itNome').value=i?i.nome:''; $('#itCategoria').value=i?i.categoria:'';
  $('#itDesc').value=i?(i.desc||''):''; $('#itPreco').value=i?i.preco:0; $('#itDisp').checked=i?!!i.disponivel:true;
  $('#btnExcluirItem').hidden=!i;
  $('#dlgItem').showModal();
}

/* ------- Negócio / ajustes ------- */
function aplicarBiz(){
  document.documentElement.style.setProperty('--cor',db.biz.cor);
  aplicarTema();
  document.querySelector('meta[name=theme-color]').setAttribute('content',db.biz.cor);
  $('#bizName').textContent=db.biz.nome; $('#logoBox').textContent=db.biz.logo||db.biz.nome.slice(0,2).toUpperCase();
  $('#bizNomeInput').value=db.biz.nome; $('#bizWhatsInput').value=db.biz.whatsapp||''; $('#bizTaxaInput').value=db.biz.taxa??0;
  $('#bizLogoInput').value=db.biz.logo||''; $('#bizCorInput').value=db.biz.cor;
  document.title=db.biz.nome+' — Catálogo & Pedidos';
}
function renderTudo(){ aplicarBiz(); renderCardapio(); renderPedido(); renderPedidos(); renderItens(); }

/* ------- Navegação ------- */
function irPara(view){
  document.querySelectorAll('.tabbar button').forEach(x=>x.classList.toggle('ativa',x.dataset.view===view));
  document.querySelectorAll('.view').forEach(v=>v.classList.toggle('ativa',v.id==='view-'+view));
  window.scrollTo({top:0});
}
document.querySelectorAll('.tabbar button').forEach(b=>b.addEventListener('click',()=>irPara(b.dataset.view)));
$('#btnIrPedido').addEventListener('click',()=>irPara('pedido'));
$('#btnVerPedidoTopo').addEventListener('click',()=>irPara('pedido'));
$('#buscaItem').addEventListener('input',renderCardapio);
$('#pedTaxa').addEventListener('input',renderPedido);
$('#btnNovoItem').addEventListener('click',()=>abrirItem(null));
document.querySelectorAll('[data-fechar]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));

/* ------- Formulários ------- */
$('#formPedido').addEventListener('submit',e=>{ e.preventDefault(); enviarPedido(); });
$('#formItem').addEventListener('submit',e=>{
  e.preventDefault();
  const id=$('#itId').value;
  const dados={nome:$('#itNome').value.trim(),categoria:$('#itCategoria').value.trim()||'Outros',desc:$('#itDesc').value.trim(),preco:Number($('#itPreco').value)||0,disponivel:$('#itDisp').checked};
  if(!dados.nome){ toast('Informe o nome do item.'); return; }
  if(id) Object.assign(item(id),dados); else db.items.push({id:uid(),...dados});
  save(); $('#dlgItem').close(); renderCardapio(); renderItens(); toast('Item salvo.');
});
$('#btnExcluirItem').addEventListener('click',()=>{
  const id=$('#itId').value;
  db.items=db.items.filter(i=>i.id!==id); delete db.cart[id];
  save(); $('#dlgItem').close(); renderCardapio(); renderItens(); renderPedido(); toast('Item excluído.');
});

/* ------- Personalização e dados ------- */
const CORES=['#b45309','#c2410c','#b91c1c','#db2777','#7c3aed','#059669','#0ea5e9','#111827'];
$('#swatches').innerHTML=CORES.map(c=>`<button type="button" style="background:${c}" data-cor="${c}" aria-label="Cor ${c}"></button>`).join('');
$('#swatches').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{ $('#bizCorInput').value=b.dataset.cor; }));
$('#formBiz').addEventListener('submit',e=>{
  e.preventDefault();
  db.biz.nome=$('#bizNomeInput').value.trim()||db.biz.nome;
  db.biz.whatsapp=$('#bizWhatsInput').value.replace(/\D/g,'');
  db.biz.taxa=Number($('#bizTaxaInput').value)||0;
  db.biz.logo=($('#bizLogoInput').value.trim()||db.biz.nome.slice(0,2)).toUpperCase();
  db.biz.cor=$('#bizCorInput').value;
  save(); aplicarBiz(); $('#pedTaxa').value=db.biz.taxa; renderPedido(); toast('Personalização salva.');
});
$('#btnBackup').addEventListener('click',()=>{
  const blob=new Blob([JSON.stringify(db,null,2)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='catalogo-pedidos-backup.json'; a.click(); URL.revokeObjectURL(a.href);
});
$('#fileRestore').addEventListener('change',e=>{
  const f=e.target.files[0]; if(!f) return;
  f.text().then(t=>{ try{ const novo=JSON.parse(t); if(!novo.biz||!Array.isArray(novo.items)||!Array.isArray(novo.orders)) throw 0; db=novo; if(!db.cart) db.cart={}; save(); $('#pedTaxa').value=db.biz.taxa||0; renderTudo(); toast('Backup restaurado.'); }catch(_){ toast('Arquivo de backup inválido.'); } });
});
$('#btnReset').addEventListener('click',()=>{ if(confirm('Apagar todos os dados e voltar à demonstração?')){ localStorage.removeItem(KEY); load(); $('#pedTaxa').value=db.biz.taxa; renderTudo(); toast('Demonstração restaurada.'); } });

/* ------- Início ------- */
load();
$('#pedTaxa').value=db.biz.taxa||0;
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
