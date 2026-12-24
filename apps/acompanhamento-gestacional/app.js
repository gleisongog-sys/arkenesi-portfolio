'use strict';
/* Acompanhamento Gestacional — painel do profissional.
   O estado vive na LojaDB (compartilhada com a página da gestante). */
const $ = s => document.querySelector(s);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const hoje = () => LojaDB.hojeISO();
const esc = LojaDB.esc, fmtNum = LojaDB.fmtNum, fmtData = LojaDB.fmtData, fmtDataCurta = LojaDB.fmtDataCurta;

let db = LojaDB.getDb();
function save() { LojaDB.saveDb(db); }
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2200); }
const gestante = id => LojaDB.gestante(db, id) || { nome: '(removida)' };

function seloAlerta(a) {
  if (a.tipo === 'sem-consulta') return `<span class="badge b-alerta">${esc(a.texto)}</span>`;
  if (a.tipo === 'reta-final') return `<span class="badge b-reta">${esc(a.texto)}</span>`;
  if (a.tipo === 'marco-vencido') return `<span class="badge b-vencido">${esc(a.texto)}</span>`;
  return `<span class="badge">${esc(a.texto)}</span>`;
}

/* ------- Gestantes ------- */
function renderGestantes() {
  const q = ($('#buscaGestante').value || '').toLowerCase();
  const box = $('#listaGestantes');
  const lista = db.gestantes.filter(g => g.nome.toLowerCase().includes(q))
    .slice().sort((a, b) => (LojaDB.idadeGestacional(b)?.total ?? -1) - (LojaDB.idadeGestacional(a)?.total ?? -1));
  box.innerHTML = lista.length ? lista.map(g => {
    const ig = LojaDB.idadeGestacional(g);
    const foto = g.foto ? `<img class="foto-mini" src="${g.foto}" alt="">` : `<span class="foto-mini foto-mini-txt">${esc(g.nome.trim().split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase())}</span>`;
    const alertas = LojaDB.alertasDe(db, g);
    return `<div class="card clicavel" data-ge="${g.id}"><div class="linha-flex"><span class="pessoa-id">${foto}<span class="nome">${esc(g.nome)}</span></span><span class="ig-selo">${ig ? ig.semanas + ' sem.' : '—'}</span></div>
    <div class="sub"><strong>${LojaDB.textoIG(ig)}</strong> · DPP ${fmtData(LojaDB.dpp(g))}${g.medico ? ' · ' + esc(g.medico) : ''}</div>
    ${alertas.length ? `<div class="selos">${alertas.map(seloAlerta).join('')}</div>` : ''}
    ${g.obs ? `<div class="sub">${esc(g.obs)}</div>` : ''}</div>`;
  }).join('') : `<div class="card vazio">Nenhuma gestante encontrada.</div>`;
  box.querySelectorAll('[data-ge]').forEach(el => el.addEventListener('click', () => abrirGestante(el.dataset.ge)));
}

/* ------- Alertas consolidados ------- */
function renderAlertas() {
  const box = $('#alertaGestantes');
  if (!box) return;
  const semConsulta = [], retaFinal = [];
  db.gestantes.forEach(g => {
    LojaDB.alertasDe(db, g).forEach(a => {
      if (a.tipo === 'sem-consulta') semConsulta.push({ g, a });
      if (a.tipo === 'reta-final') retaFinal.push({ g, a });
    });
  });
  if (!semConsulta.length && !retaFinal.length) { box.innerHTML = ''; return; }
  let html = `<div class="card alerta-card"><div class="nome" style="margin-bottom:8px">⏰ Atenção no pré-natal</div>`;
  html += semConsulta.map(({ g, a }) => {
    const link = LojaDB.linkWhatsAppRetorno(db, g, a.dias);
    const cs = LojaDB.consultasDe(db, g.id);
    const quando = cs.length ? `última consulta em ${fmtData(cs[cs.length - 1].data)} · há ${a.dias} dias` : 'nenhuma consulta registrada ainda';
    return `<div class="linha-flex atraso-linha"><div><div class="nome">${esc(g.nome)}</div><div class="sub">${quando}</div></div>
    ${link ? `<a class="btn mini" href="${link}" target="_blank" rel="noopener">Chamar no WhatsApp</a>` : `<span class="sub">sem WhatsApp cadastrado</span>`}</div>`;
  }).join('');
  html += retaFinal.map(({ g }) => {
    const ig = LojaDB.idadeGestacional(g);
    return `<div class="linha-flex atraso-linha"><div><div class="nome">${esc(g.nome)}</div><div class="sub">reta final: ${LojaDB.textoIG(ig)} · DPP ${fmtData(LojaDB.dpp(g))}</div></div><span class="badge b-reta">reta final</span></div>`;
  }).join('');
  box.innerHTML = html + `</div>`;
}

