'use strict';
/* Meu Bebê · Primeiro Ano — diário pessoal da mãe. Estado na LojaDB. */
const $ = s => document.querySelector(s);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const hoje = () => LojaDB.hojeISO();
const esc = LojaDB.esc, fmtNum = LojaDB.fmtNum, fmtData = LojaDB.fmtData;

let db = LojaDB.getDb();
function save() { LojaDB.saveDb(db); }
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2200); }
const idade = ref => LojaDB.idade(db.perfil, ref);

/* ------- Início ------- */
function renderInicio() {
  const id = idade();
  const um = LojaDB.ultimaMedida(db);
  const prox = LojaDB.proximaConsulta(db);
  $('#nomeBebe').textContent = db.perfil.bebe || 'Meu bebê';
  $('#inicioCabecalho').innerHTML = `<div class="linha-flex"><span class="nome" style="font-size:17px">${esc(db.perfil.bebe)}</span><span class="ig-selo">${id ? id.meses + (id.meses === 1 ? ' mês' : ' meses') : ''}</span></div>
  <div class="ig-grande">${LojaDB.textoIdade(id)}</div>
  <div class="sub">${db.perfil.nascimento ? 'Nasceu em ' + fmtData(db.perfil.nascimento) + (db.perfil.horaNasc ? ' às ' + esc(db.perfil.horaNasc) : '') + (db.perfil.pesoNasc != null ? ' · ' + fmtNum(db.perfil.pesoNasc, 2) + ' kg' : '') + (db.perfil.altNasc != null ? ' · ' + fmtNum(db.perfil.altNasc, 0) + ' cm' : '') : 'Informe a data de nascimento nos Ajustes.'}</div>
  ${um ? `<div class="sub">Última medida (${fmtData(um.data)}): <strong>${fmtNum(um.peso, 2)} kg · ${fmtNum(um.altura)} cm</strong></div>` : ''}
  ${prox ? `<div class="sub">Próxima consulta: <strong>${fmtData(prox)}</strong></div>` : ''}`;
  const naJanela = db.marcos.filter(m => LojaDB.estadoMarco(m, id) === 'janela');
  const vencidos = db.marcos.filter(m => LojaDB.estadoMarco(m, id) === 'vencido');
  $('#inicioMarcos').innerHTML = (naJanela.length || vencidos.length) ? `<h2 class="titulo-view">Marcos nesta fase</h2><div class="lista">${naJanela.concat(vencidos).map(m => {
    const e = LojaDB.estadoMarco(m, id);
    return `<div class="card"><div class="linha-flex"><span class="nome">${esc(m.titulo)}</span><span class="badge ${e === 'vencido' ? 'b-vencido' : 'b-alerta'}">${e === 'vencido' ? 'janela vencida' : 'na janela'}</span></div><div class="sub">${m.tipo === 'vacina' ? 'vacina' : 'desenvolvimento'} · entre ${m.de} e ${m.ate} meses</div></div>`;
  }).join('')}</div>` : '';
  const regs = LojaDB.registrosDoDia(db, hoje());
  $('#inicioHoje').innerHTML = regs.length ? regs.map(r => cardRegistro(r)).join('') : `<div class="card vazio">Nada registrado hoje ainda. Use a aba Dia a dia.</div>`;
  ligarAcoesRegistro($('#inicioHoje'));
}
function cardRegistro(r) {
  return `<div class="card"><div class="linha-flex"><span class="nome">${esc(r.tipo)}</span><span class="sub">${LojaDB.fmtHora(r.ts)}</span></div>
  ${r.detalhe ? `<div class="sub">${esc(r.detalhe)}</div>` : ''}
  <div style="display:flex;gap:8px;margin-top:8px"><button type="button" class="btn ghost mini" data-editar-reg="${r.id}">Editar</button><button type="button" class="btn perigo mini" data-excluir-reg="${r.id}">Excluir</button></div></div>`;
}
function ligarAcoesRegistro(raiz) {
  raiz.querySelectorAll('[data-editar-reg]').forEach(b => b.addEventListener('click', () => abrirRegistro(b.dataset.editarReg)));
  raiz.querySelectorAll('[data-excluir-reg]').forEach(b => b.addEventListener('click', async () => { if(!await confirmarAcao('Excluir este registro?', 'Excluir')) return;
    db.registros = db.registros.filter(r => r.id !== b.dataset.excluirReg);
    save(); renderInicio(); renderDiaADia(); toast('Registro excluído.');
  }));
}

