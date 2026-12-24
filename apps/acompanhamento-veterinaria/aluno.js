'use strict';
/* Página do paciente — face pública do Acompanhamento Veterinária.
   O tutor acessa SOMENTE a evolução do próprio pet com o nome do
   animal + código de 4 dígitos definido pela clínica.
   Os dados vêm da LojaDB (camada compartilhada com o painel);
   nada de outro paciente é renderizado nesta página. */
const $ = s => document.querySelector(s);
const esc = LojaDB.esc, fmtNum = LojaDB.fmtNum, fmtAssinado = LojaDB.fmtAssinado, fmtData = LojaDB.fmtData;
const SESSAO = 'arkenesi_veterinaria_paciente_id';

let db = LojaDB.getDb();
let pacienteId = ArkStorage.session.getItem(SESSAO) || '';
let metricaSel = '';

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2200); }

function aplicarBiz() {
  document.documentElement.style.setProperty('--cor', db.biz.cor);
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const t = db.biz.tema === 'escuro' ? 'escuro' : db.biz.tema === 'claro' ? 'claro' : db.biz.tema === 'auto' ? (mq && mq.matches ? 'escuro' : 'claro') : 'claro';
  document.documentElement.setAttribute('data-tema', t);
  document.querySelector('meta[name=theme-color]').setAttribute('content', db.biz.cor);
  $('#bizName').textContent = db.biz.nome;
  const box = $('#logoBox');
  if (db.biz.logoImg) { box.innerHTML = '<img src="' + db.biz.logoImg + '" alt="">'; }
  else { box.textContent = db.biz.logo || db.biz.nome.slice(0, 2).toUpperCase(); }
  document.title = 'Minha evolução — ' + db.biz.nome;
}

function pacienteAtual() { return pacienteId ? LojaDB.paciente(db, pacienteId) : null; }

function renderMetricas(p) {
  const box = $('#alMetricas');
  box.innerHTML = db.metrics.map(m => {
    const r = LojaDB.resumoMetrica(db, p.id, m.id);
    if (!r) return '<div class="card linha-flex"><div><div class="nome">' + esc(m.nome) + '</div><div class="sub">Nenhum registro ainda</div></div></div>';
    const cls = r.delta > 0 ? 'delta-pos' : r.delta < 0 ? 'delta-neg' : 'delta-zero';
    return '<div class="card linha-flex"><div><div class="nome">' + esc(m.nome) + '</div>' +
      '<div class="sub">Início: ' + fmtNum(r.primeiro.valor) + (m.unidade ? ' ' + esc(m.unidade) : '') + ' · ' + fmtData(r.primeiro.data) + '</div></div>' +
      '<div style="text-align:right"><div class="valor">' + fmtNum(r.ultimo.valor) + (m.unidade ? ' ' + esc(m.unidade) : '') + '</div>' +
      '<div class="sub ' + cls + '">' + fmtAssinado(r.delta) + (m.unidade ? ' ' + esc(m.unidade) : '') + ' (' + fmtAssinado(r.pct) + '%)</div></div></div>';
  }).join('');
}

function renderEvolucao(p) {
  const sel = $('#alMetricaSel');
  sel.innerHTML = db.metrics.map(m => '<option value="' + m.id + '">' + esc(m.nome) + '</option>').join('');
  if (db.metrics.some(m => m.id === metricaSel)) sel.value = metricaSel; else metricaSel = sel.value;
  const m = LojaDB.metrica(db, metricaSel) || { nome: '', unidade: '' };
  const r = LojaDB.resumoMetrica(db, p.id, metricaSel);
  const boxResumo = $('#alResumo'), boxGraf = $('#alGrafico'), boxPontos = $('#alPontos');
  if (!r) {
    boxResumo.innerHTML = '<div class="vazio">Nenhum registro de ' + esc(m.nome) + ' ainda.</div>';
    boxGraf.innerHTML = ''; boxPontos.innerHTML = ''; return;
  }
  const cls = r.delta > 0 ? 'delta-pos' : r.delta < 0 ? 'delta-neg' : 'delta-zero';
  boxResumo.innerHTML = '<div class="resumo-grid">' +
    '<div><div class="rot">Primeiro</div><div class="num">' + fmtNum(r.primeiro.valor) + (m.unidade ? ' ' + esc(m.unidade) : '') + '</div><div class="sub">' + fmtData(r.primeiro.data) + '</div></div>' +
    '<div><div class="rot">Último</div><div class="num">' + fmtNum(r.ultimo.valor) + (m.unidade ? ' ' + esc(m.unidade) : '') + '</div><div class="sub">' + fmtData(r.ultimo.data) + '</div></div>' +
    '<div><div class="rot">Variação</div><div class="num ' + cls + '">' + fmtAssinado(r.delta) + (m.unidade ? ' ' + esc(m.unidade) : '') + '</div><div class="sub ' + cls + '">' + fmtAssinado(r.pct) + '%</div></div></div>';
  boxGraf.innerHTML = LojaDB.graficoSVG(r.pontos, m.unidade || '');
  boxPontos.innerHTML = r.pontos.slice().reverse().map(x =>
    '<div class="card linha-flex"><span>' + fmtData(x.data) + (x.obs ? ' · ' + esc(x.obs) : '') + '</span><span class="valor">' + fmtNum(x.valor) + (m.unidade ? ' ' + esc(m.unidade) : '') + '</span></div>').join('');
}