/* ------- Consultas ------- */
function preencherFiltro() {
  const f = $('#filtroGestante');
  const v = f.value;
  f.innerHTML = `<option value="">Todas as gestantes</option>` + db.gestantes.map(g => `<option value="${g.id}">${esc(g.nome)}</option>`).join('');
  if (db.gestantes.some(g => g.id === v)) f.value = v;
}
function renderConsultas() {
  preencherFiltro();
  const box = $('#listaConsultas');
  const lista = LojaDB.consultasDe(db, $('#filtroGestante').value || null)
    .slice().sort((a, b) => b.data.localeCompare(a.data) || b.id.localeCompare(a.id));
  box.innerHTML = lista.length ? lista.map(c => {
    const g = gestante(c.gestanteId);
    const sem = g.dum ? LojaDB.semanaNaData(g, c.data) : null;
    return `<div class="card clicavel" data-cs="${c.id}"><div class="linha-flex"><div><div class="nome">${esc(g.nome)}</div>
    <div class="sub">${fmtData(c.data)}${sem !== null && sem !== undefined ? ' · ' + sem + ' semanas' : ''}${c.obs ? ' · ' + esc(c.obs) : ''}</div></div>
    <span class="valor">${fmtNum(c.peso)} kg</span></div>
    <div class="sub">Pressão ${c.paSys || '—'}/${c.paDia || '—'} · altura uterina ${fmtNum(c.alturaUterina)} cm · BCF ${c.bcf || '—'} bpm · edema ${esc(c.edema || 'não')}</div></div>`;
  }).join('') : `<div class="card vazio">Nenhuma consulta encontrada.</div>`;
  box.querySelectorAll('[data-cs]').forEach(el => el.addEventListener('click', () => abrirConsulta(el.dataset.cs)));
}

