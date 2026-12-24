'use strict';
/* Cardápio público — face do cliente final.
   Lê o catálogo pela LojaDB (camada compartilhada), monta o
   pedido com observações por item e envia: o pedido nasce
   "novo" no painel da loja. O cadastro simples (nome, endereço
   e WhatsApp) fica salvo NESTE aparelho, só para o próximo
   pedido ser mais rápido. */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtBRL = v => 'R$ ' + Number(v || 0).toFixed(2).replace('.', ',');
const CART_KEY = 'arkenesi_catalogo_pubcart_v1';
const CLIENTE_KEY = 'arkenesi_catalogo_cliente_v1';

let adm = LojaDB.getAdminDb();
let tipo = 'entrega';

/* ---------- carrinho (deste aparelho) ---------- */
let cart = { itens: {}, obs: {} };
try { const c = JSON.parse(ArkStorage.local.getItem(CART_KEY)); if (c && c.itens) cart = { itens: c.itens || {}, obs: c.obs || {} }; } catch (e) { /* carrinho novo */ }
function saveCart() { ArkStorage.local.setItem(CART_KEY, JSON.stringify(cart)); }
const item = id => adm.items.find(i => i.id === id);
function cartEntries() { return Object.keys(cart.itens).map(id => ({ item: item(id), qtd: cart.itens[id], obs: cart.obs[id] || '' })).filter(e => e.item && e.qtd > 0); }
function cartCount() { return cartEntries().reduce((s, e) => s + e.qtd, 0); }
function cartSubtotal() { return cartEntries().reduce((s, e) => s + e.item.preco * e.qtd, 0); }
function taxaAtual() { return tipo === 'entrega' ? Number(adm.biz.taxa || 0) : 0; }
function addCart(id) { cart.itens[id] = (cart.itens[id] || 0) + 1; saveCart(); renderCardapio(); renderPedido(); }
function decCart(id) { if (!cart.itens[id]) return; cart.itens[id]--; if (cart.itens[id] <= 0) { delete cart.itens[id]; delete cart.obs[id]; } saveCart(); renderCardapio(); renderPedido(); }

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2400); }

function aplicarBiz() {
  document.documentElement.style.setProperty('--cor', adm.biz.cor);
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const t = adm.biz.tema === 'escuro' ? 'escuro' : adm.biz.tema === 'claro' ? 'claro' : adm.biz.tema === 'auto' ? (mq && mq.matches ? 'escuro' : 'claro') : 'claro';
  document.documentElement.setAttribute('data-tema', t);
  document.querySelector('meta[name=theme-color]').setAttribute('content', adm.biz.cor);
  $('#bizName').textContent = adm.biz.nome;
  const box = $('#logoBox');
  if (adm.biz.logoImg) {
    box.classList.add('com-logo'); box.textContent = '';
    const im = document.createElement('img');
    im.className = 'logo-img'; im.alt = 'Logomarca de ' + adm.biz.nome; im.src = adm.biz.logoImg;
    box.appendChild(im);
  } else {
    box.classList.remove('com-logo');
    box.textContent = adm.biz.logo || adm.biz.nome.slice(0, 2).toUpperCase();
  }
  document.title = 'Cardápio — ' + adm.biz.nome;
}

/* ---------- cardápio ---------- */
function categorias() { const v = []; adm.items.forEach(i => { if (i.disponivel && !v.includes(i.categoria)) v.push(i.categoria); }); return v; }
function qtdCtrl(id) {
  const q = cart.itens[id] || 0;
  if (!q) return `<button class="qtd-btn mais" data-add="${id}" aria-label="Adicionar">+</button>`;
  return `<button class="qtd-btn" data-dec="${id}" aria-label="Diminuir">−</button><span class="qtd-num">${q}</span><button class="qtd-btn mais" data-add="${id}" aria-label="Adicionar">+</button>`;
}
function renderCardapio() {
  const q = ($('#buscaItem').value || '').toLowerCase();
  const box = $('#listaCardapio');
  const visiveis = adm.items.filter(i => i.disponivel && (i.nome + ' ' + i.categoria + ' ' + (i.desc || '')).toLowerCase().includes(q));
  if (!visiveis.length) { box.innerHTML = `<div class="card vazio">Nenhum item encontrado.</div>`; renderCartBar(); return; }
  let html = '';
  for (const cat of categorias()) {
    const doCat = visiveis.filter(i => i.categoria === cat);
    if (!doCat.length) continue;
    html += `<div class="cat-titulo">${esc(cat)}</div><div class="lista">`;
    for (const i of doCat) {
      const foto = i.foto ? `<img class="item-foto" src="${esc(i.foto)}" alt="" loading="lazy" onerror="this.remove()">` : '';
      html += `<div class="card item-card">${foto}<div class="item-info"><div class="nome">${esc(i.nome)}</div><div class="desc">${esc(i.desc || '')}</div><div class="preco">${fmtBRL(i.preco)}</div></div><div class="qtd-ctrl">${qtdCtrl(i.id)}</div></div>`;
    }
    html += '</div>';
  }
  box.innerHTML = html;
  box.querySelectorAll('[data-add]').forEach(b => b.addEventListener('click', () => addCart(b.dataset.add)));
  box.querySelectorAll('[data-dec]').forEach(b => b.addEventListener('click', () => decCart(b.dataset.dec)));
  renderCartBar();
}
function renderCartBar() {
  const n = cartCount(), bar = $('#cartBar');
  bar.hidden = n === 0 || !$('#view-cardapio').classList.contains('ativa');
  $('#cartQtdTxt').textContent = n + (n === 1 ? ' item' : ' itens');
  $('#cartTotalTxt').textContent = fmtBRL(cartSubtotal());
}

