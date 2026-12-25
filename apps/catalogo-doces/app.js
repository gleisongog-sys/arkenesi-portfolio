'use strict';
const KEY='arkenesi_doces_v1';
const $=s=>document.querySelector(s);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const fmtBRL=v=>'R$ '+Number(v||0).toFixed(2).replace('.',',');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const STATUS=['novo','preparando','saiu','entregue'];

function seed(){
  return {
    biz:{nome:'Doce Encanto',logo:'DE',logoImg:'',cor:'#db2777',whatsapp:'5588999991000',taxa:5,tema:'claro'},
    items:[
      {id:uid(),nome:'Bolo de Chocolate',categoria:'Bolos',desc:'Bolo de chocolate com cobertura de brigadeiro, serve 12 fatias (por encomenda).',preco:85,disponivel:true},
      {id:uid(),nome:'Bolo de Cenoura',categoria:'Bolos',desc:'Com cobertura de chocolate, serve 12 fatias (por encomenda).',preco:70,disponivel:true},
      {id:uid(),nome:'Bolo Red Velvet',categoria:'Bolos',desc:'Massa aveludada com cream cheese, serve 12 fatias (por encomenda).',preco:110,disponivel:true},
      {id:uid(),nome:'Bolo de Leite Ninho',categoria:'Bolos',desc:'Com morangos frescos, serve 12 fatias (por encomenda).',preco:120,disponivel:true},
      {id:uid(),nome:'Refrigerante Lata 350ml',categoria:'Bebidas',desc:'Coca-Cola, Guaraná ou laranja — gelado.',preco:6,disponivel:true},
      {id:uid(),nome:'Suco Natural 500ml',categoria:'Bebidas',desc:'Laranja, maracujá ou limão, feito na hora.',preco:9,disponivel:true},
      {id:uid(),nome:'Brigadeiro Gourmet',categoria:'Doces',desc:'Unidade de 25g, chocolate belga.',preco:4.5,disponivel:true},
      {id:uid(),nome:'Beijinho de Coco',categoria:'Doces',desc:'Unidade de 25g, coco fresco.',preco:4,disponivel:true},
      {id:uid(),nome:'Torta de Limão',categoria:'Tortas',desc:'Base crocante, creme de limão e merengue, serve 10 fatias (por encomenda).',preco:95,disponivel:true},
      {id:uid(),nome:'Torta de Morango',categoria:'Tortas',desc:'Chantininho com morangos frescos, serve 10 fatias (por encomenda).',preco:105,disponivel:true},
      {id:uid(),nome:'Cento de Brigadeiros',categoria:'Doces',desc:'100 unidades de 15g nos sabores clássicos (por encomenda).',preco:120,disponivel:true},
    ],
    orders:[],
    cart:{}
  };
}
let db;
function load(){ try{ db=JSON.parse(ArkStorage.local.getItem(KEY))||null; }catch(e){ db=null; } if(!db||!db.biz||!Array.isArray(db.items)){ if(!ArkStorage.isDemo){ db=LojaDB.getAdminDb(); } else { db=seed(); save(); } } if(!db.cart) db.cart={}; if(!Array.isArray(db.orders)) db.orders=[]; }
function save(){ ArkStorage.local.setItem(KEY,JSON.stringify(db)); }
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
      const foto=i.foto?`<img class="item-foto" src="${esc(i.foto)}" alt="" loading="lazy" onerror="this.remove()">`:'';
      html+=`<div class="card item-card">${foto}<div class="item-info"><div class="nome">${esc(i.nome)}</div><div class="desc">${esc(i.desc||'')}</div><div class="preco">${fmtBRL(i.preco)}</div></div><div class="qtd-ctrl">${qtdCtrl(i.id)}</div></div>`;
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

