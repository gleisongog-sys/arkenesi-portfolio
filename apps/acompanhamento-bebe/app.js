'use strict';
/* Primeiro Ano do Bebê — painel do profissional.
   O estado vive na LojaDB (compartilhada com a página da família). */
const $ = s => document.querySelector(s);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const hoje = () => LojaDB.hojeISO();
const esc = LojaDB.esc, fmtNum = LojaDB.fmtNum, fmtData = LojaDB.fmtData;

let db = LojaDB.getDb();
function save() { LojaDB.saveDb(db); }
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2200); }
const bebe = id => LojaDB.bebe(db, id) || { nome: '(removido)' };

function seloAlerta(a) {
  if (a.tipo === 'sem-consulta') return `<span class="badge b-alerta">${esc(a.texto)}</span>`;
  if (a.tipo === 'um-ano') return `<span class="badge b-reta">${esc(a.texto)}</span>`;
  if (a.tipo === 'marco-vencido') return `<span class="badge b-vencido">${esc(a.texto)}</span>`;
  return `<span class="badge">${esc(a.texto)}</span>`;
}

/* ------- Bebês ------- */
function renderBebes() {
  const q = ($('#buscaBebe').value || '').toLowerCase();
  const box = $('#listaBebes');
  const lista = db.bebes.filter(b => b.nome.toLowerCase().includes(q))
    .slice().sort((a, b) => (LojaDB.idade(a)?.total ?? 1e9) - (LojaDB.idade(b)?.total ?? 1e9));
  box.innerHTML = lista.length ? lista.map(b => {
    const i = LojaDB.idade(b);
    const foto = b.foto ? `<img class="foto-mini" src="${b.foto}" alt="">` : `<span class="foto-mini foto-mini-txt">${esc(b.nome.trim().split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase())}</span>`;
    const alertas = LojaDB.alertasDe(db, b);
    return `<div class="card clicavel" data-bb="${b.id}"><div class="linha-flex"><span class="pessoa-id">${foto}<span class="nome">${esc(b.nome)}</span></span><span class="ig-selo">${i ? (i.meses === 0 ? i.total + ' dias' : i.meses + (i.meses === 1 ? ' mês' : ' meses')) : '—'}</span></div>
    <div class="sub"><strong>${LojaDB.textoIdade(i)}</strong> · nasceu em ${fmtData(b.nascimento)}${b.pediatra ? ' · ' + esc(b.pediatra) : ''}</div>
    ${alertas.length ? `<div class="selos">${alertas.map(seloAlerta).join('')}</div>` : ''}
    ${b.obs ? `<div class="sub">${esc(b.obs)}</div>` : ''}</div>`;
  }).join('') : `<div class="card vazio">Nenhum bebê encontrado.</div>`;
  box.querySelectorAll('[data-bb]').forEach(el => el.addEventListener('click', () => abrirBebe(el.dataset.bb)));
}

/* ------- Alertas consolidados ------- */
function renderAlertas() {
  const box = $('#alertaBebes');
  if (!box) return;
  const semConsulta = [], umAno = [];
  db.bebes.forEach(b => {
    LojaDB.alertasDe(db, b).forEach(a => {
      if (a.tipo === 'sem-consulta') semConsulta.push({ b, a });
      if (a.tipo === 'um-ano') umAno.push({ b, a });
    });
  });
  if (!semConsulta.length && !umAno.length) { box.innerHTML = ''; return; }
  let html = `<div class="card alerta-card"><div class="nome" style="margin-bottom:8px">⏰ Atenção no primeiro ano</div>`;
  html += semConsulta.map(({ b, a }) => {
    const link = LojaDB.linkWhatsAppRetorno(db, b, a.dias);
    const cs = LojaDB.consultasDe(db, b.id);
    const quando = cs.length ? `última consulta em ${fmtData(cs[cs.length - 1].data)} · há ${a.dias} dias` : 'nenhuma consulta registrada ainda';
    return `<div class="linha-flex atraso-linha"><div><div class="nome">${esc(b.nome)}</div><div class="sub">${quando}</div></div>
    ${link ? `<a class="btn mini" href="${link}" target="_blank" rel="noopener">Chamar no WhatsApp</a>` : `<span class="sub">sem WhatsApp cadastrado</span>`}</div>`;
  }).join('');
  html += umAno.map(({ b }) => {
    return `<div class="linha-flex atraso-linha"><div><div class="nome">${esc(b.nome)}</div><div class="sub">faz 1 ano em ${fmtData(LojaDB.umAno(b))}: consulta de 12 meses e tríplice viral na janela</div></div><span class="badge b-reta">1 ano chegando</span></div>`;
  }).join('');
  box.innerHTML = html + `</div>`;
}