/* ------- Ficha ------- */
let fichaId = '';
function preencherFicha() {
  const sel = $('#fichaGestante');
  sel.innerHTML = db.gestantes.map(g => `<option value="${g.id}">${esc(g.nome)}</option>`).join('');
  if (db.gestantes.some(g => g.id === fichaId)) sel.value = fichaId; else fichaId = sel.value;
}
function renderFicha() {
  preencherFicha();
  const g = LojaDB.gestante(db, fichaId);
  const cab = $('#fichaCabecalho'), graf = $('#fichaGrafico'), marcos = $('#listaMarcos'), hist = $('#fichaHistorico');
  if (!g) { cab.innerHTML = '<div class="vazio">Cadastre uma gestante para ver a ficha.</div>'; graf.innerHTML = ''; marcos.innerHTML = ''; hist.innerHTML = ''; return; }
  const ig = LojaDB.idadeGestacional(g);
  const dppISO = LojaDB.dpp(g);
  const faltam = LojaDB.diffDias(hoje(), dppISO);
  cab.innerHTML = `<div class="linha-flex"><span class="nome" style="font-size:17px">${esc(g.nome)}</span><span class="ig-selo">${ig ? ig.semanas + ' semanas' : ''}</span></div>
  <div class="ig-grande">${LojaDB.textoIG(ig)}</div>
  <div class="sub">DPP: <strong>${fmtData(dppISO)}</strong>${faltam >= 0 ? ' · faltam ' + faltam + ' dia' + (faltam === 1 ? '' : 's') : ' · DPP há ' + Math.abs(faltam) + ' dias'}</div>
  <div class="sub">DUM ${fmtData(g.dum)}${g.tipoSanguineo ? ' · sangue ' + esc(g.tipoSanguineo) : ''}${g.convenio ? ' · ' + esc(g.convenio) : ''}${g.medico ? ' · ' + esc(g.medico) : ''}</div>`;
  const cs = LojaDB.consultasDe(db, g.id);
  const pontos = cs.filter(c => Number(c.peso) > 0).map(c => ({ data: c.data, valor: c.peso }));
  graf.innerHTML = LojaDB.graficoSVG(pontos, 'kg');
  const ms = LojaDB.marcosDe(db, g.id);
  marcos.innerHTML = ms.length ? ms.map(m => {
    const estado = m.feito ? '<span class="badge b-ok">feito' + (m.dataFeito ? ' em ' + fmtData(m.dataFeito) : '') + '</span>'
      : (ig && ig.semanas > m.ate) ? '<span class="badge b-vencido">janela vencida</span>'
      : (ig && ig.semanas >= m.de) ? '<span class="badge b-alerta">na janela</span>' : '<span class="badge">aguardando</span>';
    return `<div class="card marco-item"><div class="linha-flex"><div><div class="nome">${esc(m.titulo)}</div><div class="sub">janela: ${m.de} a ${m.ate} semanas</div></div>${estado}</div>
    <button type="button" class="btn mini ${m.feito ? 'ghost' : ''}" data-marco="${m.id}">${m.feito ? 'Desfazer' : 'Marcar como feito'}</button></div>`;
  }).join('') : `<div class="card vazio">Nenhum marco para esta gestante.</div>`;
  marcos.querySelectorAll('[data-marco]').forEach(b => b.addEventListener('click', () => {
    const m = db.marcos.find(x => x.id === b.dataset.marco);
    if (!m) return;
    m.feito = !m.feito;
    m.dataFeito = m.feito ? hoje() : '';
    save(); renderFicha(); renderGestantes(); renderAlertas();
    toast(m.feito ? 'Marco marcado como feito.' : 'Marco desfeito.');
  }));
  hist.innerHTML = cs.length ? cs.slice().reverse().map(c => {
    const sem = LojaDB.semanaNaData(g, c.data);
    return `<div class="card clicavel" data-cs="${c.id}"><div class="linha-flex"><span>${fmtData(c.data)}${sem !== null ? ' · ' + sem + ' sem.' : ''}${c.obs ? ' · ' + esc(c.obs) : ''}</span><span class="valor">${fmtNum(c.peso)} kg</span></div>
    <div class="sub">Pressão ${c.paSys || '—'}/${c.paDia || '—'} · AU ${fmtNum(c.alturaUterina)} cm · BCF ${c.bcf || '—'} bpm</div></div>`;
  }).join('') : `<div class="card vazio">Nenhuma consulta registrada ainda.</div>`;
  hist.querySelectorAll('[data-cs]').forEach(el => el.addEventListener('click', () => abrirConsulta(el.dataset.cs)));
}

/* ------- Biz / tema ------- */
function aplicarBiz() {
  document.documentElement.style.setProperty('--cor', db.biz.cor);
  aplicarTema();
  document.querySelector('meta[name=theme-color]').setAttribute('content', db.biz.cor);
  $('#bizName').textContent = db.biz.nome;
  const caixa = $('#logoBox');
  if (db.biz.logoImg) { caixa.innerHTML = `<img src="${db.biz.logoImg}" alt="">`; } else { caixa.textContent = db.biz.logo || db.biz.nome.slice(0, 2).toUpperCase(); }
  const prev = $('#logoPreview');
  if (prev) { if (db.biz.logoImg) { prev.innerHTML = `<img src="${db.biz.logoImg}" alt="">`; } else { prev.textContent = db.biz.logo || db.biz.nome.slice(0, 2).toUpperCase(); } }
  const btnLogo = $('#btnRemoverLogo'); if (btnLogo) btnLogo.hidden = !db.biz.logoImg;
  $('#bizNomeInput').value = db.biz.nome; $('#bizLogoInput').value = db.biz.logo || ''; $('#bizCorInput').value = db.biz.cor;
  const da = $('#diasAlertaInput'); if (da) da.value = db.config.diasAlerta;
  document.title = db.biz.nome + ' — Acompanhamento Gestacional';
}
function renderTudo() { aplicarBiz(); renderAlertas(); renderGestantes(); renderConsultas(); renderFicha(); }