/* ------- Pedidos do cardápio público (LojaDB, camada compartilhada) ------- */
function lojaOK(){ return typeof LojaDB!=='undefined'; }
const ROTULO_STATUS={novo:'novo',preparando:'preparando',saiu:'saiu para entrega',entregue:'entregue',cancelado:'cancelado'};
const PROXIMO_STATUS={novo:{para:'preparando',rotulo:'Começar preparo'},preparando:{para:'saiu',rotulo:'Saiu para entrega'},saiu:{para:'entregue',rotulo:'Marcar entregue'}};
function horaPedido(iso){ const d=new Date(iso); return d.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})+' '+d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}); }
function renderBadgePedidos(){
  const badge=$('#badgePedidos'); if(!badge) return;
  const n=lojaOK()?LojaDB.pedidosNovos().length:0;
  badge.hidden=n===0; badge.textContent=n;
  const alerta=$('#alertaPedidos');
  if(alerta){ alerta.hidden=n===0; alerta.textContent=n===1?'🔔 1 pedido novo do cardápio público aguardando atendimento.':`🔔 ${n} pedidos novos do cardápio público aguardando atendimento.`; }
}
function renderPedidosPublicos(){
  const box=$('#listaPedidosPublicos'); if(!box) return;
  renderBadgePedidos();
  if(!lojaOK()){ box.innerHTML=''; return; }
  const pedidos=LojaDB.pedidos();
  if(!pedidos.length){ box.innerHTML=`<div class="card vazio">Nenhum pedido pelo cardápio público ainda. Compartilhe o link do cardápio para começar a receber.</div>`; return; }
  box.innerHTML=pedidos.map(p=>{
    const itensHtml=p.itens.map(i=>`<div class="linha-flex"><span>${i.qtd}x ${esc(i.nome)}${i.obs?` <em class="obs-linha">(${esc(i.obs)})</em>`:''}</span><strong>${fmtBRL(i.preco*i.qtd)}</strong></div>`).join('');
    const prox=PROXIMO_STATUS[p.status];
    const finalizado=p.status==='entregue'||p.status==='cancelado';
    let acoes='';
    if(prox) acoes+=`<button class="btn" data-avancar="${p.id}">${prox.rotulo}</button>`;
    if(!finalizado) acoes+=`<button class="btn ghost perigo-txt" data-cancelar="${p.id}">Cancelar</button>`;
    let zap='';
    if(p.status==='saiu') zap=`<a class="btn bloco whatsapp" href="${LojaDB.linkWhatsAppCliente(p,'saiu')}" target="_blank" rel="noopener">Avisar o cliente no WhatsApp (saiu para entrega)</a>`;
    if(p.status==='entregue') zap=`<a class="btn bloco whatsapp" href="${LojaDB.linkWhatsAppCliente(p,'entregue')}" target="_blank" rel="noopener">Avisar o cliente no WhatsApp (entregue)</a>`;
    return `<div class="card pedido-card pub ${p.status==='novo'?'pendente':''}">
    <div class="cab"><span class="quem">Pedido #${p.numero} · ${esc(p.cliente.nome)}</span><strong class="preco">${fmtBRL(p.total)}</strong></div>
    <div class="det">${horaPedido(p.data)} · ${p.tipo==='entrega'?'Entrega':'Retirada'} · ${esc(p.pagamento)}<br>${esc(p.cliente.endereco||'—')}<br>WhatsApp: ${esc(p.cliente.whatsapp)}</div>
    <div class="itens-pedido">${itensHtml}
      <div class="linha-flex"><span>Subtotal</span><span>${fmtBRL(p.subtotal)}</span></div>
      ${p.tipo==='entrega'?`<div class="linha-flex"><span>Taxa de entrega</span><span>${fmtBRL(p.taxa)}</span></div>`:''}
      <div class="linha-flex total"><span>Total</span><strong>${fmtBRL(p.total)}</strong></div>
      ${p.obs?`<div class="obs-geral">Obs.: ${esc(p.obs)}</div>`:''}
    </div>
    <span class="badge b-${p.status}">${ROTULO_STATUS[p.status]||p.status}</span>
    ${acoes?`<div class="acoes-pedido">${acoes}</div>`:''}
    <div class="acoes-pedido secundarias">
      <button class="btn ghost" data-comanda="${p.id}">🖨 Comanda</button>
      ${p.tipo==='entrega'?`<a class="btn ghost" href="${LojaDB.linkMaps(p)}" target="_blank" rel="noopener">📍 Abrir no Maps</a>`:''}
    </div>
    ${p.tipo==='entrega'?`<a class="btn bloco ghost" href="${LojaDB.linkCompartilharLocalizacao(p)}" target="_blank" rel="noopener">Compartilhar localização (motoboy)</a>`:''}
    ${zap}
    </div>`;
  }).join('');
  box.querySelectorAll('[data-avancar]').forEach(b=>b.addEventListener('click',()=>{
    const p=LojaDB.pedidoPorId(b.dataset.avancar); if(!p) return;
    const prox=PROXIMO_STATUS[p.status]; if(!prox) return;
    LojaDB.mudarStatus(p.id,prox.para); renderPedidosPublicos();
    toast(prox.para==='saiu'?'Pedido saiu para entrega. Avise o cliente!':'Status atualizado: '+prox.para+'.');
  }));
  box.querySelectorAll('[data-cancelar]').forEach(b=>b.addEventListener('click',async ()=>{
    if(!await confirmarAcao('Cancelar este pedido?', 'Cancelar pedido')) return;
    LojaDB.mudarStatus(b.dataset.cancelar,'cancelado'); renderPedidosPublicos(); toast('Pedido cancelado.');
  }));
  box.querySelectorAll('[data-comanda]').forEach(b=>b.addEventListener('click',()=>{
    const p=LojaDB.pedidoPorId(b.dataset.comanda); if(p) imprimirComanda(p);
  }));
}