/* ------- Consultas ------- */
function preencherFiltro() {
  const f = $('#filtroBebe');
  const v = f.value;
  f.innerHTML = `<option value="">Todos os bebês</option>` + db.bebes.map(b => `<option value="${b.id}">${esc(b.nome)}</option>`).join('');
  if (db.bebes.some(b => b.id === v)) f.value = v;
}
function linhaConsulta(c, b) {
  const ib = b && b.nascimento ? LojaDB.idade(b, c.data) : null;
  return `<div class="sub">${fmtData(c.data)}${ib ? ' · ' + LojaDB.textoIdade(ib) : ''}${c.obs ? ' · ' + esc(c.obs) : ''}</div>`;
}
function renderConsultas() {
  preencherFiltro();
  const box = $('#listaConsultas');
  const lista = LojaDB.consultasDe(db, $('#filtroBebe').value || null)
    .slice().sort((a, b) => b.data.localeCompare(a.data) || b.id.localeCompare(a.id));
  box.innerHTML = lista.length ? lista.map(c => {
    const b = bebe(c.bebeId);
    return `<div class="card clicavel" data-cs="${c.id}"><div class="linha-flex"><div><div class="nome">${esc(b.nome)}</div>
    ${linhaConsulta(c, b)}</div>
    <span class="valor">${fmtNum(c.peso)} kg</span></div>
    <div class="sub">Altura ${fmtNum(c.altura)} cm · perímetro cefálico ${fmtNum(c.perimetro)} cm</div></div>`;
  }).join('') : `<div class="card vazio">Nenhuma consulta encontrada.</div>`;
  box.querySelectorAll('[data-cs]').forEach(el => el.addEventListener('click', () => abrirConsulta(el.dataset.cs)));
}