/* ------- Dia a dia ------- */
let tipoSel = 'Mamada';
function renderSegTipo() {
  $('#segTipo').innerHTML = LojaDB.TIPOS_REGISTRO.map(t => `<button type="button" class="seg-btn ${t === tipoSel ? 'ativa' : ''}" data-tipo="${t}">${t}</button>`).join('');
  $('#segTipo').querySelectorAll('[data-tipo]').forEach(b => b.addEventListener('click', () => { tipoSel = b.dataset.tipo; renderSegTipo(); }));
}
function renderDiaADia() {
  const dias = [...new Set(db.registros.map(r => LojaDB.diaDe(r.ts)))].sort().reverse().slice(0, 7);
  $('#listaRegistros').innerHTML = dias.length ? dias.map(d => {
    const regs = LojaDB.registrosDoDia(db, d);
    const rotulo = d === hoje() ? 'Hoje' : fmtData(d);
    return `<h3 class="sub" style="margin:10px 2px 8px;font-size:14px">${rotulo} · ${regs.length} ${regs.length === 1 ? 'registro' : 'registros'}</h3>` + regs.map(cardRegistro).join('');
  }).join('') : `<div class="card vazio">Nenhum registro ainda.</div>`;
  ligarAcoesRegistro($('#listaRegistros'));
}
$('#btnRegistrar').addEventListener('click', () => {
  db.registros.push({ id: uid(), ts: Date.now(), tipo: tipoSel, detalhe: $('#regDetalhe').value.trim() });
  $('#regDetalhe').value = '';
  save(); renderDiaADia(); renderInicio(); toast(tipoSel + ' registrada agora.');
});

const paraInputLocal = ts => { const d = new Date(ts); const p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); };
function abrirRegistro(id) {
  const r = db.registros.find(x => x.id === id);
  if (!r) return;
  $('#rgTipo').innerHTML = LojaDB.TIPOS_REGISTRO.map(t => `<option value="${t}">${t}</option>`).join('');
  $('#rgId').value = r.id; $('#rgTipo').value = r.tipo; $('#rgQuando').value = paraInputLocal(r.ts); $('#rgDetalhe').value = r.detalhe || '';
  $('#btnExcluirRegistro').hidden = false;
  $('#dlgRegistro').showModal();
}
$('#formRegistro').addEventListener('submit', e => {
  e.preventDefault();
  const ts = new Date($('#rgQuando').value).getTime();
  if (!isFinite(ts)) { toast('Informe a data e a hora do registro.'); return; }
  const r = db.registros.find(x => x.id === $('#rgId').value);
  if (!r) return;
  r.tipo = $('#rgTipo').value; r.ts = ts; r.detalhe = $('#rgDetalhe').value.trim();
  save(); $('#dlgRegistro').close(); renderInicio(); renderDiaADia(); toast('Registro salvo.');
});
$('#btnExcluirRegistro').addEventListener('click', async () => { if(!await confirmarAcao('Excluir este registro?', 'Excluir')) return; db.registros = db.registros.filter(r => r.id !== $('#rgId').value); save(); $('#dlgRegistro').close(); renderInicio(); renderDiaADia(); toast('Registro excluído.'); });

