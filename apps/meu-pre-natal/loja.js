'use strict';
/* Meu Pré-Natal — diário pessoal da gestante.
   Tudo fica neste aparelho: perfil, consultas, ultrassons, orientações,
   exames, marcos e o timer de contrações. */
const LojaDB = (() => {
  const KEY = 'arkenesi_meuprenatal_v1';
  const DIA = 864e5;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const hojeISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const diasEntre = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / DIA);
  const somarDias = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const fmtData = iso => { if (!iso) return '—'; const [a, m, d] = iso.split('-'); return `${d}/${m}/${a}`; };
  const fmtNum = (n, dec = 1) => (n == null || n === '' || isNaN(Number(n))) ? '—' : Number(n).toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtDur = seg => { const m = Math.floor(seg / 60), s = Math.round(seg % 60); return m > 0 ? `${m}min ${String(s).padStart(2, '0')}s` : `${s}s`; };

  /* Marcos do pré-natal, na janela de semanas de gestação. */
  const MARCOS = [
    { titulo: 'Primeiro ultrassom', de: 6, ate: 9 },
    { titulo: 'Exames de sangue do 1º trimestre', de: 8, ate: 12 },
    { titulo: 'Translucência nucal', de: 11, ate: 13 },
    { titulo: 'Ultrassom morfológico', de: 20, ate: 24 },
    { titulo: 'Vacina dTpa', de: 20, ate: 36 },
    { titulo: 'Teste de glicemia (TOTG)', de: 24, ate: 28 },
    { titulo: 'Ultrassom do 3º trimestre', de: 32, ate: 36 },
    { titulo: 'Plano de parto conversado', de: 34, ate: 38 },
    { titulo: 'Pesquisa de estreptococo B', de: 35, ate: 37 },
  ];

  function dpp(perfil) { return perfil && perfil.dum ? somarDias(perfil.dum, 280) : ''; }
  function idadeGestacional(perfil, ref) {
    if (!perfil || !perfil.dum) return null;
    const dias = diasEntre(perfil.dum, ref || hojeISO());
    if (dias < 0) return null;
    return { semanas: Math.floor(dias / 7), dias: dias % 7, total: dias };
  }
  function textoIG(ig) { return ig ? `${ig.semanas} semanas e ${ig.dias} ${ig.dias === 1 ? 'dia' : 'dias'}` : '—'; }
  function diasParaDpp(perfil) { const d = dpp(perfil); return d ? diasEntre(hojeISO(), d) : null; }

  function estadoMarco(m, ig) {
    if (m.feito) return 'feito';
    if (!ig) return 'aguardando';
    if (ig.semanas > m.ate) return 'vencido';
    if (ig.semanas >= m.de) return 'janela';
    return 'aguardando';
  }
  function proximaConsulta(db) {
    const futuras = db.consultas.filter(c => c.proximaData && c.proximaData >= hojeISO()).sort((a, b) => a.proximaData.localeCompare(b.proximaData));
    return futuras.length ? futuras[0].proximaData : '';
  }

  function seed() {
    if (!ArkStorage.isDemo) {
      return {biz:{nome:'Meu Pré-Natal',logo:'MP',cor: '#ad5389', tema: 'claro', logoImg: ''},perfil:{nome:'',dum:'',tipoSanguineo:'',convenio:'',medico:'',maternidade:'',alergias:'',obs:''},consultas:[],ultrassons:[],orientacoes:[],exames:[],marcos:MARCOS.map(m=>({id:uid(),...m,feito:false,dataFeito:''})),contracoes:[]};
    }
    const db = {
      biz: { nome: 'Meu Pré-Natal', logo: 'MP', cor: '#ad5389', tema: 'claro', logoImg: '' },
      perfil: { nome: 'Marina Duarte', dum: '2026-07-04', tipoSanguineo: 'O+', convenio: 'Plano Vida', medico: 'Dra. Paula Mendes', maternidade: 'Maternidade Santa Clara', alergias: 'Nenhuma conhecida', obs: 'Primeira gestação.' },
      consultas: [], ultrassons: [], orientacoes: [], exames: [], marcos: [], contracoes: [],
    };
    const c1 = { id: uid(), data: '2026-09-26', peso: 63.4, paSys: 110, paDia: 70, obs: 'Tudo bem. Começar ácido fólico.', proximaData: '2026-10-24' };
    const c2 = { id: uid(), data: '2026-11-21', peso: 66.1, paSys: 112, paDia: 72, obs: 'Pressão boa. Pedido o morfológico.', proximaData: '2026-12-19' };
    const c3 = { id: uid(), data: '2026-12-19', peso: 67.8, paSys: 110, paDia: 70, obs: 'Morfológico normal. Marcar TOTG.', proximaData: '2027-01-16' };
    db.consultas = [c1, c2, c3];
    db.ultrassons = [
      { id: uid(), data: '2026-09-05', titulo: 'Primeiro ultrassom', pesoEstimado: null, comprimento: 1.6, obs: 'Batimentos ouvidos pela primeira vez.', foto: '' },
      { id: uid(), data: '2026-10-10', titulo: 'Translucência nucal', pesoEstimado: null, comprimento: 6.8, obs: 'TN normal.', foto: '' },
      { id: uid(), data: '2026-12-12', titulo: 'Ultrassom morfológico', pesoEstimado: 612, comprimento: 30.5, obs: 'Tudo dentro do esperado.', foto: '' },
    ];
    db.orientacoes = [
      { id: uid(), data: '2026-09-26', origem: 'Dra. Paula, consulta', texto: 'Ácido fólico todos os dias, pela manhã.' },
      { id: uid(), data: '2026-11-21', origem: 'Dra. Paula, consulta', texto: 'Caminhar 30 minutos por dia e evitar ficar muito tempo em pé.' },
      { id: uid(), data: '2026-12-19', origem: 'Dra. Paula, consulta', texto: 'Fazer o teste de glicemia entre 24 e 28 semanas, em jejum.' },
    ];
    db.exames = [
      { id: uid(), data: '2026-09-20', nome: 'Hemograma e tipagem', resultado: 'Normal. Tipo O+.', foto: '' },
      { id: uid(), data: '2026-09-20', nome: 'Sorologias do 1º trimestre', resultado: 'Todas negativas.', foto: '' },
    ];
    db.marcos = MARCOS.map(m => {
      const feito = m.titulo.startsWith('Primeiro') || m.titulo.startsWith('Exames de sangue') || m.titulo.startsWith('Translucência');
      return { id: uid(), titulo: m.titulo, de: m.de, ate: m.ate, feito, dataFeito: feito ? '2026-10-10' : '' };
    });
    return db;
  }

  function normalizar(db) {
    const base = seed();
    if (!db || typeof db !== 'object') return base;
    const out = { ...base, ...db };
    out.biz = { ...base.biz, ...(db.biz || {}) };
    out.perfil = { ...base.perfil, ...(db.perfil || {}) };
    ['consultas', 'ultrassons', 'orientacoes', 'exames', 'marcos', 'contracoes'].forEach(k => { if (!Array.isArray(out[k])) out[k] = base[k]; });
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
        const esc2 = Math.min(1, max / Math.max(img.width, img.height));
        const cv = document.createElement('canvas'); cv.width = Math.round(img.width * esc2); cv.height = Math.round(img.height * esc2);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url); cb(cv.toDataURL('image/jpeg', 0.82));
      } catch (_) { URL.revokeObjectURL(url); cb(''); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); cb(''); };
    img.src = url;
  }

  function montarRelatorio(db) {
    const p = db.perfil, ig = idadeGestacional(p);
    const cs = db.consultas.slice().sort((a, b) => a.data.localeCompare(b.data));
    const us = db.ultrassons.slice().sort((a, b) => a.data.localeCompare(b.data));
    const linha = (a, b) => `<tr><td>${a}</td><td>${b}</td></tr>`;
    return `<div class="rel-cab"><div class="rel-logo">${db.biz.logoImg ? `<img src="${db.biz.logoImg}" alt="">` : esc(db.biz.logo || 'MP')}</div><div><h1>${esc(db.biz.nome)}</h1><p>Resumo do pré-natal de ${esc(p.nome)}</p></div></div>
    <h2>Minha gestação</h2><table>
    ${linha('Idade gestacional hoje', textoIG(ig))}
    ${linha('Data provável do parto', fmtData(dpp(p)))}
    ${linha('Última menstruação (DUM)', fmtData(p.dum))}
    ${linha('Tipo sanguíneo', esc(p.tipoSanguineo || '—'))}
    ${linha('Médico(a)', esc(p.medico || '—'))}
    ${linha('Maternidade', esc(p.maternidade || '—'))}
    ${linha('Alergias', esc(p.alergias || '—'))}
    </table>
    <h2>Consultas</h2><table><tr><th>Data</th><th>Idade gestacional</th><th>Peso</th><th>Pressão</th><th>Observação</th></tr>
    ${cs.map(c => `<tr><td>${fmtData(c.data)}</td><td>${textoIG(idadeGestacional(p, c.data))}</td><td>${fmtNum(c.peso)} kg</td><td>${c.paSys && c.paDia ? c.paSys + '×' + c.paDia : '—'}</td><td>${esc(c.obs || '')}</td></tr>`).join('')}
    </table>
    <h2>Ultrassons</h2><table><tr><th>Data</th><th>Exame</th><th>Idade gestacional</th><th>Peso estimado</th><th>Observação</th></tr>
    ${us.map(u => `<tr><td>${fmtData(u.data)}</td><td>${esc(u.titulo)}</td><td>${textoIG(idadeGestacional(p, u.data))}</td><td>${u.pesoEstimado ? fmtNum(u.pesoEstimado, 0) + ' g' : '—'}</td><td>${esc(u.obs || '')}</td></tr>`).join('')}
    </table>
    <p class="rel-rodape">Gerado pelo ${esc(db.biz.nome)} em ${fmtData(hojeISO())}.</p>`;
  }

  return { KEY, hojeISO, diasEntre, somarDias, fmtData, fmtNum, fmtDur, esc, MARCOS, dpp, idadeGestacional, textoIG, diasParaDpp, estadoMarco, proximaConsulta, seed, normalizar, getDb, saveDb, reduzirImagem, montarRelatorio };
})();
if (typeof module !== 'undefined') module.exports = LojaDB;