/* ------- Ficha ------- */
let fichaId = '';
function preencherFicha() {
  const sel = $('#fichaBebe');
  sel.innerHTML = db.bebes.map(b => `<option value="${b.id}">${esc(b.nome)}</option>`).join('');
  if (db.bebes.some(b => b.id === fichaId)) sel.value = fichaId; else fichaId = sel.value;
}
function renderFicha() {
  preencherFicha();
  const b = LojaDB.bebe(db, fichaId);
  const cab = $('#fichaCabecalho'), graf = $('#fichaGrafico'), marcos = $('#listaMarcos'), hist = $('#fichaHistorico');
  if (!b) { cab.innerHTML = '<div class="vazio">Cadastre um bebê para ver a ficha.</div>'; graf.innerHTML = ''; marcos.innerHTML = ''; hist.innerHTML = ''; return; }
  const i = LojaDB.idade(b);
  cab.innerHTML = `<div class="linha-flex"><span class="nome" style="font-size:17px">${esc(b.nome)}</span><span class="ig-selo">${i ? LojaDB.textoIdade(i) : ''}</span></div>
  <div class="ig-grande">${LojaDB.textoIdade(i)}</div>
  <div class="sub">Nasceu em <strong>${fmtData(b.nascimento)}</strong> · faz 1 ano em ${fmtData(LojaDB.umAno(b))}</div>
  <div class="sub">${b.responsavel ? 'Responsável: ' + esc(b.responsavel) : ''}${b.tipoSanguineo ? ' · sangue ' + esc(b.tipoSanguineo) : ''}${b.convenio ? ' · ' + esc(b.convenio) : ''}${b.pediatra ? ' · ' + esc(b.pediatra) : ''}</div>`;
  const cs = LojaDB.consultasDe(db, b.id);
  const pontos = cs.filter(c => Number(c.peso) > 0).map(c => ({ data: c.data, valor: c.peso }));
  graf.innerHTML = LojaDB.graficoSVG(pontos, 'kg');
  const ms = LojaDB.marcosDe(db, b.id);
  marcos.innerHTML = ms.length ? ms.map(m => {
    const estado = m.feito ? '<span class="badge b-ok">feito' + (m.dataFeito ? ' em ' + fmtData(m.dataFeito) : '') + '</span>'
      : (i && i.mesesFloat > m.ate) ? '<span class="badge b-vencido">janela vencida</span>'
      : (i && i.mesesFloat >= m.de) ? '<span class="badge b-alerta">na janela</span>' : '<span class="badge">aguardando</span>';
    const tipo = m.tipo === 'vacina' ? 'vacina' : 'desenvolvimento';
    return `<div class="card marco-item"><div class="linha-flex"><div><div class="nome">${esc(m.titulo)}</div><div class="sub">${tipo} · por volta de ${m.de}${m.ate !== m.de ? ' a ' + m.ate : ''} ${m.ate === 1 ? 'mês' : 'meses'}</div></div>${estado}</div>
    <button type="button" class="btn mini ${m.feito ? 'ghost' : ''}" data-marco="${m.id}">${m.feito ? 'Desfazer' : 'Marcar como feito'}</button></div>`;
  }).join('') : `<div class="card vazio">Nenhum marco para este bebê.</div>`;
  marcos.querySelectorAll('[data-marco]').forEach(btn => btn.addEventListener('click', () => {
    const m = db.marcos.find(x => x.id === btn.dataset.marco);
    if (!m) return;
    m.feito = !m.feito;
    m.dataFeito = m.feito ? hoje() : '';
    save(); renderFicha(); renderBebes(); renderAlertas();
    toast(m.feito ? 'Marco marcado como feito.' : 'Marco desfeito.');
  }));
  hist.innerHTML = cs.length ? cs.slice().reverse().map(c => {
    return `<div class="card clicavel" data-cs="${c.id}"><div class="linha-flex"><span>${fmtData(c.data)}${c.obs ? ' · ' + esc(c.obs) : ''}</span><span class="valor">${fmtNum(c.peso)} kg</span></div>
    <div class="sub">Altura ${fmtNum(c.altura)} cm · perímetro cefálico ${fmtNum(c.perimetro)} cm</div></div>`;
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
  document.title = db.biz.nome + ' — Primeiro Ano do Bebê';
}
function renderTudo() { aplicarBiz(); renderAlertas(); renderBebes(); renderConsultas(); renderFicha(); }

/* ------- Bebê (cadastro) ------- */
let fotoTemp = '';
function mostrarFotoBebe() {
  const img = $('#bbFotoPreview'), av = $('#bbFotoAvatar');
  if (fotoTemp) { img.src = fotoTemp; img.hidden = false; av.hidden = true; }
  else { img.hidden = true; av.hidden = false; const n = $('#bbNome').value.trim(); av.textContent = n ? n.split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase() : '?'; }
  $('#btnRemoverFoto').hidden = !fotoTemp;
}
function abrirBebe(id) {
  const b = db.bebes.find(x => x.id === id);
  $('#dlgBebeTitulo').textContent = b ? 'Editar bebê' : 'Novo bebê';
  $('#bbId').value = b ? b.id : ''; $('#bbNome').value = b ? b.nome : ''; $('#bbResponsavel').value = b ? (b.responsavel || '') : '';
  $('#bbFone').value = b ? (b.fone || '') : ''; $('#bbCodigo').value = b ? (b.codigo || '') : ''; $('#bbNascimento').value = b ? (b.nascimento || '') : '';
  $('#bbSangue').value = b ? (b.tipoSanguineo || '') : ''; $('#bbConvenio').value = b ? (b.convenio || '') : '';
  $('#bbPediatra').value = b ? (b.pediatra || '') : ''; $('#bbOrientacoes').value = b ? (b.orientacoes || '') : ''; $('#bbObs').value = b ? (b.obs || '') : '';
  fotoTemp = b ? (b.foto || '') : '';
  mostrarFotoBebe();
  $('#btnExcluirBebe').hidden = !b;
  $('#dlgBebe').showModal();
}
$('#bbNome').addEventListener('input', () => { if (!fotoTemp) mostrarFotoBebe(); });
$('#fileFotoBebe').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  LojaDB.reduzirImagem(f, 800, url => { if (url) { fotoTemp = url; mostrarFotoBebe(); } else toast('Não foi possível ler a imagem.'); });
  e.target.value = '';
});
$('#btnRemoverFoto').addEventListener('click', () => { fotoTemp = ''; mostrarFotoBebe(); });
$('#formBebe').addEventListener('submit', e => {
  e.preventDefault();
  const id = $('#bbId').value;
  let codigo = $('#bbCodigo').value.replace(/\D/g, '');
  if (codigo && codigo.length !== 4) { toast('O código de acesso precisa ter 4 dígitos.'); return; }
  if (!codigo) codigo = String(Math.floor(1000 + Math.random() * 9000));
  const dados = { nome: $('#bbNome').value.trim(), responsavel: $('#bbResponsavel').value.trim(), fone: $('#bbFone').value.replace(/\D/g, ''), codigo, nascimento: $('#bbNascimento').value, tipoSanguineo: $('#bbSangue').value.trim(), convenio: $('#bbConvenio').value.trim(), pediatra: $('#bbPediatra').value.trim(), orientacoes: $('#bbOrientacoes').value.trim(), obs: $('#bbObs').value.trim(), foto: fotoTemp };
  if (!dados.nome) { toast('Informe o nome do bebê.'); return; }
  if (!dados.nascimento) { toast('Informe a data de nascimento: é dela que saem a idade e as janelas.'); return; }
  if (id) { Object.assign(db.bebes.find(b => b.id === id), dados); }
  else {
    const novo = { id: uid(), ...dados };
    db.bebes.push(novo);
    db.marcos = db.marcos.concat(LojaDB.criarMarcos(novo.id));
  }
  save(); $('#dlgBebe').close(); renderTudo(); toast('Bebê salvo. Código da família: ' + codigo);
});
$('#btnExcluirBebe').addEventListener('click', async () => {
  const id = $('#bbId').value;
  if (!await confirmarAcao('Excluir este bebê, as consultas e os marcos dele?', 'Excluir')) return;
  db.bebes = db.bebes.filter(b => b.id !== id);
  db.consultas = db.consultas.filter(c => c.bebeId !== id);
  db.marcos = db.marcos.filter(m => m.bebeId !== id);
  if (fichaId === id) fichaId = '';
  save(); $('#dlgBebe').close(); renderTudo(); toast('Bebê excluído.');
});