/* ------- Medidas e consultas ------- */
function renderConsultas() {
  const ms = db.medidas.slice().sort((a, b) => b.data.localeCompare(a.data));
  $('#listaMedidas').innerHTML = ms.length ? ms.map(m => `<div class="card clicavel" data-md="${m.id}"><div class="linha-flex"><span class="nome">${fmtData(m.data)}</span><span class="valor">${fmtNum(m.peso, 2)} kg</span></div>
  <div class="sub">${LojaDB.textoIdade(idade(m.data))} · ${fmtNum(m.altura)} cm · perímetro ${fmtNum(m.perimetro)} cm</div></div>`).join('') : `<div class="card vazio">Nenhuma medida registrada ainda.</div>`;
  $('#listaMedidas').querySelectorAll('[data-md]').forEach(el => el.addEventListener('click', () => abrirMedida(el.dataset.md)));
  const cs = db.consultas.slice().sort((a, b) => b.data.localeCompare(a.data));
  $('#listaConsultas').innerHTML = cs.length ? cs.map(c => `<div class="card clicavel" data-cs="${c.id}"><div class="linha-flex"><span class="nome">${fmtData(c.data)}</span><span class="sub">${LojaDB.textoIdade(idade(c.data))}</span></div>
  ${c.obs ? `<div style="margin-top:4px">${esc(c.obs)}</div>` : ''}${c.proximaData ? `<div class="sub" style="margin-top:4px">próxima em ${fmtData(c.proximaData)}</div>` : ''}</div>`).join('') : `<div class="card vazio">Nenhuma consulta registrada ainda.</div>`;
  $('#listaConsultas').querySelectorAll('[data-cs]').forEach(el => el.addEventListener('click', () => abrirConsulta(el.dataset.cs)));
}

/* ------- Momentos ------- */
function renderMomentos() {
  const lista = db.momentos.slice().sort((a, b) => b.data.localeCompare(a.data) || b.id.localeCompare(a.id));
  $('#listaMomentos').innerHTML = lista.length ? lista.map(m => `<div class="card clicavel" data-mo="${m.id}">
  ${m.foto ? `<img src="${m.foto}" alt="" style="width:100%;border-radius:12px;margin-bottom:10px">` : ''}
  <div class="linha-flex"><div class="nome">${esc(m.titulo)}</div><span class="badge">${LojaDB.textoIdade(idade(m.data))}</span></div>
  <div class="sub">${fmtData(m.data)}</div>
  ${m.obs ? `<div style="margin-top:4px">${esc(m.obs)}</div>` : ''}</div>`).join('') : `<div class="card vazio">Nenhum momento guardado ainda.</div>`;
  $('#listaMomentos').querySelectorAll('[data-mo]').forEach(el => el.addEventListener('click', () => abrirMomento(el.dataset.mo)));
}

/* ------- Marcos ------- */
function renderMarcos() {
  const id = idade();
  $('#listaMarcos').innerHTML = db.marcos.map(m => {
    const e = LojaDB.estadoMarco(m, id);
    const selo = e === 'feito' ? '<span class="badge b-ok">feito' + (m.dataFeito ? ' em ' + fmtData(m.dataFeito) : '') + '</span>'
      : e === 'vencido' ? '<span class="badge b-vencido">janela vencida</span>'
      : e === 'janela' ? '<span class="badge b-alerta">na janela</span>' : '<span class="badge">aguardando</span>';
    return `<div class="card marco-item"><div class="linha-flex"><div><div class="nome">${esc(m.titulo)}</div><div class="sub">${m.tipo === 'vacina' ? 'vacina' : 'desenvolvimento'} · entre ${m.de} e ${m.ate} meses</div></div>${selo}</div>
    <button type="button" class="btn mini ${m.feito ? 'ghost' : ''}" data-marco="${m.id}">${m.feito ? 'Desfazer' : 'Marcar como feito'}</button></div>`;
  }).join('');
  $('#listaMarcos').querySelectorAll('[data-marco]').forEach(btn => btn.addEventListener('click', () => {
    const m = db.marcos.find(x => x.id === btn.dataset.marco);
    if (!m) return;
    m.feito = !m.feito; m.dataFeito = m.feito ? hoje() : '';
    save(); renderMarcos(); renderInicio(); toast(m.feito ? 'Marco marcado como feito.' : 'Marco desfeito.');
  }));
}