function renderMetas(p) {
  const box = $('#alMetas');
  const metas = (db.goals || []).filter(g => g.personId === p.id);
  box.innerHTML = metas.length ? metas.map(g => {
    const m = LojaDB.metrica(db, g.metricId) || { nome: '(removida)', unidade: '' };
    const pr = LojaDB.progressoMeta(db, g);
    const barra = pr.semDados ? 0 : Math.round(pr.pct);
    return '<div class="card"><div class="linha-flex"><span class="nome">' + esc(m.nome) + '</span>' +
      (pr.atingida ? '<span class="badge">Meta atingida ✓</span>' : '<span class="badge">' + barra + '%</span>') + '</div>' +
      '<div class="sub">Chegar a ' + fmtNum(g.alvo) + (m.unidade ? ' ' + esc(m.unidade) : '') + (g.prazo ? ' até ' + fmtData(g.prazo) : '') +
      (pr.semDados ? ' · sem registros ainda' : ' · hoje: ' + fmtNum(pr.atual) + (m.unidade ? ' ' + esc(m.unidade) : '')) + '</div>' +
      '<div class="progresso"><i style="width:' + barra + '%"></i></div></div>';
  }).join('') : '<div class="card vazio">Nenhuma meta definida ainda. Fale com a clínica.</div>';
}

function renderPaciente() {
  const p = pacienteAtual();
  const logado = !!p;
  $('#loginBox').hidden = logado;
  $('#conteudoPaciente').hidden = !logado;
  $('#btnSair').hidden = !logado;
  if (!logado) return;
  const foto = $('#alFoto'), avatar = $('#alAvatar');
  if (p.foto) { foto.src = p.foto; foto.hidden = false; avatar.hidden = true; }
  else {
    foto.hidden = true; avatar.hidden = false;
    avatar.textContent = p.nome.trim().split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase();
  }
  $('#alNomePaciente').textContent = p.nome;
  $('#alObjetivo').textContent = p.objetivo ? 'Objetivo: ' + p.objetivo : '';
  renderMetricas(p);
  renderEvolucao(p);
  renderMetas(p);
  const plano = $('#alPlano');
  plano.textContent = p.plano || '';
  plano.style.display = p.plano ? '' : 'none';
  plano.previousElementSibling.style.display = p.plano ? '' : 'none';
}

$('#formAcesso').addEventListener('submit', e => {
  e.preventDefault();
  const p = LojaDB.autenticarPaciente($('#alNome').value, $('#alCodigo').value);
  const erro = $('#alErro');
  if (!p) {
    erro.textContent = 'Nome ou código não conferem. Confira os dados que a clínica te passou.';
    erro.hidden = false;
    return;
  }
  erro.hidden = true;
  pacienteId = p.id;
  ArkStorage.session.setItem(SESSAO, pacienteId);
  db = LojaDB.getDb();
  renderPaciente();
  toast('Esta é a evolução de ' + p.nome.split(' ')[0] + '.');
});
$('#btnSair').addEventListener('click', () => {
  pacienteId = '';
  ArkStorage.session.removeItem(SESSAO);
  $('#alCodigo').value = '';
  renderPaciente();
});
$('#alMetricaSel').addEventListener('change', e => { metricaSel = e.target.value; const p = pacienteAtual(); if (p) renderEvolucao(p); });

/* Se o profissional lançar um registro no painel (outra aba), atualiza. */
window.addEventListener('storage', e => {
  if (e.key === ArkStorage.key(LojaDB.KEY)) { db = LojaDB.getDb(); aplicarBiz(); renderPaciente(); }
});
if (window.matchMedia) {
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  if (mq.addEventListener) mq.addEventListener('change', () => { if ((db.biz.tema || 'auto') === 'auto') aplicarBiz(); });
}

aplicarBiz();
renderPaciente();
if ('serviceWorker' in navigator) { navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {}); }

