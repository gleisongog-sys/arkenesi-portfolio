'use strict';
/* ============================================================
   LojaDB — camada de dados COMPARTILHADA entre o painel do
   profissional (index.html) e a página da gestante
   (gestante.html). As duas faces rodam na mesma origem e leem
   o MESMO estado: gestantes, consultas do pré-natal, marcos
   (exames e vacinas por janela de semanas), fotos e a
   logomarca do negócio. Nesta demonstração o transporte é o
   localStorage do aparelho.

   NA ENTREGA AO CLIENTE: esta camada é substituída pelo motor
   compartilhado na conta Google do cliente (Apps Script +
   Planilha), mantendo a mesma interface (getDb,
   autenticarGestante, idadeGestacional, dpp, alertas,
   montarRelatorio) — as telas não mudam, só o transporte.
   ============================================================ */
var LojaDB = (function () {
  var KEY = 'arkenesi_gestacional_v1';

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function hojeISO() { var d = new Date(); return d.toISOString().slice(0, 10); }
  function somaDias(iso, n) { var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
  function diffDias(deISO, ateISO) { return Math.round((new Date(ateISO + 'T12:00:00') - new Date(deISO + 'T12:00:00')) / 86400000); }
  function soDigitos(s) { return String(s || '').replace(/\D/g, ''); }
  function esc(s) { return String(s ?? '').replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmtNum(v) { var n = Number(v); if (!isFinite(n)) return '—'; return (Math.round(n * 10) / 10).toString().replace('.', ','); }
  function fmtData(iso) { if (!iso) return '—'; var d = new Date(iso + 'T12:00:00'); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }); }
  function fmtDataCurta(iso) { if (!iso) return '—'; var d = new Date(iso + 'T12:00:00'); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }); }
  function semAcento(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase(); }

  /* ---------- marcos do pré-natal (janelas em semanas de gestação) ---------- */
  var MARCOS_MODELO = [
    { titulo: 'Primeiro ultrassom', de: 6, ate: 9 },
    { titulo: 'Exames de sangue do 1º trimestre', de: 8, ate: 12 },
    { titulo: 'Translucência nucal', de: 11, ate: 13 },
    { titulo: 'Ultrassom morfológico', de: 20, ate: 24 },
    { titulo: 'Vacina dTpa', de: 20, ate: 36 },
    { titulo: 'Teste de glicemia (TOTG)', de: 24, ate: 28 },
    { titulo: 'Ultrassom do 3º trimestre', de: 32, ate: 36 },
    { titulo: 'Plano de parto conversado', de: 34, ate: 38 },
    { titulo: 'Pesquisa de estreptococo B', de: 35, ate: 37 }
  ];
  function criarMarcos(gestanteId) {
    return MARCOS_MODELO.map(function (m) {
      return { id: uid() + Math.random().toString(36).slice(2, 5), gestanteId: gestanteId, titulo: m.titulo, de: m.de, ate: m.ate, feito: false, dataFeito: '' };
    });
  }

  /* ---------- cálculos da gestação ---------- */
  function dpp(g) { return g && g.dum ? somaDias(g.dum, 280) : ''; }
  function idadeGestacional(g, dataISO) {
    if (!g || !g.dum) return null;
    var total = diffDias(g.dum, dataISO || hojeISO());
    if (total < 0) return { semanas: 0, dias: 0, total: total };
    return { semanas: Math.floor(total / 7), dias: total % 7, total: total };
  }
  function textoIG(ig) {
    if (!ig) return '—';
    if (ig.total < 0) return 'ainda não iniciado';
    return ig.semanas + ' semana' + (ig.semanas === 1 ? '' : 's') + (ig.dias ? ' e ' + ig.dias + ' dia' + (ig.dias === 1 ? '' : 's') : '');
  }
  function semanaNaData(g, dataISO) { var ig = idadeGestacional(g, dataISO); return ig ? ig.semanas : null; }

  /* ---------- demonstração (Essência Materna) ---------- */
  function seedDemo() {
    if (!ArkStorage.isDemo) {
      return {biz:{nome:'Meu negócio',logo:'MN',logoImg: '', cor: '#c14b7e', tema: 'claro'},gestantes:[],consultas:[],marcos:[],config:{diasAlerta:21}};
    }
    var h = hojeISO();
    var g1 = { id: uid(), nome: 'Camila Rocha', foto: '', fone: '5588999994001', codigo: '1234', dum: somaDias(h, -87), tipoSanguineo: 'O+', convenio: 'Particular', medico: 'Dra. Paula Nunes', orientacoes: 'Caminhar 20 minutos por dia.\nTomar o polivitamínico após o almoço.\nTrazer os exames na próxima consulta.', obs: 'Primeira gestação. Ansiosa com o ultrassom.' };
    var g2 = { id: uid(), nome: 'Beatriz Melo', foto: '', fone: '5588999994002', codigo: '2345', dum: somaDias(h, -182), tipoSanguineo: 'A+', convenio: 'Unimed', medico: 'Dra. Paula Nunes', orientacoes: 'Controlar o sal nas refeições.\nMedir a pressão em casa 2x por semana e anotar.', obs: 'Pressão no limite superior na última consulta.' };
    var g3 = { id: uid(), nome: 'Fernanda Dias', foto: '', fone: '5588999994003', codigo: '3456', dum: somaDias(h, -268), tipoSanguineo: 'B+', convenio: 'Particular', medico: 'Dr. André Sales', orientacoes: 'Repouso relativo no fim do dia.\nBolsa da maternidade pronta e documentos separados.', obs: 'Segunda gestação. Parto normal anterior.' };
    var consultas = [
      { id: uid(), gestanteId: g1.id, data: somaDias(h, -31), peso: 62.4, paSys: 110, paDia: 70, alturaUterina: 12, bcf: 150, edema: 'não', obs: 'Tudo dentro do esperado.' },
      { id: uid(), gestanteId: g1.id, data: somaDias(h, -3), peso: 63.1, paSys: 112, paDia: 72, alturaUterina: 13, bcf: 148, edema: 'não', obs: '' },
      { id: uid(), gestanteId: g2.id, data: somaDias(h, -52), peso: 70.2, paSys: 118, paDia: 76, alturaUterina: 24, bcf: 142, edema: 'não', obs: '' },
      { id: uid(), gestanteId: g2.id, data: somaDias(h, -24), peso: 71.8, paSys: 120, paDia: 78, alturaUterina: 26, bcf: 140, edema: 'leve', obs: 'Orientei reduzir o sal.' },
      { id: uid(), gestanteId: g3.id, data: somaDias(h, -12), peso: 78.9, paSys: 122, paDia: 80, alturaUterina: 36, bcf: 138, edema: 'leve', obs: '' },
      { id: uid(), gestanteId: g3.id, data: somaDias(h, -5), peso: 79.4, paSys: 124, paDia: 82, alturaUterina: 37, bcf: 136, edema: 'leve', obs: 'Retorno semanal até o parto.' }
    ];
    var marcos = [];
    [g1, g2, g3].forEach(function (g) { marcos = marcos.concat(criarMarcos(g.id)); });
    function marcar(g, titulo, feito, diasAtras) {
      marcos.forEach(function (m) { if (m.gestanteId === g.id && m.titulo === titulo) { m.feito = !!feito; m.dataFeito = feito ? somaDias(h, -(diasAtras || 0)) : ''; } });
    }
    marcar(g1, 'Primeiro ultrassom', true, 31); marcar(g1, 'Exames de sangue do 1º trimestre', true, 20);
    marcar(g2, 'Primeiro ultrassom', true, 150); marcar(g2, 'Exames de sangue do 1º trimestre', true, 140);
    marcar(g2, 'Translucência nucal', true, 110); marcar(g2, 'Ultrassom morfológico', true, 40); marcar(g2, 'Vacina dTpa', true, 30);
    marcar(g3, 'Primeiro ultrassom', true, 240); marcar(g3, 'Exames de sangue do 1º trimestre', true, 230);
    marcar(g3, 'Translucência nucal', true, 200); marcar(g3, 'Ultrassom morfológico', true, 130);
    marcar(g3, 'Vacina dTpa', true, 90); marcar(g3, 'Teste de glicemia (TOTG)', true, 100);
    marcar(g3, 'Ultrassom do 3º trimestre', true, 25); marcar(g3, 'Pesquisa de estreptococo B', true, 8);
    return {
      biz: { nome: 'Essência Materna', logo: 'EM', logoImg: '', cor: '#c14b7e', tema: 'claro' },
      gestantes: [g1, g2, g3],
      consultas: consultas,
      marcos: marcos,
      config: { diasAlerta: 21 }
    };
  }

  /* ---------- estado ---------- */
  function normalizar(db) {
    if (!db || typeof db !== 'object') return db;
    if (!db.biz) db.biz = { nome: 'Meu negócio', logo: '', logoImg: '', cor: '#c14b7e', tema: 'claro' };
    if (typeof db.biz.logoImg !== 'string') db.biz.logoImg = '';
    if (!Array.isArray(db.gestantes)) db.gestantes = [];
    if (!Array.isArray(db.consultas)) db.consultas = [];
    if (!Array.isArray(db.marcos)) db.marcos = [];
    if (!db.config || typeof db.config !== 'object') db.config = { diasAlerta: 21 };
    if (!(Number(db.config.diasAlerta) > 0)) db.config.diasAlerta = 21;
    db.gestantes.forEach(function (g) {
      ['fone', 'codigo', 'foto', 'tipoSanguineo', 'convenio', 'medico', 'orientacoes', 'obs'].forEach(function (k) { if (typeof g[k] !== 'string') g[k] = ''; });
    });
    return db;
  }
  function getDb() {
    var db = null;
    try { db = JSON.parse(ArkStorage.local.getItem(KEY)) || null; } catch (e) { db = null; }
    if (!db || !db.biz || !Array.isArray(db.gestantes)) { ArkStorage.assertFresh(KEY); db = seedDemo(); saveDb(db); return db; }
    return normalizar(db);
  }
  function saveDb(db) { ArkStorage.local.setItem(KEY, JSON.stringify(db)); }

  /* ---------- consultas ---------- */
  function gestante(db, id) { return (db.gestantes || []).find(function (g) { return g.id === id; }) || null; }
  function consultasDe(db, gestanteId) {
    return (db.consultas || []).filter(function (c) { return !gestanteId || c.gestanteId === gestanteId; })
      .slice().sort(function (a, b) { return a.data.localeCompare(b.data); });
  }
  function marcosDe(db, gestanteId) {
    return (db.marcos || []).filter(function (m) { return m.gestanteId === gestanteId; })
      .slice().sort(function (a, b) { return a.de - b.de; });
  }
  function diasSemConsulta(db, gestanteId) {
    var cs = consultasDe(db, gestanteId);
    var g = gestante(db, gestanteId);
    if (!cs.length) return g && g.dum ? diffDias(g.dum, hojeISO()) : 9999;
    return diffDias(cs[cs.length - 1].data, hojeISO());
  }

  /* ---------- alertas do painel ---------- */
  function alertasDe(db, g) {
    var lista = [];
    var ig = idadeGestacional(g);
    var limite = (db.config && Number(db.config.diasAlerta)) || 21;
    var dias = diasSemConsulta(db, g.id);
    if (dias > limite) lista.push({ tipo: 'sem-consulta', texto: 'sem consulta há ' + dias + ' dias', dias: dias });
    if (ig && ig.semanas >= 37) lista.push({ tipo: 'reta-final', texto: 'reta final: ' + ig.semanas + ' semanas' });
    marcosDe(db, g.id).forEach(function (m) {
      if (m.feito || !ig) return;
      if (ig.semanas > m.ate) lista.push({ tipo: 'marco-vencido', texto: m.titulo + ' passou da janela (' + m.de + ' a ' + m.ate + ' sem.)', marco: m });
      else if (ig.semanas >= m.de) lista.push({ tipo: 'marco-janela', texto: m.titulo + ' na janela (' + m.de + ' a ' + m.ate + ' sem.)', marco: m });
    });
    return lista;
  }
  function linkWhatsAppRetorno(db, g, dias) {
    var fone = soDigitos(g && g.fone);
    if (fone.length < 10) return null;
    var primeiroNome = String(g.nome || '').trim().split(/\s+/)[0];
    var biz = (db.biz && db.biz.nome) || 'nossa equipe';
    var msg = 'Olá, ' + primeiroNome + '! Aqui é da ' + biz + '. Sua última consulta de pré-natal foi há ' + dias + ' dias. Vamos agendar a próxima para acompanhar você e o bebê de pertinho? Me diga um dia e horário bons para você.';
    return 'https://wa.me/' + fone + '?text=' + encodeURIComponent(msg);
  }

  /* ---------- acesso da gestante (nome + código de 4 dígitos) ---------- */
  function autenticarGestante(nome, codigo) {
    var db = getDb();
    var alvo = semAcento(nome);
    var cod = String(codigo || '').replace(/\D/g, '');
    if (!alvo || cod.length !== 4) return null;
    return db.gestantes.find(function (g) { return g.codigo && g.codigo === cod && semAcento(g.nome) === alvo; }) || null;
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

  /* ---------- ficha imprimível da gestante ---------- */
  function montarRelatorio(db, gestanteId) {
    var g = gestante(db, gestanteId);
    if (!g) return '';
    var biz = db.biz || {};
    var logoHtml = biz.logoImg
      ? '<img class="rel-logo" src="' + biz.logoImg + '" alt="">'
      : '<div class="rel-logo rel-logo-txt">' + esc(biz.logo || (biz.nome || '').slice(0, 2).toUpperCase()) + '</div>';
    var fotoHtml = g.foto ? '<img class="rel-foto" src="' + g.foto + '" alt="">' : '';
    var ig = idadeGestacional(g);
    var cs = consultasDe(db, g.id);
    var consultasHtml = cs.length ? '<h3>Consultas do pré-natal</h3>' + cs.map(function (c) {
      var sem = semanaNaData(g, c.data);
      return '<div class="rel-meta"><strong>' + fmtData(c.data) + (sem !== null ? ' · ' + sem + ' semanas' : '') + '</strong> — peso ' + fmtNum(c.peso) + ' kg · pressão ' + (c.paSys || '—') + '/' + (c.paDia || '—') + ' · altura uterina ' + fmtNum(c.alturaUterina) + ' cm · BCF ' + (c.bcf || '—') + ' bpm' + (c.obs ? ' · ' + esc(c.obs) : '') + '</div>';
    }).join('') : '';
    var ms = marcosDe(db, g.id);
    var marcosHtml = ms.length ? '<h3>Marcos do pré-natal</h3>' + ms.map(function (m) {
      return '<div class="rel-meta">' + (m.feito ? '✓ ' : '○ ') + '<strong>' + esc(m.titulo) + '</strong> · janela ' + m.de + ' a ' + m.ate + ' semanas' + (m.feito && m.dataFeito ? ' · feito em ' + fmtData(m.dataFeito) : '') + '</div>';
    }).join('') : '';
    var pontos = cs.filter(function (c) { return Number(c.peso) > 0; }).map(function (c) { return { data: c.data, valor: c.peso }; });
    var grafHtml = pontos.length >= 2 ? '<h3>Evolução do peso</h3><div class="grafico-card rel-graf">' + graficoSVG(pontos, 'kg') + '</div>' : '';
    return '<div class="rel-topo">' + logoHtml + '<div><div class="rel-biz">' + esc(biz.nome || '') + '</div>' +
      '<div class="rel-sub">Ficha de acompanhamento gestacional · emitida em ' + fmtData(hojeISO()) + '</div></div></div>' +
      '<div class="rel-pessoa">' + fotoHtml + '<div><h2>' + esc(g.nome) + '</h2>' +
      '<div class="rel-sub">Idade gestacional: ' + textoIG(ig) + ' · DPP: ' + fmtData(dpp(g)) + '</div>' +
      (g.tipoSanguineo ? '<div class="rel-sub">Tipo sanguíneo: ' + esc(g.tipoSanguineo) + '</div>' : '') +
      (g.medico ? '<div class="rel-sub">Profissional: ' + esc(g.medico) + '</div>' : '') + '</div></div>' +
      consultasHtml + grafHtml + marcosHtml +
      '<div class="rel-rodape">Ficha gerada pelo app de acompanhamento gestacional de ' + esc(biz.nome || '') + '.</div>';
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
    gestante: gestante, consultasDe: consultasDe, marcosDe: marcosDe, diasSemConsulta: diasSemConsulta,
    dpp: dpp, idadeGestacional: idadeGestacional, textoIG: textoIG, semanaNaData: semanaNaData,
    alertasDe: alertasDe, linkWhatsAppRetorno: linkWhatsAppRetorno,
    autenticarGestante: autenticarGestante,
    graficoSVG: graficoSVG, montarRelatorio: montarRelatorio, reduzirImagem: reduzirImagem,
    hojeISO: hojeISO, somaDias: somaDias, diffDias: diffDias,
    fmtData: fmtData, fmtDataCurta: fmtDataCurta, fmtNum: fmtNum, esc: esc, soDigitos: soDigitos
  };
})();
