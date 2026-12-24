'use strict';
const $=s=>document.querySelector(s);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const hoje=()=>{const d=new Date();return d.toISOString().slice(0,10)};
const fmtData=iso=>{const d=new Date(iso+'T12:00:00');return d.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'})};
const fmtBRL=v=>'R$ '+Number(v||0).toFixed(2).replace('.',',');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const FORMAS={dinheiro:'Dinheiro',pix:'Pix',cartao:'Cartão',prazo:'A prazo/Fiado'};

let db;
function load(){ db=LojaDB.getAdminDb(); }
function save(){ LojaDB.saveAdminDb(db); }
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('show'); setTimeout(()=>t.classList.remove('show'),2200); }
function recarregar(){ db=LojaDB.getAdminDb(); }

const produto=id=>db.products.find(p=>p.id===id);
const estoqueBaixo=p=>Number(p.estoque)<=Number(p.minimo);
const produtosBaixos=()=>db.products.filter(estoqueBaixo);

/* ------- Imagens do aparelho (foto de produto e logomarca) -------
   Padrão da linha: a imagem vem SEMPRE do armazenamento do
   aparelho (seletor de arquivo), é reduzida no canvas
   (máx. 800px, JPEG) e fica salva junto dos dados do app. */
function processarImagem(file,cb){
  if(!file) return;
  const rd=new FileReader();
  rd.onload=()=>{
    const img=new Image();
    img.onload=()=>{
      const max=800;
      const escala=Math.min(1,max/Math.max(img.width,img.height));
      const w=Math.max(1,Math.round(img.width*escala));
      const h=Math.max(1,Math.round(img.height*escala));
      const cv=document.createElement('canvas'); cv.width=w; cv.height=h;
      cv.getContext('2d').drawImage(img,0,0,w,h);
      cb(cv.toDataURL('image/jpeg',0.82));
    };
    img.onerror=()=>toast('Não consegui ler essa imagem.');
    img.src=rd.result;
  };
  rd.onerror=()=>toast('Não consegui ler esse arquivo.');
  rd.readAsDataURL(file);
}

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
  if(forma==='prazo'){ abrirFiado(); return false; }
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
function abrirFiado(){
  if(!carrinho.length){ toast('A venda está vazia. Toque num produto para adicionar.'); return; }
  $('#fiadoTotal').textContent=fmtBRL(totalCarrinho());
  $('#fiCliente').value=''; $('#fiWhats').value='';
  $('#fiVencimento').value=LojaDB.somaDiasISO(hoje(),7);
  $('#listaClientesFiado').innerHTML=db.clients.map(c=>`<option value="${esc(c.nome)}"></option>`).join('');
  $('#dlgFiado').showModal();
}
function renderVender(){
  const q=($('#buscaVenda').value||'').toLowerCase();
  const qd=q.replace(/\D/g,'');
  const grade=$('#gradeProdutos');
  const lista=db.products.filter(p=>p.nome.toLowerCase().includes(q)||String(p.codigo||'').toLowerCase().includes(q)||(qd&&String(p.codigoBarras||'').replace(/\D/g,'').includes(qd)));
  grade.innerHTML= lista.length? lista.map(p=>`<button type="button" class="prod-venda${Number(p.estoque)<=0?' sem-estoque':''}" data-add="${p.id}">
    ${p.foto?`<img class="prod-foto" src="${p.foto}" alt="">`:''}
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
  const qd=q.replace(/\D/g,'');
  const box=$('#listaProdutos');
  const lista=db.products.filter(p=>p.nome.toLowerCase().includes(q)||String(p.codigo||'').toLowerCase().includes(q)||(qd&&String(p.codigoBarras||'').replace(/\D/g,'').includes(qd)))
    .sort((a,b)=>a.nome.localeCompare(b.nome));
  box.innerHTML= lista.length? lista.map(p=>`<div class="card prod-card" data-prod="${p.id}">
    <div class="prod-topo">${p.foto?`<img class="prod-thumb" src="${p.foto}" alt="">`:''}<div class="prod-info">
    <div class="linha-flex"><span class="nome">${esc(p.nome)}</span>${Number(p.estoque)<=0?'<span class="badge b-esgotado">Esgotado</span>':(estoqueBaixo(p)?'<span class="badge b-baixo">Estoque baixo</span>':'')}</div>
    <div class="sub">Cód. ${esc(p.codigo||'—')} · Estoque: <strong>${p.estoque} ${esc(p.unidade)}</strong> (mín. ${p.minimo})</div>
    ${p.codigoBarras?`<div class="sub">Cód. barras: ${esc(p.codigoBarras)}</div>`:''}
    <div class="precos">Custo ${fmtBRL(p.custo)} · Venda <span style="font-weight:800;color:var(--cor)">${fmtBRL(p.preco)}</span></div>
    </div></div>
    <div class="prod-acoes">
      <button type="button" class="btn mini ghost" data-entrada="${p.id}">+ Entrada de estoque</button>
      <button type="button" class="btn mini" data-editar="${p.id}">Editar</button>
    </div></div>`).join('')
    : `<div class="card vazio">Nenhum produto encontrado.</div>`;
  box.querySelectorAll('[data-editar]').forEach(el=>el.addEventListener('click',()=>abrirProduto(el.dataset.editar)));
  box.querySelectorAll('[data-entrada]').forEach(el=>el.addEventListener('click',()=>abrirEntrada(el.dataset.entrada)));
}
let fotoTemp='';
function atualizarPreviewFoto(){
  const img=$('#prFotoPreview');
  img.hidden=!fotoTemp; if(fotoTemp) img.src=fotoTemp;
  $('#btnRemoverFoto').hidden=!fotoTemp;
}
function abrirProduto(id,codigoBarrasInicial){
  const p=id?produto(id):null;
  $('#dlgProdutoTitulo').textContent=p?'Editar produto':'Novo produto';
  $('#prId').value=p?p.id:''; $('#prNome').value=p?p.nome:''; $('#prCodigo').value=p?(p.codigo||''):'';
  $('#prCodigoBarras').value=p?(p.codigoBarras||''):(codigoBarrasInicial||'');
  $('#prCusto').value=p?Number(p.custo).toFixed(2):0; $('#prPreco').value=p?Number(p.preco).toFixed(2):0;
  $('#prEstoque').value=p?p.estoque:0; $('#prMinimo').value=p?p.minimo:0;
  $('#prUnidade').value=p?p.unidade:'un';
  fotoTemp=p?(p.foto||''):''; atualizarPreviewFoto();
  $('#btnExcluirPr').hidden=!p;
  $('#dlgProduto').showModal();
}
function abrirEntrada(id){
  const p=produto(id); if(!p) return;
  $('#enId').value=p.id; $('#enQtd').value=1;
  $('#enProdutoNome').textContent=p.nome+' — estoque atual: '+p.estoque+' '+p.unidade;
  $('#dlgEntrada').showModal();
}

/* ------- Leitor de código de barras (câmera do aparelho) -------
   A detecção mora no LeitorBarras (leitor.js): BarcodeDetector
   nativo ou ZXing local. Aqui fica a LÓGICA do que fazer com
   cada código lido — é ela que os testes exercitam, trocando a
   detecção por chamadas diretas a processarLeitura(). */
let scannerModo='vender';        /* 'vender' (contínuo) | 'produto' (leitura única) */
let scannerNaTela=false;
let deteccaoPausada=false;       /* true enquanto a oferta de cadastro está visível */
let codigoDesconhecido='';       /* código da oferta de cadastro atualmente visível */
let ignorarCodigo='';            /* código desconhecido dispensado: não reoferece até ler outro */
let ultimoScan={codigo:'',em:0};
let audioCtxScan=null;
function bipScan(freq,dur){
  try{
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC) return;
    if(!audioCtxScan) audioCtxScan=new AC();
    if(audioCtxScan.state==='suspended') audioCtxScan.resume();
    const t=audioCtxScan.currentTime;
    const osc=audioCtxScan.createOscillator(), ganho=audioCtxScan.createGain();
    osc.type='sine'; osc.frequency.value=freq||880;
    ganho.gain.setValueAtTime(0.12,t);
    ganho.gain.exponentialRampToValueAtTime(0.001,t+(dur||0.09));
    osc.connect(ganho); ganho.connect(audioCtxScan.destination);
    osc.start(t); osc.stop(t+(dur||0.09));
  }catch(_){ /* sem áudio: o aviso visual continua valendo */ }
}
function vibrarScan(){ try{ if(navigator.vibrate) navigator.vibrate(50); }catch(_){} }
function mesmoCodigo(a,b){
  const da=String(a||'').replace(/\D/g,''), db2=String(b||'').replace(/\D/g,'');
  if(da&&db2) return da===db2;
  const ta=String(a||'').trim();
  return !!ta&&ta===String(b||'').trim();
}
function produtoPorCodigo(codigo){
  return db.products.find(p=>p.codigoBarras&&mesmoCodigo(p.codigoBarras,codigo))||null;
}
/* Núcleo testável: tenta pôr o produto do código no carrinho. */
function adicionarPorCodigoBarras(codigo){
  const cod=String(codigo||'').trim();
  if(!cod) return {status:'invalido'};
  const p=produtoPorCodigo(cod);
  if(!p) return {status:'desconhecido',codigo:cod};
  const noCarrinho=(carrinho.find(i=>i.productId===p.id)||{qtd:0}).qtd;
  if(noCarrinho+1>Number(p.estoque)) return {status:'sem-estoque',produto:p};
  addToCart(p.id);
  return {status:'ok',produto:p};
}
function mostrarUltimoScan(html,alerta){
  const el=$('#scannerUltimo');
  el.innerHTML=html;
  el.classList.toggle('alerta',!!alerta);
  el.hidden=false;
}
function tratarCodigo(codigo){
  if(scannerModo==='produto'){
    $('#prCodigoBarras').value=String(codigo||'').trim();
    bipScan(880); vibrarScan();
    fecharScanner();
    toast('Código de barras preenchido: '+String(codigo||'').trim());
    return;
  }
  const r=adicionarPorCodigoBarras(codigo);
  if(r.status==='ok'){
    bipScan(880); vibrarScan();
    const item=carrinho.find(i=>i.productId===r.produto.id);
    mostrarUltimoScan('✓ <strong>'+esc(r.produto.nome)+'</strong> — '+fmtBRL(r.produto.preco)+' · na venda: '+(item?item.qtd:1)+' un',false);
  }else if(r.status==='sem-estoque'){
    bipScan(240,0.15);
    mostrarUltimoScan('⚠️ Sem estoque suficiente de <strong>'+esc(r.produto.nome)+'</strong>.',true);
  }else if(r.status==='desconhecido'){
    bipScan(240,0.15);
    deteccaoPausada=true;
    codigoDesconhecido=r.codigo;
    $('#scannerOfertaTxt').textContent='Nenhum produto cadastrado com o código '+r.codigo+'. Quer cadastrar o produto já com esse código preenchido?';
    $('#scannerOferta').hidden=false;
  }
}
/* Ponto de entrada da detecção (câmera ou código digitado na mão). */
function processarLeitura(codigo){
  if(!scannerNaTela) return; /* leitura tardia com o leitor fechado: ignora */
  codigo=String(codigo||'').trim();
  if(!codigo||deteccaoPausada) return;
  if(ignorarCodigo&&mesmoCodigo(codigo,ignorarCodigo)) return;
  if(!mesmoCodigo(codigo,ignorarCodigo)) ignorarCodigo='';
  const agora=Date.now();
  if(codigo===ultimoScan.codigo&&agora-ultimoScan.em<1500) return; /* mesmo código parado na frente da câmera */
  ultimoScan={codigo:codigo,em:agora};
  tratarCodigo(codigo);
}
function mostrarErroScanner(e){
  if(!scannerNaTela) return; /* o leitor já fechou: não mexe em nada */
  $('#scannerMsg').textContent='A câmera não abriu.';
  $('#scannerErroTxt').textContent=(e&&e.mensagem)||'Não consegui abrir a câmera deste aparelho. Você pode digitar o código abaixo.';
  $('#scannerErro').hidden=false;
}
function abrirScanner(modo){
  scannerModo=modo||'vender';
  deteccaoPausada=false; ignorarCodigo=''; ultimoScan={codigo:'',em:0};
  $('#scannerUltimo').hidden=true;
  $('#scannerOferta').hidden=true;
  $('#scannerErro').hidden=true;
  $('#scannerManual').value='';
  $('#scannerMsg').textContent='Abrindo a câmera...';
  const scEl=$('#scanner');
  if(!scEl.open) scEl.showModal();
  scannerNaTela=true;
  document.body.style.overflow='hidden';
  if(!window.LeitorBarras){ mostrarErroScanner(null); return; }
  LeitorBarras.iniciar($('#scannerVideo'),processarLeitura)
    .then(()=>{ if(!scannerNaTela) return; $('#scannerMsg').textContent=scannerModo==='produto'
      ? 'Aponte a câmera para o código de barras da embalagem.'
      : 'Aponte a câmera para o código de barras. Cada leitura entra na venda — toque em Concluir ao terminar.'; })
    .catch(mostrarErroScanner);
}
function aoFecharScanner(){
  if(window.LeitorBarras) LeitorBarras.parar();
  const v=$('#scannerVideo');
  if(v){ try{ v.pause(); }catch(_){ } v.srcObject=null; }
  scannerNaTela=false;
  document.body.style.overflow='';
}
function fecharScanner(){
  const sc=$('#scanner');
  if(sc.open){ try{ sc.close(); }catch(_){ } } /* o evento close roda aoFecharScanner */
  if(sc.open) sc.removeAttribute('open'); /* trava de segurança: some da tela de qualquer jeito */
  aoFecharScanner(); /* idempotente: para a câmera, limpa o vídeo e libera a tela */
}
$('#scanner').addEventListener('close',aoFecharScanner);
$('#scanner').addEventListener('cancel',aoFecharScanner); /* voltar/ESC: para a câmera mesmo antes do close */
$('#btnEscanearVenda').addEventListener('click',()=>abrirScanner('vender'));
$('#btnEscanearProduto').addEventListener('click',()=>abrirScanner('produto'));
$('#btnFecharScanner').addEventListener('click',fecharScanner);
$('#btnConcluirScanner').addEventListener('click',fecharScanner);
$('#btnOfertaContinuar').addEventListener('click',()=>{
  $('#scannerOferta').hidden=true;
  ignorarCodigo=codigoDesconhecido;
  deteccaoPausada=false;
});
$('#btnOfertaCadastrar').addEventListener('click',()=>{
  const cod=codigoDesconhecido;
  $('#scannerOferta').hidden=true;
  deteccaoPausada=false;
  fecharScanner();
  abrirProduto(null,cod);
  setTimeout(()=>{ try{ $('#prNome').focus(); }catch(_){ } },50);
});
$('#btnScannerManual').addEventListener('click',()=>{
  const cod=$('#scannerManual').value.trim();
  if(!cod){ toast('Digite o código de barras.'); return; }
  $('#scannerManual').value='';
  ultimoScan={codigo:'',em:0};
  tratarCodigo(cod);
});
$('#scannerManual').addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); $('#btnScannerManual').click(); } });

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
  const porForma={dinheiro:0,pix:0,cartao:0,prazo:0};
  vendas.forEach(v=>{ porForma[v.forma]=(porForma[v.forma]||0)+Number(v.total); });
  const totalVendas=vendas.reduce((s,v)=>s+Number(v.total),0);
  $('#fechamentoBox').innerHTML=`<div class="card fechamento">
    <div class="linha"><span>Vendas no dia</span><span>${vendas.length}</span></div>
    <div class="linha"><span>Dinheiro</span><span>${fmtBRL(porForma.dinheiro)}</span></div>
    <div class="linha"><span>Pix</span><span>${fmtBRL(porForma.pix)}</span></div>
    <div class="linha"><span>Cartão</span><span>${fmtBRL(porForma.cartao)}</span></div>
    <div class="linha"><span>A prazo (entra ao receber o fiado)</span><span>${fmtBRL(porForma.prazo)}</span></div>
    <div class="linha total-f"><span>Total vendido</span><span>${fmtBRL(totalVendas)}</span></div>
    ${vendas.length? vendas.map(v=>`<div class="linha"><span class="muted">${esc(v.hora||'')} · ${v.itens.map(i=>i.qtd+'× '+esc(i.nome)).join(', ')}${v.forma==='prazo'&&v.clienteNome?' · fiado de '+esc(v.clienteNome):''}</span><span>${fmtBRL(v.total)}</span></div>`).join(''):''}
  </div>`;
  const box=$('#listaCaixa');
  box.innerHTML= lancs.length? lancs.slice().reverse().map(c=>`<div class="card lanc"><div class="linha-flex"><div><div class="desc">${esc(c.desc)}</div><div class="sub">${fmtData(c.data)}${c.forma?' · '+FORMAS[c.forma]:''}${c.vendaId?' · venda':''}${c.contaId?' · conta':''}</div></div><span class="valor ${c.tipo==='entrada'?'verde':'vermelho'}">${c.tipo==='entrada'?'+':'−'} ${fmtBRL(c.valor)}</span></div></div>`).join('')
    : `<div class="card vazio">Nenhum lançamento neste dia.</div>`;
}

/* ------- Contas (a receber, a pagar, compras, fornecedores) ------- */
function textoVencimento(c){
  const h=hoje();
  if(c.status!=='aberta') return '';
  const dias=LojaDB.diasEntre(c.vencimento,h);
  if(c.vencimento<h) return `<span class="venc-txt vencida">Venceu em ${fmtData(c.vencimento)} — há ${dias} ${dias===1?'dia':'dias'}</span>`;
  if(c.vencimento===h) return `<span class="venc-txt hoje">Vence hoje</span>`;
  const falta=LojaDB.diasEntre(h,c.vencimento);
  return `<span class="venc-txt">Vence em ${fmtData(c.vencimento)} — ${falta===1?'amanhã':'em '+falta+' dias'}</span>`;
}
function ordenarContas(a,b){
  const peso=c=>c.status==='aberta'?(c.vencimento<hoje()?0:1):2;
  return peso(a)-peso(b)||(a.vencimento<b.vencimento?-1:1);
}
function renderContas(){
  const v=LojaDB.vencidas();
  const nv=v.pagar.length+v.receber.length;
  $('#alertaContas').innerHTML= nv? `<div class="alerta-contas">🔔 Você tem ${nv} ${nv===1?'conta vencida':'contas vencidas'} esperando decisão — ${v.receber.length} a receber e ${v.pagar.length} a pagar.</div>` : '';
  const hojeISO=hoje();
  const recBox=$('#listaReceber');
  const recs=db.receivables.slice().sort(ordenarContas);
  recBox.innerHTML= recs.length? recs.map(c=>{
    const vencida=c.status==='aberta'&&c.vencimento<hojeISO;
    const linkZap=c.status==='aberta'&&vencida?LojaDB.linkWhatsAppCobranca(c):null;
    return `<div class="card conta-card${vencida?' vencida':''}">
    <div class="linha-flex"><span class="nome">${esc(c.clientNome||c.desc)}</span><span class="valor verde">${fmtBRL(c.valor)}</span></div>
    <div class="sub">${esc(c.desc)} · venda de ${fmtData(c.data)}</div>
    <div class="sub">${c.status==='aberta'?textoVencimento(c):'Recebida em '+fmtData(c.recebidoEm)+(c.forma?' · '+FORMAS[c.forma]:'')}</div>
    ${c.status==='aberta'?`<div class="conta-acoes">
      ${linkZap?`<a class="btn mini ghost" href="${linkZap}" target="_blank" rel="noopener">Cobrar no WhatsApp</a>`:''}
      <button type="button" class="btn mini" data-receber="${c.id}">Receber</button>
    </div>`:''}
  </div>`; }).join('') : `<div class="card vazio">Nenhuma conta a receber. As vendas a prazo do PDV aparecem aqui.</div>`;
  recBox.querySelectorAll('[data-receber]').forEach(el=>el.addEventListener('click',()=>abrirBaixa('receber',el.dataset.receber)));

  const pagBox=$('#listaPagar');
  const pags=db.payables.slice().sort(ordenarContas);
  pagBox.innerHTML= pags.length? pags.map(c=>{
    const vencida=c.status==='aberta'&&c.vencimento<hojeISO;
    return `<div class="card conta-card${vencida?' vencida':''}">
    <div class="linha-flex"><span class="nome">${esc(c.desc)}</span><span class="valor vermelho">${fmtBRL(c.valor)}</span></div>
    <div class="sub">${c.supplierNome?'Fornecedor: '+esc(c.supplierNome)+' · ':''}lançada em ${fmtData(c.data)}</div>
    <div class="sub">${c.status==='aberta'?textoVencimento(c):'Paga em '+fmtData(c.pagoEm)+(c.forma?' · '+FORMAS[c.forma]:'')}</div>
    ${c.status==='aberta'?`<div class="conta-acoes"><button type="button" class="btn mini" data-pagar="${c.id}">Pagar</button></div>`:''}
  </div>`; }).join('') : `<div class="card vazio">Nenhuma conta a pagar. As compras de mercadoria geram as contas aqui.</div>`;
  pagBox.querySelectorAll('[data-pagar]').forEach(el=>el.addEventListener('click',()=>abrirBaixa('pagar',el.dataset.pagar)));

  const compBox=$('#listaCompras');
  const comps=db.purchases.slice().reverse();
  compBox.innerHTML= comps.length? comps.map(c=>{
    const conta=db.payables.find(x=>x.id===c.contaId);
    return `<div class="card conta-card">
    <div class="linha-flex"><span class="nome">${esc(c.supplierNome)}</span><span class="valor">${fmtBRL(c.total)}</span></div>
    <div class="sub">${fmtData(c.data)} · ${c.itens.reduce((s,i)=>s+Number(i.qtd),0)} itens: ${c.itens.map(i=>i.qtd+'× '+esc(i.nome)).join(', ')}</div>
    <div class="sub">Conta: ${conta?(conta.status==='paga'?'paga em '+fmtData(conta.pagoEm):'a pagar até '+fmtData(conta.vencimento)):'—'}</div>
  </div>`; }).join('') : `<div class="card vazio">Nenhuma compra registrada ainda.</div>`;

  const fornBox=$('#listaFornecedores');
  fornBox.innerHTML= db.suppliers.length? db.suppliers.slice().sort((a,b)=>a.nome.localeCompare(b.nome)).map(f=>`<div class="card conta-card">
    <div class="linha-flex"><span class="nome">${esc(f.nome)}</span></div>
    <div class="sub">${f.whatsapp?'WhatsApp '+esc(f.whatsapp):'Sem telefone'}${f.obs?' · '+esc(f.obs):''}</div>
    <div class="conta-acoes"><button type="button" class="btn mini ghost" data-fornecedor="${f.id}">Editar</button></div>
  </div>`).join('') : `<div class="card vazio">Nenhum fornecedor cadastrado.</div>`;
  fornBox.querySelectorAll('[data-fornecedor]').forEach(el=>el.addEventListener('click',()=>abrirFornecedor(el.dataset.fornecedor)));
  atualizarBadgeContas();
}
function atualizarBadgeContas(){
  const n=LojaDB.pendentesVencidas();
  const badge=$('#badgeContas');
  badge.hidden=n===0; badge.textContent=n;
}
function abrirBaixa(modo,id){
  const conta=(modo==='receber'?db.receivables:db.payables).find(c=>c.id===id);
  if(!conta) return;
  $('#bxId').value=id; $('#bxModo').value=modo;
  $('#dlgBaixaTitulo').textContent=modo==='receber'?'Receber conta':'Pagar conta';
  $('#btnConfirmarBaixa').textContent=modo==='receber'?'Confirmar recebimento':'Confirmar pagamento';
  $('#bxResumo').textContent=conta.desc+' — '+fmtBRL(conta.valor)+' · vencimento '+fmtData(conta.vencimento)+'. A baixa lança o valor no fluxo de caixa.';
  $('#bxForma').value='dinheiro'; $('#bxData').value=hoje();
  $('#dlgBaixa').showModal();
}
function abrirFornecedor(id){
  const f=id?db.suppliers.find(x=>x.id===id):null;
  $('#dlgFornecedorTitulo').textContent=f?'Editar fornecedor':'Novo fornecedor';
  $('#foId').value=f?f.id:''; $('#foNome').value=f?f.nome:''; $('#foWhats').value=f?(f.whatsapp||''):''; $('#foObs').value=f?(f.obs||''):'';
  $('#btnExcluirFo').hidden=!f;
  $('#dlgFornecedor').showModal();
}
/* --- compra de mercadoria: linhas dinâmicas de itens --- */
function addLinhaCompra(){
  const wrap=$('#compraItens');
  const row=document.createElement('div');
  row.className='compra-linha';
  row.innerHTML=`<select class="cp-prod">${db.products.slice().sort((a,b)=>a.nome.localeCompare(b.nome)).map(p=>`<option value="${p.id}">${esc(p.nome)}</option>`).join('')}</select>
    <input type="number" class="cp-qtd" min="1" step="1" value="1" aria-label="Quantidade">
    <input type="number" class="cp-custo" min="0" step="0.01" value="0" aria-label="Custo unitário">
    <button type="button" class="qtd-btn cp-rem" aria-label="Remover item">×</button>`;
  const sel=row.querySelector('.cp-prod');
  const custo=row.querySelector('.cp-custo');
  const syncCusto=()=>{ const p=produto(sel.value); custo.value=p?p.custo:0; atualizarTotalCompra(); };
  sel.addEventListener('change',syncCusto);
  row.querySelector('.cp-qtd').addEventListener('input',atualizarTotalCompra);
  custo.addEventListener('input',atualizarTotalCompra);
  row.querySelector('.cp-rem').addEventListener('click',()=>{ row.remove(); atualizarTotalCompra(); });
  wrap.appendChild(row);
  syncCusto();
}
function atualizarTotalCompra(){
  let total=0;
  document.querySelectorAll('#compraItens .compra-linha').forEach(r=>{
    total+=(Number(r.querySelector('.cp-qtd').value)||0)*(Number(r.querySelector('.cp-custo').value)||0);
  });
  $('#cpTotal').textContent=fmtBRL(total);
}
function abrirCompra(){
  if(!db.suppliers.length){ toast('Cadastre um fornecedor primeiro, na seção Fornecedores.'); return; }
  $('#cpFornecedor').innerHTML=db.suppliers.slice().sort((a,b)=>a.nome.localeCompare(b.nome)).map(f=>`<option value="${f.id}">${esc(f.nome)}</option>`).join('');
  $('#compraItens').innerHTML='';
  $('#cpData').value=hoje(); $('#cpVencimento').value=LojaDB.somaDiasISO(hoje(),30);
  addLinhaCompra();
  $('#dlgCompra').showModal();
}

/* ------- Relatórios ------- */
let relTipo='mes';
function renderRelatorios(){
  const ancora=$('#dataRel').value||hoje();
  const per=LojaDB.periodo(relTipo,ancora);
  document.querySelectorAll('#segPeriodo .seg-btn').forEach(b=>b.classList.toggle('ativa',b.dataset.per===relTipo));
  const v=LojaDB.relVendas(per.inicio,per.fim);
  const top=LojaDB.relMaisVendidos(per.inicio,per.fim).slice(0,10);
  const est=LojaDB.relEstoqueValorizado();
  const res=LojaDB.relResultado(per.inicio,per.fim);
  const fx=LojaDB.relFluxo(per.inicio,per.fim);
  const nomeForma=f=>FORMAS[f]||(f==='outros'?'Sem forma':'—');
  const linhasForma=obj=>Object.keys(obj).filter(f=>obj[f]>0).map(f=>`<div class="linha"><span>${nomeForma(f)}</span><span>${fmtBRL(obj[f])}</span></div>`).join('')||'<div class="linha"><span class="muted">Sem movimento</span><span></span></div>';
  $('#relBox').innerHTML=`
  <p class="muted" style="margin:2px 2px 10px">Período: ${fmtData(per.inicio)} a ${fmtData(per.fim)}</p>
  <h2 class="titulo-view">Vendas no período</h2>
  <div class="card fechamento">
    <div class="linha"><span>Total vendido</span><span>${fmtBRL(v.total)}</span></div>
    <div class="linha"><span>Número de vendas</span><span>${v.qtd}</span></div>
    <div class="linha"><span>Ticket médio</span><span>${fmtBRL(v.ticket)}</span></div>
    <div class="linha"><span>Dinheiro</span><span>${fmtBRL(v.porForma.dinheiro)}</span></div>
    <div class="linha"><span>Pix</span><span>${fmtBRL(v.porForma.pix)}</span></div>
    <div class="linha"><span>Cartão</span><span>${fmtBRL(v.porForma.cartao)}</span></div>
    <div class="linha"><span>A prazo / Fiado</span><span>${fmtBRL(v.porForma.prazo)}</span></div>
  </div>
  <h2 class="titulo-view">Produtos mais vendidos</h2>
  <div class="card fechamento">
    ${top.length? top.map((t,i)=>`<div class="linha"><span>${i+1}. ${esc(t.nome)}</span><span>${t.qtd} un · ${fmtBRL(t.valor)}</span></div>`).join('') : '<div class="linha"><span class="muted">Nenhuma venda no período.</span><span></span></div>'}
  </div>
  <h2 class="titulo-view">Estoque valorizado (hoje)</h2>
  <div class="card fechamento">
    <div class="linha"><span>Valor em custo</span><span>${fmtBRL(est.custo)}</span></div>
    <div class="linha"><span>Valor em preço de venda</span><span>${fmtBRL(est.venda)}</span></div>
    <div class="linha total-f"><span>Margem se vender tudo</span><span>${fmtBRL(est.margem)}</span></div>
  </div>
  <h2 class="titulo-view">Resultado simples do período</h2>
  <div class="card fechamento">
    <div class="linha"><span>Vendas</span><span class="verde">+ ${fmtBRL(res.vendas)}</span></div>
    <div class="linha"><span>Compras de mercadoria</span><span class="vermelho">− ${fmtBRL(res.compras)}</span></div>
    <div class="linha"><span>Despesas lançadas no caixa</span><span class="vermelho">− ${fmtBRL(res.despesas)}</span></div>
    <div class="linha total-f"><span>Resultado</span><span class="${res.resultado>=0?'verde':'vermelho'}">${fmtBRL(res.resultado)}</span></div>
  </div>
  <p class="muted" style="margin:8px 2px 0">Resultado simples = vendas − compras − despesas do caixa. O pagamento de uma conta de compra não é descontado de novo: ele é a saída de caixa dessa mesma compra.</p>
  <h2 class="titulo-view">Fluxo de caixa do período</h2>
  <div class="resumo" style="margin-bottom:10px">
    <div class="card resumo-item"><span>Entradas</span><strong class="verde">${fmtBRL(fx.entradas)}</strong></div>
    <div class="card resumo-item"><span>Saídas</span><strong class="vermelho">${fmtBRL(fx.saidas)}</strong></div>
    <div class="card resumo-item"><span>Saldo</span><strong>${fmtBRL(fx.saldo)}</strong></div>
  </div>
  <div class="card fechamento">
    <div class="linha"><span class="muted">Entradas por forma</span><span></span></div>
    ${linhasForma(fx.porFormaEntradas)}
    <div class="linha"><span class="muted">Saídas por forma</span><span></span></div>
    ${linhasForma(fx.porFormaSaidas)}
  </div>
  <h2 class="titulo-view">Lançamentos do período</h2>
  <div class="lista">
    ${fx.lancamentos.length? fx.lancamentos.map(c=>`<div class="card lanc"><div class="linha-flex"><div><div class="desc">${esc(c.desc)}</div><div class="sub">${fmtData(c.data)}${c.forma?' · '+FORMAS[c.forma]:''}${c.contaId?' · conta':''}${c.vendaId?' · venda':''}</div></div><span class="valor ${c.tipo==='entrada'?'verde':'vermelho'}">${c.tipo==='entrada'?'+':'−'} ${fmtBRL(c.valor)}</span></div></div>`).join('') : '<div class="card vazio">Nenhum lançamento no período.</div>'}
  </div>`;
}

/* ------- Personalização ------- */
function aplicarBiz(){
  document.documentElement.style.setProperty('--cor',db.biz.cor);
  aplicarTema();
  document.querySelector('meta[name=theme-color]').setAttribute('content',db.biz.cor);
  $('#bizName').textContent=db.biz.nome;
  const logoBox=$('#logoBox');
  if(db.biz.logoImg){ logoBox.innerHTML=`<img class="logo-img" src="${db.biz.logoImg}" alt="">`; }
  else{ logoBox.textContent=db.biz.logo||db.biz.nome.slice(0,2).toUpperCase(); }
  $('#bizNomeInput').value=db.biz.nome; $('#bizLogoInput').value=db.biz.logo||''; $('#bizCorInput').value=db.biz.cor;
  logoTemp=db.biz.logoImg||''; atualizarPreviewLogo();
  document.title=db.biz.nome+' — Caixa & Estoque';
}
let logoTemp='';
function atualizarPreviewLogo(){
  const box=$('#logoPreview');
  if(logoTemp){ box.innerHTML=`<img class="logo-img" src="${logoTemp}" alt="">`; }
  else{ box.textContent=($('#bizLogoInput').value||'MB').toUpperCase(); }
  $('#btnRemoverLogo').hidden=!logoTemp;
}
function renderTudo(){ aplicarBiz(); renderVender(); renderProdutos(); renderCaixa(); renderContas(); renderRelatorios(); }

/* ------- Eventos: produto ------- */
$('#formProduto').addEventListener('submit',e=>{
  e.preventDefault();
  const id=$('#prId').value;
  const dados={nome:$('#prNome').value.trim(),codigo:$('#prCodigo').value.trim(),codigoBarras:$('#prCodigoBarras').value.trim(),custo:Math.round((Number($('#prCusto').value)||0)*100)/100,preco:Math.round((Number($('#prPreco').value)||0)*100)/100,estoque:Number($('#prEstoque').value)||0,minimo:Number($('#prMinimo').value)||0,unidade:$('#prUnidade').value,foto:fotoTemp||''};
  if(!dados.nome){ toast('Informe o nome do produto.'); return; }
  if(id) Object.assign(produto(id),dados); else db.products.push({id:uid(),...dados});
  save(); $('#dlgProduto').close(); renderProdutos(); renderVender(); renderRelatorios(); toast('Produto salvo.');
});
$('#btnExcluirPr').addEventListener('click',async ()=>{ if(!await confirmarAcao('Excluir este produto?', 'Excluir')) return;
  const id=$('#prId').value;
  db.products=db.products.filter(p=>p.id!==id);
  carrinho=carrinho.filter(i=>i.productId!==id);
  save(); $('#dlgProduto').close(); renderProdutos(); renderVender(); toast('Produto excluído.');
});
$('#fileFotoProduto').addEventListener('change',e=>{
  const f=e.target.files[0]; e.target.value='';
  if(f) processarImagem(f,url=>{ fotoTemp=url; atualizarPreviewFoto(); });
});
$('#btnRemoverFoto').addEventListener('click',()=>{ fotoTemp=''; atualizarPreviewFoto(); });
$('#formEntrada').addEventListener('submit',e=>{
  e.preventDefault();
  const p=produto($('#enId').value); const qtd=Number($('#enQtd').value)||0;
  if(!p||qtd<=0){ toast('Quantidade inválida.'); return; }
  p.estoque=Number(p.estoque)+qtd;
  save(); $('#dlgEntrada').close(); renderProdutos(); renderVender(); toast('Entrada registrada: +'+qtd+' '+p.unidade+' de '+p.nome+'.');
});

/* ------- Eventos: venda e fiado ------- */
$('#btnFinalizar').addEventListener('click',()=>finalizarVenda($('#formaPag').value));
$('#btnLimparCarrinho').addEventListener('click',()=>{ carrinho=[]; renderVender(); });
$('#buscaVenda').addEventListener('input',renderVender);
$('#buscaProduto').addEventListener('input',renderProdutos);
$('#fiCliente').addEventListener('change',()=>{
  const nome=$('#fiCliente').value.trim().toLowerCase();
  const cli=db.clients.find(c=>c.nome.toLowerCase()===nome);
  if(cli&&!$('#fiWhats').value) $('#fiWhats').value=cli.whatsapp||'';
});
$('#formFiado').addEventListener('submit',e=>{
  e.preventDefault();
  if(!carrinho.length){ toast('A venda está vazia.'); return; }
  save();
  const r=LojaDB.registrarVendaPrazo({
    itens:carrinho.map(i=>({productId:i.productId,qtd:i.qtd})),
    clienteNome:$('#fiCliente').value,
    clienteWhats:$('#fiWhats').value,
    vencimento:$('#fiVencimento').value
  });
  if(!r.ok){ toast(r.erro); return; }
  carrinho=[]; recarregar();
  $('#dlgFiado').close(); renderTudo();
  toast('Fiado de '+fmtBRL(r.conta.valor)+' registrado para '+r.conta.clientNome+'.');
});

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
  save(); $('#dlgLanc').close(); $('#dataCaixa').value=dados.data; renderCaixa(); renderRelatorios(); toast('Lançamento salvo.');
});
$('#dataCaixa').addEventListener('change',renderCaixa);

/* ------- Eventos: contas, compras e fornecedores ------- */
$('#btnNovoFornecedor').addEventListener('click',()=>abrirFornecedor(null));
$('#btnNovaCompra').addEventListener('click',abrirCompra);
$('#btnAddItemCompra').addEventListener('click',addLinhaCompra);
$('#formFornecedor').addEventListener('submit',e=>{
  e.preventDefault();
  const r=LojaDB.salvarFornecedor({nome:$('#foNome').value,whatsapp:$('#foWhats').value,obs:$('#foObs').value},$('#foId').value||null);
  if(!r.ok){ toast(r.erro); return; }
  recarregar(); $('#dlgFornecedor').close(); renderContas(); toast('Fornecedor salvo.');
});
$('#btnExcluirFo').addEventListener('click',async ()=>{ if(!await confirmarAcao('Excluir este fornecedor?', 'Excluir')) return;
  LojaDB.excluirFornecedor($('#foId').value);
  recarregar(); $('#dlgFornecedor').close(); renderContas(); toast('Fornecedor excluído.');
});
$('#formCompra').addEventListener('submit',e=>{
  e.preventDefault();
  const itens=[];
  document.querySelectorAll('#compraItens .compra-linha').forEach(r=>{
    itens.push({productId:r.querySelector('.cp-prod').value,qtd:Number(r.querySelector('.cp-qtd').value)||0,custo:Number(r.querySelector('.cp-custo').value)||0});
  });
  const r=LojaDB.registrarCompra({supplierId:$('#cpFornecedor').value,itens,data:$('#cpData').value,vencimento:$('#cpVencimento').value});
  if(!r.ok){ toast(r.erro); return; }
  recarregar(); $('#dlgCompra').close(); renderTudo();
  toast('Compra de '+fmtBRL(r.compra.total)+' registrada: estoque atualizado e conta a pagar criada.');
});
$('#formBaixa').addEventListener('submit',e=>{
  e.preventDefault();
  const modo=$('#bxModo').value, id=$('#bxId').value;
  const r=modo==='receber'?LojaDB.receberConta(id,$('#bxForma').value,$('#bxData').value):LojaDB.pagarConta(id,$('#bxForma').value,$('#bxData').value);
  if(!r.ok){ toast(r.erro); return; }
  recarregar(); $('#dlgBaixa').close(); renderTudo();
  toast(modo==='receber'?'Recebimento lançado no caixa.':'Pagamento lançado no caixa.');
});

/* ------- Eventos: relatórios ------- */
$('#dataRel').addEventListener('change',renderRelatorios);
document.querySelectorAll('#segPeriodo .seg-btn').forEach(b=>b.addEventListener('click',()=>{ relTipo=b.dataset.per; renderRelatorios(); }));

/* ------- Navegação ------- */
document.querySelectorAll('.tabbar button').forEach(b=>b.addEventListener('click',()=>{
  document.querySelectorAll('.tabbar button').forEach(x=>x.classList.toggle('ativa',x===b));
  document.querySelectorAll('.view').forEach(v=>v.classList.toggle('ativa',v.id==='view-'+b.dataset.view));
  window.scrollTo({top:0});
}));
/* ------- Como usar (guia de introdução) ------- */
let viewAnterior='vender';
function ativarView(nome){
  document.querySelectorAll('.tabbar button').forEach(x=>x.classList.toggle('ativa',x.dataset.view===nome));
  document.querySelectorAll('.view').forEach(v=>v.classList.toggle('ativa',v.id==='view-'+nome));
  window.scrollTo({top:0});
}
function irParaAjuda(){
  const atual=document.querySelector('.view.ativa');
  if(atual&&atual.id!=='view-ajuda') viewAnterior=atual.id.replace('view-','');
  document.querySelectorAll('.tabbar button').forEach(x=>x.classList.remove('ativa'));
  document.querySelectorAll('.view').forEach(v=>v.classList.toggle('ativa',v.id==='view-ajuda'));
  window.scrollTo({top:0});
}
$('#btnVoltarAjuda').addEventListener('click',()=>ativarView(viewAnterior));
/* ------- Menu (☰): gaveta lateral esquerda com Guia e Ajustes ------- */
const menuTopoEl=$('#menuTopo'),gavetaFundoEl=$('#gavetaFundo'),btnMenuEl=$('#btnMenuTopo');
function menuAberto(){ return menuTopoEl.classList.contains('aberta'); }
function abrirMenu(){ menuTopoEl.classList.add('aberta'); gavetaFundoEl.classList.add('aberta'); btnMenuEl.setAttribute('aria-expanded','true'); }
function fecharMenu(){ menuTopoEl.classList.remove('aberta'); gavetaFundoEl.classList.remove('aberta'); btnMenuEl.setAttribute('aria-expanded','false'); }
btnMenuEl.addEventListener('click',e=>{ e.stopPropagation(); menuAberto()?fecharMenu():abrirMenu(); });
gavetaFundoEl.addEventListener('click',fecharMenu);
$('#btnFecharMenu').addEventListener('click',fecharMenu);
$('#menuGuia').addEventListener('click',()=>{ fecharMenu(); irParaAjuda(); });
$('#menuAjustes').addEventListener('click',()=>{ fecharMenu(); ativarView('ajustes'); });
$('#btnNovoProdutoTopo').addEventListener('click',()=>abrirProduto(null));
$('#btnNovoProduto').addEventListener('click',()=>abrirProduto(null));
document.querySelectorAll('[data-fechar]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));

/* ------- Personalização e dados ------- */
const CORES=['#7c3aed','#0ea5e9','#7c3aed','#db2777','#ea580c','#111827','#b45309','#0f766e'];
$('#swatches').innerHTML=CORES.map(c=>`<button type="button" style="background:${c}" data-cor="${c}" aria-label="Cor ${c}"></button>`).join('');
$('#swatches').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{ $('#bizCorInput').value=b.dataset.cor; }));
$('#fileLogo').addEventListener('change',e=>{
  const f=e.target.files[0]; e.target.value='';
  if(f) processarImagem(f,url=>{ logoTemp=url; atualizarPreviewLogo(); });
});
$('#btnRemoverLogo').addEventListener('click',()=>{ logoTemp=''; atualizarPreviewLogo(); });
$('#formBiz').addEventListener('submit',e=>{
  e.preventDefault();
  db.biz.nome=$('#bizNomeInput').value.trim()||db.biz.nome;
  db.biz.logo=($('#bizLogoInput').value.trim()||db.biz.nome.slice(0,2)).toUpperCase();
  db.biz.cor=$('#bizCorInput').value;
  db.biz.logoImg=logoTemp||'';
  save(); aplicarBiz(); toast('Personalização salva.');
});
$('#btnBackup').addEventListener('click',()=>{
  const blob=new Blob([JSON.stringify(db,null,2)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='caixa-estoque-backup.json'; a.click(); URL.revokeObjectURL(a.href); toast('Backup exportado.');
});
$('#fileRestore').addEventListener('change',e=>{
  const f=e.target.files[0]; if(!f) return;
  f.text().then(t=>{ try{ const novo=JSON.parse(t); if(!novo.biz||!Array.isArray(novo.products)||!Array.isArray(novo.sales)||!Array.isArray(novo.cash)) throw 0; ArkStorage.local.setItem(LojaDB.ADMIN_KEY,JSON.stringify(novo)); db=LojaDB.getAdminDb(); save(); carrinho=[]; renderTudo(); toast('Backup restaurado.'); }catch(_){ toast('Arquivo de backup inválido.'); } });
});
$('#btnReset').addEventListener('click',()=>{ if(!ArkStorage.isDemo) return; $('#dlgReset').showModal(); });
$('#btnConfirmarReset').addEventListener('click',()=>{ if(!ArkStorage.isDemo) return; $('#dlgReset').close(); db=LojaDB.restaurarDemonstracao(); carrinho=[]; $('#dataCaixa').value=hoje(); $('#dataRel').value=hoje(); renderTudo(); toast('Demonstração restaurada.'); });

/* ------- Início ------- */
load();
$('#dataCaixa').value=hoje();
$('#dataRel').value=hoje();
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
