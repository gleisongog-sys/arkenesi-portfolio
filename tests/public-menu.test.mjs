import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dirs=fs.readdirSync(path.join(root,'apps')).filter(d=>fs.existsSync(path.join(root,'apps',d,'licenca.js')));
const read=(d,f)=>fs.readFileSync(path.join(root,'apps',d,f),'utf8');
const section=(html,id)=>html.match(new RegExp('<section\\b[^>]*\\bid="'+id+'"[^>]*>[\\s\\S]*?<\\/section>'))?.[0];
const nav=(html)=>html.match(/<aside\b[^>]*\bid="menuTopo"[^>]*>[\s\S]*?<\/aside>/)?.[0];

test('the 28 miniapps expose public sections only for the seven schedules and four catalogs',()=>{
  assert.equal(dirs.length,28);
  let total=0;
  for(const d of dirs){
    const agenda=d.startsWith('agenda-'),catalog=d.startsWith('catalogo-');
    const html=read(d,'index.html'), menu=nav(html), publica=section(html,'view-publica'), ajustes=section(html,'view-ajustes');
    assert.ok(menu&&ajustes,d);
    if(!agenda&&!catalog){
      assert.ok(!publica&&!menu.includes('id="menuPublica"'),d);
      if(d.startsWith('acompanhamento'))assert.match(ajustes,/Página d[aeo] (aluno|paciente|gestante|família)/);
      continue;
    }
    ++total;
    const title=agenda?'Agenda pública':'Cardápio público',url=agenda?'agenda-publica.html':'cardapio-publico.html';
    assert.ok(publica,d);
    assert.ok(menu.includes('id="menuPublica">'+title+'</button>'),d);
    assert.ok(publica.includes('<h2 class="titulo-view">'+title+'</h2>'),d);
    assert.ok(!ajustes.includes('<h2 class="titulo-view">'+title+'</h2>'),d);
    assert.ok(!ajustes.includes('href="'+url+'"'),d);
    assert.equal(publica.split('href="'+url+'"').length-1,1,d);
    assert.equal(html.split('href="'+url+'"').length-1,2,d);
    assert.ok(fs.existsSync(path.join(root,'apps',d,url)),d);
    for(const id of ['menuPublica','view-publica','btnVoltarPublica',...(agenda?['dispDias','dispInicio','dispFim','dispIntervalo','btnSalvarDisp']:[])]){
      assert.equal(html.split('id="'+id+'"').length-1,1,d+' '+id);
      if(agenda&&id.startsWith('disp')||id==='btnSalvarDisp')assert.ok(publica.includes('id="'+id+'"')&&!ajustes.includes('id="'+id+'"'),d+' '+id);
    }
    assert.match(section(html,'view-guia'),new RegExp(title+'</strong> — no menu ☰'));
    assert.ok(!section(html,'view-guia').includes('em Ajustes, na parte "Agenda pública"'),d);
    const js=read(d,'app.js'),css=read(d,'style.css'),sw=read(d,'sw.js');
    assert.match(js,/\$\('#menuPublica'\)\.addEventListener\('click',\(\)=>\{ fecharMenu\(\);.*(?:ativarView|irPara)\('publica'\)/,d);
    assert.match(js,/\$\('#btnVoltarPublica'\)\.addEventListener\('click',\(\)=>(?:ativarView|irPara)\(viewAnteriorPublica\)/,d);
    assert.match(css,/#view-ajustes \.card,#view-publica \.card\{padding:14px\}/,d);
    assert.match(sw,/CACHE_PREFIX\+'public-menu-1'/,d);
  }
  assert.equal(total,11);
});