/* ------- Gestante (cadastro) ------- */
let fotoTemp = '';
function mostrarFotoGestante() {
  const img = $('#geFotoPreview'), av = $('#geFotoAvatar');
  if (fotoTemp) { img.src = fotoTemp; img.hidden = false; av.hidden = true; }
  else { img.hidden = true; av.hidden = false; const n = $('#geNome').value.trim(); av.textContent = n ? n.split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase() : '?'; }
  $('#btnRemoverFoto').hidden = !fotoTemp;
}
function abrirGestante(id) {
  const g = db.gestantes.find(x => x.id === id);
  $('#dlgGestanteTitulo').textContent = g ? 'Editar gestante' : 'Nova gestante';
  $('#geId').value = g ? g.id : ''; $('#geNome').value = g ? g.nome : ''; $('#geFone').value = g ? (g.fone || '') : '';
  $('#geCodigo').value = g ? (g.codigo || '') : ''; $('#geDum').value = g ? (g.dum || '') : '';
  $('#geSangue').value = g ? (g.tipoSanguineo || '') : ''; $('#geConvenio').value = g ? (g.convenio || '') : '';
  $('#geMedico').value = g ? (g.medico || '') : ''; $('#geOrientacoes').value = g ? (g.orientacoes || '') : ''; $('#geObs').value = g ? (g.obs || '') : '';
  fotoTemp = g ? (g.foto || '') : '';
  mostrarFotoGestante();
  $('#btnExcluirGestante').hidden = !g;
  $('#dlgGestante').showModal();
}
$('#geNome').addEventListener('input', () => { if (!fotoTemp) mostrarFotoGestante(); });
$('#fileFotoGestante').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  LojaDB.reduzirImagem(f, 800, url => { if (url) { fotoTemp = url; mostrarFotoGestante(); } else toast('Não foi possível ler a imagem.'); });
  e.target.value = '';
});
$('#btnRemoverFoto').addEventListener('click', () => { fotoTemp = ''; mostrarFotoGestante(); });
$('#formGestante').addEventListener('submit', e => {
  e.preventDefault();
  const id = $('#geId').value;
  let codigo = $('#geCodigo').value.replace(/\D/g, '');
  if (codigo && codigo.length !== 4) { toast('O código de acesso precisa ter 4 dígitos.'); return; }
  if (!codigo) codigo = String(Math.floor(1000 + Math.random() * 9000));
  const dados = { nome: $('#geNome').value.trim(), fone: $('#geFone').value.replace(/\D/g, ''), codigo, dum: $('#geDum').value, tipoSanguineo: $('#geSangue').value.trim(), convenio: $('#geConvenio').value.trim(), medico: $('#geMedico').value.trim(), orientacoes: $('#geOrientacoes').value.trim(), obs: $('#geObs').value.trim(), foto: fotoTemp };
  if (!dados.nome) { toast('Informe o nome.'); return; }
  if (!dados.dum) { toast('Informe a DUM: é dela que saem a idade gestacional e a DPP.'); return; }
  if (id) { Object.assign(db.gestantes.find(g => g.id === id), dados); }
  else {
    const nova = { id: uid(), ...dados };
    db.gestantes.push(nova);
    db.marcos = db.marcos.concat(LojaDB.criarMarcos(nova.id));
  }
  save(); $('#dlgGestante').close(); renderTudo(); toast('Gestante salva. Código de acesso dela: ' + codigo);
});
$('#btnExcluirGestante').addEventListener('click', async () => {
  const id = $('#geId').value;
  if (!await confirmarAcao('Excluir esta gestante, as consultas e os marcos dela?', 'Excluir')) return;
  db.gestantes = db.gestantes.filter(g => g.id !== id);
  db.consultas = db.consultas.filter(c => c.gestanteId !== id);
  db.marcos = db.marcos.filter(m => m.gestanteId !== id);
  if (fichaId === id) fichaId = '';
  save(); $('#dlgGestante').close(); renderTudo(); toast('Gestante excluída.');
});