/* ---------- pedido / fechamento ---------- */
function irPara(view) {
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('ativa', v.id === 'view-' + view));
  window.scrollTo({ top: 0 });
  renderCartBar();
}
function renderPedido() {
  const box = $('#listaCarrinho');
  const ent = cartEntries();
  if (!ent.length) {
    box.innerHTML = `<div class="card vazio">Carrinho vazio. Volte ao cardápio e toque em + para adicionar itens.</div>`;
  } else {
    box.innerHTML = ent.map(e => `<div class="card cart-item">
      <div class="linha-flex"><div class="item-info"><div class="nome">${esc(e.item.nome)}</div><div class="sub">${fmtBRL(e.item.preco)} cada · <strong>${fmtBRL(e.item.preco * e.qtd)}</strong></div></div>
      <div class="qtd-ctrl"><button class="qtd-btn" data-pdec="${e.item.id}" aria-label="Diminuir">−</button><span class="qtd-num">${e.qtd}</span><button class="qtd-btn mais" data-padd="${e.item.id}" aria-label="Adicionar">+</button></div></div>
      <input class="obs-item" data-obs="${e.item.id}" placeholder="Observação deste item (ex.: sem cebola)" value="${esc(e.obs)}">
    </div>`).join('');
    box.querySelectorAll('[data-padd]').forEach(b => b.addEventListener('click', () => addCart(b.dataset.padd)));
    box.querySelectorAll('[data-pdec]').forEach(b => b.addEventListener('click', () => decCart(b.dataset.pdec)));
    box.querySelectorAll('[data-obs]').forEach(inp => inp.addEventListener('input', () => { cart.obs[inp.dataset.obs] = inp.value; saveCart(); }));
  }
  $('#subtotalTxt').textContent = fmtBRL(cartSubtotal());
  $('#linhaTaxa').style.display = tipo === 'entrega' ? '' : 'none';
  $('#taxaTxt').textContent = fmtBRL(taxaAtual());
  $('#totalTxt').textContent = fmtBRL(cartSubtotal() + taxaAtual());
  renderCartBar();
}
function aplicarTipo() {
  document.querySelectorAll('#segTipo .seg-btn').forEach(b => b.classList.toggle('ativa', b.dataset.tipo === tipo));
  $('#campoEndereco').style.display = tipo === 'entrega' ? '' : 'none';
  renderPedido();
}

/* ---------- cadastro salvo neste aparelho ---------- */
function carregarCliente() {
  try {
    const c = JSON.parse(ArkStorage.local.getItem(CLIENTE_KEY));
    if (c) { $('#pedNome').value = c.nome || ''; $('#pedEndereco').value = c.endereco || ''; $('#pedFone').value = c.whatsapp || ''; }
  } catch (e) { /* primeiro pedido */ }
}
function salvarCliente() {
  ArkStorage.local.setItem(CLIENTE_KEY, JSON.stringify({ nome: $('#pedNome').value.trim(), endereco: $('#pedEndereco').value.trim(), whatsapp: $('#pedFone').value.replace(/\D/g, '') }));
}

/* ---------- início ---------- */
aplicarBiz();
renderCardapio();
renderPedido();
aplicarTipo();
carregarCliente();

$('#buscaItem').addEventListener('input', renderCardapio);
$('#btnIrPedido').addEventListener('click', () => irPara('pedido'));
document.querySelectorAll('#segTipo .seg-btn').forEach(b => b.addEventListener('click', () => { tipo = b.dataset.tipo; aplicarTipo(); }));

$('#formPedido').addEventListener('submit', e => {
  e.preventDefault();
  const erro = $('#pubErro');
  const mostraErro = m => { erro.textContent = m; erro.hidden = false; };
  const ent = cartEntries();
  if (!ent.length) { mostraErro('Adicione itens do cardápio primeiro.'); irPara('cardapio'); return; }
  const r = LojaDB.fazerPedido({
    nome: $('#pedNome').value, endereco: $('#pedEndereco').value, whatsapp: $('#pedFone').value,
    pagamento: $('#pedPagamento').value, tipo: tipo, obs: $('#pedObs').value,
    itens: ent.map(x => ({ itemId: x.item.id, qtd: x.qtd, obs: x.obs }))
  });
  if (!r.ok) { mostraErro(r.erro); return; }
  erro.hidden = true;
  salvarCliente();
  cart = { itens: {}, obs: {} }; saveCart();
  const loja = LojaDB.pedidoPorId(r.id);
  const linhas = loja.itens.map(i => `${i.qtd}x ${esc(i.nome)}`).join('<br>');
  $('#sucessoTexto').innerHTML = `Pedido <strong>#${r.numero}</strong> · ${esc(adm.biz.nome)}<br>${linhas}<br><strong>Total: ${fmtBRL(loja.total)}</strong> · ${esc(loja.pagamento)}`;
  renderCardapio(); renderPedido();
  $('#fluxo').hidden = true;
  $('#sucesso').hidden = false;
  window.scrollTo({ top: 0 });
});
$('#btnOutroPedido').addEventListener('click', () => {
  $('#sucesso').hidden = true;
  $('#fluxo').hidden = false;
  irPara('cardapio');
});

/* Se a loja atualizar o catálogo em outra aba, esta página acompanha. */
window.addEventListener('storage', e => {
  if (e.key === ArkStorage.key(LojaDB.ADMIN_KEY)) { adm = LojaDB.getAdminDb(); aplicarBiz(); renderCardapio(); renderPedido(); }
});
if (window.matchMedia) {
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  if (mq.addEventListener) mq.addEventListener('change', () => { if ((adm.biz.tema || 'auto') === 'auto') aplicarBiz(); });
}
if ('serviceWorker' in navigator) { navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {}); }
