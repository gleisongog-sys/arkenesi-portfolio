'use strict';
/* Meu Bebê · Primeiro Ano — diário pessoal da mãe.
   Tudo fica neste aparelho: perfil do bebê, dia a dia (mamadas, sonecas,
   fraldas), medidas, consultas, momentos com foto e os marcos do primeiro ano. */
const LojaDB = (() => {
  const KEY = 'arkenesi_meubebe_v1';
  const DIA = 864e5;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const hojeISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const diasEntre = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / DIA);
  const fmtData = iso => { if (!iso) return '—'; const [a, m, d] = iso.split('-'); return `${d}/${m}/${a}`; };
  const fmtNum = (n, dec = 1) => (n == null || n === '' || isNaN(Number(n))) ? '—' : Number(n).toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtHora = ts => { const d = new Date(ts); return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
  const diaDe = ts => { const d = new Date(ts); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  const MARCOS = [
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
    { tipo: 'vacina', titulo: 'Tríplice viral (12 meses)', de: 12, ate: 13 },
  ];
  const TIPOS_REGISTRO = ['Mamada', 'Mamadeira', 'Soneca', 'Fralda', 'Banho', 'Remédio', 'Outro'];

  function idade(perfil, ref) {
    if (!perfil || !perfil.nascimento) return null;
    const total = diasEntre(perfil.nascimento, ref || hojeISO());
    if (total < 0) return null;
    const mesesFloat = total / 30.4375;
    const meses = Math.floor(mesesFloat);
    return { meses, mesesFloat, dias: total - Math.round(meses * 30.4375), total };
  }
  function textoIdade(i) {
    if (!i) return '—';
    if (i.total < 30) return `${i.total} ${i.total === 1 ? 'dia' : 'dias'}`;
    if (i.meses < 12) return `${i.meses} ${i.meses === 1 ? 'mês' : 'meses'} e ${i.dias} ${i.dias === 1 ? 'dia' : 'dias'}`;
    const anos = Math.floor(i.meses / 12), resto = i.meses % 12;
    return `${anos} ${anos === 1 ? 'ano' : 'anos'}${resto ? ` e ${resto} ${resto === 1 ? 'mês' : 'meses'}` : ''}`;
  }
  function estadoMarco(m, id) {
    if (m.feito) return 'feito';
    if (!id) return 'aguardando';
    if (id.mesesFloat > m.ate) return 'vencido';
    if (id.mesesFloat >= m.de) return 'janela';
    return 'aguardando';
  }
  function ultimaMedida(db) { return db.medidas.slice().sort((a, b) => b.data.localeCompare(a.data))[0] || null; }
  function proximaConsulta(db) {
    const futuras = db.consultas.filter(c => c.proximaData && c.proximaData >= hojeISO()).sort((a, b) => a.proximaData.localeCompare(b.proximaData));
    return futuras.length ? futuras[0].proximaData : '';
  }
  function registrosDoDia(db, isoDia) { return db.registros.filter(r => diaDe(r.ts) === isoDia).sort((a, b) => b.ts - a.ts); }

  function seed() {
    if (!ArkStorage.isDemo) {
      return {biz:{nome:'Meu Bebê',logo:'MB',cor: '#4f86c6', tema: 'claro', logoImg: ''},perfil:{mae:'',bebe:'',nascimento:'',horaNasc:'',pesoNasc:null,altNasc:null,perimetroNasc:null,tipoSanguineo:'',pediatra:'',convenio:'',obs:''},medidas:[],consultas:[],registros:[],momentos:[],marcos:MARCOS.map(m=>({id:uid(),...m,feito:false,dataFeito:''}))};
    }
    const db = {
      biz: { nome: 'Meu Bebê', logo: 'MB', cor: '#4f86c6', tema: 'claro', logoImg: '' },
      perfil: { mae: 'Juliana Prado', bebe: 'Alice Prado', nascimento: '2026-10-15', horaNasc: '08:42', pesoNasc: 3.25, altNasc: 49, perimetroNasc: 34.5, tipoSanguineo: 'O+', pediatra: 'Dra. Camila Reis', convenio: 'Plano Vida', obs: 'Nasceu de parto normal.' },
      medidas: [], consultas: [], registros: [], momentos: [], marcos: [],
    };
    db.medidas = [
      { id: uid(), data: '2026-10-15', peso: 3.25, altura: 49, perimetro: 34.5 },
      { id: uid(), data: '2026-11-18', peso: 4.1, altura: 53.5, perimetro: 37 },
      { id: uid(), data: '2026-12-16', peso: 5.0, altura: 57, perimetro: 39.5 },
    ];
    db.consultas = [
      { id: uid(), data: '2026-10-22', obs: 'Primeira consulta. Tudo bem, ganho de peso bom.', proximaData: '2026-11-18' },
      { id: uid(), data: '2026-11-18', obs: 'Orientações: banho de sol curto pela manhã e vitamina D.', proximaData: '2026-12-16' },
      { id: uid(), data: '2026-12-16', obs: 'Vacinas de 2 meses feitas. Voltar com 3 meses.', proximaData: '2027-01-15' },
    ];
    const hoje9 = new Date(); hoje9.setHours(9, 15, 0, 0);
    const hoje6 = new Date(); hoje6.setHours(6, 40, 0, 0);
    const ontem = new Date(Date.now() - DIA); ontem.setHours(21, 30, 0, 0);
    db.registros = [
      { id: uid(), ts: ontem.getTime(), tipo: 'Mamada', detalhe: 'Antes de dormir' },
      { id: uid(), ts: hoje6.getTime(), tipo: 'Mamada', detalhe: 'Ao acordar' },
      { id: uid(), ts: hoje9.getTime(), tipo: 'Fralda', detalhe: 'Só xixi' },
    ];
    db.momentos = [
      { id: uid(), data: '2026-11-28', titulo: 'Primeiro sorriso', obs: 'Sorriu pra mim no banho de sol.', foto: '' },
      { id: uid(), data: '2026-12-05', titulo: 'Segurou a cabecinha', obs: 'Ficou de bruços e levantou a cabeça sozinha.', foto: '' },
    ];
    db.marcos = MARCOS.map(m => {
      const feito = m.titulo.startsWith('BCG') || m.titulo.startsWith('Sorri') || m.titulo.startsWith('Pentavalente, VIP, Rotavírus e Pneumo 10 (2 meses)');
      return { id: uid(), tipo: m.tipo, titulo: m.titulo, de: m.de, ate: m.ate, feito, dataFeito: feito ? '2026-12-16' : '' };
    });
    return db;
  }

  function normalizar(db) {
    const base = seed();
    if (!db || typeof db !== 'object') return base;
    const out = { ...base, ...db };
    out.biz = { ...base.biz, ...(db.biz || {}) };
    out.perfil = { ...base.perfil, ...(db.perfil || {}) };
    ['medidas', 'consultas', 'registros', 'momentos', 'marcos'].forEach(k => { if (!Array.isArray(out[k])) out[k] = base[k]; });
    return out;
  }
  function getDb() {
    try { const raw = ArkStorage.local.getItem(KEY); if (raw) { const parsed=JSON.parse(raw); if(parsed && typeof parsed==="object" && !Array.isArray(parsed)) return normalizar(parsed); } } catch (_) {}
    ArkStorage.assertFresh(KEY);
    const db = seed(); saveDb(db); return db;
  }
  function saveDb(db) { try { ArkStorage.local.setItem(KEY, JSON.stringify(db)); } catch (_) {} }

  function reduzirImagem(file, max, cb) {
    const url = URL.createObjectURL(file); const img = new Image();
    img.onload = () => {
      try {
        const e = Math.min(1, max / Math.max(img.width, img.height));
        const cv = document.createElement('canvas'); cv.width = Math.round(img.width * e); cv.height = Math.round(img.height * e);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url); cb(cv.toDataURL('image/jpeg', 0.82));
      } catch (_) { URL.revokeObjectURL(url); cb(''); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); cb(''); };
    img.src = url;
  }

  function montarRelatorio(db) {
    const p = db.perfil, id = idade(p);
    const ms = db.medidas.slice().sort((a, b) => a.data.localeCompare(b.data));
    const cs = db.consultas.slice().sort((a, b) => a.data.localeCompare(b.data));
    const linha = (a, b) => `<tr><td>${a}</td><td>${b}</td></tr>`;
    return `<div class="rel-cab"><div class="rel-logo">${db.biz.logoImg ? `<img src="${db.biz.logoImg}" alt="">` : esc(db.biz.logo || 'MB')}</div><div><h1>${esc(db.biz.nome)}</h1><p>Resumo do primeiro ano de ${esc(p.bebe)}</p></div></div>
    <h2>O bebê</h2><table>
    ${linha('Nome', esc(p.bebe))}
    ${linha('Nascimento', fmtData(p.nascimento) + (p.horaNasc ? ' às ' + esc(p.horaNasc) : ''))}
    ${linha('Idade hoje', textoIdade(id))}
    ${linha('Nasceu com', fmtNum(p.pesoNasc, 2) + ' kg · ' + fmtNum(p.altNasc, 0) + ' cm')}
    ${linha('Tipo sanguíneo', esc(p.tipoSanguineo || '—'))}
    ${linha('Pediatra', esc(p.pediatra || '—'))}
    </table>
    <h2>Medidas</h2><table><tr><th>Data</th><th>Idade</th><th>Peso</th><th>Altura</th><th>Perímetro</th></tr>
    ${ms.map(m => `<tr><td>${fmtData(m.data)}</td><td>${textoIdade(idade(p, m.data))}</td><td>${fmtNum(m.peso, 2)} kg</td><td>${fmtNum(m.altura)} cm</td><td>${fmtNum(m.perimetro)} cm</td></tr>`).join('')}
    </table>
    <h2>Consultas</h2><table><tr><th>Data</th><th>Idade</th><th>Orientações e notas</th></tr>
    ${cs.map(c => `<tr><td>${fmtData(c.data)}</td><td>${textoIdade(idade(p, c.data))}</td><td>${esc(c.obs || '')}</td></tr>`).join('')}
    </table>
    <p class="rel-rodape">Gerado pelo ${esc(db.biz.nome)} em ${fmtData(hojeISO())}.</p>`;
  }

  return { KEY, hojeISO, diasEntre, fmtData, fmtNum, fmtHora, diaDe, esc, MARCOS, TIPOS_REGISTRO, idade, textoIdade, estadoMarco, ultimaMedida, proximaConsulta, registrosDoDia, seed, normalizar, getDb, saveDb, reduzirImagem, montarRelatorio };
})();
if (typeof module !== 'undefined') module.exports = LojaDB;
