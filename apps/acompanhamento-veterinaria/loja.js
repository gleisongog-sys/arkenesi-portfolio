'use strict';
/* ============================================================
   LojaDB — camada de dados COMPARTILHADA entre o painel do
   profissional (index.html) e a página do paciente (paciente.html).

   As duas faces rodam na mesma origem e leem/escrevem o MESMO
   estado (a mesma chave do painel): pacientes, métricas,
   registros, metas, planos, fotos e a logomarca do negócio.
   Nesta demonstração o transporte é o localStorage do
   aparelho, o que permite testar o fluxo inteiro (profissional
   lança → paciente vê a própria evolução) num aparelho só.

   NA ENTREGA AO CLIENTE: esta camada é substituída pelo motor
   compartilhado na conta Google do cliente (Apps Script +
   Planilha), mantendo exatamente a mesma interface (getDb,
   autenticarPaciente, progressoMeta, atrasadas, montarRelatorio)
   — as telas não mudam, só o transporte dos dados. A página do
   paciente passa a exigir o código de acesso contra esse motor.
   ============================================================ */
var LojaDB = (function () {
  var KEY = 'arkenesi_veterinaria_v1';

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function hojeISO() { var d = new Date(); return d.toISOString().slice(0, 10); }
  function somaDias(iso, n) { var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
  function diffDias(deISO, ateISO) { return Math.round((new Date(ateISO + 'T12:00:00') - new Date(deISO + 'T12:00:00')) / 86400000); }
  function soDigitos(s) { return String(s || '').replace(/\D/g, ''); }
  function esc(s) { return String(s ?? '').replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmtNum(v) { var n = Number(v); if (!isFinite(n)) return '—'; return (Math.round(n * 10) / 10).toString().replace('.', ','); }
  function fmtAssinado(v) { var n = Number(v); var s = fmtNum(Math.abs(n)); return (n > 0 ? '+' : n < 0 ? '−' : '') + s; }
  function fmtData(iso) { var d = new Date(iso + 'T12:00:00'); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }); }
  function fmtDataCurta(iso) { var d = new Date(iso + 'T12:00:00'); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }); }
  function semAcento(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase(); }

  /* ---------- demonstração (VetCare) ---------- */
  function seedDemo() {
    var h = hojeISO();
    var mPeso = { id: uid(), nome: 'Peso', unidade: 'kg' };
    var mAbd = { id: uid(), nome: 'Escore corporal', unidade: 'pts' };
    var mTreino = { id: uid(), nome: 'Atividade física', unidade: 'sessões/mês' };
    if (!ArkStorage.isDemo) return {biz:{nome:'Meu negócio',logo:'MN',logoImg: '', cor: '#0f766e', tema: 'claro'},metrics:[mPeso,mAbd,mTreino],people:[],records:[],goals:[],config:{diasAlerta:14}};
    var p1 = {
      id: uid(), nome: 'Thor', objetivo: 'Perder peso', inicio: somaDias(h, -56),
      obs: 'Tutor: Mariana · golden, 3 anos.', fone: '5588999993001', codigo: '1234', foto: '',
      plano: 'ROTINA E CUIDADOS\nCaminhada de 30 min, 2x ao dia\nBrincadeira ativa no quintal, sem exageros\nEvitar subir e descer escadas (articulação)\n\nALIMENTAÇÃO\nRação light para controle de peso, porções medidas de manhã e à noite\nPetisco só de cenoura ou maçã, sem exagerar\nÁgua fresca à vontade'
    };
    var p2 = {
      id: uid(), nome: 'Mel', objetivo: 'Recuperar da cirurgia', inicio: somaDias(h, -56),
      obs: 'Tutor: Rafael · vira-lata, 2 anos.', fone: '5588999993002', codigo: '2345', foto: '',
      plano: 'RECUPERAÇÃO\nRepouso, com passeios curtos e sempre na guia\nFisioterapia 2x por semana\nNada de pular, correr ou subir no sofá por 30 dias\n\nALIMENTAÇÃO\nRação de recuperação, porções menores e mais frequentes\nSuplemento conforme a prescrição\nÁgua fresca à vontade'
    };
    var p3 = {
      id: uid(), nome: 'Luna', objetivo: 'Manter o peso ideal', inicio: somaDias(h, -70),
      obs: 'Tutora: Juliana · persa, 5 anos.', fone: '5588999993003', codigo: '3456', foto: '',
      plano: 'ROTINA E CUIDADOS\nBrincadeira ativa de 15 min por dia\nArranhador e enriquecimento ambiental\nEscovação 2x por semana\n\nALIMENTAÇÃO\nRação para gatos castrados, porções medidas\nSachê 1x ao dia\nÁgua fresca em mais de um ponto da casa'
    };
    var records = [];
    function serie(paciente, metrica, valores) { valores.forEach(function (v, i) { records.push({ id: uid(), personId: paciente.id, metricId: metrica.id, valor: v, data: somaDias(h, -49 + i * 7), obs: '' }); }); }
    function serieDias(paciente, metrica, pares) { pares.forEach(function (par) { records.push({ id: uid(), personId: paciente.id, metricId: metrica.id, valor: par[1], data: somaDias(h, par[0]), obs: '' }); }); }
    // Peso semanal — Thor e Mel atualizados até hoje
    serie(p1, mPeso, [38.6, 38.1, 37.6, 36.9, 36.3, 35.7, 35.2, 34.9]);
    serie(p2, mPeso, [16.8, 17.1, 17.4, 17.7, 18.0, 18.3, 18.6, 18.8]);
    // Luna: última medição há 21 dias (demonstra o alerta de medição atrasada)
    serieDias(p3, mPeso, [[-70, 5.4], [-63, 5.4], [-56, 5.3], [-49, 5.3], [-42, 5.2], [-35, 5.2], [-28, 5.1], [-21, 5.1]]);
    // Escore corporal (escala de 1 a 9) — a cada 2 semanas
    serieDias(p1, mAbd, [[-49, 8], [-35, 7.5], [-21, 7], [-7, 6.5]]);
    serieDias(p2, mAbd, [[-49, 4], [-35, 4], [-21, 4.5], [-7, 4.5]]);
    serieDias(p3, mAbd, [[-70, 5.5], [-56, 5.5], [-42, 5], [-28, 5]]);
    // Atividade física no mês
    serieDias(p1, mTreino, [[-30, 8], [0, 10]]);
    serieDias(p2, mTreino, [[-30, 6], [0, 8]]);
    serieDias(p3, mTreino, [[-51, 4], [-21, 6]]);
    return {
      biz: { nome: 'VetCare', logo: 'VC', logoImg: '', cor: '#0f766e', tema: 'claro' },
      metrics: [mPeso, mAbd, mTreino],
      people: [p1, p2, p3],
      records: records,
      goals: [
        { id: uid(), personId: p1.id, metricId: mPeso.id, alvo: 32, prazo: somaDias(h, 60) },
        { id: uid(), personId: p1.id, metricId: mAbd.id, alvo: 5, prazo: somaDias(h, 60) },
        { id: uid(), personId: p2.id, metricId: mPeso.id, alvo: 19.5, prazo: somaDias(h, 45) }
      ],
      config: { diasAlerta: 14 }
    };
  }

  /* ---------- estado ---------- */
  function normalizar(db) {
    if (!db || typeof db !== 'object') return db;
    if (!db.biz) db.biz = { nome: 'Meu negócio', logo: '', logoImg: '', cor: '#0f766e', tema: 'claro' };
    if (typeof db.biz.logoImg !== 'string') db.biz.logoImg = '';
    if (!Array.isArray(db.goals)) db.goals = [];
    if (!db.config || typeof db.config !== 'object') db.config = { diasAlerta: 14 };
    if (!(Number(db.config.diasAlerta) > 0)) db.config.diasAlerta = 14;
    (db.people || []).forEach(function (p) {
      if (typeof p.fone !== 'string') p.fone = '';
      if (typeof p.codigo !== 'string') p.codigo = '';
      if (typeof p.foto !== 'string') p.foto = '';
      if (typeof p.plano !== 'string') p.plano = '';
    });
    return db;
  }
  function getDb() {
    var db = null;
    try { db = JSON.parse(ArkStorage.local.getItem(KEY)) || null; } catch (e) { db = null; }
    if (!db || !db.biz || !Array.isArray(db.people) || !Array.isArray(db.records) || !Array.isArray(db.metrics)) {
      ArkStorage.assertFresh(KEY);
      db = seedDemo();
      saveDb(db);
      return db;
    }
    return normalizar(db);
  }
  function saveDb(db) { ArkStorage.local.setItem(KEY, JSON.stringify(db)); }

  /* ---------- consultas ---------- */
  function paciente(db, id) { return (db.people || []).find(function (p) { return p.id === id; }) || null; }
  function metrica(db, id) { return (db.metrics || []).find(function (m) { return m.id === id; }) || null; }
  function registrosDe(db, personId, metricId) {
    return (db.records || []).filter(function (r) { return (!personId || r.personId === personId) && (!metricId || r.metricId === metricId); })
      .slice().sort(function (a, b) { return a.data.localeCompare(b.data); });
  }
  function resumoMetrica(db, personId, metricId) {
    var pontos = registrosDe(db, personId, metricId);
    if (!pontos.length) return null;
    var primeiro = pontos[0], ultimo = pontos[pontos.length - 1];
    var delta = Number(ultimo.valor) - Number(primeiro.valor);
    var pct = Number(primeiro.valor) !== 0 ? (delta / Math.abs(Number(primeiro.valor))) * 100 : 0;
    return { pontos: pontos, primeiro: primeiro, ultimo: ultimo, delta: delta, pct: pct };
  }

  /* ---------- acesso do paciente (nome + código de 4 dígitos) ---------- */
  function autenticarPaciente(nome, codigo) {
    var db = getDb();
    var alvo = semAcento(nome);
    var cod = String(codigo || '').replace(/\D/g, '');
    if (!alvo || cod.length !== 4) return null;
    return db.people.find(function (p) { return p.codigo && p.codigo === cod && semAcento(p.nome) === alvo; }) || null;
  }

  /* ---------- metas ---------- */
  function progressoMeta(db, goal) {
    var r = resumoMetrica(db, goal.personId, goal.metricId);
    if (!r) return { semDados: true, pct: 0, atingida: false, atual: null, primeiro: null, alvo: Number(goal.alvo) };
    var primeiro = Number(r.primeiro.valor), atual = Number(r.ultimo.valor), alvo = Number(goal.alvo);
    var pct, atingida;
    if (alvo === primeiro) { atingida = atual === alvo; pct = atingida ? 100 : 0; }
    else {
      pct = Math.max(0, Math.min(100, ((atual - primeiro) / (alvo - primeiro)) * 100));
      atingida = alvo > primeiro ? atual >= alvo : atual <= alvo;
      if (atingida) pct = 100;
    }
    return { semDados: false, pct: pct, atingida: atingida, atual: atual, primeiro: primeiro, alvo: alvo, falta: Math.abs(alvo - atual) };
  }

  /* ---------- lembrete de medição ---------- */
  function diasSemRegistro(db, personId) {
    var regs = registrosDe(db, personId, null);
    var p = paciente(db, personId);
    if (!regs.length) return p && p.inicio ? diffDias(p.inicio, hojeISO()) : 9999;
    return diffDias(regs[regs.length - 1].data, hojeISO());
  }
  function atrasadas(db) {
    var limite = (db.config && Number(db.config.diasAlerta)) || 14;
    return db.people.map(function (p) {
      var regs = registrosDe(db, p.id, null);
      return { paciente: p, dias: diasSemRegistro(db, p.id), ultimoISO: regs.length ? regs[regs.length - 1].data : null };
    }).filter(function (x) { return x.dias > limite; })
      .sort(function (a, b) { return b.dias - a.dias; });
  }
  function linkWhatsAppCobranca(db, person, dias) {
    var fone = soDigitos(person && person.fone);
    if (fone.length < 10) return null;
    var primeiroNome = String(person.nome || '').trim().split(/\s+/)[0];
    var biz = (db.biz && db.biz.nome) || 'nossa equipe';
    var msg = 'Olá! Aqui é da ' + biz + '. Faz ' + dias + ' dias que não registramos uma nova medição de ' + primeiroNome + ' — vamos agendar a próxima avaliação para acompanhar a evolução? Me diga um dia e horário bons para você.';
    return 'https://wa.me/' + fone + '?text=' + encodeURIComponent(msg);
  }

  /* ---------- gráfico SVG (mesmo desenho do painel) ---------- */
  function graficoSVG(pontos, unidade) {
    if (pontos.length < 2) return '<div class="vazio">São necessários pelo menos 2 registros para desenhar o gráfico.</div>';
    var W = 320, H = 190, PL = 44, PR = 12, PT = 14, PB = 26;
    var valores = pontos.map(function (p) { return Number(p.valor); });
    var min = Math.min.apply(null, valores), max = Math.max.apply(null, valores);
    if (min === max) { min -= 1; max += 1; }
    var folga = (max - min) * 0.15; min -= folga; max += folga;
    function x(i) { return PL + (W - PL - PR) * (pontos.length === 1 ? 0.5 : i / (pontos.length - 1)); }
    function y(v) { return PT + (H - PT - PB) * (1 - (v - min) / (max - min)); }
    var coords = pontos.map(function (p, i) { return x(i).toFixed(1) + ',' + y(Number(p.valor)).toFixed(1); }).join(' ');
    var circulos = pontos.map(function (p, i) { return '<circle class="graf-ponto" cx="' + x(i).toFixed(1) + '" cy="' + y(Number(p.valor)).toFixed(1) + '" r="4.5"><title>' + fmtData(p.data) + ': ' + fmtNum(p.valor) + ' ' + esc(unidade) + '</title></circle>'; }).join('');
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Gráfico de evolução">' +
      '<line class="graf-eixo" x1="' + PL + '" y1="' + PT + '" x2="' + PL + '" y2="' + (H - PB) + '" stroke-width="1"/>' +
      '<line class="graf-eixo" x1="' + PL + '" y1="' + (H - PB) + '" x2="' + (W - PR) + '" y2="' + (H - PB) + '" stroke-width="1"/>' +
      '<text x="' + (PL - 6) + '" y="' + (y(max - folga) + 4) + '" text-anchor="end" font-size="11" class="graf-txt">' + fmtNum(max - folga) + '</text>' +
      '<text x="' + (PL - 6) + '" y="' + (y(min + folga) + 4) + '" text-anchor="end" font-size="11" class="graf-txt">' + fmtNum(min + folga) + '</text>' +
      '<text x="' + PL + '" y="' + (H - 8) + '" font-size="11" class="graf-txt">' + fmtDataCurta(pontos[0].data) + '</text>' +
      '<text x="' + (W - PR) + '" y="' + (H - 8) + '" text-anchor="end" font-size="11" class="graf-txt">' + fmtDataCurta(pontos[pontos.length - 1].data) + '</text>' +
      '<polyline class="graf-linha" points="' + coords + '"/>' + circulos + '</svg>';
  }

  /* ---------- relatório imprimível da paciente ---------- */
  function montarRelatorio(db, personId) {
    var p = paciente(db, personId);
    if (!p) return '';
    var biz = db.biz || {};
    var logoHtml = biz.logoImg
      ? '<img class="rel-logo" src="' + biz.logoImg + '" alt="">'
      : '<div class="rel-logo rel-logo-txt">' + esc(biz.logo || (biz.nome || '').slice(0, 2).toUpperCase()) + '</div>';
    var fotoHtml = p.foto ? '<img class="rel-foto" src="' + p.foto + '" alt="">' : '';
    var metas = (db.goals || []).filter(function (g) { return g.personId === p.id; });
    var metasHtml = metas.length ? '<h3>Metas</h3>' + metas.map(function (g) {
      var m = metrica(db, g.metricId) || { nome: '(removida)', unidade: '' };
      var pr = progressoMeta(db, g);
      var status = pr.semDados ? 'sem registros ainda' : pr.atingida ? 'atingida ✓' : fmtNum(pr.pct) + '% do caminho — atual ' + fmtNum(pr.atual) + ' ' + esc(m.unidade) + ', faltam ' + fmtNum(pr.falta) + ' ' + esc(m.unidade);
      return '<div class="rel-meta"><strong>' + esc(m.nome) + ':</strong> chegar a ' + fmtNum(g.alvo) + (m.unidade ? ' ' + esc(m.unidade) : '') + (g.prazo ? ' até ' + fmtData(g.prazo) : '') + ' — ' + status + '</div>';
    }).join('') : '';
    var metricasHtml = db.metrics.map(function (m) {
      var r = resumoMetrica(db, p.id, m.id);
      if (!r) return '';
      var cls = r.delta > 0 ? 'delta-pos' : r.delta < 0 ? 'delta-neg' : 'delta-zero';
      return '<div class="rel-metrica"><h3>' + esc(m.nome) + '</h3>' +
        '<div class="rel-resumo"><span>Primeiro: <strong>' + fmtNum(r.primeiro.valor) + (m.unidade ? ' ' + esc(m.unidade) : '') + '</strong> (' + fmtData(r.primeiro.data) + ')</span>' +
        '<span>Último: <strong>' + fmtNum(r.ultimo.valor) + (m.unidade ? ' ' + esc(m.unidade) : '') + '</strong> (' + fmtData(r.ultimo.data) + ')</span>' +
        '<span>Variação: <strong class="' + cls + '">' + fmtAssinado(r.delta) + (m.unidade ? ' ' + esc(m.unidade) : '') + ' (' + fmtAssinado(r.pct) + '%)</strong></span></div>' +
        '<div class="grafico-card rel-graf">' + graficoSVG(r.pontos, m.unidade || '') + '</div></div>';
    }).join('');
    var planoHtml = p.plano ? '<h3>Plano atual</h3><div class="rel-plano">' + esc(p.plano) + '</div>' : '';
    return '<div class="rel-topo">' + logoHtml + '<div><div class="rel-biz">' + esc(biz.nome || '') + '</div>' +
      '<div class="rel-sub">Relatório de evolução · emitido em ' + fmtData(hojeISO()) + '</div></div></div>' +
      '<div class="rel-paciente">' + fotoHtml + '<div><h2>' + esc(p.nome) + '</h2>' +
      (p.objetivo ? '<div class="rel-sub">Objetivo: ' + esc(p.objetivo) + '</div>' : '') +
      (p.inicio ? '<div class="rel-sub">Acompanhamento desde ' + fmtData(p.inicio) + '</div>' : '') + '</div></div>' +
      metricasHtml + metasHtml + planoHtml +
      '<div class="rel-rodape">Relatório gerado pelo app de acompanhamento de ' + esc(biz.nome || '') + '.</div>';
  }

  /* ---------- imagem do aparelho: reduz e devolve dataURL JPEG ----------
     Padrão da linha Arkenesi: foto NUNCA é URL — vem do armazenamento
     do aparelho (seletor de arquivo), é reduzida no canvas (máx.
     ~800px) e guardada junto dos dados (e do backup). */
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
    getDb: getDb, saveDb: saveDb, seedDemo: seedDemo, normalizar: normalizar,
    paciente: paciente, metrica: metrica, registrosDe: registrosDe, resumoMetrica: resumoMetrica,
    autenticarPaciente: autenticarPaciente,
    progressoMeta: progressoMeta,
    diasSemRegistro: diasSemRegistro, atrasadas: atrasadas, linkWhatsAppCobranca: linkWhatsAppCobranca,
    graficoSVG: graficoSVG, montarRelatorio: montarRelatorio,
    reduzirImagem: reduzirImagem,
    hojeISO: hojeISO, somaDias: somaDias, diffDias: diffDias,
    fmtData: fmtData, fmtDataCurta: fmtDataCurta, fmtNum: fmtNum, fmtAssinado: fmtAssinado, esc: esc, soDigitos: soDigitos
  };
})();

