'use strict';
/* ============================================================
   LojaDB — camada de dados COMPARTILHADA entre o painel do
   empresário (index.html) e a agenda pública (agenda-publica.html).

   As duas faces rodam na mesma origem e leem/escrevem o mesmo
   estado: disponibilidade, solicitações de agendamento e o
   catálogo/agenda do painel. Nesta demonstração o transporte
   é o localStorage do aparelho, o que permite testar o fluxo
   inteiro (solicita → bloqueia → confirma/recusa) num aparelho só.

   NA ENTREGA AO CLIENTE: esta camada é substituída pelo motor
   compartilhado na conta Google do cliente (Apps Script +
   Planilha), mantendo exatamente a mesma interface (getLoja,
   getAdminDb, horariosLivres, solicitar, confirmar, recusar) —
   as telas não mudam, só o transporte dos dados.
   ============================================================ */
var LojaDB = (function () {
  var ADMIN_KEY = 'arkenesi_corretor_v1';
  var LOJA_KEY = 'arkenesi_corretor_loja_v1';

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function hojeISO() { var d = new Date(); return d.toISOString().slice(0, 10); }
  function somaDias(iso, n) { var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
  function paraMin(hhmm) { var p = String(hhmm || '00:00').split(':'); return (Number(p[0]) || 0) * 60 + (Number(p[1]) || 0); }
  function paraHora(min) { return String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0'); }
  function soDigitos(s) { return String(s || '').replace(/\D/g, ''); }

  /* ---------- estado da loja (disponibilidade + solicitações) ---------- */
  function disponibilidadePadrao() {
    return { dias: [1, 2, 3, 4, 5, 6], inicio: '08:00', fim: '18:00', intervalo: 30 };
  }
  function novaLoja(adminDb) {
    var loja = { disponibilidade: disponibilidadePadrao(), solicitacoes: [] };
    /* Solicitação de demonstração: já nasce uma pendente para o painel
       mostrar o fluxo de decisão. Usa os ids reais do catálogo semeado. */
    if (ArkStorage.isDemo && adminDb) {
      var svc = adminDb.services.find(function (s) { return s.nome === 'Visita acompanhada'; }) || adminDb.services[0];
      var pro = adminDb.pros.find(function (p) { return p.nome === 'Marina'; }) || adminDb.pros[0];
      if (svc && pro) {
        loja.solicitacoes.push({
          id: uid(), nome: 'Mariana Lopes', fone: '5588999992001',
          serviceId: svc.id, proId: pro.id,
          data: somaDias(hojeISO(), 1), hora: '15:00',
          status: 'pendente', criadaEm: new Date().toISOString()
        });
      }
    }
    return loja;
  }
  function getLoja() {
    var loja = null;
    try { loja = JSON.parse(ArkStorage.local.getItem(LOJA_KEY)) || null; } catch (e) { loja = null; }
    if (!loja || !loja.disponibilidade || !Array.isArray(loja.solicitacoes)) { ArkStorage.assertFresh(LOJA_KEY);
      loja = novaLoja(getAdminDb());
      saveLoja(loja);
    }
    return loja;
  }
  function saveLoja(loja) { ArkStorage.local.setItem(LOJA_KEY, JSON.stringify(loja)); }
  function setDisponibilidade(disp) {
    var loja = getLoja();
    loja.disponibilidade = {
      dias: (disp.dias || []).map(Number).filter(function (d) { return d >= 0 && d <= 6; }),
      inicio: disp.inicio || '08:00',
      fim: disp.fim || '18:00',
      intervalo: Math.max(5, Number(disp.intervalo) || 30)
    };
    saveLoja(loja);
    return loja.disponibilidade;
  }

  /* ---------- catálogo/agenda do painel (mesma chave do admin) ---------- */
  function seedAdminDb() {
    if (!ArkStorage.isDemo) {
      ArkStorage.assertFresh(ADMIN_KEY);
      const inicial = {biz:{nome:'Meu negócio',logo:'MN',cor: '#111827', tema: 'claro', logoImg: ''},services:[],pros:[],clients:[],appointments:[],caixa:[],fechamentos:[]};
      saveAdminDb(inicial);
      return inicial;
    }
    var h = hojeISO();
    var db = {
      biz: { nome: 'Prime Imóveis', logo: 'PI', cor: '#111827', tema: 'claro', logoImg: '' },
      services: [
        { id: uid(), nome: 'Avaliação e precificação', dur: 90, preco: 350 },
        { id: uid(), nome: 'Visita acompanhada', dur: 60, preco: 0 },
        { id: uid(), nome: 'Reunião de proposta', dur: 45, preco: 0 },
        { id: uid(), nome: 'Captação de imóvel', dur: 60, preco: 0 },
        { id: uid(), nome: 'Anúncio premium', dur: 30, preco: 150 }
      ],
      pros: [{ id: uid(), nome: 'Ricardo' }, { id: uid(), nome: 'Fernanda' }],
      clients: [
        { id: uid(), nome: 'Ana Paula Souza', fone: '5588999991001', niver: '', obs: 'Prefere horários da manhã.' },
        { id: uid(), nome: 'Juliana Mendes', fone: '5588999991002', niver: '', obs: 'Procura 2 quartos até R$ 450 mil.' },
        { id: uid(), nome: 'Fernanda Lima', fone: '5588999991003', niver: '', obs: '' },
        { id: uid(), nome: 'Patrícia Rocha', fone: '5588999991004', niver: '', obs: 'Investidor, compra à vista.' },
        { id: uid(), nome: 'Camila Duarte', fone: '5588999991005', niver: '', obs: '' },
        { id: uid(), nome: 'Beatriz Santos', fone: '5588999991006', niver: '', obs: 'Vende a casa no mesmo bairro.' }
      ],
      appointments: []
    };
    var s = db.services, p = db.pros, c = db.clients;
    db.appointments = [
      { id: uid(), clientId: c[0].id, serviceId: s[0].id, proId: p[0].id, data: h, hora: '09:00', status: 'confirmado' },
      { id: uid(), clientId: c[1].id, serviceId: s[1].id, proId: p[0].id, data: h, hora: '10:30', status: 'confirmado' },
      { id: uid(), clientId: c[2].id, serviceId: s[2].id, proId: p[1].id, data: h, hora: '14:00', status: 'pendente' },
      { id: uid(), clientId: c[3].id, serviceId: s[3].id, proId: p[1].id, data: somaDias(h, 1), hora: '09:30', status: 'confirmado' },
      { id: uid(), clientId: c[4].id, serviceId: s[4].id, proId: p[0].id, data: somaDias(h, 2), hora: '11:00', status: 'confirmado' },
      { id: uid(), clientId: c[5].id, serviceId: s[4].id, proId: p[0].id, data: somaDias(h, -32), hora: '10:00', status: 'concluido' }
    ];
    /* Caixa da demonstração: o atendimento concluído antigo já nasce
       recebido (entrada vinculada) + uma saída de material de hoje. */
    var agConc = db.appointments[db.appointments.length - 1];
    var svcConc = db.services.find(function (x) { return x.id === agConc.serviceId; });
    var cliConc = db.clients.find(function (x) { return x.id === agConc.clientId; });
    var lancConc = {
      id: uid(), tipo: 'entrada', valor: (svcConc && svcConc.preco) || 0, forma: 'pix',
      descricao: ((svcConc && svcConc.nome) || 'Serviço') + ' — ' + ((cliConc && cliConc.nome) || ''),
      data: agConc.data, hora: '11:30', agendamentoId: agConc.id, criadoEm: new Date().toISOString()
    };
    agConc.pagamento = { valor: lancConc.valor, forma: 'pix', lancId: lancConc.id, em: lancConc.criadoEm };
    db.caixa = [lancConc, {
      id: uid(), tipo: 'saida', valor: 45, forma: 'dinheiro',
      descricao: 'Deslocamento — visitas e vistorias', data: h, hora: '08:15',
      agendamentoId: null, criadoEm: new Date().toISOString()
    }];
    db.fechamentos = [];
    saveAdminDb(db);
    return db;
  }
  function getAdminDb() {
    var db = null;
    try { db = JSON.parse(ArkStorage.local.getItem(ADMIN_KEY)) || null; } catch (e) { db = null; }
    if (!db || !db.biz) db = seedAdminDb();
    return db;
  }
  function saveAdminDb(db) { ArkStorage.local.setItem(ADMIN_KEY, JSON.stringify(db)); }

  /* ---------- disponibilidade pública ---------- */
  function bloqueiosDoDia(adm, loja, dataISO, proId) {
    var bloq = [];
    adm.appointments.forEach(function (a) {
      if (a.proId !== proId || a.data !== dataISO || a.status === 'cancelado') return;
      var s = adm.services.find(function (x) { return x.id === a.serviceId; });
      var ini = paraMin(a.hora);
      bloq.push([ini, ini + ((s && s.dur) || 30)]);
    });
    loja.solicitacoes.forEach(function (r) {
      if (r.proId !== proId || r.data !== dataISO || r.status !== 'pendente') return;
      var s = adm.services.find(function (x) { return x.id === r.serviceId; });
      var ini = paraMin(r.hora);
      bloq.push([ini, ini + ((s && s.dur) || 30)]);
    });
    return bloq;
  }
  function horariosLivres(dataISO, serviceId, proId) {
    var adm = getAdminDb(); if (!adm) return [];
    var loja = getLoja();
    var svc = adm.services.find(function (s) { return s.id === serviceId; });
    var pro = adm.pros.find(function (p) { return p.id === proId; });
    if (!svc || !pro) return [];
    var disp = loja.disponibilidade;
    var dow = new Date(dataISO + 'T12:00:00').getDay();
    if (disp.dias.indexOf(dow) === -1) return [];
    var ini = paraMin(disp.inicio), fim = paraMin(disp.fim);
    var passo = Math.max(5, Number(disp.intervalo) || 30);
    var dur = Number(svc.dur) || 30;
    var bloq = bloqueiosDoDia(adm, loja, dataISO, proId);
    var agoraMin = -1;
    if (dataISO === hojeISO()) { var ag = new Date(); agoraMin = ag.getHours() * 60 + ag.getMinutes(); }
    var livres = [];
    for (var t = ini; t + dur <= fim; t += passo) {
      if (t <= agoraMin) continue;
      var colide = bloq.some(function (b) { return t < b[1] && b[0] < t + dur; });
      if (!colide) livres.push(paraHora(t));
    }
    return livres;
  }

  /* ---------- fluxo de solicitação ---------- */
  function solicitar(dados) {
    var nome = String(dados.nome || '').trim();
    var fone = soDigitos(dados.fone);
    if (nome.length < 2) return { ok: false, erro: 'Informe seu nome.' };
    if (fone.length < 10) return { ok: false, erro: 'Informe um WhatsApp válido com DDD.' };
    var livres = horariosLivres(dados.data, dados.serviceId, dados.proId);
    if (livres.indexOf(dados.hora) === -1) {
      return { ok: false, erro: 'Este horário acabou de ficar indisponível. Escolha outro, por favor.' };
    }
    var loja = getLoja();
    var req = {
      id: uid(), nome: nome, fone: fone,
      serviceId: dados.serviceId, proId: dados.proId,
      data: dados.data, hora: dados.hora,
      status: 'pendente', criadaEm: new Date().toISOString()
    };
    loja.solicitacoes.push(req);
    saveLoja(loja);
    return { ok: true, id: req.id };
  }
  function pendentes() {
    return getLoja().solicitacoes.filter(function (r) { return r.status === 'pendente'; });
  }
  function confirmar(id) {
    var loja = getLoja();
    var req = loja.solicitacoes.find(function (r) { return r.id === id; });
    if (!req) return { ok: false, erro: 'Solicitação não encontrada.' };
    if (req.status !== 'pendente') return { ok: false, erro: 'Esta solicitação já foi resolvida.' };
    var adm = getAdminDb();
    var svc = adm.services.find(function (s) { return s.id === req.serviceId; });
    var dur = (svc && svc.dur) || 30;
    var ini = paraMin(req.hora), fimT = ini + dur;
    var conflito = adm.appointments.some(function (a) {
      if (a.proId !== req.proId || a.data !== req.data || a.status === 'cancelado') return false;
      var s2 = adm.services.find(function (x) { return x.id === a.serviceId; });
      var ai = paraMin(a.hora);
      return ini < ai + ((s2 && s2.dur) || 30) && ai < fimT;
    });
    if (conflito) return { ok: false, erro: 'Este horário já foi ocupado na agenda. Recuse a solicitação ou fale com o cliente.' };
    var cli = adm.clients.find(function (c) { return c.fone && c.fone === req.fone; }) ||
              adm.clients.find(function (c) { return c.nome.toLowerCase() === req.nome.toLowerCase(); });
    if (!cli) {
      cli = { id: uid(), nome: req.nome, fone: req.fone, niver: '', obs: 'Veio pela agenda pública' };
      adm.clients.push(cli);
    }
    var ag = { id: uid(), clientId: cli.id, serviceId: req.serviceId, proId: req.proId, data: req.data, hora: req.hora, status: 'confirmado' };
    adm.appointments.push(ag);
    saveAdminDb(adm);
    req.status = 'confirmada';
    saveLoja(loja);
    return { ok: true, agendamentoId: ag.id, clienteId: cli.id };
  }
  function recusar(id) {
    var loja = getLoja();
    var req = loja.solicitacoes.find(function (r) { return r.id === id; });
    if (!req) return { ok: false, erro: 'Solicitação não encontrada.' };
    if (req.status !== 'pendente') return { ok: false, erro: 'Esta solicitação já foi resolvida.' };
    req.status = 'recusada';
    saveLoja(loja);
    return { ok: true };
  }

  /* ---------- mensagens de WhatsApp (link wa.me, envio em 1 toque) ---------- */
  function fmtDataBR(iso) {
    var d = new Date(iso + 'T12:00:00');
    return d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' });
  }
  function linkWhatsApp(req, tipo) {
    var adm = getAdminDb();
    var svc = adm.services.find(function (s) { return s.id === req.serviceId; }) || { nome: 'serviço' };
    var pro = adm.pros.find(function (p) { return p.id === req.proId; }) || { nome: '' };
    var biz = (adm.biz && adm.biz.nome) || 'nossa equipe';
    var quando = fmtDataBR(req.data) + ' às ' + req.hora;
    var msg = tipo === 'confirmacao'
      ? 'Olá, ' + req.nome + '! Seu horário no ' + biz + ' está confirmado: ' + svc.nome + ' com ' + pro.nome + ', ' + quando + '. Qualquer imprevisto, é só chamar por aqui. Até lá!'
      : 'Olá, ' + req.nome + '! Aqui é do ' + biz + '. Infelizmente o horário que você pediu (' + svc.nome + ', ' + quando + ') não está mais disponível. Quer que a gente encontre outro horário para você?';
    return 'https://wa.me/' + soDigitos(req.fone) + '?text=' + encodeURIComponent(msg);
  }

  function resetLoja() {
    if (!ArkStorage.isDemo) throw new Error("Restauração da demonstração indisponível na instalação comercial");
    ArkStorage.local.removeItem(LOJA_KEY);
    return getLoja();
  }

  return {
    ADMIN_KEY: ADMIN_KEY, LOJA_KEY: LOJA_KEY,
    getLoja: getLoja, saveLoja: saveLoja,
    getAdminDb: getAdminDb, saveAdminDb: saveAdminDb,
    getDisponibilidade: function () { return getLoja().disponibilidade; },
    setDisponibilidade: setDisponibilidade,
    horariosLivres: horariosLivres,
    solicitar: solicitar, pendentes: pendentes,
    confirmar: confirmar, recusar: recusar,
    linkWhatsApp: linkWhatsApp,
    resetLoja: resetLoja,
    hojeISO: hojeISO, somaDias: somaDias
  };
})();