/* ------- Consulta ------- */
function preencherSelectConsulta() {
  $('#csGestante').innerHTML = db.gestantes.map(g => `<option value="${g.id}">${esc(g.nome)}</option>`).join('');
}
function abrirConsulta(id) {
  if (!db.gestantes.length) { toast('Cadastre uma gestante primeiro.'); return; }
  preencherSelectConsulta();
  const c = db.consultas.find(x => x.id === id);
  $('#dlgConsultaTitulo').textContent = c ? 'Editar consulta' : 'Nova consulta';
  $('#csId').value = c ? c.id : '';
  if (c) {
    $('#csGestante').value = c.gestanteId; $('#csData').value = c.data; $('#csPeso').value = c.peso ?? '';
    $('#csPaSys').value = c.paSys ?? ''; $('#csPaDia').value = c.paDia ?? ''; $('#csAltura').value = c.alturaUterina ?? '';
    $('#csBcf').value = c.bcf ?? ''; $('#csEdema').value = c.edema || 'não'; $('#csObs').value = c.obs || '';
  } else {
    if ($('#filtroGestante').value) $('#csGestante').value = $('#filtroGestante').value;
    else if (fichaId) $('#csGestante').value = fichaId;
    $('#csData').value = hoje(); $('#csPeso').value = ''; $('#csPaSys').value = ''; $('#csPaDia').value = '';
    $('#csAltura').value = ''; $('#csBcf').value = ''; $('#csEdema').value = 'não'; $('#csObs').value = '';
  }
  $('#btnExcluirConsulta').hidden = !c;
  $('#dlgConsulta').showModal();
}
$('#formConsulta').addEventListener('submit', e => {
  e.preventDefault();
  const id = $('#csId').value;
  const num = v => { const n = Number(v); return isFinite(n) && v !== '' ? n : null; };
  const dados = { gestanteId: $('#csGestante').value, data: $('#csData').value, peso: num($('#csPeso').value), paSys: num($('#csPaSys').value), paDia: num($('#csPaDia').value), alturaUterina: num($('#csAltura').value), bcf: num($('#csBcf').value), edema: $('#csEdema').value, obs: $('#csObs').value.trim() };
  if (!dados.gestanteId || !dados.data) { toast('Escolha a gestante e a data.'); return; }
  if (id) Object.assign(db.consultas.find(c => c.id === id), dados); else db.consultas.push({ id: uid(), ...dados });
  save(); $('#dlgConsulta').close(); renderTudo(); toast('Consulta salva.');
});
$('#btnExcluirConsulta').addEventListener('click', async () => { if(!await confirmarAcao('Excluir esta consulta?', 'Excluir')) return;
  db.consultas = db.consultas.filter(c => c.id !== $('#csId').value);
  save(); $('#dlgConsulta').close(); renderTudo(); toast('Consulta excluída.');
});

/* ------- Relatório ------- */
$('#btnRelatorio').addEventListener('click', () => {
  if (!fichaId) { toast('Selecione uma gestante.'); return; }
  $('#relatorioPrint').innerHTML = LojaDB.montarRelatorio(db, fichaId);
  window.print();
});