/* ------- Biz / tema ------- */
function aplicarBiz() {
  document.documentElement.style.setProperty('--cor', db.biz.cor);
  aplicarTema();
  document.querySelector('meta[name=theme-color]').setAttribute('content', db.biz.cor);
  $('#bizName').textContent = db.biz.nome;
  $('#logoBox').textContent = db.biz.logo || 'MB';
  $('#bizNomeInput').value = db.biz.nome; $('#bizCorInput').value = db.biz.cor;
  document.title = db.biz.nome + ' · Primeiro Ano — Meu Bebê';
}
function preencherPerfil() {
  const p = db.perfil;
  $('#pfMae').value = p.mae || ''; $('#pfBebe').value = p.bebe || ''; $('#pfNasc').value = p.nascimento || ''; $('#pfHora').value = p.horaNasc || '';
  $('#pfPesoNasc').value = p.pesoNasc ?? ''; $('#pfAltNasc').value = p.altNasc ?? ''; $('#pfPerNasc').value = p.perimetroNasc ?? '';
  $('#pfSangue').value = p.tipoSanguineo || ''; $('#pfPediatra').value = p.pediatra || ''; $('#pfConvenio').value = p.convenio || ''; $('#pfObs').value = p.obs || '';
}
function renderTudo() { aplicarBiz(); preencherPerfil(); renderSegTipo(); renderInicio(); renderDiaADia(); renderConsultas(); renderMomentos(); renderMarcos(); }

/* ------- Diálogos ------- */
const numOuNull = v => { const n = Number(v); return v !== '' && isFinite(n) ? n : null; };
function abrirMedida(id) {
  const m = db.medidas.find(x => x.id === id);
  $('#dlgMedidaTitulo').textContent = m ? 'Editar medida' : 'Nova medida';
  $('#mdId').value = m ? m.id : ''; $('#mdData').value = m ? m.data : hoje();
  $('#mdPeso').value = m ? (m.peso ?? '') : ''; $('#mdAltura').value = m ? (m.altura ?? '') : ''; $('#mdPerimetro').value = m ? (m.perimetro ?? '') : '';
  $('#btnExcluirMedida').hidden = !m;
  $('#dlgMedida').showModal();
}
$('#formMedida').addEventListener('submit', e => {
  e.preventDefault();
  const dados = { data: $('#mdData').value, peso: numOuNull($('#mdPeso').value), altura: numOuNull($('#mdAltura').value), perimetro: numOuNull($('#mdPerimetro').value) };
  if (!dados.data) { toast('Informe a data da medida.'); return; }
  const id = $('#mdId').value;
  if (id) Object.assign(db.medidas.find(m => m.id === id), dados); else db.medidas.push({ id: uid(), ...dados });
  save(); $('#dlgMedida').close(); renderTudo(); toast('Medida salva.');
});
$('#btnExcluirMedida').addEventListener('click', async () => { if(!await confirmarAcao('Excluir esta medida?', 'Excluir')) return; db.medidas = db.medidas.filter(m => m.id !== $('#mdId').value); save(); $('#dlgMedida').close(); renderTudo(); toast('Medida excluída.'); });

function abrirConsulta(id) {
  const c = db.consultas.find(x => x.id === id);
  $('#dlgConsultaTitulo').textContent = c ? 'Editar consulta' : 'Nova consulta';
  $('#csId').value = c ? c.id : ''; $('#csData').value = c ? c.data : hoje(); $('#csObs').value = c ? (c.obs || '') : ''; $('#csProxima').value = c ? (c.proximaData || '') : '';
  $('#btnExcluirConsulta').hidden = !c;
  $('#dlgConsulta').showModal();
}
$('#formConsulta').addEventListener('submit', e => {
  e.preventDefault();
  const dados = { data: $('#csData').value, obs: $('#csObs').value.trim(), proximaData: $('#csProxima').value || '' };
  if (!dados.data) { toast('Informe a data da consulta.'); return; }
  const id = $('#csId').value;
  if (id) Object.assign(db.consultas.find(c => c.id === id), dados); else db.consultas.push({ id: uid(), ...dados });
  save(); $('#dlgConsulta').close(); renderTudo(); toast('Consulta salva.');
});
$('#btnExcluirConsulta').addEventListener('click', async () => { if(!await confirmarAcao('Excluir esta consulta?', 'Excluir')) return; db.consultas = db.consultas.filter(c => c.id !== $('#csId').value); save(); $('#dlgConsulta').close(); renderTudo(); toast('Consulta excluída.'); });