/* ------- Consulta ------- */
function preencherSelectConsulta() {
  $('#csBebe').innerHTML = db.bebes.map(b => `<option value="${b.id}">${esc(b.nome)}</option>`).join('');
}
function abrirConsulta(id) {
  if (!db.bebes.length) { toast('Cadastre um bebê primeiro.'); return; }
  preencherSelectConsulta();
  const c = db.consultas.find(x => x.id === id);
  $('#dlgConsultaTitulo').textContent = c ? 'Editar consulta' : 'Nova consulta';
  $('#csId').value = c ? c.id : '';
  if (c) {
    $('#csBebe').value = c.bebeId; $('#csData').value = c.data; $('#csPeso').value = c.peso ?? '';
    $('#csAltura').value = c.altura ?? ''; $('#csPerimetro').value = c.perimetro ?? ''; $('#csObs').value = c.obs || '';
  } else {
    if ($('#filtroBebe').value) $('#csBebe').value = $('#filtroBebe').value;
    else if (fichaId) $('#csBebe').value = fichaId;
    $('#csData').value = hoje(); $('#csPeso').value = ''; $('#csAltura').value = ''; $('#csPerimetro').value = ''; $('#csObs').value = '';
  }
  $('#btnExcluirConsulta').hidden = !c;
  $('#dlgConsulta').showModal();
}
$('#formConsulta').addEventListener('submit', e => {
  e.preventDefault();
  const id = $('#csId').value;
  const num = v => { const n = Number(v); return isFinite(n) && v !== '' ? n : null; };
  const dados = { bebeId: $('#csBebe').value, data: $('#csData').value, peso: num($('#csPeso').value), altura: num($('#csAltura').value), perimetro: num($('#csPerimetro').value), obs: $('#csObs').value.trim() };
  if (!dados.bebeId || !dados.data) { toast('Escolha o bebê e a data.'); return; }
  if (id) Object.assign(db.consultas.find(c => c.id === id), dados); else db.consultas.push({ id: uid(), ...dados });
  save(); $('#dlgConsulta').close(); renderTudo(); toast('Consulta salva.');
});
$('#btnExcluirConsulta').addEventListener('click', async () => { if(!await confirmarAcao('Excluir esta consulta?', 'Excluir')) return;
  db.consultas = db.consultas.filter(c => c.id !== $('#csId').value);
  save(); $('#dlgConsulta').close(); renderTudo(); toast('Consulta excluída.');
});