/* ------- Comanda da cozinha (impressão) ------- */
function imprimirComanda(p){
  const box=$('#comandaPrint'); if(!box) return;
  const d=new Date(p.data);
  const itens=p.itens.map(i=>`<div class="cmd-item"><span class="cmd-qtd">${i.qtd}x</span><span class="cmd-nome">${esc(i.nome)}</span></div>${i.obs?`<div class="cmd-obs">↳ ${esc(i.obs)}</div>`:''}`).join('');
  box.innerHTML=`<div class="comanda">
    ${db.biz.logoImg?`<img class="cmd-logo" src="${esc(db.biz.logoImg)}" alt="">`:''}
    <div class="cmd-loja">${esc(db.biz.nome)}</div>
    <div class="cmd-num">PEDIDO #${p.numero}</div>
    <div class="cmd-meta">${d.toLocaleDateString('pt-BR')} · ${d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</div>
    <div class="cmd-tipo">${p.tipo==='entrega'?'★ ENTREGA ★':'★ RETIRADA ★'}</div>
    <div class="cmd-sep">--------------------------------</div>
    ${itens}
    <div class="cmd-sep">--------------------------------</div>
    ${p.obs?`<div class="cmd-obs-geral">Obs.: ${esc(p.obs)}</div>`:''}
    <div class="cmd-cliente">Cliente: ${esc(p.cliente.nome)}</div>
    ${p.tipo==='entrega'?`<div class="cmd-cliente">Endereço: ${esc(p.cliente.endereco)}</div>`:''}
    <div class="cmd-cliente">Pagamento: ${esc(p.pagamento)} · Total: ${fmtBRL(p.total)}</div>
  </div>`;
  window.print();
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

/* ------- Foto do item: arquivo do aparelho, reduzido e salvo com o item ------- */
let fotoItemAtual='';
function atualizarPreviewFoto(){
  const img=$('#itFotoPreview'), rem=$('#btnRemoverFoto');
  if(!img||!rem) return;
  if(fotoItemAtual){ img.src=fotoItemAtual; img.hidden=false; rem.hidden=false; }
  else { img.removeAttribute('src'); img.hidden=true; rem.hidden=true; }
}
function reduzirFotoItem(arquivo){
  return new Promise((resolve,reject)=>{
    const url=URL.createObjectURL(arquivo);
    const img=new Image();
    img.onload=()=>{
      try{
        const MAX=800;
        const nw=img.naturalWidth||img.width, nh=img.naturalHeight||img.height;
        const escala=Math.min(1,MAX/Math.max(nw,nh));
        const cv=document.createElement('canvas');
        cv.width=Math.max(1,Math.round(nw*escala)); cv.height=Math.max(1,Math.round(nh*escala));
        cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
        URL.revokeObjectURL(url);
        resolve(cv.toDataURL('image/jpeg',0.8));
      }catch(err){ URL.revokeObjectURL(url); reject(err); }
    };
    img.onerror=()=>{ URL.revokeObjectURL(url); reject(new Error('imagem inválida')); };
    img.src=url;
  });
}
$('#itFotoArquivo').addEventListener('change',async e=>{
  const f=e.target.files&&e.target.files[0]; e.target.value='';
  if(!f) return;
  try{ fotoItemAtual=await reduzirFotoItem(f); atualizarPreviewFoto(); toast('Foto aplicada ao item.'); }
  catch(_){ toast('Não consegui ler essa imagem. Tente outra foto.'); }
});
$('#btnRemoverFoto').addEventListener('click',()=>{ fotoItemAtual=''; atualizarPreviewFoto(); });

/* ------- Logomarca do estabelecimento: arquivo do aparelho, reduzida e salva com a loja ------- */
let logoLojaAtual='';
function atualizarPreviewLogo(){
  const img=$('#bizLogoPreview'), rem=$('#btnRemoverLogo');
  if(!img||!rem) return;
  if(logoLojaAtual){ img.src=logoLojaAtual; img.hidden=false; rem.hidden=false; }
  else { img.removeAttribute('src'); img.hidden=true; rem.hidden=true; }
}
function reduzirLogoLoja(arquivo){
  return new Promise((resolve,reject)=>{
    const url=URL.createObjectURL(arquivo);
    const img=new Image();
    img.onload=()=>{
      try{
        const MAX=800;
        const nw=img.naturalWidth||img.width, nh=img.naturalHeight||img.height;
        const escala=Math.min(1,MAX/Math.max(nw,nh));
        const cv=document.createElement('canvas');
        cv.width=Math.max(1,Math.round(nw*escala)); cv.height=Math.max(1,Math.round(nh*escala));
        const ctx=cv.getContext('2d');
        ctx.drawImage(img,0,0,cv.width,cv.height);
        /* Logomarca com transparência precisa sair em PNG; sem alfa, JPEG basta. */
        let temAlfa=/png|webp|gif|svg/.test(String(arquivo.type||''));
        try{
          const px=ctx.getImageData(0,0,cv.width,cv.height).data;
          temAlfa=false;
          for(let i=3;i<px.length;i+=4){ if(px[i]<255){ temAlfa=true; break; } }
        }catch(_){ /* sem leitura de pixels: vale o tipo do arquivo */ }
        URL.revokeObjectURL(url);
        resolve(temAlfa?cv.toDataURL('image/png'):cv.toDataURL('image/jpeg',0.85));
      }catch(err){ URL.revokeObjectURL(url); reject(err); }
    };
    img.onerror=()=>{ URL.revokeObjectURL(url); reject(new Error('imagem inválida')); };
    img.src=url;
  });
}
$('#bizLogoArquivo').addEventListener('change',async e=>{
  const f=e.target.files&&e.target.files[0]; e.target.value='';
  if(!f) return;
  try{ logoLojaAtual=await reduzirLogoLoja(f); atualizarPreviewLogo(); toast('Logomarca aplicada. Salve a personalização para valer.'); }
  catch(_){ toast('Não consegui ler essa imagem. Tente outra logomarca.'); }
});
$('#btnRemoverLogo').addEventListener('click',()=>{ logoLojaAtual=''; atualizarPreviewLogo(); });
function pintarLogoCabecalho(){
  const box=$('#logoBox'); if(!box) return;
  if(db.biz.logoImg){
    box.classList.add('com-logo'); box.textContent='';
    const im=document.createElement('img');
    im.className='logo-img'; im.alt='Logomarca de '+db.biz.nome; im.src=db.biz.logoImg;
    box.appendChild(im);
  } else {
    box.classList.remove('com-logo');
    box.textContent=db.biz.logo||db.biz.nome.slice(0,2).toUpperCase();
  }
}

/* ------- Gestão de itens ------- */
function renderItens(){
  const box=$('#listaItens');
  box.innerHTML= db.items.length? db.items.map(i=>`<div class="card gestao-card" data-it="${i.id}">${i.foto?`<img class="item-foto" src="${esc(i.foto)}" alt="" loading="lazy" onerror="this.remove()">`:''}<div class="gestao-info"><div class="linha-flex"><span class="nome">${esc(i.nome)}</span><span class="preco">${fmtBRL(i.preco)}</span></div><div class="sub">${esc(i.categoria)}${i.desc?' · '+esc(i.desc):''}</div><span class="badge ${i.disponivel?'b-on':'b-off'}">${i.disponivel?'disponível':'indisponível'}</span></div></div>`).join('') : `<div class="card vazio">Nenhum item cadastrado.</div>`;
  box.querySelectorAll('[data-it]').forEach(el=>el.addEventListener('click',()=>abrirItem(el.dataset.it)));
  $('#listaCategorias').innerHTML=categorias().map(c=>`<option value="${esc(c)}">`).join('');
}
function abrirItem(id){
  const i=item(id);
  $('#dlgItemTitulo').textContent=i?'Editar item':'Novo item';
  $('#itId').value=i?i.id:''; $('#itNome').value=i?i.nome:''; $('#itCategoria').value=i?i.categoria:'';
  $('#itDesc').value=i?(i.desc||''):''; fotoItemAtual=i?(i.foto||''):''; atualizarPreviewFoto(); $('#itPreco').value=i?i.preco:0; $('#itDisp').checked=i?!!i.disponivel:true;
  $('#btnExcluirItem').hidden=!i;
  $('#dlgItem').showModal();
}

/* ------- Negócio / ajustes ------- */
function aplicarBiz(){
  document.documentElement.style.setProperty('--cor',db.biz.cor);
  aplicarTema();
  document.querySelector('meta[name=theme-color]').setAttribute('content',db.biz.cor);
  $('#bizName').textContent=db.biz.nome; pintarLogoCabecalho();
  logoLojaAtual=db.biz.logoImg||''; atualizarPreviewLogo();
  $('#bizNomeInput').value=db.biz.nome; $('#bizWhatsInput').value=db.biz.whatsapp||''; $('#bizTaxaInput').value=db.biz.taxa??0;
  $('#bizLogoInput').value=db.biz.logo||''; $('#bizCorInput').value=db.biz.cor;
  document.title=db.biz.nome+' — Catálogo & Pedidos';
}
function renderTudo(){ aplicarBiz(); renderCardapio(); renderPedido(); renderPedidos(); renderPedidosPublicos(); renderItens(); }

/* ------- Navegação ------- */
function irPara(view){
  document.querySelectorAll('.tabbar button').forEach(x=>x.classList.toggle('ativa',x.dataset.view===view));
  document.querySelectorAll('.view').forEach(v=>v.classList.toggle('ativa',v.id==='view-'+view));
  window.scrollTo({top:0});
}
document.querySelectorAll('.tabbar button').forEach(b=>b.addEventListener('click',()=>irPara(b.dataset.view)));
$('#btnIrPedido').addEventListener('click',()=>irPara('pedido'));
$('#btnVerPedidoTopo').addEventListener('click',()=>irPara('pedido'));
/* ------- Menu superior (☰): gaveta lateral com Guia, página pública e Ajustes ------- */
const menuTopoEl=$('#menuTopo'),menuOverlayEl=$('#menuOverlay'),btnMenuEl=$('#btnMenuTopo'),btnFecharMenuEl=$('#btnFecharMenu');
let menuTimer;
function abrirMenu(){ clearTimeout(menuTimer); menuOverlayEl.hidden=false; menuTopoEl.hidden=false; btnMenuEl.setAttribute('aria-expanded','true'); document.body.classList.add('menu-aberto'); requestAnimationFrame(()=>requestAnimationFrame(()=>{ menuOverlayEl.classList.add('aberto'); menuTopoEl.classList.add('aberto'); })); }
function fecharMenu(){ if(menuTopoEl.hidden) return; menuOverlayEl.classList.remove('aberto'); menuTopoEl.classList.remove('aberto'); btnMenuEl.setAttribute('aria-expanded','false'); document.body.classList.remove('menu-aberto'); clearTimeout(menuTimer); menuTimer=setTimeout(()=>{ menuOverlayEl.hidden=true; menuTopoEl.hidden=true; },260); }
let viewAnterior='cardapio', viewAnteriorPublica='cardapio';
function abrirGuia(){ const atual=document.querySelector('.view.ativa'); if(atual&&atual.id!=='view-guia') viewAnterior=atual.id.replace('view-',''); irPara('guia'); }
btnMenuEl.addEventListener('click',e=>{ e.stopPropagation(); if(menuTopoEl.classList.contains('aberto')) fecharMenu(); else abrirMenu(); });
menuOverlayEl.addEventListener('click',fecharMenu);
btnFecharMenuEl.addEventListener('click',fecharMenu);
document.addEventListener('keydown',e=>{ if(e.key==='Escape') fecharMenu(); });
$('#menuGuia').addEventListener('click',()=>{ fecharMenu(); abrirGuia(); });
$('#menuPublica').addEventListener('click',()=>{ fecharMenu(); const atual=document.querySelector('.view.ativa'); if(atual&&atual.id!=='view-publica'&&!(atual.id==='view-guia'&&viewAnterior==='publica')) viewAnteriorPublica=atual.id.replace('view-',''); irPara('publica'); });
$('#menuAjustes').addEventListener('click',()=>{ fecharMenu(); irPara('ajustes'); });
$('#btnVoltarPublica').addEventListener('click',()=>irPara(viewAnteriorPublica));
$('#btnVoltarGuia').addEventListener('click',()=>irPara(viewAnterior));
$('#buscaItem').addEventListener('input',renderCardapio);
$('#pedTaxa').addEventListener('input',renderPedido);
$('#btnNovoItem').addEventListener('click',()=>abrirItem(null));
document.querySelectorAll('[data-fechar]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));

/* ------- Formulários ------- */
$('#formPedido').addEventListener('submit',e=>{ e.preventDefault(); enviarPedido(); });
$('#formItem').addEventListener('submit',e=>{
  e.preventDefault();
  const id=$('#itId').value;
  const dados={nome:$('#itNome').value.trim(),categoria:$('#itCategoria').value.trim()||'Outros',desc:$('#itDesc').value.trim(),foto:fotoItemAtual,preco:Number($('#itPreco').value)||0,disponivel:$('#itDisp').checked};
  if(!dados.nome){ toast('Informe o nome do item.'); return; }
  if(id) Object.assign(item(id),dados); else db.items.push({id:uid(),...dados});
  save(); $('#dlgItem').close(); renderCardapio(); renderItens(); toast('Item salvo.');
});
$('#btnExcluirItem').addEventListener('click',async ()=>{ if(!await confirmarAcao('Excluir este item?', 'Excluir')) return;
  const id=$('#itId').value;
  db.items=db.items.filter(i=>i.id!==id); delete db.cart[id];
  save(); $('#dlgItem').close(); renderCardapio(); renderItens(); renderPedido(); toast('Item excluído.');
});

/* ------- Personalização e dados ------- */
const CORES=['#db2777','#c2410c','#b91c1c','#db2777','#7c3aed','#059669','#0ea5e9','#111827'];
$('#swatches').innerHTML=CORES.map(c=>`<button type="button" style="background:${c}" data-cor="${c}" aria-label="Cor ${c}"></button>`).join('');
$('#swatches').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{ $('#bizCorInput').value=b.dataset.cor; }));
$('#formBiz').addEventListener('submit',e=>{
  e.preventDefault();
  db.biz.nome=$('#bizNomeInput').value.trim()||db.biz.nome;
  db.biz.whatsapp=$('#bizWhatsInput').value.replace(/\D/g,'');
  db.biz.taxa=Number($('#bizTaxaInput').value)||0;
  db.biz.logo=($('#bizLogoInput').value.trim()||db.biz.nome.slice(0,2)).toUpperCase();
  db.biz.logoImg=logoLojaAtual;
  db.biz.cor=$('#bizCorInput').value;
  save(); aplicarBiz(); $('#pedTaxa').value=db.biz.taxa; renderPedido(); toast('Personalização salva.');
});
$('#btnBackup').addEventListener('click',()=>{
  const pacote=lojaOK()?{catalogo:db,loja:LojaDB.getLoja()}:db;
  const blob=new Blob([JSON.stringify(pacote,null,2)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='catalogo-doces-backup.json'; a.click(); URL.revokeObjectURL(a.href); toast('Backup baixado.');
});
$('#fileRestore').addEventListener('change',e=>{
  const f=e.target.files[0]; if(!f) return;
  f.text().then(t=>{ try{ const bruto=JSON.parse(t); const novo=bruto.catalogo||bruto; if(!novo.biz||!Array.isArray(novo.items)||!Array.isArray(novo.orders)) throw 0; db=novo; if(!db.cart) db.cart={}; save(); if(bruto.loja&&Array.isArray(bruto.loja.pedidos)&&lojaOK()) LojaDB.saveLoja(bruto.loja); $('#pedTaxa').value=db.biz.taxa||0; renderTudo(); toast('Backup restaurado.'); }catch(_){ toast('Arquivo de backup inválido.'); } });
});
$('#btnReset').addEventListener('click',async ()=>{ if(!ArkStorage.isDemo) return; if(await confirmarAcao('Apagar todos os dados e voltar à demonstração?', 'Apagar tudo')){ ArkStorage.local.removeItem(KEY); if(lojaOK()) LojaDB.resetLoja(); load(); $('#pedTaxa').value=db.biz.taxa; renderTudo(); toast('Demonstração restaurada.'); } });

/* Pedido novo na face pública (outra aba) aparece no painel sozinho. */
window.addEventListener('storage',e=>{
  if(!lojaOK()) return;
  if(e.key===ArkStorage.key(LojaDB.LOJA_KEY)){ renderPedidosPublicos(); toast('🔔 Novo pedido no cardápio público.'); }
  if(e.key===ArkStorage.key(LojaDB.ADMIN_KEY)){ load(); renderTudo(); }
});

/* ------- Início ------- */
load();
$('#pedTaxa').value=db.biz.taxa||0;
renderTudo();
if('serviceWorker' in navigator){ navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>r.update()).catch(()=>{}); }

/* ------- Tema claro/escuro (salvo nas configurações) ------- */
function normalizarTema(){ if(db&&db.biz&&!['auto','claro','escuro'].includes(db.biz.tema)) db.biz.tema='claro'; }
function aplicarTema(){
  normalizarTema(); if(!db||!db.biz) return;
  const mq=window.matchMedia?window.matchMedia('(prefers-color-scheme: dark)'):null;
  const t=db.biz.tema==='escuro'?'escuro':db.biz.tema==='claro'?'claro':db.biz.tema==='auto'?(mq&&mq.matches?'escuro':'claro'):'claro';
  document.documentElement.setAttribute('data-tema',t);
  document.querySelectorAll('#segTema button').forEach(b=>b.classList.toggle('ativa',b.dataset.tema===db.biz.tema));
}
if(window.matchMedia){ const mqT=window.matchMedia('(prefers-color-scheme: dark)'); if(mqT.addEventListener) mqT.addEventListener('change',()=>{ if(db&&db.biz&&(db.biz.tema||'auto')==='auto') aplicarTema(); }); }
document.querySelectorAll('#segTema button').forEach(b=>b.addEventListener('click',()=>{ db.biz.tema=b.dataset.tema; save(); aplicarTema(); toast('Aparência atualizada.'); }));
aplicarTema();

/* ------- Confirmação de ação destrutiva (padrão da linha) ------- */
function confirmarAcao(texto, rotulo) {
  return new Promise(resolve => {
    const dlg = document.getElementById('dlgConfirmarAcao');
    if (!dlg) { resolve(window.confirm(texto)); return; }
    document.getElementById('confTexto').textContent = texto;
    const btnAcao = document.getElementById('confAcao');
    const btnCancelar = document.getElementById('confCancelar');
    btnAcao.textContent = rotulo || 'Excluir';
    const limpar = valor => {
      btnAcao.removeEventListener('click', ok);
      btnCancelar.removeEventListener('click', nao);
      dlg.removeEventListener('cancel', nao);
      if (dlg.open) dlg.close();
      resolve(valor);
    };
    const ok = () => limpar(true);
    const nao = () => limpar(false);
    btnAcao.addEventListener('click', ok);
    btnCancelar.addEventListener('click', nao);
    dlg.addEventListener('cancel', nao);
    dlg.showModal();
  });
}