let fotoMo = '';
function abrirMomento(id) {
  const m = db.momentos.find(x => x.id === id);
  $('#dlgMomentoTitulo').textContent = m ? 'Editar momento' : 'Novo momento';
  $('#moId').value = m ? m.id : ''; $('#moTitulo').value = m ? m.titulo : ''; $('#moData').value = m ? m.data : hoje(); $('#moObs').value = m ? (m.obs || '') : '';
  fotoMo = m ? (m.foto || '') : '';
  $('#moFotoPreview').hidden = !fotoMo; if (fotoMo) $('#moFotoPreview').src = fotoMo;
  $('#btnRemoverFotoMo').hidden = !fotoMo;
  $('#btnExcluirMomento').hidden = !m;
  $('#dlgMomento').showModal();
}
$('#fileFotoMo').addEventListener('change', e => { const f = e.target.files[0]; if (!f) return; LojaDB.reduzirImagem(f, 1000, url => { if (url) { fotoMo = url; $('#moFotoPreview').src = url; $('#moFotoPreview').hidden = false; $('#btnRemoverFotoMo').hidden = false; } else toast('Não foi possível ler a imagem.'); }); e.target.value = ''; });
$('#btnRemoverFotoMo').addEventListener('click', () => { fotoMo = ''; $('#moFotoPreview').hidden = true; $('#btnRemoverFotoMo').hidden = true; });
$('#formMomento').addEventListener('submit', e => {
  e.preventDefault();
  const dados = { titulo: $('#moTitulo').value.trim(), data: $('#moData').value, obs: $('#moObs').value.trim(), foto: fotoMo };
  if (!dados.titulo || !dados.data) { toast('Dê um título ao momento e informe a data.'); return; }
  const id = $('#moId').value;
  if (id) Object.assign(db.momentos.find(m => m.id === id), dados); else db.momentos.push({ id: uid(), ...dados });
  save(); $('#dlgMomento').close(); renderTudo(); toast('Momento guardado.');
});
$('#btnExcluirMomento').addEventListener('click', async () => { if(!await confirmarAcao('Excluir este momento?', 'Excluir')) return; db.momentos = db.momentos.filter(m => m.id !== $('#moId').value); save(); $('#dlgMomento').close(); renderTudo(); toast('Momento excluído.'); });

$('#btnRelatorio').addEventListener('click', () => { $('#relatorioPrint').innerHTML = LojaDB.montarRelatorio(db); window.print(); });