/* ------- Relatório ------- */
$('#btnRelatorio').addEventListener('click', () => {
  if (!fichaId) { toast('Selecione um bebê.'); return; }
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
let viewAnterior = 'bebes';
function abrirGuia() { const atual = document.querySelector('.view.ativa'); if (atual && atual.id !== 'view-guia') viewAnterior = atual.id.replace('view-', ''); ativarView('guia'); }
btnMenuEl.addEventListener('click', e => { e.stopPropagation(); if (menuTopoEl.classList.contains('aberto')) fecharMenu(); else abrirMenu(); });
menuOverlayEl.addEventListener('click', fecharMenu);
btnFecharMenuEl.addEventListener('click', fecharMenu);
document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharMenu(); });
$('#menuGuia').addEventListener('click', () => { fecharMenu(); abrirGuia(); });
$('#menuAjustes').addEventListener('click', () => { fecharMenu(); ativarView('ajustes'); });
$('#btnVoltarGuia').addEventListener('click', () => ativarView(viewAnterior));
$('#btnNovoTopo').addEventListener('click', () => abrirConsulta(null));
$('#btnNovoBebe').addEventListener('click', () => abrirBebe(null));
$('#btnNovaConsulta').addEventListener('click', () => abrirConsulta(null));
$('#buscaBebe').addEventListener('input', renderBebes);
$('#filtroBebe').addEventListener('change', renderConsultas);
$('#fichaBebe').addEventListener('change', e => { fichaId = e.target.value; renderFicha(); });
document.querySelectorAll('[data-fechar]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));

/* ------- Personalização e dados ------- */
const CORES = ['#2a9d8f', '#c14b7e', '#0ea5e9', '#7c3aed', '#db2777', '#059669', '#111827', '#b45309'];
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
  db.config.diasAlerta = (n > 0) ? Math.round(n) : 35;
  save(); renderTudo(); toast('Lembrete atualizado.');
});
$('#btnBackup').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'bebe-backup.json'; a.click(); URL.revokeObjectURL(a.href);
  toast('Backup exportado.');
});
$('#fileRestore').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  f.text().then(t => { try { const novo = JSON.parse(t); if (!novo.biz || !Array.isArray(novo.bebes)) throw 0; db = LojaDB.normalizar(novo); save(); renderTudo(); toast('Backup restaurado.'); } catch (_) { toast('Arquivo de backup inválido.'); } });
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