/* ------- Navegação e menu ------- */
document.querySelectorAll('.tabbar button').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.tabbar button').forEach(x => x.classList.toggle('ativa', x === b));
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('ativa', v.id === 'view-' + b.dataset.view));
  window.scrollTo({ top: 0 });
}));
function ativarView(nome) { document.querySelectorAll('.tabbar button').forEach(x => x.classList.toggle('ativa', x.dataset.view === nome)); document.querySelectorAll('.view').forEach(v => v.classList.toggle('ativa', v.id === 'view-' + nome)); window.scrollTo({ top: 0 }); }
const menuTopoEl = $('#menuTopo'), menuOverlayEl = $('#menuOverlay'), btnMenuEl = $('#btnMenuTopo'), btnFecharMenuEl = $('#btnFecharMenu');
let menuTimer;
function abrirMenu() { clearTimeout(menuTimer); menuOverlayEl.hidden = false; menuTopoEl.hidden = false; btnMenuEl.setAttribute('aria-expanded', 'true'); document.body.classList.add('menu-aberto'); requestAnimationFrame(() => requestAnimationFrame(() => { menuOverlayEl.classList.add('aberto'); menuTopoEl.classList.add('aberto'); })); }
function fecharMenu() { if (menuTopoEl.hidden) return; menuOverlayEl.classList.remove('aberto'); menuTopoEl.classList.remove('aberto'); btnMenuEl.setAttribute('aria-expanded', 'false'); document.body.classList.remove('menu-aberto'); clearTimeout(menuTimer); menuTimer = setTimeout(() => { menuOverlayEl.hidden = true; menuTopoEl.hidden = true; }, 260); }
let viewAnterior = 'gestantes';
function abrirGuia() { const atual = document.querySelector('.view.ativa'); if (atual && atual.id !== 'view-guia') viewAnterior = atual.id.replace('view-', ''); ativarView('guia'); }
btnMenuEl.addEventListener('click', e => { e.stopPropagation(); if (menuTopoEl.classList.contains('aberto')) fecharMenu(); else abrirMenu(); });
menuOverlayEl.addEventListener('click', fecharMenu);
btnFecharMenuEl.addEventListener('click', fecharMenu);
document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharMenu(); });
$('#menuGuia').addEventListener('click', () => { fecharMenu(); abrirGuia(); });
$('#menuAjustes').addEventListener('click', () => { fecharMenu(); ativarView('ajustes'); });
$('#btnVoltarGuia').addEventListener('click', () => ativarView(viewAnterior));
$('#btnNovoTopo').addEventListener('click', () => abrirConsulta(null));
$('#btnNovaGestante').addEventListener('click', () => abrirGestante(null));
$('#btnNovaConsulta').addEventListener('click', () => abrirConsulta(null));
$('#buscaGestante').addEventListener('input', renderGestantes);
$('#filtroGestante').addEventListener('change', renderConsultas);
$('#fichaGestante').addEventListener('change', e => { fichaId = e.target.value; renderFicha(); });
document.querySelectorAll('[data-fechar]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));

/* ------- Personalização e dados ------- */
const CORES = ['#c14b7e', '#ea580c', '#059669', '#0ea5e9', '#7c3aed', '#db2777', '#111827', '#0f766e'];
$('#swatches').innerHTML = CORES.map(c => `<button type="button" style="background:${c}" data-cor="${c}" aria-label="Cor ${c}"></button>`).join('');
$('#swatches').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { $('#bizCorInput').value = b.dataset.cor; }));
$('#formBiz').addEventListener('submit', e => {
  e.preventDefault();
  db.biz.nome = $('#bizNomeInput').value.trim() || db.biz.nome;
  db.biz.logo = ($('#bizLogoInput').value.trim() || db.biz.nome.slice(0, 2)).toUpperCase();
  db.biz.cor = $('#bizCorInput').value; save(); aplicarBiz(); toast('Personalização salva.');
});
$('#fileLogo').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  LojaDB.reduzirImagem(f, 800, url => { if (url) { db.biz.logoImg = url; save(); aplicarBiz(); toast('Logomarca salva.'); } else toast('Não foi possível ler a imagem.'); });
  e.target.value = '';
});
$('#btnRemoverLogo').addEventListener('click', () => { db.biz.logoImg = ''; save(); aplicarBiz(); toast('Logomarca removida.'); });
$('#formAlerta').addEventListener('submit', e => {
  e.preventDefault();
  const n = Number($('#diasAlertaInput').value);
  db.config.diasAlerta = (n > 0) ? Math.round(n) : 21;
  save(); renderTudo(); toast('Lembrete atualizado.');
});
$('#btnBackup').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'gestacional-backup.json'; a.click(); URL.revokeObjectURL(a.href);
  toast('Backup exportado.');
});
$('#fileRestore').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  f.text().then(t => { try { const novo = JSON.parse(t); if (!novo.biz || !Array.isArray(novo.gestantes)) throw 0; db = LojaDB.normalizar(novo); save(); renderTudo(); toast('Backup restaurado.'); } catch (_) { toast('Arquivo de backup inválido.'); } });
});
$('#btnReset').addEventListener('click', async () => { if(!ArkStorage.isDemo) return; if (await confirmarAcao('Apagar todos os dados e voltar à demonstração?', 'Apagar tudo')) { ArkStorage.local.removeItem(LojaDB.KEY); db = LojaDB.getDb(); fichaId = ''; renderTudo(); toast('Demonstração restaurada.'); } });

/* ------- Tema ------- */
function normalizarTema() { if (db && db.biz && !['auto', 'claro', 'escuro'].includes(db.biz.tema)) db.biz.tema = 'claro'; }
function aplicarTema() {
  normalizarTema(); if (!db || !db.biz) return;
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const t = db.biz.tema === 'escuro' ? 'escuro' : db.biz.tema === 'claro' ? 'claro' : db.biz.tema === 'auto' ? (mq && mq.matches ? 'escuro' : 'claro') : 'claro';
  document.documentElement.setAttribute('data-tema', t);
  document.querySelectorAll('#segTema button').forEach(b => b.classList.toggle('ativa', b.dataset.tema === db.biz.tema));
}
if (window.matchMedia) { const mqT = window.matchMedia('(prefers-color-scheme: dark)'); if (mqT.addEventListener) mqT.addEventListener('change', () => { if (db && db.biz && (db.biz.tema || 'auto') === 'auto') aplicarTema(); }); }
document.querySelectorAll('#segTema button').forEach(b => b.addEventListener('click', () => { db.biz.tema = b.dataset.tema; save(); aplicarTema(); toast('Aparência atualizada.'); }));

/* ------- Início ------- */
renderTudo();
if ('serviceWorker' in navigator) { navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {}); }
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