/* ------- Navegação e menu ------- */
function ativarView(nome) { document.querySelectorAll('.tabbar button').forEach(x => x.classList.toggle('ativa', x.dataset.view === nome)); document.querySelectorAll('.view').forEach(v => v.classList.toggle('ativa', v.id === 'view-' + nome)); window.scrollTo({ top: 0 }); }
document.querySelectorAll('.tabbar button').forEach(b => b.addEventListener('click', () => ativarView(b.dataset.view)));
const menuTopoEl = $('#menuTopo'), menuOverlayEl = $('#menuOverlay'), btnMenuEl = $('#btnMenuTopo'), btnFecharMenuEl = $('#btnFecharMenu');
let menuTimer;
function abrirMenu() { clearTimeout(menuTimer); menuOverlayEl.hidden = false; menuTopoEl.hidden = false; btnMenuEl.setAttribute('aria-expanded', 'true'); document.body.classList.add('menu-aberto'); requestAnimationFrame(() => requestAnimationFrame(() => { menuOverlayEl.classList.add('aberto'); menuTopoEl.classList.add('aberto'); })); }
function fecharMenu() { if (menuTopoEl.hidden) return; menuOverlayEl.classList.remove('aberto'); menuTopoEl.classList.remove('aberto'); btnMenuEl.setAttribute('aria-expanded', 'false'); document.body.classList.remove('menu-aberto'); clearTimeout(menuTimer); menuTimer = setTimeout(() => { menuOverlayEl.hidden = true; menuTopoEl.hidden = true; }, 260); }
let viewAnterior = 'inicio';
function abrirGuia() { const atual = document.querySelector('.view.ativa'); if (atual && atual.id !== 'view-guia') viewAnterior = atual.id.replace('view-', ''); ativarView('guia'); }
btnMenuEl.addEventListener('click', e => { e.stopPropagation(); if (menuTopoEl.classList.contains('aberto')) fecharMenu(); else abrirMenu(); });
menuOverlayEl.addEventListener('click', fecharMenu);
btnFecharMenuEl.addEventListener('click', fecharMenu);
document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharMenu(); });
$('#menuGuia').addEventListener('click', () => { fecharMenu(); abrirGuia(); });
$('#menuAjustes').addEventListener('click', () => { fecharMenu(); ativarView('ajustes'); });
$('#btnVoltarGuia').addEventListener('click', () => ativarView(viewAnterior));
$('#btnNovoRegistroTopo').addEventListener('click', () => ativarView('diaadia'));
$('#btnNovaMedida').addEventListener('click', () => abrirMedida(null));
$('#btnNovaConsulta').addEventListener('click', () => abrirConsulta(null));
$('#btnNovoMomento').addEventListener('click', () => abrirMomento(null));
document.querySelectorAll('[data-fechar]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));

/* ------- Perfil, personalização e dados ------- */
$('#formPerfil').addEventListener('submit', e => {
  e.preventDefault();
  db.perfil = { mae: $('#pfMae').value.trim(), bebe: $('#pfBebe').value.trim(), nascimento: $('#pfNasc').value, horaNasc: $('#pfHora').value || '', pesoNasc: numOuNull($('#pfPesoNasc').value), altNasc: numOuNull($('#pfAltNasc').value), perimetroNasc: numOuNull($('#pfPerNasc').value), tipoSanguineo: $('#pfSangue').value.trim(), pediatra: $('#pfPediatra').value.trim(), convenio: $('#pfConvenio').value.trim(), obs: $('#pfObs').value.trim() };
  if (!db.perfil.nascimento) { toast('A data de nascimento é a base dos cálculos.'); return; }
  save(); renderTudo(); toast('Perfil salvo.');
});
const CORES = ['#4f86c6', '#2a9d8f', '#ad5389', '#7c3aed', '#059669', '#db2777', '#b45309', '#111827'];
$('#swatches').innerHTML = CORES.map(c => `<button type="button" style="background:${c}" data-cor="${c}" aria-label="Cor ${c}"></button>`).join('');
$('#swatches').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { $('#bizCorInput').value = b.dataset.cor; }));
$('#formBiz').addEventListener('submit', e => { e.preventDefault(); db.biz.nome = $('#bizNomeInput').value.trim() || db.biz.nome; db.biz.cor = $('#bizCorInput').value; save(); aplicarBiz(); toast('Personalização salva.'); });
$('#btnBackup').addEventListener('click', () => { const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'meu-bebe-backup.json'; a.click(); URL.revokeObjectURL(a.href); toast('Backup exportado.'); });
$('#fileRestore').addEventListener('change', e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { try { const novo = JSON.parse(t); if (!novo.perfil || !Array.isArray(novo.marcos)) throw 0; db = LojaDB.normalizar(novo); save(); renderTudo(); toast('Backup restaurado.'); } catch (_) { toast('Arquivo de backup inválido.'); } }); });
$('#btnReset').addEventListener('click', async () => { if(!ArkStorage.isDemo) return; if (await confirmarAcao('Apagar todos os dados e voltar à demonstração?', 'Apagar tudo')) { ArkStorage.local.removeItem(LojaDB.KEY); db = LojaDB.getDb(); renderTudo(); toast('Demonstração restaurada.'); } });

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
