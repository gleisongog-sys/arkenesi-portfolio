'use strict';
/* ============================================================
   LojaDB — camada de dados COMPARTILHADA entre o painel do
   empresário (index.html) e o cardápio público
   (cardapio-publico.html) do Catálogo & Pedidos.

   As duas faces rodam na mesma origem e leem/escrevem o mesmo
   estado: o catálogo do painel e os pedidos/clientes que
   chegam pela face pública. Nesta demonstração o transporte
   é o localStorage do aparelho, o que permite testar o fluxo
   inteiro (cliente pede → loja recebe → prepara → entrega)
   num aparelho só.

   NA ENTREGA AO CLIENTE: esta camada é substituída pelo motor
   compartilhado na conta Google do cliente (Apps Script +
   Planilha), mantendo exatamente a mesma interface (getLoja,
   getAdminDb, fazerPedido, mudarStatus, pedidosNovos,
   linkMaps, linkWhatsAppCliente, linkCompartilharLocalizacao)
   — as telas não mudam, só o transporte dos dados.
   ============================================================ */
var LojaDB = (function () {
  var ADMIN_KEY = 'arkenesi_doces_v1';
  var LOJA_KEY = 'arkenesi_doces_loja_v1';
  var STATUS = ['novo', 'preparando', 'saiu', 'entregue', 'cancelado'];

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function soDigitos(s) { return String(s || '').replace(/\D/g, ''); }
  function fmtBRL(v) { return 'R$ ' + Number(v || 0).toFixed(2).replace('.', ','); }

  /* ---------- catálogo/negócio do painel (mesma chave do admin) ---------- */
  function seedAdminDb() {
    if (!ArkStorage.isDemo) {
      ArkStorage.assertFresh(ADMIN_KEY);
      const inicial = {biz:{nome:'Meu negócio',logo:'MN',logoImg: '', cor: '#db2777', whatsapp:'', taxa:0, tema: 'claro'},items:[],orders:[],cart:{}};
      saveAdminDb(inicial);
      return inicial;
    }
    var db = {
      biz: { nome: 'Doce Encanto', logo: 'DE', logoImg: '', cor: '#db2777', whatsapp: '5588999991000', taxa: 5, tema: 'claro' },
      items: [
        { id: uid(), nome: 'Bolo de Chocolate', categoria: 'Bolos', desc: 'Bolo de chocolate com cobertura de brigadeiro, serve 12 fatias (por encomenda).', preco: 85, disponivel: true },
        { id: uid(), nome: 'Bolo de Cenoura', categoria: 'Bolos', desc: 'Com cobertura de chocolate, serve 12 fatias (por encomenda).', preco: 70, disponivel: true },
        { id: uid(), nome: 'Bolo Red Velvet', categoria: 'Bolos', desc: 'Massa aveludada com cream cheese, serve 12 fatias (por encomenda).', preco: 110, disponivel: true },
        { id: uid(), nome: 'Bolo de Leite Ninho', categoria: 'Bolos', desc: 'Com morangos frescos, serve 12 fatias (por encomenda).', preco: 120, disponivel: true },
        { id: uid(), nome: 'Refrigerante Lata 350ml', categoria: 'Bebidas', desc: 'Coca-Cola, Guaraná ou laranja — gelado.', preco: 6, disponivel: true },
        { id: uid(), nome: 'Suco Natural 500ml', categoria: 'Bebidas', desc: 'Laranja, maracujá ou limão, feito na hora.', preco: 9, disponivel: true },
        { id: uid(), nome: 'Brigadeiro Gourmet', categoria: 'Doces', desc: 'Unidade de 25g, chocolate belga.', preco: 4.5, disponivel: true },
        { id: uid(), nome: 'Beijinho de Coco', categoria: 'Doces', desc: 'Unidade de 25g, coco fresco.', preco: 4, disponivel: true },
        { id: uid(), nome: 'Torta de Limão', categoria: 'Tortas', desc: 'Base crocante, creme de limão e merengue, serve 10 fatias (por encomenda).', preco: 95, disponivel: true },
        { id: uid(), nome: 'Torta de Morango', categoria: 'Tortas', desc: 'Chantininho com morangos frescos, serve 10 fatias (por encomenda).', preco: 105, disponivel: true },
        { id: uid(), nome: 'Cento de Brigadeiros', categoria: 'Doces', desc: '100 unidades de 15g nos sabores clássicos (por encomenda).', preco: 120, disponivel: true }
      ],
      orders: [],
      cart: {}
    };
    saveAdminDb(db);
    return db;
  }
  function getAdminDb() {
    var db = null;
    try { db = JSON.parse(ArkStorage.local.getItem(ADMIN_KEY)) || null; } catch (e) { db = null; }
    if (!db || !db.biz || !Array.isArray(db.items)) db = seedAdminDb();
    if (!db.cart) db.cart = {};
    if (!Array.isArray(db.orders)) db.orders = [];
    return db;
  }
  function saveAdminDb(db) { ArkStorage.local.setItem(ADMIN_KEY, JSON.stringify(db)); }

  /* ---------- estado da loja (pedidos públicos + clientes) ---------- */
  function novaLoja(adm) {
    var loja = { seq: 0, pedidos: [], clientes: [] };
    /* Pedido de demonstração: já nasce um pendente (status "novo")
       para o painel mostrar o fluxo completo de atendimento. */
    if (ArkStorage.isDemo && adm && adm.items && adm.items.length) {
      var cal = adm.items.find(function (i) { return i.nome === 'Bolo de Chocolate'; }) || adm.items[0];
      var refri = adm.items.find(function (i) { return i.nome.indexOf('Refrigerante') === 0; }) || adm.items[1] || adm.items[0];
      var cli = {
        id: uid(), nome: 'Rafael Costa', whatsapp: '5588999992002',
        endereco: 'Rua das Flores, 123, Centro, Sobral - CE', criadoEm: new Date().toISOString()
      };
      loja.clientes.push(cli);
      var itens = [
        { itemId: cal.id, nome: cal.nome, preco: cal.preco, qtd: 1, obs: 'Para aniversário, com vela, por favor.' },
        { itemId: refri.id, nome: refri.nome, preco: refri.preco, qtd: 2, obs: '' }
      ];
      var subtotal = itens.reduce(function (s, i) { return s + i.preco * i.qtd; }, 0);
      var taxa = Number((adm.biz && adm.biz.taxa) || 0);
      loja.seq = 1;
      loja.pedidos.push({
        id: uid(), numero: 1,
        data: new Date(Date.now() - 12 * 60000).toISOString(),
        clienteId: cli.id,
        cliente: { nome: cli.nome, endereco: cli.endereco, whatsapp: cli.whatsapp },
        itens: itens, subtotal: subtotal, taxa: taxa, total: subtotal + taxa,
        pagamento: 'Pix', tipo: 'entrega', obs: 'Tocar a campainha ao chegar.',
        status: 'novo', origem: 'publico'
      });
    }
    return loja;
  }
  function getLoja() {
    var loja = null;
    try { loja = JSON.parse(ArkStorage.local.getItem(LOJA_KEY)) || null; } catch (e) { loja = null; }
    if (!loja || !Array.isArray(loja.pedidos) || !Array.isArray(loja.clientes)) { ArkStorage.assertFresh(LOJA_KEY);
      loja = novaLoja(getAdminDb());
      saveLoja(loja);
    }
    return loja;
  }
  function saveLoja(loja) { ArkStorage.local.setItem(LOJA_KEY, JSON.stringify(loja)); }

  /* ---------- cliente (cadastro simples, reaproveitado nos pedidos) ---------- */
  function upsertCliente(dados) {
    var loja = getLoja();
    var fone = soDigitos(dados.whatsapp);
    var cli = loja.clientes.find(function (c) { return c.whatsapp === fone; });
    if (cli) {
      cli.nome = dados.nome; cli.endereco = dados.endereco;
    } else {
      cli = { id: uid(), nome: dados.nome, endereco: dados.endereco, whatsapp: fone, criadoEm: new Date().toISOString() };
      loja.clientes.push(cli);
    }
    saveLoja(loja);
    return cli;
  }
  function clientePorWhats(whats) {
    var fone = soDigitos(whats);
    return getLoja().clientes.find(function (c) { return c.whatsapp === fone; }) || null;
  }

  /* ---------- fluxo de pedido da face pública ---------- */
  function fazerPedido(dados) {
    var nome = String(dados.nome || '').trim();
    var fone = soDigitos(dados.whatsapp);
    var endereco = String(dados.endereco || '').trim();
    var tipo = dados.tipo === 'retirada' ? 'retirada' : 'entrega';
    if (nome.length < 2) return { ok: false, erro: 'Informe seu nome.' };
    if (fone.length < 10) return { ok: false, erro: 'Informe um WhatsApp válido com DDD.' };
    if (tipo === 'entrega' && endereco.length < 8) return { ok: false, erro: 'Informe o endereço completo para a entrega.' };
    var linhas = Array.isArray(dados.itens) ? dados.itens : [];
    if (!linhas.length) return { ok: false, erro: 'Seu pedido está vazio. Adicione itens do cardápio.' };
    var adm = getAdminDb();
    var itens = [];
    for (var k = 0; k < linhas.length; k++) {
      var l = linhas[k];
      var item = adm.items.find(function (i) { return i.id === l.itemId; });
      var qtd = Math.max(0, Math.floor(Number(l.qtd) || 0));
      if (!item || !item.disponivel || qtd < 1) {
        return { ok: false, erro: 'Um dos itens ficou indisponível. Revise o pedido, por favor.' };
      }
      itens.push({ itemId: item.id, nome: item.nome, preco: item.preco, qtd: qtd, obs: String(l.obs || '').trim() });
    }
    var subtotal = itens.reduce(function (s, i) { return s + i.preco * i.qtd; }, 0);
    var taxa = tipo === 'entrega' ? Number((adm.biz && adm.biz.taxa) || 0) : 0;
    var cli = upsertCliente({ nome: nome, endereco: endereco, whatsapp: fone });
    var loja = getLoja();
    loja.seq = (Number(loja.seq) || 0) + 1;
    var pedido = {
      id: uid(), numero: loja.seq,
      data: new Date().toISOString(),
      clienteId: cli.id,
      cliente: { nome: nome, endereco: endereco, whatsapp: fone },
      itens: itens, subtotal: subtotal, taxa: taxa, total: subtotal + taxa,
      pagamento: String(dados.pagamento || 'Pix'),
      tipo: tipo, obs: String(dados.obs || '').trim(),
      status: 'novo', origem: 'publico'
    };
    loja.pedidos.unshift(pedido);
    saveLoja(loja);
    return { ok: true, id: pedido.id, numero: pedido.numero };
  }

  /* ---------- painel: consulta e fluxo de status ---------- */
  function pedidos() { return getLoja().pedidos.slice(); }
  function pedidoPorId(id) { return getLoja().pedidos.find(function (p) { return p.id === id; }) || null; }
  function pedidosNovos() { return getLoja().pedidos.filter(function (p) { return p.status === 'novo'; }); }
  function mudarStatus(id, status) {
    if (STATUS.indexOf(status) === -1) return { ok: false, erro: 'Status inválido.' };
    var loja = getLoja();
    var p = loja.pedidos.find(function (x) { return x.id === id; });
    if (!p) return { ok: false, erro: 'Pedido não encontrado.' };
    p.status = status;
    saveLoja(loja);
    return { ok: true };
  }

  /* ---------- localização e mensagens (links, envio em 1 toque) ---------- */
  function linkMaps(pedido) {
    var end = (pedido && pedido.cliente && pedido.cliente.endereco) || '';
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(end);
  }
  function linkWhatsAppCliente(pedido, tipo) {
    var adm = getAdminDb();
    var biz = (adm.biz && adm.biz.nome) || 'nossa loja';
    var nome = (pedido.cliente && pedido.cliente.nome) || '';
    var primeiro = nome.split(' ')[0] || '';
    var msg = tipo === 'saiu'
      ? 'Olá, ' + primeiro + '! Seu pedido #' + pedido.numero + ' do ' + biz + ' saiu para entrega e já está a caminho. Total: ' + fmtBRL(pedido.total) + ' (' + pedido.pagamento + '). Qualquer dúvida, é só chamar por aqui.'
      : 'Olá, ' + primeiro + '! Seu pedido #' + pedido.numero + ' do ' + biz + ' foi entregue. Obrigado pela preferência e até a próxima!';
    return 'https://wa.me/' + soDigitos(pedido.cliente && pedido.cliente.whatsapp) + '?text=' + encodeURIComponent(msg);
  }
  function linkCompartilharLocalizacao(pedido) {
    var adm = getAdminDb();
    var biz = (adm.biz && adm.biz.nome) || 'nossa loja';
    var linhas = [
      '*Entrega — Pedido #' + pedido.numero + ' (' + biz + ')*',
      'Cliente: ' + ((pedido.cliente && pedido.cliente.nome) || ''),
      'Endereço: ' + ((pedido.cliente && pedido.cliente.endereco) || ''),
      'Maps: ' + linkMaps(pedido),
      'Total: ' + fmtBRL(pedido.total) + ' · Pagamento: ' + pedido.pagamento
    ];
    /* api.whatsapp.com/send sem número abre a escolha do contato (motoboy). */
    return 'https://api.whatsapp.com/send?text=' + encodeURIComponent(linhas.join('\n'));
  }

  function resetLoja() {
    if (!ArkStorage.isDemo) throw new Error("Restauração da demonstração indisponível na instalação comercial");
    ArkStorage.local.removeItem(LOJA_KEY);
    return getLoja();
  }

  return {
    ADMIN_KEY: ADMIN_KEY, LOJA_KEY: LOJA_KEY, STATUS: STATUS,
    getLoja: getLoja, saveLoja: saveLoja,
    getAdminDb: getAdminDb, saveAdminDb: saveAdminDb,
    upsertCliente: upsertCliente, clientePorWhats: clientePorWhats,
    fazerPedido: fazerPedido,
    pedidos: pedidos, pedidoPorId: pedidoPorId, pedidosNovos: pedidosNovos,
    mudarStatus: mudarStatus,
    linkMaps: linkMaps, linkWhatsAppCliente: linkWhatsAppCliente,
    linkCompartilharLocalizacao: linkCompartilharLocalizacao,
    resetLoja: resetLoja, fmtBRL: fmtBRL
  };
})();
