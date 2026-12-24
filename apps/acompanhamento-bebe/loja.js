'use strict';
/* ============================================================
   LojaDB — camada de dados COMPARTILHADA entre o painel do
   profissional (index.html) e a página da família (bebe.html).
   As duas faces rodam na mesma origem e leem o MESMO estado:
   bebês, consultas de puericultura, marcos (vacinas e
   desenvolvimento, por janelas em meses), fotos e a logomarca
   do negócio. Nesta demonstração o transporte é o localStorage
   do aparelho.

   NA ENTREGA AO CLIENTE: esta camada é substituída pelo motor
   compartilhado na conta Google do cliente (Apps Script +
   Planilha), mantendo a mesma interface (getDb,
   autenticarBebe, idade, alertas, montarRelatorio) — as telas
   não mudam, só o transporte dos dados.
   ============================================================ */
var LojaDB = (function () {
  var KEY = 'arkenesi_bebe_v1';

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function hojeISO() { var d = new Date(); return d.toISOString().slice(0, 10); }
  function somaDias(iso, n) { var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
  function diffDias(deISO, ateISO) { return Math.round((new Date(ateISO + 'T12:00:00') - new Date(deISO + 'T12:00:00')) / 86400000); }
  function soDigitos(s) { return String(s || '').replace(/\D/g, ''); }
  function esc(s) { return String(s ?? '').replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmtNum(v) { var n = Number(v); if (!isFinite(n)) return '—'; return (Math.round(n * 100) / 100).toString().replace('.', ','); }
  function fmtData(iso) { if (!iso) return '—'; var d = new Date(iso + 'T12:00:00'); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }); }
  function fmtDataCurta(iso) { if (!iso) return '—'; var d = new Date(iso + 'T12:00:00'); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }); }
  function semAcento(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase(); }

  /* ---------- marcos do primeiro ano (janelas em MESES de vida) ---------- */
  var MARCOS_MODELO = [
    { tipo: 'vacina', titulo: 'BCG e Hepatite B (ao nascer)', de: 0, ate: 1 },
    { tipo: 'desenvolvimento', titulo: 'Sorri e acompanha com o olhar', de: 1, ate: 3 },
    { tipo: 'vacina', titulo: 'Pentavalente, VIP, Rotavírus e Pneumo 10 (2 meses)', de: 2, ate: 3 },
    { tipo: 'desenvolvimento', titulo: 'Sustenta a cabeça', de: 2, ate: 4 },
    { tipo: 'vacina', titulo: 'Meningocócica C (3 meses)', de: 3, ate: 4 },
    { tipo: 'vacina', titulo: 'Pentavalente, VIP, Rotavírus e Pneumo 10 (4 meses)', de: 4, ate: 5 },
    { tipo: 'desenvolvimento', titulo: 'Rola sozinho', de: 4, ate: 6 },
    { tipo: 'vacina', titulo: 'Meningocócica C (5 meses)', de: 5, ate: 6 },
    { tipo: 'desenvolvimento', titulo: 'Senta com apoio', de: 5, ate: 7 },
    { tipo: 'vacina', titulo: 'Pentavalente, VIP e Hepatite B (6 meses)', de: 6, ate: 7 },
    { tipo: 'desenvolvimento', titulo: 'Primeiros dentinhos', de: 6, ate: 10 },
    { tipo: 'desenvolvimento', titulo: 'Engatinha', de: 7, ate: 10 },
    { tipo: 'vacina', titulo: 'Febre amarela (9 meses)', de: 9, ate: 10 },
    { tipo: 'desenvolvimento', titulo: 'Primeiras palavrinhas', de: 9, ate: 12 },
    { tipo: 'desenvolvimento', titulo: 'Primeiros passos', de: 10, ate: 13 },
    { tipo: 'vacina', titulo: 'Tríplice viral (12 meses)', de: 12, ate: 13 }
  ];
  function criarMarcos(bebeId) {
    return MARCOS_MODELO.map(function (m) {
      return { id: uid() + Math.random().toString(36).slice(2, 5), bebeId: bebeId, tipo: m.tipo, titulo: m.titulo, de: m.de, ate: m.ate, feito: false, dataFeito: '' };
    });
  }

  /* ---------- idade do bebê ---------- */
  function idade(b, dataISO) {
    if (!b || !b.nascimento) return null;
    var total = diffDias(b.nascimento, dataISO || hojeISO());
    if (total < 0) return { meses: 0, dias: 0, total: total, mesesFloat: 0 };
    var mesesFloat = total / 30.4375;
    var meses = Math.floor(mesesFloat);
    return { meses: meses, dias: Math.round(total - meses * 30.4375), total: total, mesesFloat: mesesFloat };
  }
  function textoIdade(i) {
    if (!i) return '—';
    if (i.total < 0) return 'ainda não nasceu';
    if (i.meses === 0) return i.total + ' dia' + (i.total === 1 ? '' : 's') + ' de vida';
    return i.meses + (i.meses === 1 ? ' mês' : ' meses') + (i.dias ? ' e ' + i.dias + ' dia' + (i.dias === 1 ? '' : 's') : '');
  }
  function umAno(b) { return b && b.nascimento ? somaDias(b.nascimento, 365) : ''; }

  /* ---------- demonstração (Clínica Crescer) ---------- */
  function seedDemo() {
    if (!ArkStorage.isDemo) {
      return {biz:{nome:'Meu negócio',logo:'MN',logoImg: '', cor: '#2a9d8f', tema: 'claro'},bebes:[],consultas:[],marcos:[],config:{diasAlerta:35}};
    }
    var h = hojeISO();
    var b1 = { id: uid(), nome: 'Alice Prado', foto: '', fone: '5588999995001', codigo: '1234', nascimento: somaDias(h, -68), responsavel: 'Marina Prado (mãe)', tipoSanguineo: 'O+', convenio: 'Particular', pediatra: 'Dra. Luísa Prado', orientacoes: 'Vitamina D todos os dias, pela manhã.\nEstimular o tempo de bruços algumas vezes ao dia.', obs: 'Nasceu de parto normal, 3,4 kg.' };
    var b2 = { id: uid(), nome: 'Theo Martins', foto: '', fone: '5588999995002', codigo: '2345', nascimento: somaDias(h, -172), responsavel: 'Carlos Martins (pai)', tipoSanguineo: 'A+', convenio: 'Unimed', pediatra: 'Dra. Luísa Prado', orientacoes: 'Introdução alimentar começando pelas frutas amassadas.\nOferecer água nos intervalos.', obs: 'Começou a introdução alimentar.' };
    var b3 = { id: uid(), nome: 'Helena Souza', foto: '', fone: '5588999995003', codigo: '3456', nascimento: somaDias(h, -342), responsavel: 'Paula Souza (mãe)', tipoSanguineo: 'B+', convenio: 'Particular', pediatra: 'Dr. André Sales', orientacoes: 'Preparar a consulta de 12 meses.\nTrazer a caderneta de vacinação.', obs: 'Já dá passinhos com apoio.' };
    var consultas = [
      { id: uid(), bebeId: b1.id, data: somaDias(h, -60), peso: 4.1, altura: 55, perimetro: 37, obs: 'Primeira consulta.' },
      { id: uid(), bebeId: b1.id, data: somaDias(h, -30), peso: 5.0, altura: 58, perimetro: 39, obs: '' },
      { id: uid(), bebeId: b1.id, data: somaDias(h, -4), peso: 5.8, altura: 60.5, perimetro: 40.5, obs: 'Ganhando peso muito bem.' },
      { id: uid(), bebeId: b2.id, data: somaDias(h, -80), peso: 6.9, altura: 65, perimetro: 42, obs: '' },
      { id: uid(), bebeId: b2.id, data: somaDias(h, -38), peso: 7.6, altura: 67.5, perimetro: 43.5, obs: '' },
      { id: uid(), bebeId: b3.id, data: somaDias(h, -40), peso: 9.4, altura: 74, perimetro: 46, obs: '' },
      { id: uid(), bebeId: b3.id, data: somaDias(h, -9), peso: 9.8, altura: 75.5, perimetro: 46.5, obs: '' }
    ];
    var marcos = [];
    [b1, b2, b3].forEach(function (b) { marcos = marcos.concat(criarMarcos(b.id)); });
    function marcar(b, titulo, feito, diasAtras) {
      marcos.forEach(function (m) { if (m.bebeId === b.id && m.titulo === titulo) { m.feito = !!feito; m.dataFeito = feito ? somaDias(h, -(diasAtras || 0)) : ''; } });
    }
    marcar(b1, 'BCG e Hepatite B (ao nascer)', true, 66);
    marcar(b1, 'Sorri e acompanha com o olhar', true, 20);
    marcar(b1, 'Sustenta a cabeça', true, 6);
    marcar(b2, 'BCG e Hepatite B (ao nascer)', true, 170);
    marcar(b2, 'Sorri e acompanha com o olhar', true, 130);
    marcar(b2, 'Pentavalente, VIP, Rotavírus e Pneumo 10 (2 meses)', true, 110);
    marcar(b2, 'Sustenta a cabeça', true, 100);
    marcar(b2, 'Meningocócica C (3 meses)', true, 80);
    marcar(b2, 'Pentavalente, VIP, Rotavírus e Pneumo 10 (4 meses)', true, 50);
    marcar(b2, 'Rola sozinho', true, 25);
    marcar(b3, 'BCG e Hepatite B (ao nascer)', true, 340);
    marcar(b3, 'Sorri e acompanha com o olhar', true, 300);
    marcar(b3, 'Pentavalente, VIP, Rotavírus e Pneumo 10 (2 meses)', true, 280);
    marcar(b3, 'Sustenta a cabeça', true, 260);
    marcar(b3, 'Meningocócica C (3 meses)', true, 250);
    marcar(b3, 'Pentavalente, VIP, Rotavírus e Pneumo 10 (4 meses)', true, 220);
    marcar(b3, 'Rola sozinho', true, 200);
    marcar(b3, 'Meningocócica C (5 meses)', true, 190);
    marcar(b3, 'Senta com apoio', true, 170);
    marcar(b3, 'Pentavalente, VIP e Hepatite B (6 meses)', true, 160);
    marcar(b3, 'Primeiros dentinhos', true, 120);
    marcar(b3, 'Engatinha', true, 90);
    marcar(b3, 'Febre amarela (9 meses)', true, 60);
    marcar(b3, 'Primeiras palavrinhas', true, 30);
    return {
      biz: { nome: 'Clínica Crescer', logo: 'CC', logoImg: '', cor: '#2a9d8f', tema: 'claro' },
      bebes: [b1, b2, b3],
      consultas: consultas,
      marcos: marcos,
      config: { diasAlerta: 35 }
    };
  }

  /* ---------- estado ---------- */
  function normalizar(db) {
    if (!db || typeof db !== 'object') return db;
    if (!db.biz) db.biz = { nome: 'Meu negócio', logo: '', logoImg: '', cor: '#2a9d8f', tema: 'claro' };
    if (typeof db.biz.logoImg !== 'string') db.biz.logoImg = '';
    if (!Array.isArray(db.bebes)) db.bebes = [];
    if (!Array.isArray(db.consultas)) db.consultas = [];
    if (!Array.isArray(db.marcos)) db.marcos = [];
    if (!db.config || typeof db.config !== 'object') db.config = { diasAlerta: 35 };
    if (!(Number(db.config.diasAlerta) > 0)) db.config.diasAlerta = 35;
    db.bebes.forEach(function (b) {
      ['fone', 'codigo', 'foto', 'responsavel', 'tipoSanguineo', 'convenio', 'pediatra', 'orientacoes', 'obs'].forEach(function (k) { if (typeof b[k] !== 'string') b[k] = ''; });
    });
    return db;
  }
  function getDb() {
    var db = null;
    try { db = JSON.parse(ArkStorage.local.getItem(KEY)) || null; } catch (e) { db = null; }
    if (!db || !db.biz || !Array.isArray(db.bebes)) { ArkStorage.assertFresh(KEY); db = seedDemo(); saveDb(db); return db; }
    return normalizar(db);
  }
  function saveDb(db) { ArkStorage.local.setItem(KEY, JSON.stringify(db)); }

  /* ---------- consultas ---------- */
  function bebe(db, id) { return (db.bebes || []).find(function (b) { return b.id === id; }) || null; }
  function consultasDe(db, bebeId) {
    return (db.consultas || []).filter(function (c) { return !bebeId || c.bebeId === bebeId; })
      .slice().sort(function (a, b) { return a.data.localeCompare(b.data); });
  }
  function marcosDe(db, bebeId) {
    return (db.marcos || []).filter(function (m) { return m.bebeId === bebeId; })
      .slice().sort(function (a, b) { return a.de - b.de; });
  }
  function diasSemConsulta(db, bebeId) {
    var cs = consultasDe(db, bebeId);
    var b = bebe(db, bebeId);
    if (!cs.length) return b && b.nascimento ? diffDias(b.nascimento, hojeISO()) : 9999;
    return diffDias(cs[cs.length - 1].data, hojeISO());
  }

  /* ---------- alertas do painel ---------- */
  function alertasDe(db, b) {
    var lista = [];
    var i = idade(b);
    var limite = (db.config && Number(db.config.diasAlerta)) || 35;
    var dias = diasSemConsulta(db, b.id);
    if (dias > limite) lista.push({ tipo: 'sem-consulta', texto: 'sem consulta há ' + dias + ' dias', dias: dias });
    if (i && i.meses >= 11 && i.meses < 12) lista.push({ tipo: 'um-ano', texto: 'faz 1 ano em ' + fmtData(umAno(b)) });
    marcosDe(db, b.id).forEach(function (m) {
      if (m.feito || !i) return;
      if (i.mesesFloat > m.ate) lista.push({ tipo: 'marco-vencido', texto: m.titulo + ' passou da janela', marco: m });
      else if (i.mesesFloat >= m.de) lista.push({ tipo: 'marco-janela', texto: m.titulo + ' na janela', marco: m });
    });
    return lista;
  }
  function linkWhatsAppRetorno(db, b, dias) {
    var fone = soDigitos(b && b.fone);
    if (fone.length < 10) return null;
    var primeiroNome = String((b.responsavel || b.nome) || '').trim().split(/\s+/)[0];
    var biz = (db.biz && db.biz.nome) || 'nossa equipe';
    var msg = 'Olá, ' + primeiroNome + '! Aqui é da ' + biz + '. A última consulta do(a) ' + b.nome.split(' ')[0] + ' foi há ' + dias + ' dias. Vamos agendar a próxima para acompanhar o crescimento de pertinho? Me diga um dia e horário bons para você.';
    return 'https://wa.me/' + fone + '?text=' + encodeURIComponent(msg);
  }

  /* ---------- acesso da família (nome do bebê + código de 4 dígitos) ---------- */
  function autenticarBebe(nome, codigo) {
    var db = getDb();
    var alvo = semAcento(nome);
    var cod = String(codigo || '').replace(/\D/g, '');
    if (!alvo || cod.length !== 4) return null;
    return db.bebes.find(function (b) { return b.codigo && b.codigo === cod && semAcento(b.nome) === alvo; }) || null;
  }

  /* ---------- gráfico SVG de peso (mesmo desenho da linha) ---------- */
  function graficoSVG(pontos, unidade) {
    if (pontos.length < 2) return '<div class="vazio">São necessárias pelo menos 2 consultas para desenhar o gráfico.</div>';
    var W = 320, H = 190, PL = 44, PR = 12, PT = 14, PB = 26;
    var valores = pontos.map(function (p) { return Number(p.valor); });
    var min = Math.min.apply(null, valores), max = Math.max.apply(null, valores);
    if (min === max) { min -= 1; max += 1; }
    var folga = (max - min) * 0.15; min -= folga; max += folga;
    function x(i) { return PL + (W - PL - PR) * (pontos.length === 1 ? 0.5 : i / (pontos.length - 1)); }
    function y(v) { return PT + (H - PT - PB) * (1 - (v - min) / (max - min)); }
    var coords = pontos.map(function (p, i) { return x(i).toFixed(1) + ',' + y(Number(p.valor)).toFixed(1); }).join(' ');
    var circulos = pontos.map(function (p, i) { return '<circle class="graf-ponto" cx="' + x(i).toFixed(1) + '" cy="' + y(Number(p.valor)).toFixed(1) + '" r="4.5"><title>' + fmtData(p.data) + ': ' + fmtNum(p.valor) + ' ' + esc(unidade) + '</title></circle>'; }).join('');
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Gráfico de evolução do peso">' +
      '<line class="graf-eixo" x1="' + PL + '" y1="' + PT + '" x2="' + PL + '" y2="' + (H - PB) + '" stroke-width="1"/>' +
      '<line class="graf-eixo" x1="' + PL + '" y1="' + (H - PB) + '" x2="' + (W - PR) + '" y2="' + (H - PB) + '" stroke-width="1"/>' +
      '<text x="' + (PL - 6) + '" y="' + (y(max - folga) + 4) + '" text-anchor="end" font-size="11" class="graf-txt">' + fmtNum(max - folga) + '</text>' +
      '<text x="' + (PL - 6) + '" y="' + (y(min + folga) + 4) + '" text-anchor="end" font-size="11" class="graf-txt">' + fmtNum(min + folga) + '</text>' +
      '<text x="' + PL + '" y="' + (H - 8) + '" font-size="11" class="graf-txt">' + fmtDataCurta(pontos[0].data) + '</text>' +
      '<text x="' + (W - PR) + '" y="' + (H - 8) + '" text-anchor="end" font-size="11" class="graf-txt">' + fmtDataCurta(pontos[pontos.length - 1].data) + '</text>' +
      '<polyline class="graf-linha" points="' + coords + '"/>' + circulos + '</svg>';
  }

  /* ---------- ficha imprimível do bebê ---------- */
  function montarRelatorio(db, bebeId) {
    var b = bebe(db, bebeId);
    if (!b) return '';
    var biz = db.biz || {};
    var logoHtml = biz.logoImg
      ? '<img class="rel-logo" src="' + biz.logoImg + '" alt="">'
      : '<div class="rel-logo rel-logo-txt">' + esc(biz.logo || (biz.nome || '').slice(0, 2).toUpperCase()) + '</div>';
    var fotoHtml = b.foto ? '<img class="rel-foto" src="' + b.foto + '" alt="">' : '';
    var i = idade(b);
    var cs = consultasDe(db, b.id);
    var consultasHtml = cs.length ? '<h3>Consultas de puericultura</h3>' + cs.map(function (c) {
      var ib = idade(b, c.data);
      return '<div class="rel-meta"><strong>' + fmtData(c.data) + (ib ? ' · ' + textoIdade(ib) : '') + '</strong> — peso ' + fmtNum(c.peso) + ' kg · altura ' + fmtNum(c.altura) + ' cm · perímetro cefálico ' + fmtNum(c.perimetro) + ' cm' + (c.obs ? ' · ' + esc(c.obs) : '') + '</div>';
    }).join('') : '';
    var ms = marcosDe(db, b.id);
    var marcosHtml = ms.length ? '<h3>Marcos: vacinas e desenvolvimento</h3>' + ms.map(function (m) {
      return '<div class="rel-meta">' + (m.feito ? '✓ ' : '○ ') + '<strong>' + esc(m.titulo) + '</strong> · ' + (m.tipo === 'vacina' ? 'vacina' : 'desenvolvimento') + (m.feito && m.dataFeito ? ' · feito em ' + fmtData(m.dataFeito) : '') + '</div>';
    }).join('') : '';
    var pontos = cs.filter(function (c) { return Number(c.peso) > 0; }).map(function (c) { return { data: c.data, valor: c.peso }; });
    var grafHtml = pontos.length >= 2 ? '<h3>Evolução do peso</h3><div class="grafico-card rel-graf">' + graficoSVG(pontos, 'kg') + '</div>' : '';
    return '<div class="rel-topo">' + logoHtml + '<div><div class="rel-biz">' + esc(biz.nome || '') + '</div>' +
      '<div class="rel-sub">Ficha do primeiro ano · emitida em ' + fmtData(hojeISO()) + '</div></div></div>' +
      '<div class="rel-pessoa">' + fotoHtml + '<div><h2>' + esc(b.nome) + '</h2>' +
      '<div class="rel-sub">Idade: ' + textoIdade(i) + ' · nasceu em ' + fmtData(b.nascimento) + '</div>' +
      (b.responsavel ? '<div class="rel-sub">Responsável: ' + esc(b.responsavel) + '</div>' : '') +
      (b.pediatra ? '<div class="rel-sub">Pediatra: ' + esc(b.pediatra) + '</div>' : '') + '</div></div>' +
      consultasHtml + grafHtml + marcosHtml +
      '<div class="rel-rodape">Ficha gerada pelo app Primeiro Ano do Bebê de ' + esc(biz.nome || '') + '.</div>';
  }

  /* ---------- imagem do aparelho: reduz e devolve dataURL JPEG ---------- */
  function reduzirImagem(file, maxPx, cb) {
    if (typeof document === 'undefined' || !file) { cb(null); return; }
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      try {
        var escala = Math.min(1, (maxPx || 800) / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
        var w = Math.max(1, Math.round((img.naturalWidth || img.width) * escala));
        var h = Math.max(1, Math.round((img.naturalHeight || img.height) * escala));
        var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        cv.getContext('2d').drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        cb(cv.toDataURL('image/jpeg', 0.85));
      } catch (e) { URL.revokeObjectURL(url); cb(null); }
    };
    img.onerror = function () { URL.revokeObjectURL(url); cb(null); };
    img.src = url;
  }

  return {
    KEY: KEY,
    getDb: getDb, saveDb: saveDb, seedDemo: seedDemo, normalizar: normalizar, criarMarcos: criarMarcos,
    bebe: bebe, consultasDe: consultasDe, marcosDe: marcosDe, diasSemConsulta: diasSemConsulta,
    idade: idade, textoIdade: textoIdade, umAno: umAno,
    alertasDe: alertasDe, linkWhatsAppRetorno: linkWhatsAppRetorno,
    autenticarBebe: autenticarBebe,
    graficoSVG: graficoSVG, montarRelatorio: montarRelatorio, reduzirImagem: reduzirImagem,
    hojeISO: hojeISO, somaDias: somaDias, diffDias: diffDias,
    fmtData: fmtData, fmtDataCurta: fmtDataCurta, fmtNum: fmtNum, esc: esc, soDigitos: soDigitos
  };
})();
