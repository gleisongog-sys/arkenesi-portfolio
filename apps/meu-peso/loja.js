/* Meu Peso · camada de dados (localStorage) e motor da Jornada Arkenesi
   Pontos derivam do estado (hábitos, cardápio e pesos): premiam o processo,
   nunca a balança. Nada aqui tira ponto, nível ou selo. */
const LojaDB = (() => {
  const KEY = 'arkenesi_meupeso_v1';
  const REFEICOES = [['cafe', 'Café da manhã'], ['almoco', 'Almoço'], ['lanche', 'Lanche da tarde'], ['jantar', 'Jantar'], ['ceia', 'Ceia']];

  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const hoje = () => iso(new Date());
  const deISO = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
  const addDias = (s, n) => { const d = deISO(s); d.setDate(d.getDate() + n); return iso(d); };
  const diffDias = (a, b) => Math.round((deISO(b) - deISO(a)) / 86400000);
  const fmtData = s => { if (!s) return ''; const [a, m, d] = s.split('-'); return d + '/' + m + '/' + a; };
  const fmtKg = v => v == null || !Number.isFinite(Number(v)) ? '—' : (Math.round(v * 10) / 10).toFixed(1).replace('.', ',') + ' kg';
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const segundaDe = s => { const d = deISO(s); const dow = (d.getDay() + 6) % 7; return iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() - dow)); };

  function semente() {
    if (!ArkStorage.isDemo) {
      return {perfil:{nome:'',altura:null,pesoInicial:null,dataInicio:hoje(),metaIntermediaria:null,meta:null,metaAgua:8},pesos:[],medidas:[],cardapio:{},habitos:{},conquistasVistas:[]};
    }
    const pesos = [
      ['2026-10-05', 86.0], ['2026-10-12', 85.1], ['2026-10-19', 84.6], ['2026-10-26', 83.8],
      ['2026-11-02', 83.9], ['2026-11-09', 82.7], ['2026-11-16', 82.2], ['2026-11-23', 81.8],
      ['2026-11-30', 82.3], ['2026-12-07', 81.5], ['2026-12-14', 81.6], ['2026-12-21', 81.2]
    ].map(([data, kg]) => ({ id: uid() + data, data, kg, nota: '' }));
    const medidas = [
      { id: uid() + 'm1', data: '2026-10-05', cintura: 98, quadril: 112, braco: 34 },
      { id: uid() + 'm2', data: '2026-11-09', cintura: 94, quadril: 109, braco: 33 },
      { id: uid() + 'm3', data: '2026-12-14', cintura: 91, quadril: 107, braco: 32 }
    ];
    const base = {
      cafe: ['Ovos mexidos', 'Café sem açúcar', '1 fatia de pão integral'],
      almoco: ['Arroz integral', 'Feijão carioca', 'Frango grelhado', 'Salada verde'],
      lanche: ['Iogurte natural', '1 maçã'],
      jantar: ['Sopa de legumes com frango', 'Chá de hortelã'],
      ceia: []
    };
    const cardapio = {};
    for (let i = -1; i <= 5; i++) cardapio[addDias('2026-12-22', i)] = JSON.parse(JSON.stringify(base));
    cardapio['2026-12-22'].ceia = ['Chá de camomila'];
    const habitos = {};
    const dias = [
      ['2026-12-13', 8, true, 30, true], ['2026-12-14', 7, false, 0, true], ['2026-12-15', 8, true, 25, true],
      ['2026-12-16', 6, false, 0, false], ['2026-12-17', 8, true, 40, true], ['2026-12-18', 8, false, 0, true],
      ['2026-12-19', 5, false, 20, false], ['2026-12-20', 8, true, 35, true], ['2026-12-21', 8, true, 30, true],
      ['2026-12-22', 5, false, 0, false]
    ];
    dias.forEach(([data, agua, fiel, ativMin, revisao]) => {
      const plano = cardapio[data] || base;
      const feitas = {};
      REFEICOES.forEach(([k]) => { if ((plano[k] || []).length) feitas[k] = fiel || (data === '2026-12-22' && (k === 'cafe' || k === 'almoco')); });
      habitos[data] = { agua, feitas, atividadeMin: ativMin, revisao, frutas: agua >= 6, beliscou: false };
    });
    return {
      perfil: { nome: 'Renata Alves', altura: 1.65, pesoInicial: 86.0, dataInicio: '2026-10-05', metaIntermediaria: 82.0, meta: 72.0, metaAgua: 8 },
      pesos, medidas, cardapio, habitos, conquistasVistas: []
    };
  }

  function carregar() {
    try { const d = JSON.parse(ArkStorage.local.getItem(KEY)); if (d && d.perfil) return d; } catch (e) {}
    ArkStorage.assertFresh(KEY);
    const s = semente(); ArkStorage.local.setItem(KEY, JSON.stringify(s)); return s;
  }
  function salvar(db) { ArkStorage.local.setItem(KEY, JSON.stringify(db)); }

  const pesoAtual = db => db.pesos.length ? db.pesos[db.pesos.length - 1].kg : db.perfil.pesoInicial;
  const progresso = db => {
    if (!(db.perfil.pesoInicial > 0 && db.perfil.meta > 0 && pesoAtual(db) > 0)) return {perdido:null,restante:null,pct:0};
    const total = db.perfil.pesoInicial - db.perfil.meta;
    const perdido = db.perfil.pesoInicial - pesoAtual(db);
    return { perdido, restante: Math.max(0, pesoAtual(db) - db.perfil.meta), pct: total > 0 ? Math.max(0, Math.min(100, Math.round(perdido / total * 100))) : 0 };
  };
  const imc = db => { const a = db.perfil.altura; return a > 0 ? pesoAtual(db) / (a * a) : 0; };
  const planejadasNoDia = (db, data) => { const r = db.cardapio[data]; return r ? REFEICOES.filter(([k]) => (r[k] || []).length).length : 0; };
  const diaAtivo = (db, data) => !!db.habitos[data] || db.pesos.some(p => p.data === data);
  function sequencia(db) {
    let s = 0, d = hoje();
    if (!diaAtivo(db, d)) d = addDias(d, -1);
    while (diaAtivo(db, d)) { s++; d = addDias(d, -1); }
    return s;
  }
  const diasPlanejados = db => Object.keys(db.cardapio).filter(d => planejadasNoDia(db, d) >= 3).length;
  function porSemana(db, fn) {
    const mapa = {};
    const datas = new Set([...Object.keys(db.habitos), ...Object.keys(db.cardapio), ...db.pesos.map(p => p.data)]);
    datas.forEach(d => { const s = segundaDe(d); mapa[s] = mapa[s] || []; mapa[s].push(d); });
    return Object.values(mapa).map(ds => fn(ds)).filter(Boolean);
  }

  function pontos(db) {
    let p = 0;
    const diasPeso = new Set(db.pesos.map(x => x.data)); p += diasPeso.size * 10;
    Object.entries(db.habitos).forEach(([data, h]) => {
      const feitas = Object.values(h.feitas || {}).filter(Boolean).length;
      p += Math.min(feitas, 4) * 5;
      const planejadas = planejadasNoDia(db, data);
      if (planejadas >= 3 && feitas >= planejadas) p += 15;
      p += Math.min(h.agua || 0, 8) * 2;
      if (h.atividadeMin > 0) p += 10;
      if (h.revisao) p += 5;
    });
    p += diasPlanejados(db) * 10;
    p += porSemana(db, ds => ds.filter(d => planejadasNoDia(db, d) >= 3).length >= 5).length * 20;
    p += porSemana(db, ds => ds.filter(d => diaAtivo(db, d)).length >= 5).length * 30;
    return p;
  }
  const NIVEIS = [[0, 'Primeiros Passos'], [120, 'Ritmo Novo'], [350, 'Constância'], [750, 'Hábito Vivo'], [1400, 'Equilíbrio'], [2400, 'Leveza'], [3800, 'Meu Melhor Ritmo']];
  function nivel(db) {
    const p = pontos(db); let atual = NIVEIS[0], prox = null;
    for (let i = 0; i < NIVEIS.length; i++) { if (p >= NIVEIS[i][0]) { atual = NIVEIS[i]; prox = NIVEIS[i + 1] || null; } }
    return { nome: atual[1], pontos: p, proxNome: prox ? prox[1] : null, faltam: prox ? prox[0] - p : 0, pct: prox ? Math.round((p - atual[0]) / (prox[0] - atual[0]) * 100) : 100 };
  }

  function conquistas(db) {
    const diasAtivos = new Set([...Object.keys(db.habitos), ...db.pesos.map(p => p.data)]);
    const aguaOk = Object.values(db.habitos).filter(h => (h.agua || 0) >= db.perfil.metaAgua).length;
    const ativ = Object.values(db.habitos).filter(h => h.atividadeMin > 0).length;
    const fiel = Object.entries(db.habitos).filter(([d, h]) => { const pl = planejadasNoDia(db, d); return pl >= 3 && Object.values(h.feitas || {}).filter(Boolean).length >= pl; }).length;
    const revisoes = Object.values(db.habitos).filter(h => h.revisao).length;
    const semanasCheias = porSemana(db, ds => ds.filter(d => diaAtivo(db, d)).length >= 5).length;
    const tresEmLinha = porSemana(db, ds => ds.filter(d => diaAtivo(db, d)).length >= 3).length >= 1;
    const semanaPlanejada = porSemana(db, ds => ds.filter(d => planejadasNoDia(db, d) >= 3).length >= 5).length >= 1;
    const mesNoPapel = (() => { const m = {}; Object.keys(db.cardapio).forEach(d => { if (planejadasNoDia(db, d) >= 1) { const k = d.slice(0, 7); m[k] = (m[k] || 0) + 1; } }); return Object.values(m).some(v => v >= 20); })();
    const ordenados = [...diasAtivos].sort();
    let recomeco = false;
    for (let i = 1; i < ordenados.length; i++) if (diffDias(ordenados[i - 1], ordenados[i]) >= 8) { recomeco = true; break; }
    return [
      { id: 'primeiro-registro', nome: 'Primeiro Registro', desc: 'Registrar o peso pela primeira vez', ok: db.pesos.length >= 1 },
      { id: 'plano-na-mesa', nome: 'Plano na Mesa', desc: 'Montar o primeiro cardápio diário', ok: Object.keys(db.cardapio).some(d => planejadasNoDia(db, d) >= 1) },
      { id: 'semana-planejada', nome: 'Semana Planejada', desc: 'Planejar 5 ou mais dias de uma semana', ok: semanaPlanejada },
      { id: 'mes-no-papel', nome: 'Mês no Papel', desc: 'Planejar 20 ou mais dias de um mês', ok: mesNoPapel },
      { id: 'tres-em-linha', nome: 'Três em Linha', desc: 'Registrar em 3 dias da mesma semana', ok: tresEmLinha },
      { id: 'semana-cheia', nome: 'Semana Cheia', desc: 'Registrar em 5 ou mais dias de uma semana', ok: semanasCheias >= 1 },
      { id: 'quatro-semanas', nome: 'Quatro Semanas', desc: 'Semana Cheia em 4 semanas', ok: semanasCheias >= 4 },
      { id: 'hidratacao', nome: 'Hidratação em Dia', desc: 'Bater a meta de água em 5 dias', ok: aguaOk >= 5 },
      { id: 'em-movimento', nome: 'Em Movimento', desc: 'Registrar a primeira atividade física', ok: ativ >= 1 },
      { id: 'dez-movimentos', nome: 'Dez Movimentos', desc: 'Registrar 10 atividades físicas', ok: ativ >= 10 },
      { id: 'cardapio-fiel', nome: 'Cardápio Fiel', desc: 'Cumprir o cardápio inteiro em 7 dias', ok: fiel >= 7 },
      { id: 'revisao-em-dia', nome: 'Revisão em Dia', desc: 'Fechar a revisão do dia 10 vezes', ok: revisoes >= 10 },
      { id: 'etapa-cumprida', nome: 'Etapa Cumprida', desc: 'Atingir a sua meta intermediária de peso', ok: db.perfil.metaIntermediaria > 0 && pesoAtual(db) > 0 && pesoAtual(db) <= db.perfil.metaIntermediaria },
      { id: 'linha-de-chegada', nome: 'Linha de Chegada', desc: 'Atingir a sua meta final de peso', ok: db.perfil.meta > 0 && pesoAtual(db) > 0 && pesoAtual(db) <= db.perfil.meta },
      { id: 'recomeco', nome: 'Recomeço', desc: 'Voltar a registrar depois de uma pausa', ok: recomeco },
      { id: 'cem-registros', nome: 'Cem Registros', desc: 'Chegar a 100 dias com algum registro', ok: diasAtivos.size >= 100 }
    ];
  }

  return { KEY, REFEICOES, hoje, deISO, addDias, diffDias, fmtData, fmtKg, uid, carregar, salvar, pesoAtual, progresso, imc, planejadasNoDia, diaAtivo, sequencia, diasPlanejados, pontos, nivel, conquistas };
})();
