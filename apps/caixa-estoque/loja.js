'use strict';
/* ============================================================
   LojaDB — camada de dados e regras de negócio do Caixa &
   Estoque PRO (painel do empresário, index.html).

   Guarda TODO o estado da loja numa única chave do
   localStorage: produtos, vendas, caixa, fornecedores,
   clientes, compras, contas a pagar e contas a receber.
   As telas (app.js) só leem/escrevem por esta interface —
   é ela que garante as integrações da operação:

   · compra de mercadoria → entra no estoque e nasce uma
     conta a pagar do fornecedor;
   · venda a prazo (fiado) → baixa o estoque e nasce uma
     conta a receber do cliente (sem lançar no caixa);
   · baixa de conta (pagar/receber) → lança no fluxo de
     caixa na hora, sem duplicar o lançamento original.

   NA ENTREGA AO CLIENTE: esta camada pode ser substituída
   pelo motor compartilhado na conta Google do cliente
   (Apps Script + Planilha), mantendo a mesma interface —
   as telas não mudam, só o transporte dos dados.
   ============================================================ */
var LojaDB = (function () {
  var ADMIN_KEY = 'arkenesi_caixa_v1';

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function hojeISO() { var d = new Date(); return d.toISOString().slice(0, 10); }
  function somaDiasISO(iso, n) { var d = new Date((iso || hojeISO()) + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
  function diasEntre(a, b) { return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000); }
  function fmtData(iso) { if (!iso) return '—'; var d = new Date(iso + 'T12:00:00'); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }); }
  function fmtBRL(v) { return 'R$ ' + Number(v || 0).toFixed(2).replace('.', ','); }
  function soDigitos(s) { return String(s || '').replace(/\D/g, ''); }

  /* ---------------- seed da demonstração ---------------- */
  function seed() {
    if (!ArkStorage.isDemo) {
      return {biz:{nome:'Meu negócio',logo:'MN',logoImg: '', cor: '#059669', tema: 'claro'},products:[],sales:[],cash:[],suppliers:[],clients:[],purchases:[],payables:[],receivables:[]};
    }
    var hoje = hojeISO();
    var prod = function (nome, codigo, custo, preco, estoque, minimo, unidade, codigoBarras) {
      return { id: uid(), nome: nome, codigo: codigo, custo: custo, preco: preco, estoque: estoque, minimo: minimo, unidade: unidade, foto: '', codigoBarras: codigoBarras || '' };
    };
    /* Códigos EAN-13 da demonstração: gerados com prefixo 789 e
       dígito verificador calculado corretamente. São códigos de
       demonstração — não afirmamos que pertencem a produtos reais. */
    var products = [
      prod('Arroz branco 5kg', '001', 18.9, 24.9, 20, 5, 'pct', '7891001000013'),
      prod('Feijão carioca 1kg', '002', 6.5, 9.9, 18, 5, 'pct', '7891001000020'),
      prod('Açúcar cristal 1kg', '003', 3.8, 5.49, 25, 8, 'pct', '7891001000037'),
      prod('Café torrado 500g', '004', 12, 17.9, 12, 4, 'pct', '7891001000044'),
      prod('Óleo de soja 900ml', '005', 5.2, 7.99, 3, 6, 'un', '7891001000051'),
      prod('Leite integral 1L', '006', 4.1, 5.79, 30, 10, 'un', '7891001000068'),
      prod('Sabão em pó 800g', '007', 8.9, 13.9, 2, 5, 'un', '7891001000075'),
      prod('Refrigerante cola 2L', '008', 6.8, 10.9, 15, 4, 'un', '7891001000082')
    ];
    var porNome = function (n) { return products.find(function (p) { return p.nome === n; }); };

    var forn = { id: uid(), nome: 'Distribuidora Vale Alimentos', whatsapp: '5588999993000', obs: 'Entregas às terças e sextas' };
    var cli = { id: uid(), nome: 'José Almeida', whatsapp: '5588999994000', obs: 'Rua das Palmeiras, 45' };

    /* Compra de mercadoria de 5 dias atrás → gerou a conta a pagar (vencida ontem). */
    var compraId = uid(), contaPagarId = uid();
    var itensCompra = [
      { productId: porNome('Arroz branco 5kg').id, nome: 'Arroz branco 5kg', qtd: 10, custo: 18.9 },
      { productId: porNome('Feijão carioca 1kg').id, nome: 'Feijão carioca 1kg', qtd: 10, custo: 6.5 },
      { productId: porNome('Óleo de soja 900ml').id, nome: 'Óleo de soja 900ml', qtd: 12, custo: 5.2 }
    ];
    var totalCompra = itensCompra.reduce(function (s, i) { return s + i.qtd * i.custo; }, 0);
    var purchases = [{
      id: compraId, data: somaDiasISO(hoje, -5), supplierId: forn.id, supplierNome: forn.nome,
      itens: itensCompra, total: totalCompra, vencimento: somaDiasISO(hoje, -1), contaId: contaPagarId
    }];
    var payables = [{
      id: contaPagarId, data: somaDiasISO(hoje, -5), vencimento: somaDiasISO(hoje, -1),
      desc: 'Compra — ' + forn.nome, valor: totalCompra,
      supplierId: forn.id, supplierNome: forn.nome, compraId: compraId, status: 'aberta'
    }];

    /* Vendas de exemplo dos últimos dias (relatórios e caixa já nascem vivos). */
    var vendaFiadoId = uid();
    var sales = [
      { id: vendaFiadoId, data: somaDiasISO(hoje, -3), hora: '09:12', forma: 'prazo', total: 34.06, clienteId: cli.id, clienteNome: cli.nome,
        itens: [
          { productId: porNome('Leite integral 1L').id, nome: 'Leite integral 1L', qtd: 4, preco: 5.79 },
          { productId: porNome('Refrigerante cola 2L').id, nome: 'Refrigerante cola 2L', qtd: 1, preco: 10.9 }
        ] },
      { id: uid(), data: somaDiasISO(hoje, -2), hora: '16:40', forma: 'dinheiro', total: 25.48,
        itens: [
          { productId: porNome('Leite integral 1L').id, nome: 'Leite integral 1L', qtd: 2, preco: 5.79 },
          { productId: porNome('Sabão em pó 800g').id, nome: 'Sabão em pó 800g', qtd: 1, preco: 13.9 }
        ] },
      { id: uid(), data: somaDiasISO(hoje, -1), hora: '10:05', forma: 'pix', total: 42.8,
        itens: [
          { productId: porNome('Arroz branco 5kg').id, nome: 'Arroz branco 5kg', qtd: 1, preco: 24.9 },
          { productId: porNome('Café torrado 500g').id, nome: 'Café torrado 500g', qtd: 1, preco: 17.9 }
        ] }
    ];
    var cash = [
      { id: uid(), data: somaDiasISO(hoje, -2), tipo: 'entrada', desc: 'Venda (Dinheiro)', valor: 25.48, forma: 'dinheiro', vendaId: sales[1].id, auto: true },
      { id: uid(), data: somaDiasISO(hoje, -1), tipo: 'entrada', desc: 'Venda (Pix)', valor: 42.8, forma: 'pix', vendaId: sales[2].id, auto: true },
      { id: uid(), data: somaDiasISO(hoje, -1), tipo: 'saida', desc: 'Energia elétrica da loja', valor: 180 }
    ];
    /* Fiado do José Almeida: venda de 3 dias atrás, venceu ontem — pendente. */
    var receivables = [{
      id: uid(), data: somaDiasISO(hoje, -3), vencimento: somaDiasISO(hoje, -1),
      desc: 'Fiado — ' + cli.nome, valor: 34.06,
      clientId: cli.id, clientNome: cli.nome, vendaId: vendaFiadoId, status: 'aberta'
    }];

    return {
      biz: { nome: 'Mercadinho Boa Praça', logo: 'MB', logoImg: '', cor: '#059669', tema: 'claro' },
      products: products, sales: sales, cash: cash,
      suppliers: [forn], clients: [cli],
      purchases: purchases, payables: payables, receivables: receivables
    };
  }

  /* ---------------- acesso e normalização ---------------- */
  function normalizar(db) {
    if (!db || typeof db !== 'object') return null;
    if (!db.biz || !Array.isArray(db.products) || !Array.isArray(db.sales) || !Array.isArray(db.cash)) return null;
    ['suppliers', 'clients', 'purchases', 'payables', 'receivables'].forEach(function (k) {
      if (!Array.isArray(db[k])) db[k] = [];
    });
    if (db.biz.logoImg === undefined) db.biz.logoImg = '';
    db.products.forEach(function (p) {
      if (p.foto === undefined) p.foto = '';
      if (p.codigoBarras === undefined) p.codigoBarras = '';
    });
    return db;
  }
  function getAdminDb() {
    var db = null;
    try { db = JSON.parse(ArkStorage.local.getItem(ADMIN_KEY)) || null; } catch (e) { db = null; }
    db = normalizar(db);
    if (!db) { ArkStorage.assertFresh(ADMIN_KEY); db = seed(); saveAdminDb(db); }
    return db;
  }
  function saveAdminDb(db) { ArkStorage.local.setItem(ADMIN_KEY, JSON.stringify(db)); }

  /* ---------------- restaurar demonstração ----------------
     O reset do painel usa ESTE caminho — e só ele: grava a
     semente canônica COMPLETA (a mesma da primeira instalação:
     produtos, vendas, caixa, fornecedores, clientes, compras,
     contas a pagar e a receber) por cima de qualquer estado
     atual. Não depende de apagar a chave nem da normalização
     de um estado antigo/parcial — a restauração é uma escrita
     explícita da demonstração inteira. */
  function restaurarDemonstracao() {
    if (!ArkStorage.isDemo) throw new Error("Restauração da demonstração indisponível na instalação comercial");
    var db = seed();
    saveAdminDb(db);
    return db;
  }

  var produtoDe = function (db, id) { return db.products.find(function (p) { return p.id === id; }) || null; };

  /* ---------------- código de barras ----------------
     O produto guarda o código no campo opcional `codigoBarras`
     (o que a câmera ler: EAN-13, UPC, EAN-8...). A busca compara
     só os dígitos, para o código digitado à mão casar com o
     código escaneado mesmo se vier com espaços ou traços. */
  function produtoPorCodigoBarras(codigo) {
    var alvo = soDigitos(codigo);
    if (!alvo) return null;
    var db = getAdminDb();
    return db.products.find(function (p) { return p.codigoBarras && soDigitos(p.codigoBarras) === alvo; }) || null;
  }
  var fornecedorDe = function (db, id) { return db.suppliers.find(function (f) { return f.id === id; }) || null; };
  var clienteDe = function (db, id) { return db.clients.find(function (c) { return c.id === id; }) || null; };

  /* ---------------- fornecedores ---------------- */
  function salvarFornecedor(dados, id) {
    var nome = String(dados.nome || '').trim();
    if (nome.length < 2) return { ok: false, erro: 'Informe o nome do fornecedor.' };
    var db = getAdminDb();
    var f = id ? fornecedorDe(db, id) : null;
    if (f) { f.nome = nome; f.whatsapp = soDigitos(dados.whatsapp); f.obs = String(dados.obs || '').trim(); }
    else { f = { id: uid(), nome: nome, whatsapp: soDigitos(dados.whatsapp), obs: String(dados.obs || '').trim() }; db.suppliers.push(f); }
    saveAdminDb(db);
    return { ok: true, fornecedor: f };
  }
  function excluirFornecedor(id) {
    var db = getAdminDb();
    db.suppliers = db.suppliers.filter(function (f) { return f.id !== id; });
    saveAdminDb(db);
    return { ok: true };
  }

  /* ---------------- clientes (fiado) ---------------- */
  function upsertCliente(dados) {
    var db = getAdminDb();
    var fone = soDigitos(dados.whatsapp);
    var nome = String(dados.nome || '').trim();
    var cli = (fone && db.clients.find(function (c) { return c.whatsapp === fone; })) ||
              db.clients.find(function (c) { return c.nome.toLowerCase() === nome.toLowerCase(); }) || null;
    if (cli) { cli.nome = nome || cli.nome; if (fone) cli.whatsapp = fone; }
    else { cli = { id: uid(), nome: nome, whatsapp: fone, obs: '' }; db.clients.push(cli); }
    saveAdminDb(db);
    return cli;
  }

  /* ---------------- compras → estoque + conta a pagar ---------------- */
  function registrarCompra(dados) {
    var db = getAdminDb();
    var forn = fornecedorDe(db, dados.supplierId);
    if (!forn) return { ok: false, erro: 'Escolha o fornecedor da compra.' };
    var linhas = Array.isArray(dados.itens) ? dados.itens : [];
    if (!linhas.length) return { ok: false, erro: 'Adicione pelo menos um item à compra.' };
    var itens = [];
    for (var k = 0; k < linhas.length; k++) {
      var l = linhas[k];
      var p = produtoDe(db, l.productId);
      var qtd = Math.floor(Number(l.qtd) || 0);
      var custo = Number(l.custo);
      if (!p) return { ok: false, erro: 'Um dos itens não é um produto cadastrado.' };
      if (qtd < 1) return { ok: false, erro: 'Quantidade inválida para ' + p.nome + '.' };
      if (!(custo >= 0)) return { ok: false, erro: 'Custo inválido para ' + p.nome + '.' };
      itens.push({ productId: p.id, nome: p.nome, qtd: qtd, custo: custo });
    }
    var total = itens.reduce(function (s, i) { return s + i.qtd * i.custo; }, 0);
    if (total <= 0) return { ok: false, erro: 'O total da compra precisa ser maior que zero.' };
    var data = dados.data || hojeISO();
    var venc = dados.vencimento || somaDiasISO(data, 30);
    itens.forEach(function (i) {
      var p = produtoDe(db, i.productId);
      p.estoque = Number(p.estoque) + i.qtd;
      p.custo = i.custo; /* último custo passa a valer no cadastro */
    });
    var contaId = uid();
    var compra = { id: uid(), data: data, supplierId: forn.id, supplierNome: forn.nome, itens: itens, total: total, vencimento: venc, contaId: contaId };
    var conta = { id: contaId, data: data, vencimento: venc, desc: 'Compra — ' + forn.nome, valor: total, supplierId: forn.id, supplierNome: forn.nome, compraId: compra.id, status: 'aberta' };
    db.purchases.push(compra);
    db.payables.push(conta);
    saveAdminDb(db);
    return { ok: true, compra: compra, conta: conta };
  }

  /* ---------------- venda a prazo (fiado) → conta a receber ---------------- */
  function registrarVendaPrazo(dados) {
    var nome = String(dados.clienteNome || '').trim();
    if (nome.length < 2) return { ok: false, erro: 'Informe o nome do cliente do fiado.' };
    var linhas = Array.isArray(dados.itens) ? dados.itens : [];
    if (!linhas.length) return { ok: false, erro: 'A venda está vazia.' };
    var db = getAdminDb();
    var itens = [];
    for (var k = 0; k < linhas.length; k++) {
      var l = linhas[k];
      var p = produtoDe(db, l.productId);
      var qtd = Math.floor(Number(l.qtd) || 0);
      if (!p || qtd < 1) return { ok: false, erro: 'Item inválido na venda.' };
      if (qtd > Number(p.estoque)) return { ok: false, erro: 'Estoque insuficiente de ' + p.nome + '.' };
      itens.push({ productId: p.id, nome: p.nome, qtd: qtd, preco: Number(p.preco) });
    }
    var cli = upsertCliente({ nome: nome, whatsapp: dados.clienteWhats || '' });
    db = getAdminDb();
    var total = itens.reduce(function (s, i) { return s + i.preco * i.qtd; }, 0);
    var hoje = hojeISO();
    var venda = {
      id: uid(), data: hoje, hora: new Date().toTimeString().slice(0, 5), forma: 'prazo', total: total,
      clienteId: cli.id, clienteNome: cli.nome, itens: itens
    };
    itens.forEach(function (i) { var p = produtoDe(db, i.productId); p.estoque = Number(p.estoque) - i.qtd; });
    db.sales.push(venda);
    var conta = {
      id: uid(), data: hoje, vencimento: dados.vencimento || somaDiasISO(hoje, 7),
      desc: 'Fiado — ' + cli.nome, valor: total,
      clientId: cli.id, clientNome: cli.nome, vendaId: venda.id, status: 'aberta'
    };
    db.receivables.push(conta);
    saveAdminDb(db);
    return { ok: true, venda: venda, conta: conta };
  }

  /* ---------------- baixas → fluxo de caixa ---------------- */
  function pagarConta(id, forma, data) {
    var db = getAdminDb();
    var c = db.payables.find(function (x) { return x.id === id; });
    if (!c) return { ok: false, erro: 'Conta não encontrada.' };
    if (c.status !== 'aberta') return { ok: false, erro: 'Esta conta já foi paga.' };
    forma = ['dinheiro', 'pix', 'cartao'].indexOf(forma) >= 0 ? forma : 'dinheiro';
    data = data || hojeISO();
    c.status = 'paga'; c.pagoEm = data; c.forma = forma;
    db.cash.push({ id: uid(), data: data, tipo: 'saida', desc: 'Pagamento — ' + c.desc, valor: Number(c.valor), forma: forma, contaId: c.id, auto: true });
    saveAdminDb(db);
    return { ok: true, conta: c };
  }
  function receberConta(id, forma, data) {
    var db = getAdminDb();
    var c = db.receivables.find(function (x) { return x.id === id; });
    if (!c) return { ok: false, erro: 'Conta não encontrada.' };
    if (c.status !== 'aberta') return { ok: false, erro: 'Esta conta já foi recebida.' };
    forma = ['dinheiro', 'pix', 'cartao'].indexOf(forma) >= 0 ? forma : 'dinheiro';
    data = data || hojeISO();
    c.status = 'recebida'; c.recebidoEm = data; c.forma = forma;
    db.cash.push({ id: uid(), data: data, tipo: 'entrada', desc: 'Recebimento — ' + c.desc, valor: Number(c.valor), forma: forma, contaId: c.id, auto: true });
    saveAdminDb(db);
    return { ok: true, conta: c };
  }

  /* ---------------- vencidas e pendências (selo) ---------------- */
  function vencidas() {
    var db = getAdminDb();
    var hoje = hojeISO();
    return {
      pagar: db.payables.filter(function (c) { return c.status === 'aberta' && c.vencimento < hoje; }),
      receber: db.receivables.filter(function (c) { return c.status === 'aberta' && c.vencimento < hoje; })
    };
  }
  function pendentesVencidas() { var v = vencidas(); return v.pagar.length + v.receber.length; }

  /* ---------------- relatórios ---------------- */
  function periodo(tipo, ancora) {
    var a = ancora || hojeISO();
    var d = new Date(a + 'T12:00:00');
    if (tipo === 'dia') return { inicio: a, fim: a };
    if (tipo === 'semana') {
      var dow = (d.getDay() + 6) % 7;
      var seg = new Date(d); seg.setDate(d.getDate() - dow);
      var dom = new Date(seg); dom.setDate(seg.getDate() + 6);
      return { inicio: seg.toISOString().slice(0, 10), fim: dom.toISOString().slice(0, 10) };
    }
    var pri = new Date(d.getFullYear(), d.getMonth(), 1);
    var ult = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    return { inicio: pri.toISOString().slice(0, 10), fim: ult.toISOString().slice(0, 10) };
  }
  var noPeriodo = function (data, ini, fim) { return data >= ini && data <= fim; };

  function relVendas(ini, fim) {
    var db = getAdminDb();
    var vs = db.sales.filter(function (v) { return noPeriodo(v.data, ini, fim); });
    var porForma = { dinheiro: 0, pix: 0, cartao: 0, prazo: 0 };
    var total = 0;
    vs.forEach(function (v) { total += Number(v.total); porForma[v.forma] = (porForma[v.forma] || 0) + Number(v.total); });
    return { total: total, qtd: vs.length, ticket: vs.length ? total / vs.length : 0, porForma: porForma };
  }
  function relMaisVendidos(ini, fim) {
    var db = getAdminDb();
    var mapa = {};
    db.sales.filter(function (v) { return noPeriodo(v.data, ini, fim); }).forEach(function (v) {
      (v.itens || []).forEach(function (i) {
        if (!mapa[i.nome]) mapa[i.nome] = { nome: i.nome, qtd: 0, valor: 0 };
        mapa[i.nome].qtd += Number(i.qtd);
        mapa[i.nome].valor += Number(i.preco) * Number(i.qtd);
      });
    });
    return Object.keys(mapa).map(function (k) { return mapa[k]; })
      .sort(function (a, b) { return b.qtd - a.qtd || b.valor - a.valor; });
  }
  function relEstoqueValorizado() {
    var db = getAdminDb();
    var custo = 0, venda = 0;
    db.products.forEach(function (p) {
      custo += Number(p.estoque) * Number(p.custo);
      venda += Number(p.estoque) * Number(p.preco);
    });
    return { custo: custo, venda: venda, margem: venda - custo };
  }
  function relResultado(ini, fim) {
    var db = getAdminDb();
    var vendas = relVendas(ini, fim).total;
    var compras = db.purchases.filter(function (c) { return noPeriodo(c.data, ini, fim); })
      .reduce(function (s, c) { return s + Number(c.total); }, 0);
    /* Despesas = saídas de caixa lançadas à mão. Pagamento de conta de
       compra NÃO entra aqui de novo: a compra já foi subtraída acima. */
    var despesas = db.cash.filter(function (c) {
      return c.tipo === 'saida' && !c.contaId && noPeriodo(c.data, ini, fim);
    }).reduce(function (s, c) { return s + Number(c.valor); }, 0);
    return { vendas: vendas, compras: compras, despesas: despesas, resultado: vendas - compras - despesas };
  }
  function relFluxo(ini, fim) {
    var db = getAdminDb();
    var lancs = db.cash.filter(function (c) { return noPeriodo(c.data, ini, fim); })
      .slice().sort(function (a, b) { return a.data < b.data ? 1 : a.data > b.data ? -1 : 0; });
    var entradas = 0, saidas = 0, porFormaE = {}, porFormaS = {};
    lancs.forEach(function (c) {
      var f = c.forma || 'outros';
      if (c.tipo === 'entrada') { entradas += Number(c.valor); porFormaE[f] = (porFormaE[f] || 0) + Number(c.valor); }
      else { saidas += Number(c.valor); porFormaS[f] = (porFormaS[f] || 0) + Number(c.valor); }
    });
    return { lancamentos: lancs, entradas: entradas, saidas: saidas, saldo: entradas - saidas, porFormaEntradas: porFormaE, porFormaSaidas: porFormaS };
  }

  /* ---------------- cobrança pelo WhatsApp ---------------- */
  function linkWhatsAppCobranca(conta) {
    var db = getAdminDb();
    var cli = conta && conta.clientId ? clienteDe(db, conta.clientId) : null;
    var fone = soDigitos(cli ? cli.whatsapp : '');
    if (!fone) return null;
    var primeiro = (conta.clientNome || '').split(' ')[0] || '';
    var msg = 'Olá, ' + primeiro + '! Aqui é do ' + db.biz.nome + '. ' +
      'Passando para lembrar da sua conta de ' + fmtBRL(conta.valor) +
      ' (compra a prazo de ' + fmtData(conta.data) + '), que venceu em ' + fmtData(conta.vencimento) + '. ' +
      'Você pode passar na loja ou chamar por aqui para combinarmos o pagamento. Obrigado!';
    return 'https://wa.me/' + fone + '?text=' + encodeURIComponent(msg);
  }

  return {
    ADMIN_KEY: ADMIN_KEY,
    getAdminDb: getAdminDb, saveAdminDb: saveAdminDb, normalizar: normalizar,
    restaurarDemonstracao: restaurarDemonstracao,
    salvarFornecedor: salvarFornecedor, excluirFornecedor: excluirFornecedor,
    upsertCliente: upsertCliente,
    produtoPorCodigoBarras: produtoPorCodigoBarras,
    registrarCompra: registrarCompra, registrarVendaPrazo: registrarVendaPrazo,
    pagarConta: pagarConta, receberConta: receberConta,
    vencidas: vencidas, pendentesVencidas: pendentesVencidas,
    periodo: periodo, relVendas: relVendas, relMaisVendidos: relMaisVendidos,
    relEstoqueValorizado: relEstoqueValorizado, relResultado: relResultado, relFluxo: relFluxo,
    linkWhatsAppCobranca: linkWhatsAppCobranca,
    hojeISO: hojeISO, somaDiasISO: somaDiasISO, diasEntre: diasEntre,
    fmtData: fmtData, fmtBRL: fmtBRL, soDigitos: soDigitos
  };
})();
