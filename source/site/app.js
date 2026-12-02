/* Núcleo · semestre 2 — lógica da página. Dados em window.NUCLEO (gerados por gerar.py). */
(function () {
  'use strict';
  var D = window.NUCLEO;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // ---------- armazenamento (falha em silêncio: a página funciona sem ele) ----------
  var CHAVE = 'nucleo-s2-v1';
  var st = { resp: {}, lentes: {}, tema: 'claro', ultimo: null, sim: {} };
  try {
    var lido = JSON.parse(localStorage.getItem(CHAVE) || 'null');
    if (lido) {
      for (var k in lido) st[k] = lido[k];
    } else {
      var antigo = JSON.parse(localStorage.getItem('nucleo-state') || 'null');
      if (antigo) {
        st.tema = antigo.theme === 'dark' ? 'escuro' : 'claro';
        st.legado = {
          migradoEm: new Date().toLocaleDateString('pt-BR'),
          atividades: Array.isArray(antigo.done) ? antigo.done.filter(function (x) { return String(x).indexOf('quiz-') !== 0; }) : [],
          marcadores: Array.isArray(antigo.bookmarks) ? antigo.bookmarks : [],
          simulados: Array.isArray(antigo.simHistory) ? antigo.simHistory : [],
          chavePreservada: true
        };
        localStorage.setItem(CHAVE, JSON.stringify(st));
      }
    }
  } catch (e) { /* sem armazenamento */ }
  function salva() { try { localStorage.setItem(CHAVE, JSON.stringify(st)); } catch (e) { /* sem armazenamento */ } }

  // ---------- texto ----------
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function md(s) {
    var codigos = [];
    var t = esc(s).replace(/`([^`]+)`/g, function (m, c) { codigos.push(c); return '\u0000' + (codigos.length - 1) + '\u0000'; });
    t = t.replace(/\[\[([^\]]+)\]\]/g, '<span class="vec">$1</span>')
      .replace(/\{\{([a-z0-9-]+)\|([^}]+)\}\}/g, '<span class="termo-link" role="button" tabindex="0" data-termo="$1">$2</span>')
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/\n/g, '<br>');
    return t.replace(/\u0000(\d+)\u0000/g, function (m, i) { return '<code>' + codigos[+i] + '</code>'; });
  }
  function semMarca(s) { return String(s || '').replace(/\{\{[^|}]+\|([^}]+)\}\}/g, '$1').replace(/\[\[([^\]]+)\]\]/g, '$1').replace(/\*\*/g, '').replace(/`/g, ''); }
  function n2(n) { return (n < 10 ? '0' : '') + n; }
  function fmtNota(x) { return (Math.round(x * 10) / 10).toFixed(1).replace('.', ','); }

  // ---------- dados derivados ----------
  var NOME = { ga: 'Geometria', lp: 'Lógica' };
  var NOME_LONGO = { ga: 'Geometria Analítica', lp: 'Lógica de Programação' };
  var porId = {};
  ['ga', 'lp'].forEach(function (d) {
    D.disc[d].questoes.forEach(function (q) { q.disc = d; porId[q.id] = q; });
  });
  function questoesDa(d, s) { return D.disc[d].questoes.filter(function (q) { return q.semana === s; }); }
  function semanaInfo(d, s) {
    var x = D.disc[d].semanas.filter(function (w) { return w.semana === s; })[0];
    return x || { semana: s, titulo: 'Semana ' + s, chamada: 'O material desta semana ainda não chegou.', fonte: '', previa: true, blocos: [], formulas: [], jeitos: {}, lab: '' };
  }
  function semanaAtual() {
    var ini = new Date(D.inicio + 'T00:00:00');
    var dias = Math.floor((Date.now() - ini.getTime()) / 86400000);
    return Math.max(1, Math.min(6, Math.floor(dias / 7) + 1));
  }
  function rotuloCurto(q) {
    var m = /· Q(\d+[a-z]?)$/.exec(q.origem);
    if (m) return 'Q' + m[1];
    var s = q.id.split('-').pop();
    return s.toUpperCase();
  }
  function tipoOrigem(q) { return /^Avaliação/.test(q.origem) ? 'avaliacao' : (/^Lista/.test(q.origem) ? 'lista' : (/Construída/.test(q.origem) ? 'constr' : (/^(Semelhante|Prova de Lógica|Simulado do professor)/.test(q.origem) ? 'prova' : 'previa'))); }
  // simulado da prova (01/12/2026): "Semelhante à Avaliação · Semana B · T1-Qk · Qnn" = questão nova, irmã da
  // questão nn do questionário k da semana B do Moodle (só as 3 primeiras de cada questionário, as básicas)
  function infoProva(q) {
    var m = /^Semelhante à Avaliação · Semana (.+?) · T\d+-Q(\d+) · Q0?(\d+)$/.exec(q.origem || '');
    return m ? { bloco: m[1], av: +m[2], n: +m[3] } : null;
  }
  function grupoProva(q) { return q.origem.split(' · Q')[0].replace('Semelhante à Avaliação', 'Simulado da prova').replace('Prova de Lógica', 'Simulado da prova').replace('Simulado do professor · Semelhante', 'Semelhantes ao simulado do professor'); }
  // simulado 2026.2 do professor de Lógica (02/12/2026): "Simulado do professor · Qnn" = a questão dele;
  // "Simulado do professor · Semelhante · Qnna" (e "b") = questão nova do mesmo tipo, para refazer o simulado
  function infoSimProf(q) {
    var m = /^Simulado do professor · (?:Semelhante · )?Q(\d\d)([ab]?)$/.exec(q.origem || '');
    return m ? { n: +m[1], v: m[2] } : null;
  }
  // simulado da prova de Lógica (02/12/2026): "Prova de Lógica · Lista N · Qnn" = questão nova sobre o assunto
  // da lista N do professor; Q01–Q03 nível 1, Q04–Q06 nível 2, Q07–Q09 nível 3
  function infoProvaLp(q) {
    var m = /^Prova de Lógica · Lista (\d) · Q0?(\d+)$/.exec(q.origem || '');
    return m ? { lista: +m[1], n: +m[2] } : null;
  }

  // ---------- estado da tela ----------
  var ui = { disc: 'ga', sem: 1, view: 'questao', qid: null, filtro: 'todas', revelado: {}, dica: {}, saber: {}, lente: {}, projeto: false, pf: 'pedido' };
  // quadro "Para a prova: o que você precisa saber" (01/12/2026): fórmulas para decorar + dicas quentes
  function htmlSaber(sb) {
    var lista = function (xs) { return '<ul>' + xs.map(function (x) { return '<li>' + md(x) + '</li>'; }).join('') + '</ul>'; };
    return '<aside class="saber"><span>Para a prova: o que você precisa saber</span><div class="saber-cols">' +
      '<div><b class="saber-rot">Decore</b>' + lista(sb.decore || []) + '</div>' +
      '<div><b class="saber-rot">Dicas quentes</b>' + lista(sb.dicas || []) + '</div></div></aside>';
  }
  var figuras = [];

  // ---------- progresso ----------
  function progresso() {
    var tot = 0, certas = 0, feitas = 0;
    ['ga', 'lp'].forEach(function (d) {
      D.disc[d].questoes.forEach(function (q) { tot++; var r = st.resp[q.id]; if (r) { feitas++; if (r.ok) certas++; } });
    });
    var pct = tot ? Math.round(certas / tot * 100) : 0;
    $('#progress-number').textContent = pct + '%';
    $('#progress-detail').textContent = certas + ' de ' + tot + ' certas';
    $('#progress-ring').style.strokeDashoffset = 100.5 - (100.5 * pct / 100);
    $('#chip-um').textContent = tot + ' questões · 8 jeitos cada';
  }
  function statsSemana(d, s) {
    var qs = questoesDa(d, s), f = 0, ok = 0;
    qs.forEach(function (q) { var r = st.resp[q.id]; if (r) { f++; if (r.ok) ok++; } });
    return { total: qs.length, feitas: f, certas: ok };
  }

  // ---------- hoje ----------
  function lentePreferida() {
    var melhor = null, n = 0;
    for (var k in st.lentes) if (st.lentes[k] > n) { n = st.lentes[k]; melhor = k; }
    return melhor;
  }
  var LENTES = [
    { k: 'visual', nome: 'Enxergar', ic: '◎' },
    { k: 'receita', nome: 'Passo a passo', ic: '1·2' },
    { k: 'cotidiano', nome: 'No dia a dia', ic: '≈' },
    { k: 'trabalho', nome: 'No seu trabalho', ic: 'Σ' },
    { k: 'conversa', nome: 'Conversa', ic: '“ ”' },
    { k: 'erro', nome: 'Onde se erra', ic: '!' },
  ];
  function nomeLente(k) { var l = LENTES.filter(function (x) { return x.k === k; })[0]; return l ? l.nome : k; }

  function renderHoje() {
    var s = semanaAtual();
    $('#hero-ciclo').textContent = 'Ciclo 01 · semana ' + s + ' de 6';
    var html = '';
    ['ga', 'lp'].forEach(function (d) {
      var g = grupoAtual(d);
      if (g) {   // Geometria: a semana do Moodle de hoje, com todas as partes
        var qsG = questoesGrupo(d, g);
        var feitasG = qsG.filter(function (q) { return st.resp[q.id]; }).length;
        var errG = qsG.filter(function (q) { return st.resp[q.id] && !st.resp[q.id].ok; }).length;
        var faltaG = qsG.length - feitasG;
        var txtG = !qsG.length ? 'material ainda não chegou' : faltaG > 0 ? 'faltam ' + faltaG + ' de ' + qsG.length : (errG ? 'semana feita; refaça as ' + errG + ' que errou' : 'semana completa');
        var alvoQ = qsG.filter(function (q) { return !st.resp[q.id]; })[0] || qsG[0];
        html += '<li><b>' + NOME[d] + '</b> <span>Semana ' + esc(g.rot) + ' do Moodle · ' + esc(g.titulo) + (g.confirmar ? ' (prévia)' : '') + ': ' + txtG + '.</span> <button data-ir="' + d + '|' + (alvoQ ? alvoQ.semana + '|' + alvoQ.id : g.semanas[0]) + '">abrir</button></li>';
        return;
      }
      var st2 = statsSemana(d, s), info = semanaInfo(d, s);
      var falta = st2.total - st2.feitas;
      var erradas = questoesDa(d, s).filter(function (q) { return st.resp[q.id] && !st.resp[q.id].ok; }).length;
      var txt = !st2.total ? 'material ainda não chegou' : falta > 0 ? 'faltam ' + falta + ' de ' + st2.total : (erradas ? 'semana feita; refaça as ' + erradas + ' que errou' : 'semana completa');
      html += '<li><b>' + NOME[d] + '</b> <span>S' + s + ' · ' + esc(info.titulo) + (info.previa ? ' (prévia)' : '') + ': ' + txt + '.</span> <button data-ir="' + d + '|' + s + '">abrir</button></li>';
    });
    var pref = lentePreferida();
    if (pref) html += '<li><b>Seu jeito</b> <span>“' + nomeLente(pref) + '” é o que mais funcionou até agora; as explicações abrem por ele.</span></li>';
    $('#para-hoje').innerHTML = html;
    $$('#para-hoje [data-ir]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.dataset.ir.split('|');
        ui.todas = false;
        abrirSemana(p[0], +p[1], 'questao', p[2] || primeiraPendente(p[0], +p[1]));
      });
    });
  }
  function primeiraPendente(d, s) {
    var qs = questoesDa(d, s);
    for (var i = 0; i < qs.length; i++) if (!st.resp[qs[i].id]) return qs[i].id;
    return qs.length ? qs[0].id : null;
  }

  function renderTrilha() {
    var s = semanaAtual(), html = '';
    for (var w = 1; w <= 6; w++) {
      var a = statsSemana('ga', w), b = statsSemana('lp', w);
      var done = a.total + b.total > 0 && a.feitas + b.feitas === a.total + b.total;
      html += '<button class="' + (w === s ? 'now' : '') + (done ? ' done' : '') + '" data-sem="' + w + '" aria-label="Semana ' + w + '"><i>' + w + '</i>' + (w === s ? '<small>agora</small>' : '') + '</button>';
    }
    $('#week-line').innerHTML = html;
    $$('#week-line button').forEach(function (b) { b.addEventListener('click', function () { abrirSemana(ui.disc, +b.dataset.sem, 'conceito'); }); });
    var g = '';
    for (var x = 1; x <= 6; x++) {
      var A = semanaInfo('ga', x), B = semanaInfo('lp', x);
      g += '<article><b>' + n2(x) + '</b><span>Geometria</span><strong>' + esc(A.titulo) + '</strong>' + (A.previa ? '<em>PRÉVIA</em>' : '') + '<span>Lógica</span><strong>' + esc(B.titulo) + '</strong>' + (B.previa ? '<em>PRÉVIA</em>' : '') + '</article>';
    }
    $('#planner-grid').innerHTML = g;
  }

  // ---------- sala de estudo ----------
  function abrirSemana(d, s, view, qid) {
    ui.projeto = false;
    ui.disc = d; ui.sem = s; ui.view = view || ui.view;
    if (qid) ui.qid = qid;
    else if (!ui.qid || !porId[ui.qid] || porId[ui.qid].disc !== d || porId[ui.qid].semana !== s) ui.qid = primeiraPendente(d, s);
    renderEstudo();
    var alvo = $('#estudo');
    if (alvo.getBoundingClientRect().top > 120 || alvo.getBoundingClientRect().bottom < 200) alvo.scrollIntoView();
  }
  // Ao trocar a vista de um painel, a tela ficava parada; se a vista nova e mais curta, o painel subia para
  // fora da tela (medido em 17/11/2026: "Ver os exemplos" mostrava o Simulado). Leva o topo do painel para
  // logo abaixo da barra fixa quando ele esta escondido em cima.
  function topoDoPainel(el) {
    if (!el) return;
    var barra = $('.topbar'), alt = barra ? barra.offsetHeight : 0, r = el.getBoundingClientRect();
    if (r.top < alt) window.scrollTo(0, Math.max(0, window.pageYOffset + r.top - alt - 12));
  }
  function topoDaAula() { topoDoPainel($('.lesson-shell:not(#projeto-shell)')); }
  // Geometria pelas semanas do Moodle (UFTM). Cada semana do Moodle junta semanas do site, que viram partes.
  // Datas: Semana 1 = 26/10 a 02/11, Semana 2 e 3 = 02/11 a 16/11 e Semana 4 e 5 = 16/11 a 30/11, "Conicas e
  // Quadricas" (medido no Moodle em 28/11). O Moodle nao tem Semana 6 (aluno, 28/11): a aba "6 - a confirmar"
  // saiu em 01/12/2026, a pedido dele.
  var GRUPOS = { ga: [
    { rot: '1', titulo: 'Vetores', semanas: [1, 2, 3], ini: '2026-10-26' },
    { rot: '2 e 3', titulo: 'Retas e planos', semanas: [4, 5], ini: '2026-11-03' },
    { rot: '4 e 5', titulo: 'Cônicas e quádricas', semanas: [6], ini: '2026-11-16' }
  ] };
  function grupoDe(d, s) { return (GRUPOS[d] || []).filter(function (g) { return g.semanas.indexOf(s) >= 0; })[0] || null; }
  function questoesGrupo(d, g) { return [].concat.apply([], g.semanas.map(function (s) { return questoesDa(d, s); })); }
  function questoesVisao() {
    var g = ui.todas ? grupoDe(ui.disc, ui.sem) : null;
    return g ? questoesGrupo(ui.disc, g) : questoesDa(ui.disc, ui.sem);
  }
  function grupoAtual(d) {
    var hoje = new Date(), atual = null;
    (GRUPOS[d] || []).forEach(function (g) { if (g.semanas.length && new Date(g.ini + 'T00:00:00') <= hoje) atual = g; });
    return atual;
  }
  function tituloParte(d, s) { return String(semanaInfo(d, s).titulo).split(':')[0]; }
  function renderEstudo() {
    document.body.dataset.subject = ui.disc;
    $$('[data-subject]').forEach(function (b) { if (b.tagName === 'BUTTON') b.classList.toggle('active', b.dataset.subject === ui.disc); });
    var tabs = '', G = GRUPOS[ui.disc];
    if (G) {
      G.forEach(function (g, gi) {
        var tot = 0, fei = 0;
        g.semanas.forEach(function (s) { var x = statsSemana(ui.disc, s); tot += x.total; fei += x.feitas; });
        var vazio = !g.semanas.length, on = g.semanas.indexOf(ui.sem) >= 0;
        var nota = vazio ? '' : g.confirmar ? 'prévia · a confirmar' : g.semanas.length > 1 ? g.semanas.length + ' partes' : '';
        tabs += '<button role="tab" class="' + (on ? 'active' : '') + (vazio || g.confirmar ? ' previa' : '') + '" data-grupo="' + gi + '"' + (vazio ? ' disabled' : '') + '><span>Semana</span>' + esc(g.rot) +
          '<small>' + esc(g.titulo) + '</small>' + (nota ? '<b class="week-moodle">' + esc(nota) + '</b>' : '') + '<em>' + (vazio ? 'em breve' : fei + '/' + tot) + '</em>' +
          '<span class="week-bar"><i style="width:' + (tot ? Math.round(fei / tot * 100) : 0) + '%"></i></span></button>';
      });
    } else {
      var pfOn0 = ui.projeto && ui.disc === 'lp';
      for (var w = 1; w <= 6; w++) {
        var info = semanaInfo(ui.disc, w), stt = statsSemana(ui.disc, w);
        tabs += '<button role="tab" class="' + (w === ui.sem && !pfOn0 ? 'active' : '') + (info.previa ? ' previa' : '') + '" data-week="' + w + '"><span>Semana</span>' + n2(w) +
          '<small>' + esc(info.titulo) + '</small><em>' + (info.previa ? 'prévia · ' : '') + stt.feitas + '/' + stt.total + '</em>' +
          '<span class="week-bar"><i style="width:' + (stt.total ? Math.round(stt.feitas / stt.total * 100) : 0) + '%"></i></span></button>';
      }
      // Lógica: aba do projeto final ao lado das semanas (barra = checklist do grupo)
      if (ui.disc === 'lp' && D.projeto) {
        var ck = pfChecados();
        tabs += '<button role="tab" class="week-pf' + (pfOn0 ? ' active' : '') + '" data-projeto="1"><span>Avaliação</span>Projeto final' +
          '<small>Portugol, C e Python</small><em>' + D.projeto.pontos + ' pts</em>' +
          '<span class="week-bar"><i style="width:' + Math.round(ck / D.projeto.checklist.length * 100) + '%"></i></span></button>';
      }
    }
    $('#week-tabs').innerHTML = tabs;
    $('#week-tabs').classList.toggle('moodle', !!G);
    $('#week-tabs').classList.toggle('com-pf', !G && ui.disc === 'lp' && !!D.projeto);
    $$('#week-tabs button[data-week]').forEach(function (b) { b.addEventListener('click', function () { ui.qid = null; ui.todas = false; abrirSemana(ui.disc, +b.dataset.week); }); });
    $$('#week-tabs button[data-projeto]').forEach(function (b) { b.addEventListener('click', function () { ui.projeto = true; renderEstudo(); }); });
    // projeto final: troca a sala da semana pela página do projeto
    var pfOn = ui.projeto && ui.disc === 'lp' && !!D.projeto;
    $('.lesson-shell:not(#projeto-shell)').style.display = pfOn ? 'none' : '';
    $('#projeto-shell').style.display = pfOn ? '' : 'none';
    if (pfOn) {
      var cp0 = $('#week-partes');
      if (cp0) { cp0.innerHTML = ''; cp0.style.display = 'none'; }
      figuras = [];
      renderProjeto();
      return;
    }
    $('#projeto-shell').innerHTML = '';
    $$('#week-tabs button[data-grupo]').forEach(function (b) {
      b.addEventListener('click', function () { var g = G[+b.dataset.grupo]; if (!g.semanas.length) return; ui.qid = null; ui.todas = false; abrirSemana(ui.disc, g.semanas[0]); });
    });
    // partes da semana do Moodle (so quando a semana junta mais de uma parte)
    var cp = $('#week-partes');
    if (!cp) { cp = document.createElement('div'); cp.id = 'week-partes'; cp.className = 'week-partes'; $('#week-tabs').insertAdjacentElement('afterend', cp); }
    var gA = G ? grupoDe(ui.disc, ui.sem) : null;
    if (gA && gA.semanas.length > 1 && ui.view !== 'atividades') {
      if (ui.view !== 'questao') ui.todas = false;
      cp.innerHTML = (ui.view === 'questao' ? '<button type="button" data-parte="todas" class="' + (ui.todas ? 'active' : '') + '">Todas</button>' : '') +
        gA.semanas.map(function (s, i) { return '<button type="button" data-parte="' + s + '" class="' + (!ui.todas && s === ui.sem ? 'active' : '') + '">Parte ' + (i + 1) + ' · ' + esc(tituloParte(ui.disc, s)) + '</button>'; }).join('');
      cp.style.display = '';
      $$('button', cp).forEach(function (b) {
        b.addEventListener('click', function () {
          if (b.dataset.parte === 'todas') { ui.todas = true; renderEstudo(); return; }
          ui.todas = false; ui.qid = null; abrirSemana(ui.disc, +b.dataset.parte);
        });
      });
    } else { cp.innerHTML = ''; cp.style.display = 'none'; if (!gA) ui.todas = false; }
    $$('.view-link').forEach(function (b) { b.classList.toggle('active', b.dataset.view === ui.view); });
    $('#qcount').textContent = questoesVisao().length;
    var info2 = semanaInfo(ui.disc, ui.sem);
    $('#index-note').innerHTML = info2.previa
      ? '<strong>Prévia</strong><p>Montado pela ementa do PPC. Quando o material do professor chegar, esta semana muda.</p>'
      : '<strong>Fonte</strong><p>' + esc(info2.fonte) + '. Gabarito refeito conta por conta antes de entrar aqui.</p>';
    renderLista();
    $$('.view').forEach(function (v) {
      var on = v.id === 'view-' + ui.view;
      v.classList.toggle('on', on);
      if (!on) v.innerHTML = '';
    });
    figuras = [];
    if (ui.view === 'conceito') renderConceito();
    else if (ui.view === 'lab') renderLab();
    else if (ui.view === 'atividades') renderAtividades();
    else renderQuestao();
  }
  function renderLista() {
    var qs = questoesVisao().filter(function (q) {
      var r = st.resp[q.id];
      if (ui.filtro === 'pendentes') return !r;
      if (ui.filtro === 'erradas') return r && !r.ok;
      return true;
    });
    var html = '', grupo = '';
    qs.forEach(function (q) {
      var tipo = tipoOrigem(q);
      var g = tipo === 'avaliacao' ? q.origem.split(' · Q')[0] : (tipo === 'lista' ? q.origem.split(' · ')[0] : (tipo === 'constr' ? 'Construídas' : (tipo === 'prova' ? grupoProva(q) : 'Prévia pela ementa')));
      if (g !== grupo) { html += '<h5>' + esc(g) + '</h5>'; grupo = g; }
      var r = st.resp[q.id];
      html += '<button class="qitem' + (q.id === ui.qid && ui.view === 'questao' ? ' active' : '') + '" data-q="' + q.id + '" title="' + esc(q.tema) + '">' +
        '<span class="st ' + (r ? (r.ok ? 'ok' : 'bad') : '') + '">' + (r ? (r.ok ? '✓' : '✗') : '') + '</span>' +
        '<span class="tt"><b>' + esc(rotuloCurto(q)) + '</b><span class="tema"> · ' + esc(q.tema) + '</span></span><small class="min">' + '●'.repeat(q.nivel) + '</small></button>';
    });
    if (!qs.length) html = '<p style="font-size:12px;color:var(--muted);padding:8px">' + (ui.filtro === 'erradas' ? 'Nenhuma questão errada nesta semana.' : ui.filtro === 'pendentes' ? 'Você já respondeu todas desta semana.' : 'Sem questões ainda.') + '</p>';
    $('#qlist').innerHTML = html;
    $$('#qlist .qitem').forEach(function (b) {
      b.addEventListener('click', function () { ui.qid = b.dataset.q; ui.view = 'questao'; renderEstudo(); });
    });
    $$('.qfilter button').forEach(function (b) { b.classList.toggle('active', b.dataset.filtro === ui.filtro); });
  }

  // ---------- atividades da universidade ----------
  function renderAtividades() {
    var el = $('#view-atividades');
    var info = semanaInfo(ui.disc, ui.sem);
    var gAt = grupoDe(ui.disc, ui.sem);   // em Geometria, a semana do Moodle inteira (todas as partes)
    var qs = gAt ? questoesGrupo(ui.disc, gAt) : questoesDa(ui.disc, ui.sem);
    var avaliacoes = qs.filter(function (q) { return tipoOrigem(q) === 'avaliacao'; });
    var oficiais = qs.filter(function (q) { return tipoOrigem(q) === 'lista'; });
    var construidas = qs.filter(function (q) { return tipoOrigem(q) === 'constr'; });
    var previas = qs.filter(function (q) { return tipoOrigem(q) === 'previa'; });
    var daProva = qs.filter(function (q) { return tipoOrigem(q) === 'prova'; });
    var legado = st.legado;
    var h = '<div class="activity-hub"><header class="activity-head"><div><p class="lesson-kicker">' + esc(NOME_LONGO[ui.disc]) + (gAt ? ' · Semana ' + esc(gAt.rot) + ' do Moodle' : ' · semana ' + n2(ui.sem)) + '</p>' +
      '<h2>Atividades da universidade</h2><p>O print chega, nós resolvemos juntos e a atividade entra aqui com resposta, armadilhas e diferentes caminhos de explicação.</p></div>' +
      '<span class="activity-count">' + qs.length + '<small>questões</small></span></header>';
    h += '<div class="activity-flow"><article><b>01</b><strong>Enunciado original</strong><span>Transcrito do print sem mudar o que foi pedido.</span></article>' +
      '<article><b>02</b><strong>Ideia central</strong><span>O que a questão realmente quer avaliar.</span></article>' +
      '<article><b>03</b><strong>Resolução comentada</strong><span>Conta, raciocínio e conferência passo a passo.</span></article>' +
      '<article><b>04</b><strong>Outros jeitos</strong><span>Visual, cotidiano, receita, conversa e erros comuns.</span></article></div>';
    if (legado) {
      h += '<div class="migration-note"><strong>Progresso anterior preservado</strong><p>' + legado.atividades.length + ' registros de atividade, ' + legado.marcadores.length + ' marcadores e ' + legado.simulados.length + ' simulados foram guardados. As novas questões começam limpas porque o banco mudou; o armazenamento antigo não foi apagado.</p></div>';
    }
    h += '<div class="activity-source"><div><span>Fonte desta semana</span><strong>' + esc(info.previa ? 'Prévia baseada na ementa' : (info.fonte || 'Material da disciplina')) + '</strong></div>' +
      '<ul><li><b>' + avaliacoes.length + '</b> da avaliação</li><li><b>' + oficiais.length + '</b> da lista recebida</li><li><b>' + construidas.length + '</b> de reforço</li>' + (daProva.length ? '<li><b>' + daProva.length + '</b> do simulado da prova</li>' : '') + '<li><b>' + previas.length + '</b> de prévia</li></ul></div>';
    if (!qs.length) {
      h += '<div class="activity-empty"><b>Pronto para o próximo print.</b><p>Quando a atividade chegar, ela será incorporada ao banco desta disciplina e semana.</p></div>';
    } else {
      h += '<div class="activity-list"><div class="activity-list-head"><h3>Caderno da semana</h3><p>Abra qualquer item para responder e ver todos os caminhos de explicação.</p></div>';
      qs.forEach(function (q, i) {
        var r = st.resp[q.id];
        var tipo = tipoOrigem(q);
        h += '<button class="activity-item" data-activity-q="' + esc(q.id) + '"><span class="activity-number">' + n2(i + 1) + '</span><span><small>' + esc(tipo === 'avaliacao' || tipo === 'lista' || tipo === 'prova' ? q.origem : tipo === 'constr' ? 'Questão de reforço' : 'Prévia pela ementa') + '</small><strong>' + esc(q.tema) + '</strong><em>' + (r ? (r.ok ? 'respondida corretamente' : 'refazer') : 'ainda não feita') + '</em></span><i>' + (r ? (r.ok ? '✓' : '↺') : '→') + '</i></button>';
      });
      h += '</div>';
    }
    h += '<div class="activity-next"><div><strong>Vai enviar uma nova atividade?</strong><p>Mande o print na conversa. Ela entra na disciplina e na semana corretas depois que conferirmos juntos.</p></div><button class="primary-button" data-first-activity>Começar pelas questões <span>→</span></button></div></div>';
    el.innerHTML = h;
    $$('[data-activity-q]', el).forEach(function (b) {
      b.addEventListener('click', function () { var q = porId[b.dataset.activityQ]; ui.qid = q.id; ui.sem = q.semana; ui.todas = false; ui.view = 'questao'; renderEstudo(); topoDaAula(); });
    });
    var primeiro = $('[data-first-activity]', el);
    if (primeiro) primeiro.addEventListener('click', function () {
      var pend = qs.filter(function (q) { return !st.resp[q.id]; })[0] || qs[0];
      if (pend) { ui.qid = pend.id; ui.sem = pend.semana; }
      ui.view = 'questao'; renderEstudo(); topoDaAula();
    });
  }

  // ---------- figura, tabela, código ----------
  var figReg = [];
  function htmlFigura(fig) {
    figReg.push(fig);
    var i = figReg.length - 1;
    return '<figure class="fig"><canvas data-fig="' + i + '" aria-label="Figura"></canvas><figcaption>' + (fig.legenda ? md(fig.legenda) : '') +
      (fig.modo !== '2d' ? ' <span>Arraste para girar.</span><span class="vistas"><button data-vista="padrao">3D</button><button data-vista="frente">frente</button><button data-vista="cima">de cima</button></span>' : '') + '</figcaption></figure>';
  }
  function montaFiguras(raiz) {
    $$('canvas[data-fig]', raiz).forEach(function (c) {
      var f = Figura.montar(c, figReg[+c.dataset.fig]);
      figuras.push(f);
      var cap = c.parentNode.querySelector('.vistas');
      if (cap) $$('button', cap).forEach(function (b) { b.addEventListener('click', function () { f.vista(b.dataset.vista); }); });
    });
  }
  function htmlTabela(t) {
    var h = '<div class="tw"><table class="tv"><thead><tr>' + t.cab.map(function (c) { return '<th>' + md(c) + '</th>'; }).join('') + '</tr></thead><tbody>';
    t.linhas.forEach(function (l) {
      h += '<tr>' + l.map(function (c) { var s = String(c); return '<td class="' + (s === 'V' ? 'v' : s === 'F' ? 'f' : '') + '">' + md(s) + '</td>'; }).join('') + '</tr>';
    });
    return h + '</tbody></table></div>';
  }
  var KWVA = /^(algoritmo|var|inicio|início|fimalgoritmo|inteiro|real|caractere|caracter|logico|lógico|vetor|de|leia|escreva|escreval|se|entao|então|senao|senão|fimse|escolha|caso|outrocaso|fimescolha|para|ate|até|passo|faca|faça|fimpara|enquanto|fimenquanto|repita|fimrepita|interrompa|e|ou|nao|não|xou|div|mod|verdadeiro|falso|funcao|função|fimfuncao|fimfunção|procedimento|fimprocedimento|retorne|tipo|registro|fimregistro)$/i;
  function realce(linha) {
    var out = '', i = 0;
    var com = linha.indexOf('//');
    var cod = com >= 0 ? linha.slice(0, com) : linha, cm = com >= 0 ? linha.slice(com) : '';
    var re = /("[^"]*")|(\d+(?:\.\d+)?)|([A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ0-9_]*)|([^"\dA-Za-zÀ-ÿ_]+)/g, m;
    while ((m = re.exec(cod))) {
      if (m[1]) out += '<span class="st">' + esc(m[1]) + '</span>';
      else if (m[2]) out += '<span class="nu">' + esc(m[2]) + '</span>';
      else if (m[3]) out += KWVA.test(m[3]) ? '<span class="kw">' + esc(m[3]) + '</span>' : esc(m[3]);
      else out += esc(m[4]);
    }
    if (cm) out += '<span class="cm">' + esc(cm) + '</span>';
    return out;
  }
  function htmlCodigo(codigo, atual) {
    return '<pre class="code">' + codigo.split('\n').map(function (l, i) {
      return '<span class="ln' + (atual === i + 1 ? ' cur' : '') + '" data-l="' + (i + 1) + '"><i>' + (i + 1) + '</i>' + realce(l) + '</span>';
    }).join('') + '</pre>';
  }

  // ---------- teste de mesa ----------
  function mesa(host, codigo, entradas, titulo, opts) {
    opts = opts || {};
    var res = VisuAlg.executar(codigo, entradas || [], opts.va);
    var passos = res.passos, i = 0, play = null, cheia = false;
    // parado num leia, ou logo depois de uma resposta (laboratório): abre no último passo
    if ((res.espera || opts.fim) && passos.length) i = passos.length - 1;
    function render() {
      var p = passos[i] || { linha: 0, nota: '', vars: {}, saida: '' };
      var ant = passos[i - 1];
      var fim = i === passos.length - 1;
      // variável local de sub-rotina só aparece enquanto a sub-rotina está rodando
      var linhasVars = res.nomes.filter(function (n) { return p.vars[n] !== undefined; }).map(function (n) {
        var mud = ant && ant.vars[n] !== p.vars[n];
        return '<tr class="' + (mud ? 'mud' : '') + '"><td>' + esc(n) + '</td><td>' + esc(p.vars[n]) + '</td></tr>';
      }).join('');
      var erro = !(res.erro && (fim || !passos.length)) ? '' :
        res.espera ? '<span class="espera">▌ esperando a sua resposta na caixa Entradas</span>' :
        '<span class="err">Erro' + (res.erro.linha ? ' na linha ' + res.erro.linha : '') + ': ' + esc(res.erro.msg) + '</span>';
      var tabela = '';
      if (cheia) {
        tabela = '<div class="mesa-full"><table><thead><tr><th>#</th><th>linha</th><th>o que aconteceu</th>' + res.nomes.map(function (n) { return '<th>' + esc(n) + '</th>'; }).join('') + '</tr></thead><tbody>' +
          passos.map(function (q, k) {
            return '<tr class="' + (k === i ? 'cur' : '') + '" data-k="' + k + '"><td>' + (k + 1) + '</td><td>' + q.linha + '</td><td>' + esc(q.nota) + '</td>' + res.nomes.map(function (n) { return '<td>' + esc(q.vars[n]) + '</td>'; }).join('') + '</tr>';
          }).join('') + '</tbody></table></div>';
      }
      host.innerHTML = '<div class="mesa"><div class="mesa-top"><strong>' + esc(titulo || 'Teste de mesa') + '</strong>' +
        (entradas && entradas.length ? '<span style="font-size:11.5px;color:var(--muted)">entradas: ' + esc(entradas.join(', ')) + '</span>' : '') +
        '<div class="ctl"><button data-a="ini" title="início">⏮</button><button data-a="ant" title="passo anterior">◀</button><span>passo ' + (passos.length ? i + 1 : 0) + ' de ' + passos.length + '</span><button data-a="prox" title="próximo passo">▶</button><button data-a="fim" title="fim">⏭</button><button data-a="play" title="tocar sozinho">' + (play ? '❚❚' : '▶▶') + '</button><button data-a="tab" title="tabela completa">' + (cheia ? 'menos' : 'tabela') + '</button></div></div>' +
        '<div class="mesa-body">' + htmlCodigo(codigo, p.linha) + '<div class="mesa-state"><div class="nota">' + (passos.length ? 'Linha ' + p.linha + ': ' + esc(p.nota) : 'O programa não chegou a rodar.') + '</div>' +
        '<table class="mesa-vars">' + linhasVars + '</table><div class="console">' + esc(p.saida || '') + erro + (p.saida || erro ? '' : '<span style="opacity:.5">tela vazia</span>') + '</div></div></div>' + tabela + '</div>';
      $$('.ctl button', host).forEach(function (b) {
        b.addEventListener('click', function () {
          var a = b.dataset.a;
          if (a === 'ini') i = 0;
          else if (a === 'ant') i = Math.max(0, i - 1);
          else if (a === 'prox') i = Math.min(passos.length - 1, i + 1);
          else if (a === 'fim') i = passos.length - 1;
          else if (a === 'tab') cheia = !cheia;
          else if (a === 'play') {
            if (play) { clearInterval(play); play = null; }
            else {
              if (i >= passos.length - 1) i = 0;
              play = setInterval(function () {
                if (!host.isConnected || i >= passos.length - 1) { clearInterval(play); play = null; if (host.isConnected) render(); return; }
                i++; render();
              }, 650);
            }
          }
          render();
        });
      });
      $$('.mesa-full tr[data-k]', host).forEach(function (tr) { tr.addEventListener('click', function () { i = +tr.dataset.k; render(); }); });
    }
    render();
    return res;
  }

  // ---------- lentes ----------
  function corpoLente(k, jeitos, extra) {
    var v = jeitos[k];
    if (k === 'receita' && Array.isArray(v)) return '<ol>' + v.map(function (p) { return '<li>' + md(p) + '</li>'; }).join('') + '</ol>';
    if (k === 'conversa' && Array.isArray(v)) {
      return '<div class="conversa">' + v.map(function (f) {
        var voce = f.quem === 'Você';
        return '<div class="fala ' + (voce ? 'voce' : 'monitor') + '"><b>' + (voce ? 'Você' : 'Monitor') + '</b>' + md(f.fala) + '</div>';
      }).join('') + '</div>';
    }
    var h = '<p>' + md(v || '') + '</p>';
    if (k === 'visual' && extra) h += extra;
    return h;
  }
  function lentes(host, jeitos, opts) {
    opts = opts || {};
    var disp = LENTES.filter(function (l) { return jeitos[l.k] && (!Array.isArray(jeitos[l.k]) || jeitos[l.k].length); });
    var pref = lentePreferida();
    var chave = opts.chave || 'x';
    var atual = ui.lente[chave] || (pref && jeitos[pref] ? pref : disp[0].k);
    function render() {
      ui.lente[chave] = atual;
      figReg = figReg || [];
      var l = disp.filter(function (x) { return x.k === atual; })[0] || disp[0];
      var extra = atual === 'visual' ? (opts.extraVisual ? opts.extraVisual() : '') : '';
      host.innerHTML = '<div class="lens-tabs" role="tablist">' + disp.map(function (x) {
        return '<button role="tab" class="' + (x.k === atual ? 'active' : '') + (x.k === pref ? ' pref' : '') + '" data-l="' + x.k + '"><i>' + x.ic + '</i>' + x.nome + '</button>';
      }).join('') + '</div>' +
        '<div class="lens-panel"><div class="lens-icon">' + l.ic + '</div><div class="lens-body"><span class="lens-label">' + l.nome + '</span>' + corpoLente(atual, jeitos, extra) + '</div></div>' +
        (opts.questao ? '<div class="lens-foot"><button class="ghost" data-acao="funcionou">Esse jeito funcionou</button><button class="ghost" data-acao="outro">Ainda não entendi → outro jeito</button><small id="lens-msg"></small></div>' : '');
      $$('.lens-tabs button', host).forEach(function (b) { b.addEventListener('click', function () { atual = b.dataset.l; render(); }); });
      var fb = $('[data-acao="funcionou"]', host), ob = $('[data-acao="outro"]', host);
      if (fb) fb.addEventListener('click', function () {
        st.lentes[atual] = (st.lentes[atual] || 0) + 1; salva();
        fb.classList.add('on'); fb.textContent = 'Anotado: ' + l.nome;
        $('#lens-msg', host).textContent = 'As próximas explicações abrem pelo jeito que mais funcionou para você.';
        renderHoje();
      });
      if (ob) ob.addEventListener('click', function () {
        var idx = disp.map(function (x) { return x.k; }).indexOf(atual);
        atual = disp[(idx + 1) % disp.length].k; render();
      });
      montaFiguras(host);
      if (opts.depois) opts.depois(host);
    }
    render();
  }

  // ---------- conceito ----------
  function renderConceito() {
    figReg = [];
    var w = semanaInfo(ui.disc, ui.sem);
    var h = '<header class="lesson-header"><div><p class="lesson-kicker">' + NOME[ui.disc] + ' · Semana ' + n2(ui.sem) + '</p><h2>' + esc(w.titulo) + '</h2><p class="chamada">' + md(w.chamada) + '</p>' +
      (w.previa ? '<p class="fonte"><span class="stamp">prévia</span> ' + esc(w.fonte) + '</p>' : (w.fonte ? '<p class="fonte">Fonte: ' + esc(w.fonte) + '</p>' : '')) + '</div></header>';
    if (w.ideias && w.ideias.length) {
      h += '<section class="ideias"><div class="ideias-head"><h3>Ideias da semana</h3><p>Cada cartão abre um painel com a figura que gira e a conta em passos, com um exemplo da lista do professor.</p></div><div class="ideias-grid">' +
        w.ideias.map(function (it, i) {
          var meta = it.esboco ? '<span class="stamp">em preparo</span>' : '<span class="ideia-meta">' + it.passos.length + ' passos · figura que gira · ' + esc(it.fonte) + '</span>';
          return '<button class="ideia-card' + (it.esboco ? ' esboco' : '') + '" data-ideia="' + i + '"' + (it.esboco ? ' disabled' : '') + '><span class="ideia-num">' + n2(i + 1) + '</span><b>' + esc(it.titulo) + '</b><span class="ideia-frase">' + md(it.frase) + '</span>' + meta + '</button>';
        }).join('') + '</div></section>';
    } else if (w.blocos && w.blocos.length) {
      h += '<div class="blocos">' + w.blocos.map(function (b, i) { return '<div class="bloco"><h4><span>' + n2(i + 1) + '</span>' + esc(b.titulo) + '</h4><p>' + md(b.texto) + '</p></div>'; }).join('') + '</div>';
    }
    var VOC = vocabDa(ui.disc, ui.sem);
    if (VOC) {
      h += '<section class="vocab" id="vocab"><div class="ideias-head"><h3>Vocabulário</h3><p>As palavras que o professor usa, uma por cartão: o que querem dizer, como reconhecer pela conta, um exemplo com números e com o que não confundir.</p></div>' +
        '<div class="vocab-grupos" role="tablist" aria-label="Grupos do vocabulário"></div><div class="ideias-grid vocab-grid"></div></section>';
    }
    if (w.formulas && w.formulas.length) {
      h += '<div class="formulas"><h3>O que usar e quando</h3><table class="ftable">' + w.formulas.map(function (f) { return '<tr><td>' + md(f.nome) + '</td><td>' + md(f.expr) + '</td><td>' + md(f.quando) + '</td></tr>'; }).join('') + '</table></div>';
    }
    var nj = w.jeitos ? LENTES.filter(function (l) { return w.jeitos[l.k]; }).length : 0;
    var extenso = ['', 'Um jeito', 'Dois jeitos', 'Três jeitos', 'Quatro jeitos', 'Cinco jeitos', 'Seis jeitos'][nj] || nj + ' jeitos';
    if (nj) h += '<div class="jeitos-semana"><h3>' + extenso + ' de entender a ideia da semana</h3><div id="lentes-semana"></div></div>';
    h += '<div class="lab-chamada"><p><b>Laboratório.</b> ' + md(w.lab || 'Mexa nos valores e veja o resultado mudar na hora.') + '</p><button class="primary-button" data-view-go="lab">Abrir laboratório <span>→</span></button></div>';
    var qs = questoesDa(ui.disc, ui.sem);
    if (qs.length) h += '<div class="lab-chamada" style="border-left-color:var(--yellow)"><p><b>' + qs.length + ' questões</b> nesta semana, cada uma com oito jeitos de explicar.</p><button class="primary-button" data-view-go="questao">Ir para as questões <span>→</span></button></div>';
    var el = $('#view-conceito');
    el.innerHTML = h;
    if (nj) lentes($('#lentes-semana'), w.jeitos, { chave: 'sem-' + ui.disc + ui.sem });
    $$('[data-view-go]', el).forEach(function (b) { b.addEventListener('click', function () { ui.view = b.dataset.viewGo; renderEstudo(); topoDaAula(); }); });
    $$('[data-ideia]', el).forEach(function (b) { b.addEventListener('click', function () { abrirIdeia(w, +b.dataset.ideia); }); });
    if (VOC) renderVocab($('#vocab', el), VOC);
  }

  // ---------- vocabulário: cartões por grupo e painel do termo ----------
  function vocabDa(d, s) {
    var V = D.disc[d] && D.disc[d].vocabulario;
    return V && V.semanas.indexOf(s) >= 0 ? V : null;
  }
  function rotuloOnde(q) {
    var m = /^Avaliação semanal (\d+) · T\d+-Q(\d+) · Q0?(\d+)$/.exec(q.origem) ||
            /^Avaliação · Semana (.+?) · T\d+-Q(\d+) · Q0?(\d+)$/.exec(q.origem);
    return m ? 'Semana ' + m[1] + ' · Avaliação ' + m[2] + ' · Q' + m[3] : q.origem;
  }
  function termoPorId(id) {
    var V = D.disc.ga.vocabulario;
    return V ? V.termos.filter(function (t) { return t.id === id; })[0] : null;
  }
  function renderVocab(sec, V) {
    if (!ui.vgrupo || !V.grupos.some(function (g) { return g.id === ui.vgrupo; })) ui.vgrupo = V.grupos[0].id;
    $('.vocab-grupos', sec).innerHTML = V.grupos.map(function (g) {
      var n = V.termos.filter(function (t) { return t.grupo === g.id; }).length;
      var on = g.id === ui.vgrupo;
      return '<button role="tab" aria-selected="' + on + '" class="vocab-grupo' + (on ? ' on' : '') + '" data-vgrupo="' + g.id + '">' + esc(g.nome) + ' <small>' + n + '</small></button>';
    }).join('');
    $('.vocab-grid', sec).innerHTML = V.termos.filter(function (t) { return t.grupo === ui.vgrupo; }).map(function (t) {
      var meta = t.esboco ? '<span class="stamp">em preparo</span>' :
        '<span class="ideia-meta">' + (t.fig ? 'figura que gira · ' : '') + 'conta · exemplo · ' + esc(t.exemplo.fonte) + '</span>';
      return '<button class="ideia-card termo-card' + (t.esboco ? ' esboco' : '') + '"' + (t.esboco ? ' disabled' : ' data-termo="' + t.id + '"') + '><b>' + esc(t.termo) + '</b><span class="ideia-frase">' + md(t.frase) + '</span>' + meta + '</button>';
    }).join('');
    $$('[data-vgrupo]', sec).forEach(function (b) { b.addEventListener('click', function () { ui.vgrupo = b.dataset.vgrupo; renderVocab(sec, V); }); });
  }
  var termoFig = {};
  function abrirTermo(id) {
    var t = termoPorId(id);
    if (!t || t.esboco) return;
    var V = D.disc.ga.vocabulario;
    var g = V.grupos.filter(function (x) { return x.id === t.grupo; })[0];
    var irmaos = V.termos.filter(function (x) { return x.grupo === t.grupo && !x.esboco; });
    var i = irmaos.indexOf(t);
    var dlg = $('#termo-dialog'), corpo = $('#termo-corpo'), fig = null;
    var ex = t.exemplo;
    var ant = irmaos[i - 1], prox = irmaos[i + 1];
    corpo.innerHTML =
      '<p class="lesson-kicker">Vocabulário · ' + esc(g.nome) + '</p>' +
      '<h2 id="termo-titulo">' + esc(t.termo) + '</h2><p class="ideia-frase-grande">' + md(t.frase) + '</p>' +
      (t.fig ? '<div class="ideia-fig"><canvas id="termo-cv" aria-label="Figura do termo; arraste para girar"></canvas>' +
        '<span class="vistas"><button data-vista="padrao">3D</button><button data-vista="frente">frente</button><button data-vista="cima">de cima</button></span>' +
        '<span class="ideia-dica">arraste para girar</span></div>' : '') +
      '<div class="termo-sec"><h4>Como reconhecer pela conta</h4><ol class="termo-conta">' + t.conta.map(function (c) { return '<li>' + md(c) + '</li>'; }).join('') + '</ol></div>' +
      '<div class="termo-sec"><h4>Exemplo · ' + esc(ex.fonte) + '</h4><p>' + md(ex.texto) + '</p>' +
      '<div class="ideia-destaque"><strong>' + esc(ex.destaque.valor) + '</strong><small>' + esc(ex.destaque.rotulo) + '</small></div></div>' +
      '<div class="termo-sec"><h4>Não confunda com</h4><ul class="termo-nao">' + t.naoConfunda.map(function (n) {
        var alvo = termoPorId(n.id);
        var nome = alvo && !alvo.esboco ? '<button class="termo-ir" data-termo-ir="' + n.id + '">' + esc(n.termo) + '</button>' : '<b>' + esc(n.termo) + '</b>';
        return '<li>' + nome + '<span>' + md(n.texto) + '</span></li>';
      }).join('') + '</ul></div>' +
      (t.nota ? '<p class="termo-nota">' + md(t.nota) + '</p>' : '') +
      '<div class="ideia-lista"><p>Onde cai</p><div>' +
        (t.questoes || []).filter(function (qid) { return porId[qid]; }).map(function (qid) { return '<button class="chip" data-ir-questao="' + qid + '">' + esc(rotuloOnde(porId[qid])) + '</button>'; }).join('') +
        (t.avaliacoes || []).map(function (a) { return '<span class="chip chip-texto">' + esc(a) + '</span>'; }).join('') +
      '</div></div>' +
      '<div class="ideia-nav termo-nav">' +
        (ant ? '<button class="ghost" data-termo-ir="' + ant.id + '">← ' + esc(ant.termo) + '</button>' : '<span></span>') +
        '<span class="termo-pos">' + (i + 1) + ' de ' + irmaos.length + '</span>' +
        (prox ? '<button class="primary-button" data-termo-ir="' + prox.id + '">' + esc(prox.termo) + ' <span>→</span></button>' : '<span></span>') +
      '</div>';
    $$('[data-termo-ir]', corpo).forEach(function (b) { b.addEventListener('click', function () { abrirTermo(b.dataset.termoIr); }); });
    $$('[data-ir-questao]', corpo).forEach(function (b) {
      b.addEventListener('click', function () { var q = porId[b.dataset.irQuestao]; dlg.close(); abrirSemana(q.disc, q.semana, 'questao', q.id); });
    });
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
    if (t.fig) {
      fig = Figura.montar($('#termo-cv'), t.fig);
      $$('[data-vista]', corpo).forEach(function (b) { b.addEventListener('click', function () { if (fig) fig.vista(b.dataset.vista); }); });
    }
    if (termoFig.resize) window.removeEventListener('resize', termoFig.resize);
    termoFig.resize = function () { if (fig) fig.redesenhar(); };
    window.addEventListener('resize', termoFig.resize);
  }

  // ---------- ideia: painel com figura e passos ----------
  function abrirIdeia(w, idx) {
    var it = w.ideias[idx];
    if (!it || it.esboco) return;
    var dlg = $('#ideia-dialog'), corpo = $('#ideia-corpo');
    var passo = 0, fig = null;
    var total = w.ideias.length;
    corpo.innerHTML =
      '<p class="lesson-kicker">' + NOME[ui.disc] + ' · Semana ' + n2(ui.sem) + ' · Ideia ' + (idx + 1) + ' de ' + total + '</p>' +
      '<h2 id="ideia-titulo">' + esc(it.titulo) + '</h2><p class="ideia-frase-grande">' + md(it.frase) + '</p>' +
      '<div class="ideia-fig"><canvas id="ideia-cv" aria-label="Figura da ideia; arraste para girar"></canvas>' +
      '<span class="vistas"><button data-vista="padrao">3D</button><button data-vista="frente">frente</button><button data-vista="cima">de cima</button></span>' +
      '<span class="ideia-dica">arraste para girar</span></div>' +
      '<div class="ideia-passo" aria-live="polite"><div id="ideia-passo-corpo"></div>' +
      '<div class="ideia-nav"><button class="ghost" id="ideia-ant">← Anterior</button><span id="ideia-pos"></span><button class="primary-button" id="ideia-prox">Próximo <span>→</span></button></div></div>' +
      '<div class="ideia-lista"><p>Na lista do professor</p><div>' + (it.questoes || []).filter(function (id) { return porId[id]; }).map(function (id) {
        return '<button class="chip" data-ir-questao="' + id + '">' + esc(porId[id].origem) + '</button>';
      }).join('') + '</div><button class="ghost duv-gatilho" data-duvida-ideia="' + esc(it.titulo) + '" data-duvida-disc="' + ui.disc + '" data-duvida-sem="' + ui.sem + '">Tenho uma dúvida nesta ideia</button></div>';
    function mostra() {
      var p = it.passos[passo];
      $('#ideia-passo-corpo').innerHTML = '<h4><span>' + (passo + 1) + '</span>' + esc(p.titulo) + '</h4><p>' + md(p.texto) + '</p>' +
        (p.destaque ? '<div class="ideia-destaque"><strong>' + esc(p.destaque.valor) + '</strong><small>' + esc(p.destaque.rotulo) + '</small></div>' : '');
      $('#ideia-pos').textContent = 'Passo ' + (passo + 1) + ' de ' + it.passos.length;
      $('#ideia-ant').disabled = passo === 0;
      var ultimo = passo === it.passos.length - 1;
      $('#ideia-prox').innerHTML = ultimo ? 'Concluir <span>✓</span>' : 'Próximo <span>→</span>';
      if (fig) fig.trocar(p.fig); else fig = Figura.montar($('#ideia-cv'), p.fig);
    }
    $('#ideia-ant').addEventListener('click', function () { if (passo > 0) { passo--; mostra(); } });
    $('#ideia-prox').addEventListener('click', function () {
      if (passo < it.passos.length - 1) { passo++; mostra(); } else dlg.close();
    });
    $$('[data-vista]', corpo).forEach(function (b) { b.addEventListener('click', function () { if (fig) fig.vista(b.dataset.vista); }); });
    $$('[data-ir-questao]', corpo).forEach(function (b) {
      b.addEventListener('click', function () { var q = porId[b.dataset.irQuestao]; dlg.close(); abrirSemana(q.disc, q.semana, 'questao', q.id); });
    });
    dlg.showModal();
    mostra();
    var redesenha = function () { if (fig) fig.redesenhar(); };
    window.addEventListener('resize', redesenha);
    dlg.addEventListener('close', function () { window.removeEventListener('resize', redesenha); }, { once: true });
  }

  // ---------- projeto final de Lógica (17/11/2026) ----------
  // Aba ao lado das semanas: o que o professor pede, exemplos (painel com as 7 partes do relatório
  // e o código em Portugol, C e Python), checklist do grupo (guardado neste navegador) e modelo.
  var PF_VIEWS = [['pedido', 'O que o professor pede'], ['exemplos', 'Exemplos'], ['checklist', 'Checklist do grupo'], ['modelo', 'Modelo do relatório']];
  var PF_LING = [['portugol', 'Portugol'], ['c', 'C'], ['python', 'Python']];
  function pfChecados() {
    var c = st.pfCheck || {}, n = 0;
    (D.projeto ? D.projeto.checklist : []).forEach(function (x, i) { if (c[i]) n++; });
    return n;
  }
  function copiarTexto(texto, aviso) {
    function ok() { if (aviso) { aviso.textContent = 'Copiado.'; setTimeout(function () { aviso.textContent = ''; }, 2500); } }
    function antigo() {
      var t = document.createElement('textarea');
      t.value = texto; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); ok(); } catch (e) { if (aviso) aviso.textContent = 'Não deu para copiar: selecione o texto e use Ctrl+C.'; }
      document.body.removeChild(t);
    }
    try { navigator.clipboard.writeText(texto).then(ok, antigo); } catch (e) { antigo(); }
  }
  var KW_LING = {
    c: /^(int|double|float|char|void|const|return|if|else|for|while|do|typedef|struct|include|break)$/,
    python: /^(def|return|if|else|elif|for|in|while|True|False|break|and|or|not|None)$/
  };
  // realce simples para C e Python: comentário, texto, número e palavra-chave
  function realceLing(linha, lp, estado) {
    var out = '', i = 0, n = linha.length;
    while (i < n) {
      if (estado.com) {
        var f = linha.indexOf('*/', i), fim = f < 0 ? n : f + 2;
        out += '<span class="cm">' + esc(linha.slice(i, fim)) + '</span>'; i = fim;
        if (f >= 0) estado.com = false;
        continue;
      }
      var c = linha[i];
      if (lp === 'c' && linha.substr(i, 2) === '/*') { estado.com = true; continue; }
      if ((lp === 'c' && linha.substr(i, 2) === '//') || (lp === 'python' && c === '#')) { out += '<span class="cm">' + esc(linha.slice(i)) + '</span>'; break; }
      if (c === '"' || c === "'") {
        var j = i + 1;
        while (j < n && linha[j] !== c) { if (linha[j] === '\\') j++; j++; }
        out += '<span class="st">' + esc(linha.slice(i, j + 1)) + '</span>'; i = j + 1; continue;
      }
      if (/[0-9]/.test(c) && !/[A-Za-z_]/.test(linha[i - 1] || '')) {
        var m = /^\d+(\.\d+)?/.exec(linha.slice(i));
        out += '<span class="nu">' + m[0] + '</span>'; i += m[0].length; continue;
      }
      if (/[A-Za-z_]/.test(c)) {
        var w = /^[A-Za-z_][A-Za-z0-9_]*/.exec(linha.slice(i))[0];
        out += KW_LING[lp].test(w) ? '<span class="kw">' + w + '</span>' : esc(w); i += w.length; continue;
      }
      out += esc(c); i++;
    }
    return out;
  }
  function htmlCodigoLing(codigo, lp) {
    if (lp === 'portugol') return htmlCodigo(codigo, 0);
    var estado = { com: false };
    return '<pre class="code">' + codigo.split('\n').map(function (l, i) {
      return '<span class="ln"><i>' + (i + 1) + '</i>' + realceLing(l, lp, estado) + '</span>';
    }).join('') + '</pre>';
  }
  function renderProjeto() {
    var P = D.projeto, host = $('#projeto-shell');
    var ck = pfChecados(), tot = P.checklist.length;
    var aside = '<aside class="lesson-index pf-index"><p>Nesta aba</p><div class="views-row">' + PF_VIEWS.map(function (v, i) {
      return '<button class="view-link' + (ui.pf === v[0] ? ' active' : '') + '" data-pf="' + v[0] + '"><span>0' + (i + 1) + '</span>' + v[1] +
        (v[0] === 'exemplos' ? '<b>' + P.exemplos.length + '</b>' : v[0] === 'checklist' ? '<b>' + ck + '/' + tot + '</b>' : '') + '</button>';
    }).join('') + '</div><div class="index-note"><strong>Fonte</strong><p>' + esc(P.fonte) + '. Os exemplos foram feitos para este site.</p></div></aside>';
    var h = '<div class="pf-wrap"><p class="lesson-kicker">Lógica de Programação · Projeto final</p>';
    if (ui.pf === 'pedido') {
      h += '<h2 class="pf-h">O que o professor pede</h2><p class="pf-lead">' + md(P.pedido) + '</p>' +
        '<div class="ideia-destaque pf-pontos"><strong>' + P.pontos + ' pontos</strong><small>valor do projeto na folha do professor</small></div>' +
        '<h3>As 7 partes do relatório</h3><ol class="pf-partes">' + P.partes.map(function (p) {
          return '<li><b>' + p.n + '</b><div><strong>' + esc(p.titulo) + '</strong><span>' + md(p.texto) + '</span></div></li>';
        }).join('') + '</ol>' +
        '<h3>O que o programa precisa ter</h3><p class="pf-sub">Os cinco itens são obrigatórios. Cada um tem um jeito de escrever em cada linguagem.</p>' +
        '<div class="tw"><table class="pf-tab"><thead><tr><th>Item obrigatório</th><th>Portugol</th><th>C</th><th>Python</th></tr></thead><tbody>' +
        P.obrigatorios.map(function (o) {
          return '<tr><th scope="row">' + esc(o.titulo) + '</th><td><code>' + esc(o.portugol) + '</code></td><td><code>' + esc(o.c) + '</code></td><td><code>' + esc(o.python) + '</code></td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<ul class="pf-avisos">' + P.avisos.map(function (a) { return '<li>' + md(a) + '</li>'; }).join('') + '</ul>' +
        '<button class="primary-button" data-pf-ir="exemplos">Ver os exemplos <span>→</span></button>';
    } else if (ui.pf === 'exemplos') {
      h += '<h2 class="pf-h">Exemplos de projeto</h2><p class="pf-lead">Quatro exemplos completos, do título à conclusão. Servem de modelo de formato: o professor pede que o grupo crie a própria situação.</p>' +
        '<div class="ideias-grid pf-grid">' + P.exemplos.map(function (ex, i) {
          return '<button class="ideia-card pf-card" data-pf-ex="' + i + '"><span class="ideia-num">EXEMPLO ' + n2(i + 1) + '</span><b>' + esc(ex.titulo) + '</b>' +
            '<span class="ideia-frase">' + esc(ex.resumo) + '</span><span class="pf-chips">' + P.obrigatorios.map(function (o) { return '<i>✓ ' + esc(o.curto || o.titulo) + '</i>'; }).join('') + '</span>' +
            '<span class="ideia-meta">Portugol · C · Python →</span></button>';
        }).join('') + '</div>';
    } else if (ui.pf === 'checklist') {
      h += '<h2 class="pf-h">Checklist do grupo</h2><p class="pf-lead">Marque o que já está pronto. As marcas ficam guardadas só neste navegador.</p>' +
        '<div class="ideia-destaque pf-pontos"><strong id="pf-ck-num">' + ck + ' de ' + tot + '</strong><small>itens prontos</small></div>' +
        '<ul class="pf-check">' + P.checklist.map(function (t, i) {
          var on = !!(st.pfCheck && st.pfCheck[i]);
          return '<li><label class="' + (on ? 'ok' : '') + '"><input type="checkbox" data-ck="' + i + '"' + (on ? ' checked' : '') + '> <span>' + esc(t) + '</span></label></li>';
        }).join('') + '</ul><button class="ghost" id="pf-ck-limpa">Desmarcar tudo</button>';
    } else {
      h += '<h2 class="pf-h">Modelo do relatório</h2><p class="pf-lead">Copie e preencha. O que está entre colchetes é o que o grupo escreve.</p>' +
        '<div class="pf-modelo-top"><button class="primary-button" id="pf-copiar">Copiar modelo <span>⧉</span></button><span class="pf-copiado" id="pf-copiado" role="status" aria-live="polite"></span></div>' +
        '<pre class="pf-modelo">' + esc(P.modelo) + '</pre>' +
        '<h3>Para passar o código para C e Python</h3><div class="tw"><table class="pf-tab pf-trad"><thead><tr><th>Portugol</th><th>C</th><th>Python</th></tr></thead><tbody>' +
        P.traducao.map(function (r) { return '<tr>' + r.map(function (c) { return '<td><code>' + esc(c) + '</code></td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>' +
        '<h3>Dicas</h3><ul class="pf-dicas">' + P.dicas.map(function (d) { return '<li>' + md(d) + '</li>'; }).join('') + '</ul>';
    }
    h += '</div>';
    host.innerHTML = aside + '<article class="lesson-content pf-content">' + h + '</article>';
    $$('[data-pf]', host).forEach(function (b) { b.addEventListener('click', function () { ui.pf = b.dataset.pf; renderProjeto(); topoDoPainel(host); }); });
    $$('[data-pf-ir]', host).forEach(function (b) { b.addEventListener('click', function () { ui.pf = b.dataset.pfIr; renderProjeto(); topoDoPainel(host); }); });
    $$('[data-pf-ex]', host).forEach(function (b) { b.addEventListener('click', function () { abrirExemploPF(+b.dataset.pfEx, 'portugol'); }); });
    $$('[data-ck]', host).forEach(function (inp) {
      inp.addEventListener('change', function () {
        st.pfCheck = st.pfCheck || {};
        if (inp.checked) st.pfCheck[inp.dataset.ck] = true; else delete st.pfCheck[inp.dataset.ck];
        salva();
        inp.closest('label').classList.toggle('ok', inp.checked);
        var n = pfChecados();
        $('#pf-ck-num').textContent = n + ' de ' + tot;
        var bl = $('.view-link[data-pf="checklist"] b', host); if (bl) bl.textContent = n + '/' + tot;
        var bar = $('#week-tabs button[data-projeto] .week-bar i'); if (bar) bar.style.width = Math.round(n / tot * 100) + '%';
      });
    });
    var lim = $('#pf-ck-limpa', host);
    if (lim) lim.addEventListener('click', function () { st.pfCheck = {}; salva(); renderEstudo(); });
    var cop = $('#pf-copiar', host);
    if (cop) cop.addEventListener('click', function () { copiarTexto(P.modelo, $('#pf-copiado', host)); });
  }
  function abrirExemploPF(idx, ling) {
    var P = D.projeto, ex = P.exemplos[idx];
    if (!ex) return;
    var dlg = $('#projeto-dialog'), corpo = $('#pf-corpo'), cf = P.conferido || {};
    var cats = P.obrigatorios;
    corpo.innerHTML = '<p class="lesson-kicker">Projeto final · Exemplo ' + (idx + 1) + ' de ' + P.exemplos.length + '</p>' +
      '<h2 id="pf-titulo">' + esc(ex.titulo) + '</h2><p class="ideia-frase-grande">' + esc(ex.resumo) + '</p>' +
      '<section class="pf-sec"><h4><span>1</span>Título do projeto</h4><p>' + esc(ex.titulo) + '</p></section>' +
      '<section class="pf-sec"><h4><span>2</span>Descrição do projeto</h4><p>' + md(ex.situacao) + '</p></section>' +
      '<section class="pf-sec"><h4><span>3</span>Descrição do que será feito no algoritmo</h4><ol class="pf-passos">' +
        ex.passos.map(function (p) { return '<li>' + md(p) + '</li>'; }).join('') + '</ol>' +
        '<div class="pf-onde"><p>Onde está cada item obrigatório</p>' + cats.map(function (o) {
          return '<div><b>' + esc(o.titulo) + '</b><span>' + md(ex.onde[o.k] || '') + '</span></div>';
        }).join('') + '</div></section>' +
      '<section class="pf-sec"><h4><span>4–6</span>Código e saída</h4>' +
        '<div class="pf-tabs" role="tablist">' + PF_LING.map(function (l) { return '<button role="tab" data-ling="' + l[0] + '">' + l[1] + '</button>'; }).join('') + '</div>' +
        '<div class="pf-codigo" id="pf-codigo"></div>' +
        '<div class="pf-acoes"><button class="ghost" id="pf-copia-cod">Copiar código</button><button class="primary-button" id="pf-rodar">Rodar no laboratório <span>▶</span></button><span class="pf-copiado" id="pf-cod-aviso" role="status" aria-live="polite"></span></div>' +
        '<p class="pf-rot">Saída · igual nas três linguagens · entradas: ' + esc(ex.entradas.join(', ')) + '</p>' +
        '<div class="console pf-tela">' + esc(ex.tela) + '</div>' +
        '<p class="pf-conf">Conferido em ' + esc(cf.data || '') + ': com as mesmas entradas, Portugol (' + esc(cf.portugol || '') + '), C (' + esc(cf.c || '') + ') e Python (' + esc(cf.python || '') + ') mostraram exatamente a mesma saída. ' +
        '<span class="stamp">VisuAlg 3.0.7: pendente</span> Ainda não rodado no VisuAlg instalado no computador.</p>' +
        '<div class="pf-trad-ex"><p>Cuidados na tradução</p><ul>' + ex.traducao.map(function (t) { return '<li>' + md(t) + '</li>'; }).join('') + '</ul></div></section>' +
      '<section class="pf-sec pf-concl"><h4><span>7</span>Conclusão <small>(modelo)</small></h4>' +
        '<h5>Aprendizados</h5><ul>' + ex.conclusao.aprendizados.map(function (t) { return '<li>' + md(t) + '</li>'; }).join('') + '</ul>' +
        '<h5>Dificuldades</h5><ul>' + ex.conclusao.dificuldades.map(function (t) { return '<li>' + md(t) + '</li>'; }).join('') + '</ul>' +
        '<h5>Resultados</h5><p>' + md(ex.conclusao.resultados) + '</p>' +
        '<p class="pf-nota">A conclusão do grupo conta o que aconteceu no trabalho de vocês: use esta só como modelo de formato.</p></section>' +
      '<div class="ideia-nav">' + (idx > 0 ? '<button class="ghost" data-pf-nav="' + (idx - 1) + '">← ' + esc(P.exemplos[idx - 1].titulo) + '</button>' : '<span></span>') +
        '<span>' + (idx + 1) + ' de ' + P.exemplos.length + '</span>' +
        (idx < P.exemplos.length - 1 ? '<button class="primary-button" data-pf-nav="' + (idx + 1) + '">' + esc(P.exemplos[idx + 1].titulo) + ' <span>→</span></button>' : '<span></span>') + '</div>';
    var atual = ling;
    function mostra(l) {
      atual = l;
      $$('[data-ling]', corpo).forEach(function (b) { var on = b.dataset.ling === l; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
      $('#pf-codigo').innerHTML = htmlCodigoLing(ex.codigo[l], l);
      $('#pf-rodar').style.display = l === 'portugol' ? '' : 'none';
    }
    $$('[data-ling]', corpo).forEach(function (b) { b.addEventListener('click', function () { mostra(b.dataset.ling); }); });
    $('#pf-copia-cod').addEventListener('click', function () { copiarTexto(ex.codigo[atual], $('#pf-cod-aviso')); });
    $('#pf-rodar').addEventListener('click', function () {
      labVA = { cod: ex.codigo.portugol, ent: ex.entradas.slice(), base: { cod: ex.codigo.portugol, lidas: null }, rodarJa: true };
      dlg.close();
      ui.qid = null; ui.todas = false;
      abrirSemana('lp', 6, 'lab');
    });
    $$('[data-pf-nav]', corpo).forEach(function (b) { b.addEventListener('click', function () { abrirExemploPF(+b.dataset.pfNav, atual); }); });
    mostra(ling || 'portugol');
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
  }

  // ---------- questão ----------
  function renderQuestao() {
    figReg = [];
    var el = $('#view-questao');
    var qs = questoesVisao();
    if (!qs.length) { el.innerHTML = '<div class="vazio">Ainda não há questões nesta semana.</div>'; return; }
    var q = porId[ui.qid];
    if (!q || q.disc !== ui.disc || qs.indexOf(q) < 0) { q = qs[0]; ui.qid = q.id; }
    if (q.semana !== ui.sem) { ui.sem = q.semana; renderLista(); }
    st.ultimo = { disc: ui.disc, sem: ui.sem, id: q.id }; salva();
    var pos = qs.indexOf(q);
    var r = st.resp[q.id];
    var aberto = !!r || ui.revelado[q.id];
    var to = tipoOrigem(q);
    var h = '<div class="qview"><div class="q-head"><span class="q-origem ' + (to === 'previa' ? 'previa' : to === 'constr' ? 'constr' : to === 'avaliacao' ? 'avaliacao' : to === 'prova' ? 'prova' : '') + '">' + esc(q.origem) + '</span>' +
      '<span class="q-tema">' + esc(q.tema) + '</span><span class="q-nivel" title="nível ' + q.nivel + ' de 3">' + [1, 2, 3].map(function (n) { return '<i class="' + (n <= q.nivel ? 'f' : '') + '"></i>'; }).join('') + ' ' + ['', 'básico', 'médio', 'avançado'][q.nivel] + ' · ' + q.minutos + ' min</span>' +
      '<span class="q-nav"><button data-nav="-1" aria-label="Questão anterior">←</button><span>' + (pos + 1) + ' de ' + qs.length + '</span><button data-nav="1" aria-label="Próxima questão">→</button></span></div>';
    h += '<p class="q-enunciado">' + md(q.enunciado) + '</p>';
    if (q.trecho) h += htmlCodigo(q.trecho);   // trecho só para ler (pode ter erro de sintaxe de propósito)
    if (q.codigo) {
      h += htmlCodigo(q.codigo);
      if (q.entradas && q.entradas.length) h += '<p class="entradas-chip">Valores digitados quando o programa pede (leia), na ordem: ' + q.entradas.map(function (x) { return '<code>' + esc(x) + '</code>'; }).join(' ') + '</p>';
    }
    if (q.figura && q.figura.onde === 'enunciado') h += htmlFigura(q.figura);
    if (q.tabela && q.tabela.onde === 'enunciado') h += htmlTabela(q.tabela);
    h += '<div class="alts' + (r ? ' done' : '') + '" role="group" aria-label="Alternativas">' + q.alternativas.map(function (a, i) {
      var cls = '';
      if (r) { if (a.certa) cls = 'ok'; else if (r.e === i) cls = 'bad'; }
      return '<button class="alt ' + cls + '" data-alt="' + i + '"' + (r ? ' disabled' : '') + '><span class="l">' + 'ABCDE'[i] + '</span><span>' + md(a.t) + '</span><span class="m"></span></button>';
    }).join('') + '</div>';
    h += '<div class="q-actions">' + (!r ? '<button class="ghost" data-acao="dica">Uma dica</button>' : '') +
      (!aberto && q.saber ? '<button class="ghost" data-acao="saber">' + (ui.saber[q.id] ? 'Esconder o que saber' : 'O que preciso saber') + '</button>' : '') +
      (!aberto ? '<button class="ghost" data-acao="revelar">Ver explicação sem responder</button>' : '') +
      (r ? '<button class="ghost" data-acao="refazer">Refazer esta questão</button>' : '') +
      (r || aberto ? '<button class="ghost" data-nav="1">Próxima questão →</button>' : '') +
      '<button class="ghost duv-gatilho" data-duvida-q="' + esc(q.id) + '">Tenho uma dúvida</button></div>';
    if (ui.dica[q.id] && !r) h += '<div class="dica"><strong>Dica</strong>' + md(q.dica) + '</div>';
    if (r) {
      var certa = q.alternativas.filter(function (a) { return a.certa; })[0];
      if (r.ok) h += '<div class="feedback"><strong>Isso: ' + 'ABCDE'[r.e] + '.</strong>' + md(q.resposta) + '</div>';
      else h += '<div class="feedback bad"><strong>Não é ' + 'ABCDE'[r.e] + '. A certa é ' + 'ABCDE'[q.alternativas.indexOf(certa)] + '.</strong>' + md(q.alternativas[r.e].erro || '') + '</div>';
    }
    if (q.saber && (aberto || ui.saber[q.id])) h += htmlSaber(q.saber);
    if (aberto) {
      h += '<section class="jeitos"><div class="jeitos-head"><h3>Jeitos de entender</h3><p>Cada aba é um caminho diferente para a mesma resposta. Se um não encaixar, tente outro.</p></div>';
      if (q.codigo) h += '<div id="mesa-q"></div>';
      h += '<div id="lentes-q"></div>';
      if (q.ouro) h += '<aside class="ouro"><span>Dicas que valem ouro</span>' + md(q.ouro) + '</aside>';
      h += '<div class="strips"><div class="strip prova"><strong>Tire a prova</strong>' + md(q.jeitos.confira) + '</div><div class="strip atalho"><strong>Atalho de prova</strong>' + md(q.jeitos.atalho) + '</div></div>';
      h += '<details class="outras"' + (r && !r.ok ? ' open' : '') + '><summary>Por que as outras alternativas estão erradas</summary><ul>' + q.alternativas.map(function (a, i) {
        return a.certa ? '' : '<li><b>' + 'ABCDE'[i] + ') ' + md(a.t) + '</b> · ' + md(a.erro) + '</li>';
      }).join('') + '</ul></details></section>';
    }
    h += '</div>';
    el.innerHTML = h;
    montaFiguras(el);
    if (aberto) {
      if (q.codigo) mesa($('#mesa-q'), q.codigo, q.entradas, 'O programa rodando, linha a linha');
      var extra = function () {
        var x = '';
        if (q.figura && q.figura.onde !== 'enunciado') x += htmlFigura(q.figura);
        if (q.tabela && q.tabela.onde !== 'enunciado') x += htmlTabela(q.tabela);
        return x;
      };
      lentes($('#lentes-q'), q.jeitos, { questao: true, chave: q.id, extraVisual: extra });
    }
    $$('[data-alt]', el).forEach(function (b) { b.addEventListener('click', function () { responder(q, +b.dataset.alt); }); });
    $$('[data-nav]', el).forEach(function (b) { b.addEventListener('click', function () { navegar(+b.dataset.nav); }); });
    var bd = $('[data-acao="dica"]', el); if (bd) bd.addEventListener('click', function () { ui.dica[q.id] = true; renderQuestao(); });
    var bsb = $('[data-acao="saber"]', el); if (bsb) bsb.addEventListener('click', function () { ui.saber[q.id] = !ui.saber[q.id]; renderQuestao(); });
    var br = $('[data-acao="revelar"]', el); if (br) br.addEventListener('click', function () { ui.revelado[q.id] = true; renderQuestao(); });
    var bf = $('[data-acao="refazer"]', el); if (bf) bf.addEventListener('click', function () { delete st.resp[q.id]; delete ui.revelado[q.id]; salva(); atualizaTudo(); });
  }
  function responder(q, i) {
    if (st.resp[q.id]) return;
    st.resp[q.id] = { e: i, ok: !!q.alternativas[i].certa };
    salva();
    atualizaTudo();
  }
  function navegar(dir) {
    var qs = questoesVisao(), i = qs.map(function (x) { return x.id; }).indexOf(ui.qid);
    var j = i + dir;
    if (j < 0 || j >= qs.length) {
      var s2 = ui.sem + dir;
      if (s2 >= 1 && s2 <= 6 && questoesDa(ui.disc, s2).length) {
        var q2 = questoesDa(ui.disc, s2);
        abrirSemana(ui.disc, s2, 'questao', dir > 0 ? q2[0].id : q2[q2.length - 1].id);
      }
      return;
    }
    ui.qid = qs[j].id;
    renderEstudo();
    var v = $('#view-questao'); if (v.getBoundingClientRect().top < 0) v.scrollIntoView();
  }
  function atualizaTudo() { progresso(); renderHoje(); renderTrilha(); renderEstudo(); }

  // ---------- laboratórios ----------
  var labGA = { u: [3, 1, 2], v: [1, 3, -1], w: [1, 1, 3], k: 2, op: null };
  var labCon = { tipo: 'elipse', a: 5, b: 3, p: 2 };
  var labBits = { n: 45 };
  var labTV = { e1: '¬(p ∧ q)', e2: '¬p ∨ ¬q' };
  var labVA = null;
  var EX_VA = window.NUCLEO.exemplosVisualg || [];

  function renderLab() {
    figReg = [];
    var el = $('#view-lab');
    var w = semanaInfo(ui.disc, ui.sem);
    var tipo;
    if (ui.disc === 'ga') tipo = ui.sem === 6 ? 'conicas' : 'vetores';
    else tipo = ui.sem <= 2 ? 'bits' : ui.sem <= 4 ? 'verdade' : 'visualg';
    var head = '<div class="lab-head"><div><p class="lesson-kicker">' + NOME[ui.disc] + ' · Semana ' + n2(ui.sem) + ' · Laboratório</p><h3>' +
      { vetores: 'Vetores que respondem', conicas: 'Cônicas sob controle', bits: 'Interruptores de bits', verdade: 'Fábrica de tabela-verdade', visualg: 'VisuAlg no navegador' }[tipo] +
      '</h3></div><p>' + md(w.lab || '') + '</p></div>';
    el.innerHTML = '<div class="lab">' + head + '<div id="lab-corpo"></div></div>';
    ({ vetores: labVetores, conicas: labConicas, bits: labBitsR, verdade: labVerdade, visualg: labVisualg })[tipo]($('#lab-corpo'));
  }

  // --- vetores ---
  function vsoma(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function vsub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function vmul(k, a) { return [k * a[0], k * a[1], k * a[2]]; }
  function vdot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function vcross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function vnorm(a) { return Math.sqrt(vdot(a, a)); }
  function fn(x) {
    if (Math.abs(x) < 1e-9) x = 0;
    var r = Math.round(x * 1000) / 1000;
    var s = String(r);
    return s.replace('-', '−').replace('.', ',');
  }
  function fv(a) {
    var inteiros = a.every(function (x) { return Math.abs(x - Math.round(x)) < 1e-9; });
    return '(' + a.map(fn).join(inteiros ? ', ' : '; ') + ')';
  }
  function raizTxt(q) {
    if (Math.abs(q - Math.round(q)) > 1e-9) return fn(Math.sqrt(q));
    q = Math.round(q);
    var r = Math.sqrt(q);
    if (Number.isInteger(r)) return String(r);
    var fora = 1, dentro = q;
    for (var f = 2; f * f <= dentro; f++) while (dentro % (f * f) === 0) { dentro /= f * f; fora *= f; }
    return (fora > 1 ? fora : '') + '√' + dentro + ' ≈ ' + fn(r);
  }
  var OPS = [
    ['soma', 'u + v'], ['dif', 'u − v'], ['escalar', 'k·u'], ['norma', '‖u‖'], ['pe', 'u · v e ângulo'],
    ['pv', 'u × v e área'], ['proj', 'projeção de v em u'], ['misto', 'u · (v × w)'], ['reta', 'reta e distância'], ['plano', 'plano e distância'],
  ];
  function labVetores(host) {
    if (!labGA.op || labGA.semOp !== ui.sem) {
      labGA.op = { 1: 'soma', 2: 'pv', 3: 'misto', 4: 'reta', 5: 'plano' }[ui.sem] || 'soma';
      labGA.semOp = ui.sem;
    }
    var fig = null;
    function nomes() {
      if (labGA.op === 'reta') return ['P', 'v', 'Q'];
      if (labGA.op === 'plano') return ['P', 'n', 'Q'];
      return ['u', 'v', 'w'];
    }
    function render() {
      var nm = nomes();
      var usaW = ['misto', 'reta', 'plano'].indexOf(labGA.op) >= 0;
      var usaV = ['escalar', 'norma'].indexOf(labGA.op) < 0;
      function linha(id, rot, arr, on) {
        return '<div class="vin" style="' + (on ? '' : 'opacity:.35') + '"><label>' + rot + '</label>' + arr.map(function (x, i) { return '<input type="number" step="any" data-vec="' + id + '" data-i="' + i + '" value="' + x + '" aria-label="' + rot + ' coordenada ' + 'xyz'[i] + '">'; }).join('') + '</div>';
      }
      var ctl = '<div class="lab-ctl"><h5>Vetores e pontos (x, y, z)</h5>' + linha('u', nm[0], labGA.u, true) + linha('v', nm[1], labGA.v, usaV) + linha('w', nm[2], labGA.w, usaW) +
        (labGA.op === 'escalar' ? '<div class="vin"><label>k</label><input type="number" step="any" id="lab-k" value="' + labGA.k + '"></div>' : '') +
        '<h5 style="margin-top:14px">Operação</h5><div class="ops">' + OPS.map(function (o) { return '<button data-op="' + o[0] + '" class="' + (o[0] === labGA.op ? 'active' : '') + '">' + o[1] + '</button>'; }).join('') + '</div>' +
        '<div class="lab-res" id="lab-res"></div><div class="insight" id="lab-ins"></div></div>';
      host.innerHTML = '<div class="lab-grid">' + ctl + '<div class="lab-canvas"><canvas id="lab-cv" aria-label="Desenho do laboratório"></canvas><span class="vistas"><button data-vista="padrao">3D</button><button data-vista="frente">frente</button><button data-vista="cima">de cima</button></span></div></div>';
      $$('[data-vec]', host).forEach(function (inp) {
        inp.addEventListener('input', function () {
          var val = parseFloat(inp.value.replace(',', '.'));
          if (!isNaN(val)) { labGA[inp.dataset.vec][+inp.dataset.i] = val; calcula(); }
        });
      });
      var kk = $('#lab-k', host); if (kk) kk.addEventListener('input', function () { var val = parseFloat(kk.value.replace(',', '.')); if (!isNaN(val)) { labGA.k = val; calcula(); } });
      $$('[data-op]', host).forEach(function (b) { b.addEventListener('click', function () { labGA.op = b.dataset.op; render(); }); });
      fig = Figura.montar($('#lab-cv', host), { modo: '3d', itens: [] });
      figuras.push(fig);
      $$('.vistas button', host).forEach(function (b) { b.addEventListener('click', function () { fig.vista(b.dataset.vista); }); });
      calcula();
    }
    function calcula() {
      var u = labGA.u, v = labGA.v, w = labGA.w, O = [0, 0, 0], it = [], res = [], ins = '';
      var vet = function (de, ate, rot, cor) { it.push({ tipo: 'vetor', de: de, ate: ate, rot: rot, cor: cor }); };
      switch (labGA.op) {
        case 'soma': {
          var s = vsoma(u, v);
          it.push({ tipo: 'poligono', pts: [O, u, s, v], cor: 3 });
          vet(O, u, 'u', 1); vet(O, v, 'v', 2); vet(u, s, '', 2); vet(O, s, 'u+v', 4);
          res = [['u + v', fv(s), true], ['‖u + v‖', raizTxt(vdot(s, s))]];
          ins = 'Somar é andar u e depois andar v. O resultado é a diagonal do paralelogramo (a área clara). Coordenada com coordenada: x com x, y com y, z com z.';
          break;
        }
        case 'dif': {
          var d = vsub(u, v);
          vet(O, u, 'u', 1); vet(O, v, 'v', 2); vet(v, u, 'u−v', 4); it.push({ tipo: 'segmento', de: O, ate: d, tracejado: true, cor: 4 });
          res = [['u − v', fv(d), true], ['‖u − v‖ (distância entre as pontas)', raizTxt(vdot(d, d))]];
          ins = 'u − v é a seta que sai da ponta de v e chega na ponta de u. Por isso o vetor AB é B − A: destino menos origem.';
          break;
        }
        case 'escalar': {
          var ku = vmul(labGA.k, u);
          vet(O, ku, labGA.k + '·u', 4); vet(O, u, 'u', 1);
          res = [['k·u', fv(ku), true], ['‖k·u‖', fn(Math.abs(labGA.k) * vnorm(u))], ['‖u‖', fn(vnorm(u))]];
          ins = labGA.k < 0 ? 'k negativo inverte o sentido: a seta aponta para o lado oposto.' : labGA.k === 0 ? 'k = 0 dá o vetor nulo.' : 'k positivo mantém o sentido e multiplica o tamanho por ' + fn(labGA.k) + '.';
          break;
        }
        case 'norma': {
          vet(O, u, 'u', 1);
          it.push({ tipo: 'segmento', de: O, ate: [u[0], 0, 0], tracejado: true, cor: 3 });
          it.push({ tipo: 'segmento', de: [u[0], 0, 0], ate: [u[0], u[1], 0], tracejado: true, cor: 3 });
          it.push({ tipo: 'segmento', de: [u[0], u[1], 0], ate: u, tracejado: true, cor: 3 });
          res = [['‖u‖', raizTxt(vdot(u, u)), true], ['x² + y² + z²', fn(vdot(u, u))]];
          ins = 'Pitágoras duas vezes: primeiro no chão (x e y), depois subindo z. As linhas tracejadas são esse caminho.';
          break;
        }
        case 'pe': {
          var pe = vdot(u, v), nu = vnorm(u), nv = vnorm(v);
          vet(O, u, 'u', 1); vet(O, v, 'v', 2);
          var ang = nu && nv ? Math.acos(Math.max(-1, Math.min(1, pe / (nu * nv)))) * 180 / Math.PI : NaN;
          res = [['u · v', fn(pe), true], ['cos θ', nu && nv ? fn(pe / (nu * nv)) : '—'], ['θ', isNaN(ang) ? '—' : fn(ang) + '°']];
          ins = Math.abs(pe) < 1e-9 ? 'u · v = 0: os vetores são perpendiculares.' : pe > 0 ? 'u · v positivo: ângulo agudo (menor que 90°).' : 'u · v negativo: ângulo obtuso (maior que 90°).';
          ins += ' É o SOMARPRODUTO das coordenadas: ' + fn(u[0]) + '·' + fn(v[0]) + ' + ' + fn(u[1]) + '·' + fn(v[1]) + ' + ' + fn(u[2]) + '·' + fn(v[2]) + '.';
          break;
        }
        case 'pv': {
          var c = vcross(u, v), s2 = vsoma(u, v);
          it.push({ tipo: 'poligono', pts: [O, u, s2, v], cor: 3 });
          vet(O, u, 'u', 1); vet(O, v, 'v', 2); vet(O, c, 'u×v', 4);
          res = [['u × v', fv(c), true], ['área do paralelogramo', raizTxt(vdot(c, c))], ['área do triângulo', fn(vnorm(c) / 2)], ['confira: u · (u × v)', fn(vdot(u, c))]];
          ins = 'u × v sai perpendicular aos dois (gire a figura para ver). O tamanho dele é a área do paralelogramo claro. Troque a ordem e ele aponta para o outro lado.';
          break;
        }
        case 'proj': {
          var nu2 = vdot(u, u);
          if (nu2 < 1e-12) { res = [['projeção', 'u não pode ser nulo', true]]; ins = 'Projetar sobre o vetor nulo não tem direção.'; vet(O, v, 'v', 2); break; }
          var v1 = vmul(vdot(v, u) / nu2, u), v2 = vsub(v, v1);
          vet(O, u, 'u', 1); vet(O, v, 'v', 2); vet(O, v1, 'v₁', 4); it.push({ tipo: 'segmento', de: v1, ate: v, tracejado: true, cor: 3 });
          res = [['v₁ = proj de v em u', fv(v1), true], ['v₂ = v − v₁', fv(v2)], ['confira: v₂ · u', fn(vdot(v2, u))]];
          ins = 'A sombra de v sobre a reta de u é v₁. O que sobra, v₂, fica perpendicular a u (a linha tracejada). Fórmula: (v·u / u·u)·u.';
          break;
        }
        case 'misto': {
          var m = vdot(u, vcross(v, w));
          var uv = vsoma(u, v), uw = vsoma(u, w), vw = vsoma(v, w), uvw = vsoma(uv, w);
          [[O, u], [O, v], [O, w], [u, uv], [u, uw], [v, uv], [v, vw], [w, uw], [w, vw], [uv, uvw], [uw, uvw], [vw, uvw]].forEach(function (e, i) {
            if (i > 2) it.push({ tipo: 'segmento', de: e[0], ate: e[1], cor: 3 });
          });
          vet(O, u, 'u', 1); vet(O, v, 'v', 2); vet(O, w, 'w', 4);
          res = [['u · (v × w)', fn(m), true], ['volume do paralelepípedo', fn(Math.abs(m))], ['volume do tetraedro', fn(Math.abs(m) / 6)]];
          ins = Math.abs(m) < 1e-9 ? 'Produto misto zero: os três vetores estão no mesmo plano (coplanares). A caixa achatou.' : 'O módulo do produto misto é o volume da caixa. O sinal só diz a orientação (regra da mão direita).';
          break;
        }
        case 'reta': {
          var P = u, dv = v, Q = w;
          var nd = vdot(dv, dv);
          if (nd < 1e-12) { res = [['reta', 'o vetor diretor não pode ser nulo', true]]; break; }
          it.push({ tipo: 'segmento', de: vsoma(P, vmul(-2, dv)), ate: vsoma(P, vmul(2, dv)), cor: 1 });
          it.push({ tipo: 'ponto', em: P, rot: 'P' }); vet(P, vsoma(P, dv), 'v', 2); it.push({ tipo: 'ponto', em: Q, rot: 'Q', cor: 2 });
          var H = vsoma(P, vmul(vdot(vsub(Q, P), dv) / nd, dv));
          it.push({ tipo: 'segmento', de: Q, ate: H, tracejado: true, cor: 4 }); it.push({ tipo: 'ponto', em: H, rot: 'H', cor: 3 });
          var dist = vnorm(vcross(vsub(Q, P), dv)) / Math.sqrt(nd);
          res = [['reta', '(x, y, z) = ' + fv(P) + ' + t·' + fv(dv), false], ['distância de Q à reta', fn(dist), true], ['pé da perpendicular H', fv(H)]];
          ins = 'Distância ponto-reta = ‖PQ × v‖ / ‖v‖: a área do paralelogramo dividida pela base. H é o ponto da reta mais perto de Q.';
          break;
        }
        case 'plano': {
          var P0 = u, n = v, Q2 = w, nn = vnorm(n);
          if (nn < 1e-12) { res = [['plano', 'o vetor normal não pode ser nulo', true]]; break; }
          var a1 = Math.abs(n[0]) < 0.9 * nn ? [1, 0, 0] : [0, 1, 0];
          var e1 = vcross(n, a1); e1 = vmul(1 / vnorm(e1), e1);
          var e2 = vcross(n, e1); e2 = vmul(1 / vnorm(e2), e2);
          var L = 3;
          it.push({ tipo: 'poligono', pts: [vsoma(P0, vsoma(vmul(L, e1), vmul(L, e2))), vsoma(P0, vsoma(vmul(-L, e1), vmul(L, e2))), vsoma(P0, vsoma(vmul(-L, e1), vmul(-L, e2))), vsoma(P0, vsoma(vmul(L, e1), vmul(-L, e2)))], cor: 1 });
          it.push({ tipo: 'ponto', em: P0, rot: 'P' }); vet(P0, vsoma(P0, n), 'n', 2); it.push({ tipo: 'ponto', em: Q2, rot: 'Q', cor: 2 });
          var dd = -vdot(n, P0), sd = (vdot(n, Q2) + dd) / nn;
          var F = vsub(Q2, vmul(sd / nn, n));
          it.push({ tipo: 'segmento', de: Q2, ate: F, tracejado: true, cor: 4 });
          res = [['plano', fn(n[0]) + 'x + ' + fn(n[1]) + 'y + ' + fn(n[2]) + 'z + ' + fn(dd) + ' = 0', false], ['distância de Q ao plano', fn(Math.abs(sd)), true], ['pé da perpendicular', fv(F)]];
          ins = 'O vetor normal dá os coeficientes a, b, c. O d sai de substituir P. Distância = |a·x₀ + b·y₀ + c·z₀ + d| / ‖n‖.';
          break;
        }
      }
      $('#lab-res', host).innerHTML = res.map(function (r) { return '<div><span>' + esc(r[0]) + '</span><strong class="' + (r[2] ? 'big' : '') + '">' + esc(r[1]) + '</strong></div>'; }).join('');
      $('#lab-ins', host).textContent = ins;
      fig.trocar({ modo: '3d', itens: it });
    }
    render();
  }

  // --- cônicas ---
  function labConicas(host) {
    var fig;
    function render() {
      var t = labCon.tipo;
      host.innerHTML = '<div class="lab-grid"><div class="lab-ctl"><h5>Curva</h5><div class="ops">' +
        [['elipse', 'elipse'], ['hiperbole', 'hipérbole'], ['parabola', 'parábola'], ['circ', 'circunferência']].map(function (o) { return '<button data-t="' + o[0] + '" class="' + (o[0] === t ? 'active' : '') + '">' + o[1] + '</button>'; }).join('') + '</div>' +
        (t === 'parabola' ? '<label class="vin" style="grid-template-columns:60px 1fr"><b>p</b><input type="range" min="0.5" max="4" step="0.5" id="c-p" value="' + labCon.p + '"></label>'
          : '<label class="vin" style="grid-template-columns:60px 1fr"><b>a</b><input type="range" min="1" max="7" step="0.5" id="c-a" value="' + labCon.a + '"></label>' +
          (t === 'circ' ? '' : '<label class="vin" style="grid-template-columns:60px 1fr"><b>b</b><input type="range" min="1" max="7" step="0.5" id="c-b" value="' + labCon.b + '"></label>')) +
        '<div class="lab-res" id="c-res"></div><div class="insight" id="c-ins"></div></div><div class="lab-canvas"><canvas id="c-cv"></canvas></div></div>';
      $$('[data-t]', host).forEach(function (b) { b.addEventListener('click', function () { labCon.tipo = b.dataset.t; render(); }); });
      ['a', 'b', 'p'].forEach(function (k) { var i = $('#c-' + k, host); if (i) i.addEventListener('input', function () { labCon[k] = +i.value; calc(); }); });
      fig = Figura.montar($('#c-cv', host), { modo: '2d', itens: [] }); figuras.push(fig);
      calc();
    }
    function calc() {
      var t = labCon.tipo, a = labCon.a, b = labCon.b, p = labCon.p, it = [], res = [], ins = '', pts = [], k;
      if (t === 'elipse' || t === 'circ') {
        if (t === 'circ') b = a;
        for (k = 0; k <= 72; k++) { var th = k / 72 * 2 * Math.PI; pts.push([a * Math.cos(th), b * Math.sin(th)]); }
        it.push({ tipo: 'poligono', pts: pts, cor: 1, aberto: true });
        var maior = Math.max(a, b), menor = Math.min(a, b), c = Math.sqrt(maior * maior - menor * menor);
        var focos = a >= b ? [[c, 0], [-c, 0]] : [[0, c], [0, -c]];
        focos.forEach(function (f, i) { it.push({ tipo: 'ponto', em: f, rot: i ? 'F₂' : 'F₁', cor: 2 }); });
        res = [['equação', 'x²/' + fn(a * a) + ' + y²/' + fn(b * b) + ' = 1', true], ['c (centro ao foco)', fn(c)], ['excentricidade e = c/a', fn(c / maior)]];
        ins = t === 'circ' ? 'Com a = b, os dois focos caem no centro e a excentricidade é 0: a elipse vira circunferência.' : 'Na elipse, o maior denominador manda: ele diz qual eixo é o maior. a² = b² + c² (com a o semieixo maior). Quanto mais perto de 1 a excentricidade, mais achatada.';
      } else if (t === 'hiperbole') {
        [1, -1].forEach(function (lado) {
          var ramo = [];
          for (k = -30; k <= 30; k++) { var s = k / 10; ramo.push([lado * a * Math.cosh(s), b * Math.sinh(s)]); }
          it.push({ tipo: 'poligono', pts: ramo, cor: 1, aberto: true });
        });
        var ch = Math.sqrt(a * a + b * b), L = a * Math.cosh(3);
        it.push({ tipo: 'segmento', de: [-L, -L * b / a], ate: [L, L * b / a], tracejado: true });
        it.push({ tipo: 'segmento', de: [-L, L * b / a], ate: [L, -L * b / a], tracejado: true });
        it.push({ tipo: 'ponto', em: [ch, 0], rot: 'F₁', cor: 2 }); it.push({ tipo: 'ponto', em: [-ch, 0], rot: 'F₂', cor: 2 });
        res = [['equação', 'x²/' + fn(a * a) + ' − y²/' + fn(b * b) + ' = 1', true], ['c', fn(ch)], ['assíntotas', 'y = ±' + fn(b / a) + 'x'], ['excentricidade', fn(ch / a)]];
        ins = 'Na hipérbole o sinal de menos muda tudo: c² = a² + b², então c é maior que a e a excentricidade passa de 1. As retas tracejadas são as assíntotas.';
      } else {
        for (k = -40; k <= 40; k++) { var y = k / 40 * 4 * Math.sqrt(p) * 2; pts.push([y * y / (4 * p), y]); }
        it.push({ tipo: 'poligono', pts: pts, cor: 1, aberto: true });
        it.push({ tipo: 'ponto', em: [p, 0], rot: 'F', cor: 2 });
        var yy = 4 * Math.sqrt(p) * 2;
        it.push({ tipo: 'segmento', de: [-p, -yy], ate: [-p, yy], tracejado: true, cor: 3 });
        res = [['equação', 'y² = ' + fn(4 * p) + 'x', true], ['foco', '(' + fn(p) + ', 0)'], ['diretriz', 'x = ' + fn(-p)]];
        ins = 'Cada ponto da parábola está à mesma distância do foco e da diretriz (a reta tracejada). O número na frente do x é 4p.';
      }
      $('#c-res', host).innerHTML = res.map(function (r) { return '<div><span>' + esc(r[0]) + '</span><strong class="' + (r[2] ? 'big' : '') + '">' + esc(r[1]) + '</strong></div>'; }).join('');
      $('#c-ins', host).textContent = ins;
      fig.trocar({ modo: '2d', itens: it });
    }
    render();
  }

  // --- bits ---
  function labBitsR(host) {
    function render() {
      var n = labBits.n & 255, bits = '';
      for (var i = 7; i >= 0; i--) {
        var on = (n >> i) & 1;
        bits += '<button class="bit ' + (on ? 'on' : '') + '" data-b="' + i + '" aria-pressed="' + (on ? 'true' : 'false') + '"><b>' + on + '</b><small>' + (1 << i) + '</small></button>';
      }
      var bin = ('00000000' + n.toString(2)).slice(-8);
      var soma = [];
      for (var j = 7; j >= 0; j--) if ((n >> j) & 1) soma.push(1 << j);
      var comSinal = n >= 128 ? n - 256 : n;
      host.innerHTML = '<div class="lab-grid" style="grid-template-columns:1fr"><div class="lab-pane"><h5 style="font-size:9px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin:0 0 6px">Um byte: clique nos interruptores</h5><div class="bits">' + bits + '</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px"><label style="font-size:13px">Decimal <input type="number" min="0" max="255" id="b-n" value="' + n + '" style="width:90px;border:1px solid var(--line);padding:6px 8px;background:var(--white)"></label><button class="ghost" id="b-mais">+1</button><button class="ghost" id="b-menos">−1</button><button class="ghost" id="b-inv">inverter todos</button></div>' +
        '<div class="lab-res" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));display:grid">' +
        '<div><span>decimal</span><strong class="big">' + n + '</strong></div><div><span>binário</span><strong>' + bin.slice(0, 4) + ' ' + bin.slice(4) + '</strong></div>' +
        '<div><span>hexadecimal</span><strong>' + n.toString(16).toUpperCase() + '</strong></div><div><span>octal</span><strong>' + n.toString(8) + '</strong></div>' +
        '<div><span>com sinal (complemento de 2)</span><strong>' + String(comSinal).replace('-', '−') + '</strong></div><div><span>soma das posições ligadas</span><strong>' + (soma.length ? soma.join(' + ') : '0') + '</strong></div></div>' +
        '<div class="insight">Cada interruptor vale o dobro do vizinho da direita. Hexadecimal agrupa 4 bits: ' + bin.slice(0, 4) + ' = ' + parseInt(bin.slice(0, 4), 2).toString(16).toUpperCase() + ' e ' + bin.slice(4) + ' = ' + parseInt(bin.slice(4), 2).toString(16).toUpperCase() + '. Com o bit de 128 ligado, quem lê como número com sinal enxerga um negativo.</div></div></div>';
      $$('[data-b]', host).forEach(function (b) { b.addEventListener('click', function () { labBits.n = n ^ (1 << +b.dataset.b); render(); }); });
      var inp = $('#b-n', host);
      inp.addEventListener('change', function () { var v = parseInt(inp.value, 10); if (!isNaN(v)) { labBits.n = Math.max(0, Math.min(255, v)); render(); } });
      $('#b-mais', host).addEventListener('click', function () { labBits.n = (n + 1) & 255; render(); });
      $('#b-menos', host).addEventListener('click', function () { labBits.n = (n + 255) & 255; render(); });
      $('#b-inv', host).addEventListener('click', function () { labBits.n = (~n) & 255; render(); });
    }
    render();
  }

  // --- tabela-verdade ---
  function parseLogica(src) {
    var toks = [], i = 0;
    var s = src.replace(/<->|<=>/g, '↔').replace(/->|=>/g, '→');
    while (i < s.length) {
      var c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (/[p-u]/i.test(c)) { toks.push({ t: 'at', v: c.toLowerCase() }); i++; continue; }
      if ('¬~!'.indexOf(c) >= 0) { toks.push({ t: 'nao' }); i++; continue; }
      if ('∧&^'.indexOf(c) >= 0) { toks.push({ t: 'e' }); i++; continue; }
      if ('∨|'.indexOf(c) >= 0) { toks.push({ t: 'ou' }); i++; continue; }
      if (c === '⊕') { toks.push({ t: 'xou' }); i++; continue; }
      if (c === '→') { toks.push({ t: 'imp' }); i++; continue; }
      if (c === '↔') { toks.push({ t: 'bi' }); i++; continue; }
      if (c === '(' || c === ')') { toks.push({ t: c }); i++; continue; }
      throw new Error('não entendi o símbolo "' + c + '"');
    }
    var p = 0;
    function pk() { return toks[p] || { t: 'fim' }; }
    function bi() { var a = imp(); while (pk().t === 'bi') { p++; a = { op: '↔', a: a, b: imp() }; } return a; }
    function imp() { var a = ou(); if (pk().t === 'imp') { p++; return { op: '→', a: a, b: imp() }; } return a; }
    function ou() { var a = e(); while (pk().t === 'ou' || pk().t === 'xou') { var op = toks[p++].t === 'ou' ? '∨' : '⊕'; a = { op: op, a: a, b: e() }; } return a; }
    function e() { var a = nao(); while (pk().t === 'e') { p++; a = { op: '∧', a: a, b: nao() }; } return a; }
    function nao() { if (pk().t === 'nao') { p++; return { op: '¬', a: nao() }; } return at(); }
    function at() {
      var t = toks[p++];
      if (!t) throw new Error('a expressão terminou no meio');
      if (t.t === 'at') return { at: t.v };
      if (t.t === '(') { var x = bi(); if (!toks[p] || toks[p].t !== ')') throw new Error('faltou fechar parêntese'); p++; return x; }
      throw new Error('esperava uma letra (p, q, r...) ou "("');
    }
    var arv = bi();
    if (p < toks.length) throw new Error('sobrou algo depois do fim da expressão');
    return arv;
  }
  function txtArv(n, topo) {
    if (n.at) return n.at;
    if (n.op === '¬') return '¬' + txtArv(n.a);
    var s = txtArv(n.a) + ' ' + n.op + ' ' + txtArv(n.b);
    return topo ? s : '(' + s + ')';
  }
  function atomos(n, set) { if (n.at) set[n.at] = 1; else { atomos(n.a, set); if (n.b) atomos(n.b, set); } return set; }
  function avalia(n, v) {
    if (n.at) return v[n.at];
    var a = avalia(n.a, v);
    if (n.op === '¬') return !a;
    var b = avalia(n.b, v);
    return n.op === '∧' ? a && b : n.op === '∨' ? a || b : n.op === '⊕' ? a !== b : n.op === '→' ? (!a || b) : a === b;
  }
  function subformulas(n, lista) { if (!n.at) { subformulas(n.a, lista); if (n.b) subformulas(n.b, lista); lista.push(n); } return lista; }
  function labVerdade(host) {
    host.innerHTML = '<div class="lab-grid" style="grid-template-columns:1fr"><div class="lab-pane">' +
      '<h5 style="font-size:9px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin:0 0 6px">Expressão (letras p, q, r, s)</h5>' +
      '<div class="tv-input"><input id="tv1" value="' + esc(labTV.e1) + '" aria-label="Expressão 1" autocomplete="off" spellcheck="false"></div>' +
      '<div class="symbtn">' + ['¬', '∧', '∨', '→', '↔', '⊕', '(', ')', 'p', 'q', 'r'].map(function (s) { return '<button data-s="' + s + '">' + s + '</button>'; }).join('') + '</div>' +
      '<h5 style="font-size:9px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin:10px 0 6px">Comparar com (opcional: testa se são equivalentes)</h5>' +
      '<div class="tv-input"><input id="tv2" value="' + esc(labTV.e2) + '" aria-label="Expressão 2" autocomplete="off" spellcheck="false"></div>' +
      '<div id="tv-out"></div></div></div>';
    var foco = $('#tv1', host);
    ['#tv1', '#tv2'].forEach(function (s) { $(s, host).addEventListener('focus', function () { foco = $(s, host); }); $(s, host).addEventListener('input', calc); });
    $$('[data-s]', host).forEach(function (b) {
      b.addEventListener('click', function () {
        var i = foco.selectionStart || foco.value.length;
        foco.value = foco.value.slice(0, i) + b.dataset.s + foco.value.slice(foco.selectionEnd || i);
        foco.focus(); foco.selectionStart = foco.selectionEnd = i + 1; calc();
      });
    });
    function calc() {
      labTV.e1 = $('#tv1', host).value; labTV.e2 = $('#tv2', host).value;
      var out = $('#tv-out', host);
      try {
        var a1 = parseLogica(labTV.e1), a2 = labTV.e2.trim() ? parseLogica(labTV.e2) : null;
        var at = atomos(a1, {}); if (a2) atomos(a2, at);
        var letras = Object.keys(at).sort();
        if (letras.length > 4) throw new Error('use no máximo 4 letras');
        var cols = subformulas(a1, []);
        var vistos = {}; cols = cols.filter(function (c) { var t = txtArv(c, true); if (vistos[t]) return false; vistos[t] = 1; return true; });
        var linhas = 1 << letras.length, col1 = [], col2 = [];
        var h = '<div class="tw"><table class="tv"><thead><tr>' + letras.map(function (l) { return '<th>' + l + '</th>'; }).join('') + cols.map(function (c) { return '<th>' + esc(txtArv(c, true)) + '</th>'; }).join('') + (a2 ? '<th>' + esc(txtArv(a2, true)) + '</th>' : '') + '</tr></thead><tbody>';
        for (var r = 0; r < linhas; r++) {
          var v = {};
          letras.forEach(function (l, i) { v[l] = !((r >> (letras.length - 1 - i)) & 1); });
          h += '<tr>' + letras.map(function (l) { return '<td class="' + (v[l] ? 'v' : 'f') + '">' + (v[l] ? 'V' : 'F') + '</td>'; }).join('');
          cols.forEach(function (c) { var x = avalia(c, v); h += '<td class="' + (x ? 'v' : 'f') + '">' + (x ? 'V' : 'F') + '</td>'; });
          col1.push(avalia(a1, v));
          if (a2) { var y = avalia(a2, v); col2.push(y); h += '<td class="' + (y ? 'v' : 'f') + '">' + (y ? 'V' : 'F') + '</td>'; }
          h += '</tr>';
        }
        h += '</tbody></table></div>';
        var nv = col1.filter(Boolean).length;
        var cls = nv === linhas ? 'tautologia (V em todas as linhas)' : nv === 0 ? 'contradição (F em todas as linhas)' : 'contingência (' + nv + ' V e ' + (linhas - nv) + ' F)';
        var eq = '';
        if (a2) {
          var dif = -1;
          for (var k = 0; k < linhas; k++) if (col1[k] !== col2[k]) { dif = k; break; }
          eq = dif < 0 ? ' As duas colunas finais são iguais em todas as ' + linhas + ' linhas: as expressões são <b>equivalentes</b>.' : ' As expressões <b>não são equivalentes</b>: diferem na linha ' + (dif + 1) + '.';
        }
        out.innerHTML = h + '<div class="insight">' + linhas + ' linhas (2 elevado ao número de letras). A primeira expressão é ' + cls + '.' + eq + '</div>';
      } catch (err) {
        out.innerHTML = '<div class="insight">' + esc(err.message) + '. Use ¬ ∧ ∨ → ↔ ⊕ e parênteses (também aceito ~ & | -> <->).</div>';
      }
    }
    calc();
  }

  // --- VisuAlg ---
  var DICA_MESA = '<p style="color:var(--muted);font-size:13px">Escreva ou escolha um programa e clique em Rodar. O teste de mesa mostra cada linha executada e o valor das variáveis naquele momento.</p>';
  // Exemplos prontos em grupos: listas do professor (resolução) primeiro, depois os exemplos do site.
  var GRUPOS_EX = [['projeto', 'Projeto final (exemplos)'], ['lista01', 'Lista 01 do professor (resolução)'], ['lista02', 'Lista 02 do professor (resolução)'], ['lista03', 'Lista 03 do professor (resolução)'], ['', 'Exemplos do site']];
  function opcoesExemplos(exs) {
    return GRUPOS_EX.map(function (g) {
      var itens = exs.map(function (e, i) { return { e: e, i: i }; }).filter(function (x) { return (x.e.grupo || '') === g[0]; });
      if (!itens.length) return '';
      return '<optgroup label="' + esc(g[1]) + '">' + itens.map(function (x) {
        return '<option value="' + x.i + '">' + esc(x.e.titulo) + '</option>';
      }).join('') + '</optgroup>';
    }).join('');
  }
  function labVisualg(host) {
    var exs = EX_VA.filter(function (e) { return e.semana <= ui.sem; });
    if (!labVA) {
      labVA = { cod: exs.length ? exs[exs.length - 1].codigo : '', ent: exs.length ? (exs[exs.length - 1].entradas || []).slice() : [] };
      labVA.base = { cod: labVA.cod, lidas: null };
    }
    host.innerHTML = '<div class="lab-grid" style="grid-template-columns:minmax(0,1fr)"><div class="lab-pane" style="padding:0;border-bottom:1px solid var(--line)">' +
      '<div class="va-barra" style="display:flex;gap:6px;padding:10px;border-bottom:1px solid var(--line);flex-wrap:wrap;align-items:center"><select id="va-ex" style="flex:1;min-width:160px;border:1px solid var(--line);padding:7px;background:var(--white)"><option value="">Exemplos prontos…</option>' +
      opcoesExemplos(exs) + '</select><button type="button" class="va-limpar" id="va-limpar" title="Apagar o código, as respostas e o teste de mesa">Limpar</button><button class="primary-button" id="va-run" style="padding:9px 14px">Rodar ▶</button></div>' +
      '<textarea class="editor" id="va-cod" spellcheck="false" aria-label="Código VisuAlg" style="min-height:240px">' + esc(labVA.cod) + '</textarea>' +
      '<div id="va-explica" aria-live="polite"></div><div class="va-ents" id="va-ents"></div></div>' +
      '<div class="lab-pane" id="va-mesa">' + DICA_MESA + '</div></div>';
    // Entradas guiadas: o programa para em cada leia sem resposta, a pergunta aparece
    // na caixa Entradas e a resposta digitada faz o programa rodar de novo até o próximo leia.
    var ultimo = null, editando = -1, colar = false;
    var DICA = { inteiro: 'número sem vírgula', real: 'número, pode ter casas decimais', caractere: 'texto', logico: 'VERDADEIRO ou FALSO' };
    function tipoTxt(t) { return t === 'logico' ? 'lógico' : t; }
    function lerColar() {
      var ta = $('#va-ent', host);
      return ta ? ta.value.split('\n').map(function (s) { return s.trim(); }).filter(function (s) { return s.length; }) : labVA.ent;
    }
    function cabeca(P) {
      return '<div class="va-q">' + (P.pergunta ? esc(P.pergunta) : '<i>o programa não escreveu pergunta antes deste leia</i>') + '</div>' +
        '<div class="va-tag">vai para <code>' + esc(P.nome) + '</code> · ' + esc(tipoTxt(P.tipo)) + (DICA[P.tipo] ? ': ' + DICA[P.tipo] : '') + '</div>';
    }
    function desenhaEnts() {
      var box = $('#va-ents', host);
      var h = '<div class="va-ents-top"><span>Entradas</span><button type="button" class="va-link" id="va-colar">' + (colar ? 'voltar às perguntas' : 'colar várias de uma vez') + '</button></div>';
      if (colar) {
        h += '<p class="va-hint">Uma resposta por linha, na ordem em que o programa pergunta. Depois clique em Rodar.</p>' +
          '<textarea id="va-ent" class="va-colar" aria-label="Entradas, uma por linha">' + esc(labVA.ent.join('\n')) + '</textarea>';
      } else if (!ultimo) {
        h += '<p class="va-hint">Clique em Rodar. Quando o programa chegar num <code>leia</code>, a pergunta aparece aqui e você responde.</p>';
      } else {
        var r = ultimo, pend = r.recusada || r.espera;
        r.lidas.forEach(function (L, k) {
          h += '<div class="va-row"><span class="va-n">' + (k + 1) + 'ª</span><div class="va-cel">' + cabeca(L) +
            (editando === k
              ? '<div class="va-inp"><input class="va-edit" data-k="' + k + '" value="' + esc(L.valor) + '" autocomplete="off" aria-label="Trocar a resposta ' + (k + 1) + '"><button type="button" class="va-go" data-k="' + k + '">Trocar</button></div><div class="va-err"></div>'
              : '<button type="button" class="va-val" data-k="' + k + '" title="Clique para trocar esta resposta" aria-label="Trocar a resposta ' + (k + 1) + ': ' + esc(L.valor) + '">' + esc(L.valor) + '</button>') +
            '</div></div>';
        });
        if (pend) {
          var k = r.lidas.length;
          h += '<div class="va-row wait"><span class="va-n">' + (k + 1) + 'ª</span><div class="va-cel">' + cabeca(pend) +
            '<div class="va-inp"><input id="va-resp" data-k="' + k + '" value="' + (r.recusada ? esc(r.recusada.valor) : '') + '" placeholder="sua resposta" autocomplete="off" aria-label="Resposta ' + (k + 1) + '"><button type="button" class="va-go" id="va-go" data-k="' + k + '">Continuar ↵</button></div>' +
            '<div class="va-err">' + (r.recusada ? esc(msgTipo(r.recusada.msg, r.recusada.tipo)) : '') + '</div></div></div>';
        } else {
          var sobra = labVA.ent.slice(r.lidas.length);
          h += '<p class="va-hint">' + (r.erro ? (r.lidas.length ? 'O programa parou por um erro (veja a explicação acima) antes de pedir outra entrada.' : 'O programa parou por um erro (veja a explicação acima) antes de pedir alguma entrada.')
            : (r.lidas.length ? 'O programa terminou e não pediu mais nada.' : 'Este programa não pede nenhuma entrada: não tem <code>leia</code>.')) + '</p>';
          if (sobra.length && !r.erro) h += '<p class="va-hint">Sobrou sem uso: ' + esc(sobra.join(', ')) + ' · <button type="button" class="va-link" id="va-limpa">apagar</button></p>';
        }
      }
      box.innerHTML = h;
      $('#va-colar', host).addEventListener('click', function () {
        if (colar) labVA.ent = lerColar();
        colar = !colar; desenhaEnts();
        if (colar) $('#va-ent', host).focus();
      });
      var limpa = $('#va-limpa', host);
      if (limpa) limpa.addEventListener('click', function () { labVA.ent = labVA.ent.slice(0, ultimo.lidas.length); desenhaEnts(); });
      $$('.va-val', host).forEach(function (b) {
        b.addEventListener('click', function () {
          editando = +b.dataset.k; desenhaEnts();
          var inp = $('.va-edit', host); if (inp) { inp.focus(); inp.select(); }
        });
      });
      $$('.va-inp input', host).forEach(function (inp) {
        var err = inp.parentNode.nextElementSibling;
        inp.addEventListener('input', function () { err.textContent = ''; });
        inp.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter') { ev.preventDefault(); responde(+inp.dataset.k, inp.value, err); }
          else if (ev.key === 'Escape' && editando >= 0) { editando = -1; desenhaEnts(); }
        });
      });
      $$('.va-inp .va-go', host).forEach(function (b) {
        b.addEventListener('click', function () {
          var inp = b.parentNode.querySelector('input');
          responde(+b.dataset.k, inp.value, b.parentNode.nextElementSibling);
        });
      });
    }
    function msgTipo(m, tipo) {
      return m.charAt(0).toUpperCase() + m.slice(1) + '.' + (DICA[tipo] ? ' Aqui vale ' + DICA[tipo] + '.' : '');
    }
    function responde(k, v, errEl) {
      v = String(v).trim();
      if (!v) { errEl.textContent = 'Digite um valor antes de continuar.'; return; }
      var P = k < ultimo.lidas.length ? ultimo.lidas[k] : (ultimo.recusada || ultimo.espera);
      var m = VisuAlg.validarEntrada(v, P.tipo);
      if (m) { errEl.textContent = msgTipo(m, P.tipo); return; }
      var nova = labVA.ent.slice(); nova[k] = v;
      labVA.ent = nova;
      roda(true, true);
    }
    // Explicador de erros: cartão entre o código e as Entradas, com correção de um clique e Desfazer.
    var desfazer = null, desfazLimpa = null;
    function desenhaExplica() {
      var box = $('#va-explica', host), r = ultimo, h = '';
      if (desfazLimpa) {
        h += '<div class="va-desfaz"><span>Código, respostas e teste de mesa apagados.</span>' +
          '<button type="button" class="va-link" id="va-desfaz-limpa">Desfazer</button></div>';
      }
      if (desfazer) {
        h += '<div class="va-desfaz"><span>' + (r && !r.erro ? 'Correção aplicada: o programa rodou sem erro.' : 'Correção aplicada.') + '</span>' +
          '<button type="button" class="va-link" id="va-desfazer">Desfazer</button></div>';
      }
      var e = r && r.erro && !r.espera && !r.recusada ? VisuAlg.explicar(labVA.cod, r) : null;
      if (e) {
        var dif = '';
        if (e.correcao) {
          var ds = e.correcao.diff, mostra = ds.slice(0, 8);
          dif = '<pre class="va-dif">' + mostra.map(function (d) {
            return '<span class="' + (d.s === '-' ? 'menos' : 'mais') + '">' + (d.s === '-' ? '−' : '+') + ' ' + d.n + '  ' + esc(d.t.trim()) + '</span>';
          }).join('\n') + (ds.length > mostra.length ? '\n… e mais ' + (ds.length - mostra.length) + ' linha(s)' : '') + '</pre>' +
            '<button type="button" class="va-go" id="va-aplicar">' + esc(e.correcao.rotulo) + '</button>';
        }
        h += '<div class="va-exp" role="region" aria-label="Explicação do erro">' +
          '<p class="va-exp-k">Explicação do erro</p><p class="va-exp-t">' + md(e.titulo) + '</p>' +
          '<p class="va-exp-hoje">mensagem do site: ' + esc(e.hoje) + '</p>' +
          '<p class="va-exp-k">O que aconteceu</p><p class="va-exp-p">' + md(e.oque) + '</p>' +
          '<p class="va-exp-k">Como corrigir</p><p class="va-exp-p">' + md(e.como) + '</p>' + dif + '</div>';
      }
      box.innerHTML = h;
      var bl = $('#va-desfaz-limpa', host);
      if (bl) bl.addEventListener('click', function () {
        var a = desfazLimpa; desfazLimpa = null;
        $('#va-cod', host).value = a.cod; labVA.cod = a.cod; labVA.ent = a.ent; labVA.base = a.base;
        desenhaExplica(); desenhaEnts();
        $('#va-cod', host).focus();
      });
      var bd = $('#va-desfazer', host);
      if (bd) bd.addEventListener('click', function () {
        var antes = desfazer; desfazer = null;
        $('#va-cod', host).value = antes; roda(false);
      });
      var ba = $('#va-aplicar', host);
      if (ba) ba.addEventListener('click', function () {
        desfazer = labVA.cod;
        $('#va-cod', host).value = e.correcao.codigo;
        roda(true, true, true);
      });
    }
    // Respostas valem para o programa em que foram dadas. Se o código mudou, ficam só as
    // primeiras respostas cujo leia continua igual (mesma variável e mesma pergunta).
    // Limpar: apaga código, respostas, explicação e teste de mesa; o Desfazer devolve código e respostas.
    function limpa() {
      var cod = $('#va-cod', host).value;
      if (!cod.trim() && !labVA.ent.length && !ultimo) { $('#va-cod', host).focus(); return; }
      desfazLimpa = { cod: cod, ent: labVA.ent.slice(), base: labVA.base };
      desfazer = null; ultimo = null; editando = -1; colar = false;
      $('#va-cod', host).value = ''; labVA.cod = ''; labVA.ent = []; labVA.base = { cod: '', lidas: null };
      $('#va-ex', host).value = '';
      // troca o quadro do teste de mesa por um novo: o "tocar sozinho" do anterior para sozinho
      var velho = $('#va-mesa', host), novo = velho.cloneNode(false);
      velho.parentNode.replaceChild(novo, velho);
      novo.innerHTML = DICA_MESA;
      desenhaExplica(); desenhaEnts();
      $('#va-cod', host).focus();
    }
    function roda(foco, fim, deCorrecao) {
      if (!deCorrecao) desfazer = null;
      desfazLimpa = null;
      var cod = $('#va-cod', host).value, explicitas = false;
      if (colar) { labVA.ent = lerColar(); colar = false; explicitas = true; }
      if (!explicitas && cod !== labVA.base.cod) {
        var ant = labVA.base.lidas, m = 0;
        if (ant) {
          var teste = VisuAlg.executar(cod, labVA.ent, { guiada: true });
          while (m < teste.lidas.length && m < ant.length && teste.lidas[m].nome === ant[m].nome && teste.lidas[m].pergunta === ant[m].pergunta) m++;
        }
        // todas as anteriores bateram: as que vêm depois (recém-digitadas) também ficam
        if (!(ant && m === ant.length)) labVA.ent = labVA.ent.slice(0, m);
      }
      labVA.cod = cod;
      ultimo = mesa($('#va-mesa', host), cod, labVA.ent, 'Teste de mesa', { va: { guiada: true }, fim: !!fim });
      labVA.base = { cod: cod, lidas: ultimo.lidas };
      editando = -1;
      desenhaExplica();
      desenhaEnts();
      if (foco) { var inp = $('#va-resp', host); if (inp) inp.focus(); }
    }
    $('#va-ex', host).addEventListener('change', function () {
      var e = exs[+this.value]; if (!e) return;
      $('#va-cod', host).value = e.codigo; labVA.ent = (e.entradas || []).slice(); labVA.base = { cod: e.codigo, lidas: null }; colar = false;
      roda(!labVA.ent.length); // sem respostas prontas: o cursor vai para a primeira pergunta
    });
    $('#va-run', host).addEventListener('click', function () { roda(true); });
    $('#va-limpar', host).addEventListener('click', limpa);
    desenhaEnts();
    // veio do projeto final ("Rodar no laboratório"): roda na hora com as entradas do exemplo
    if (labVA.rodarJa) { labVA.rodarJa = false; roda(false, true); }
  }

  // ---------- simulado ----------
  var sim = { tipo: 'prova', lista: [], i: 0, resp: [] };
  function sorteia(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function embaralha(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  // Prova de Geometria (01/12/2026): o professor avisou 10 questões básicas, cerca de 3 de cada semana do Moodle.
  // Sorteio: em cada semana do Moodle, 3 questionários diferentes, 1 questão de cada; a 10ª vem de um questionário
  // que ainda não entrou. Só questões novas, irmãs das 3 primeiras de cada questionário (as básicas).
  var BLOCOS_PROVA = ['1', '2 e 3', '4 e 5'];
  function montaProva(anteriores) {
    var todas = D.disc.ga.questoes.filter(function (q) { return !!infoProva(q); });
    var lista = [], usados = {};
    function escolhe(cands) {
      var novas = cands.filter(function (q) { return anteriores.indexOf(q.id) < 0; });
      return sorteia(novas.length ? novas : cands);
    }
    BLOCOS_PROVA.forEach(function (b) {
      var doBloco = todas.filter(function (q) { return infoProva(q).bloco === b; });
      var avs = [];
      doBloco.forEach(function (q) { var av = infoProva(q).av; if (avs.indexOf(av) < 0) avs.push(av); });
      embaralha(avs).slice(0, 3).forEach(function (av) {
        usados[b + '|' + av] = true;
        lista.push(escolhe(doBloco.filter(function (q) { return infoProva(q).av === av; })));
      });
    });
    var resto = todas.filter(function (q) { return lista.indexOf(q) < 0; });
    var fora = resto.filter(function (q) { var x = infoProva(q); return !usados[x.bloco + '|' + x.av]; });
    if (lista.length && resto.length) lista.push(escolhe(fora.length ? fora : resto));
    lista.sort(function (a, b) {
      var x = infoProva(a), y = infoProva(b);
      return BLOCOS_PROVA.indexOf(x.bloco) - BLOCOS_PROVA.indexOf(y.bloco) || x.av - y.av || x.n - y.n;
    });
    return lista;
  }
  // Prova de Lógica (02/12/2026): o professor avisou múltipla escolha, com V ou F, código e "qual o resultado".
  // Sorteio: 15 questões, 3 de cada lista (1 de cada nível, do básico ao difícil). Cada lista tem 3 questões
  // por nível; as já feitas num simulado concluído ficam em st.simCiclo.provalp e só voltam quando o nível
  // daquela lista se esgota. Assim os 3 primeiros simulados não repetem questão.
  function montaProvaLp(anteriores) {
    var todas = D.disc.lp.questoes.filter(function (q) { return !!infoProvaLp(q); });
    var ciclo = (st.simCiclo && st.simCiclo.provalp) || [];
    var lista = [];
    [1, 2, 3, 4, 5].forEach(function (L) {
      var daLista = todas.filter(function (q) { return infoProvaLp(q).lista === L; });
      [1, 2, 3].forEach(function (n) {
        var cands = daLista.filter(function (q) { return q.nivel === n && lista.indexOf(q) < 0; });
        if (!cands.length) cands = daLista.filter(function (q) { return lista.indexOf(q) < 0; });
        if (!cands.length) return;
        // preferência: fora do ciclo E fora do último simulado; depois só fora do ciclo; depois só fora do último
        var foraCiclo = cands.filter(function (q) { return ciclo.indexOf(q.id) < 0; });
        var foraUltimo = cands.filter(function (q) { return anteriores.indexOf(q.id) < 0; });
        var ambos = foraCiclo.filter(function (q) { return foraUltimo.indexOf(q) >= 0; });
        lista.push(sorteia(ambos.length ? ambos : (foraCiclo.length ? foraCiclo : (foraUltimo.length ? foraUltimo : cands))));
      });
    });
    lista.sort(function (a, b) {
      var x = infoProvaLp(a), y = infoProvaLp(b);
      return x.lista - y.lista || a.nivel - b.nivel || x.n - y.n;
    });
    return lista;
  }
  // guarda no ciclo as questões do simulado concluído; um nível de uma lista que já foi todo feito recomeça
  function guardaCicloLp(lista) {
    st.simCiclo = st.simCiclo || {};
    var ciclo = (st.simCiclo.provalp || []).slice();
    lista.forEach(function (q) { if (ciclo.indexOf(q.id) < 0) ciclo.push(q.id); });
    var todas = D.disc.lp.questoes.filter(function (q) { return !!infoProvaLp(q); });
    [1, 2, 3, 4, 5].forEach(function (L) {
      [1, 2, 3].forEach(function (n) {
        var grupo = todas.filter(function (q) { return infoProvaLp(q).lista === L && q.nivel === n; });
        if (grupo.length && grupo.every(function (q) { return ciclo.indexOf(q.id) >= 0; })) {
          ciclo = ciclo.filter(function (id) { return !grupo.some(function (q) { return q.id === id; }); });
        }
      });
    });
    st.simCiclo.provalp = ciclo;
  }
  // Simulado do professor (02/12/2026): as 11 questões na ordem dele. A 1ª vez, as originais; as seguintes,
  // as semelhantes "a" e depois "b" de cada número. Uma questão feita num simulado concluído fica em
  // st.simCiclo.simprof; quando as 3 versões de um número já foram feitas, aquele número recomeça.
  function variantesProf(n) {
    return D.disc.lp.questoes.filter(function (q) { var x = infoSimProf(q); return x && x.n === n; })
      .sort(function (a, b) { return infoSimProf(a).v < infoSimProf(b).v ? -1 : 1; });
  }
  function montaSimProf() {
    var ciclo = (st.simCiclo && st.simCiclo.simprof) || [];
    var lista = [];
    for (var n = 1; n <= 11; n++) {
      var vs = variantesProf(n);
      if (!vs.length) continue;
      var livres = vs.filter(function (q) { return ciclo.indexOf(q.id) < 0; });
      lista.push((livres.length ? livres : vs)[0]);
    }
    return lista;
  }
  function guardaCicloProf(lista) {
    st.simCiclo = st.simCiclo || {};
    var ciclo = (st.simCiclo.simprof || []).slice();
    lista.forEach(function (q) { if (ciclo.indexOf(q.id) < 0) ciclo.push(q.id); });
    for (var n = 1; n <= 11; n++) {
      var vs = variantesProf(n);
      if (vs.length && vs.every(function (q) { return ciclo.indexOf(q.id) >= 0; })) {
        ciclo = ciclo.filter(function (id) { return !vs.some(function (q) { return q.id === id; }); });
      }
    }
    st.simCiclo.simprof = ciclo;
  }
  function montaSim(tipo, soMaterial) {
    var lista = [];
    var anteriores = st.simUltimas && st.simUltimas[tipo] ? st.simUltimas[tipo] : [];
    if (tipo === 'prova') return montaProva(anteriores);
    if (tipo === 'provalp') return montaProvaLp(anteriores);
    if (tipo === 'simprof') return montaSimProf();
    var discs = tipo === 'misto' ? ['ga', 'lp'] : [tipo];
    discs.forEach(function (d) {
      for (var w = 1; w <= 6; w++) {
        if (soMaterial && semanaInfo(d, w).previa) continue;
        var qs = questoesDa(d, w);
        if (!qs.length) continue;
        var niveis = tipo === 'misto' ? [((w - 1) % 3) + 1] : [1, 2, 3];
        niveis.forEach(function (n) {
          var cand = qs.filter(function (q) { return q.nivel === n && lista.indexOf(q) < 0 && anteriores.indexOf(q.id) < 0; });
          if (!cand.length) cand = qs.filter(function (q) { return lista.indexOf(q) < 0 && anteriores.indexOf(q.id) < 0; });
          if (!cand.length) cand = qs.filter(function (q) { return q.nivel === n && lista.indexOf(q) < 0; });
          if (!cand.length) cand = qs.filter(function (q) { return lista.indexOf(q) < 0; });
          if (cand.length) lista.push(sorteia(cand));
        });
      }
    });
    return lista;
  }
  function renderSimCard() {
    var html = '';
    [['prova', 'Prova · Geometria (básico)'], ['provalp', 'Prova · Lógica'], ['simprof', 'Simulado do professor · Lógica'], ['ga', 'Geometria · completo'], ['lp', 'Lógica'], ['misto', 'Misto']].forEach(function (x) {
      var r = st.sim[x[0]];
      html += '<div class="sim-row"><span><b>' + x[1] + '</b></span>' + (r ? '<strong>' + fmtNota(r.nota) + '</strong><small>' + r.acertos + ' de ' + r.total + '<br>' + esc(r.data) + '</small>' : '<small>ainda não feito</small>') + '</div>';
    });
    $('#sim-rows').innerHTML = html;
  }
  function simQuestao() {
    figReg = [];
    var q = sim.lista[sim.i];
    $('#quiz-label').textContent = 'Questão ' + (sim.i + 1) + ' de ' + sim.lista.length;
    $('#quiz-bar').style.width = ((sim.i + 1) / sim.lista.length * 100) + '%';
    var gq = grupoDe(q.disc, q.semana);   // Geometria: a semana do Moodle, como nas abas
    var lpq = infoProvaLp(q);              // Lógica, simulado da prova: a lista do professor
    var spq = infoSimProf(q);              // Lógica, simulado do professor: o número da questão dele
    $('#quiz-topic').textContent = NOME[q.disc] + (spq ? ' · Simulado do professor · Q' + n2(spq.n) + (spq.v ? ' (semelhante)' : '') : (lpq ? ' · Lista ' + lpq.lista + ' do professor' : ' · Semana ' + (gq ? gq.rot + ' do Moodle' : q.semana))) + ' · ' + q.tema;
    var h = '<p class="q-enunciado">' + md(q.enunciado) + '</p>';
    if (q.trecho) h += htmlCodigo(q.trecho);
    if (q.codigo) { h += htmlCodigo(q.codigo); if (q.entradas && q.entradas.length) h += '<p class="entradas-chip">Entradas: ' + q.entradas.map(function (x) { return '<code>' + esc(x) + '</code>'; }).join(' ') + '</p>'; }
    if (q.figura && q.figura.onde === 'enunciado') h += htmlFigura(q.figura);
    if (q.tabela && q.tabela.onde === 'enunciado') h += htmlTabela(q.tabela);
    h += '<div class="alts">' + q.alternativas.map(function (a, i) { return '<button class="alt" data-s="' + i + '"><span class="l">' + 'ABCDE'[i] + '</span><span>' + md(a.t) + '</span><span class="m"></span></button>'; }).join('') + '</div>';
    var area = $('#quiz-q');
    area.innerHTML = h;
    montaFiguras(area);
    $('#next-question').disabled = true;
    $('#next-question').innerHTML = sim.i === sim.lista.length - 1 ? 'Ver resultado <span>→</span>' : 'Próxima <span>→</span>';
    $$('[data-s]', area).forEach(function (b) {
      b.addEventListener('click', function () {
        $$('[data-s]', area).forEach(function (x) { x.style.borderColor = ''; x.style.background = ''; });
        b.style.borderColor = 'var(--ink)'; b.style.background = 'var(--white)';
        sim.resp[sim.i] = +b.dataset.s; $('#next-question').disabled = false;
      });
    });
  }
  function simResultado() {
    var ac = 0;
    sim.lista.forEach(function (q, i) { if (q.alternativas[sim.resp[i]] && q.alternativas[sim.resp[i]].certa) ac++; });
    var nota = ac / sim.lista.length * 10;
    $('#quiz-area').hidden = true; $('#quiz-result').hidden = false;
    $('#quiz-score').textContent = ac; $('#quiz-total').textContent = sim.lista.length; $('#quiz-nota').textContent = fmtNota(nota);
    $('#result-mark').textContent = fmtNota(nota);
    $('#quiz-message').textContent = nota >= 8 ? 'Base firme. Leia o comentário das que errou e siga em frente.' : nota >= 5 ? 'Boa parte já está no lugar. As erradas abaixo dizem exatamente onde revisar.' : 'Este resultado é um mapa, não um rótulo. Volte às questões erradas e troque de jeito de explicação.';
    $('#quiz-review').innerHTML = sim.lista.map(function (q, i) {
      var e = sim.resp[i], ok = q.alternativas[e] && q.alternativas[e].certa;
      var ci = q.alternativas.map(function (a) { return !!a.certa; }).indexOf(true);
      return '<div class="review-item"><span class="mk ' + (ok ? 'ok' : 'bad') + '">' + (ok ? '✓' : '✗') + '</span><div><b>' + esc(NOME[q.disc]) + ' · ' + esc(q.origem) + ' · ' + esc(q.tema) + '</b>' +
        '<p>' + (ok ? 'Você marcou ' + 'ABCDE'[e] + '. ' + md(q.resposta) : 'Você marcou ' + 'ABCDE'[e] + '; a certa é ' + 'ABCDE'[ci] + '. ' + md(q.alternativas[e].erro || '')) + '</p>' +
        (q.saber ? '<details class="rev-saber"' + (ok ? '' : ' open') + '><summary>O que preciso saber</summary>' + htmlSaber(q.saber) + '</details>' : '') +
        '</div><button class="ghost" data-rever="' + q.id + '">rever</button></div>';
    }).join('');
    $$('[data-rever]').forEach(function (b) {
      b.addEventListener('click', function () {
        var q = porId[b.dataset.rever];
        $('#sim-dialog').close();
        abrirSemana(q.disc, q.semana, 'questao', q.id);
      });
    });
    var d = new Date();
    st.sim[sim.tipo] = { acertos: ac, total: sim.lista.length, nota: nota, data: n2(d.getDate()) + '/' + n2(d.getMonth() + 1) + '/' + d.getFullYear() };
    st.simUltimas = st.simUltimas || {};
    st.simUltimas[sim.tipo] = sim.lista.map(function (q) { return q.id; });
    if (sim.tipo === 'provalp') guardaCicloLp(sim.lista);
    if (sim.tipo === 'simprof') guardaCicloProf(sim.lista);
    salva(); renderSimCard();
  }
  function comecaSim() {
    var so = $('#sim-so-material').checked;
    sim.lista = montaSim(sim.tipo, so); sim.i = 0; sim.resp = [];
    var aviso = $('#sim-msg');
    if (!sim.lista.length) {
      aviso.hidden = false;
      aviso.textContent = sim.tipo === 'prova' || sim.tipo === 'provalp' || sim.tipo === 'simprof' ? 'O simulado da prova ainda não tem questões.' : 'Lógica ainda não tem material do professor: todas as semanas são prévia. Desmarque "Só semanas com material" para incluir as prévias.';
      $('#sim-setup').hidden = false; $('#quiz-area').hidden = true; $('#quiz-result').hidden = true;
      return;
    }
    aviso.hidden = true;
    $('#sim-setup').hidden = true; $('#quiz-area').hidden = false; $('#quiz-result').hidden = true;
    simQuestao();
  }

  // ---------- ligações ----------
  function liga() {
    $$('.subject-switch [data-subject]').forEach(function (b) {
      b.addEventListener('click', function () { ui.qid = null; abrirSemana(b.dataset.subject, ui.sem); });
    });
    $$('.view-link').forEach(function (b) { b.addEventListener('click', function () { ui.view = b.dataset.view; renderEstudo(); topoDaAula(); }); });
    $$('.qfilter button').forEach(function (b) { b.addEventListener('click', function () { ui.filtro = b.dataset.filtro; renderLista(); }); });
    $('#continuar').addEventListener('click', function () {
      if (st.ultimo && porId[st.ultimo.id]) abrirSemana(st.ultimo.disc, st.ultimo.sem, 'questao', st.ultimo.id);
      else { var s = semanaAtual(); abrirSemana('ga', s, 'questao', primeiraPendente('ga', s)); }
    });
    $$('[data-open-planner]').forEach(function (b) { b.addEventListener('click', function () { $('#planner-dialog').showModal(); }); });
    $$('[data-close-dialog]').forEach(function (b) { b.addEventListener('click', function () { b.closest('dialog').close(); }); });
    $$('dialog').forEach(function (d) { d.addEventListener('click', function (e) { if (e.target === d) d.close(); }); });
    // termo do vocabulário: cartão ou palavra marcada no texto abre o painel (captura: não marca alternativa)
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('[data-termo]');
      if (!a) return;
      e.preventDefault(); e.stopPropagation();
      abrirTermo(a.dataset.termo);
    }, true);
    document.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('termo-link')) {
        e.preventDefault(); abrirTermo(e.target.dataset.termo);
      }
    });
    $$('.topnav a').forEach(function (a) { a.addEventListener('click', function () { $$('.topnav a').forEach(function (x) { x.classList.remove('active'); }); a.classList.add('active'); }); });
    $('#theme-toggle').addEventListener('click', function () {
      st.tema = st.tema === 'escuro' ? 'claro' : 'escuro'; salva();
      document.body.classList.toggle('dark', st.tema === 'escuro');
      figuras.forEach(function (f) { f.redesenhar(); });
    });
    document.body.classList.toggle('dark', st.tema === 'escuro');
    // "Só semanas com material" não vale para a prova (só tem questões novas, todas de material do professor)
    function chkMaterial() { $('#sim-so-material').closest('label').style.display = sim.tipo === 'prova' || sim.tipo === 'provalp' || sim.tipo === 'simprof' ? 'none' : ''; }
    $('#start-sim').addEventListener('click', function () {
      $('#sim-dialog').showModal(); $('#sim-setup').hidden = false; $('#quiz-area').hidden = true; $('#quiz-result').hidden = true;
      chkMaterial();
    });
    $$('#sim-opts button').forEach(function (b) {
      b.addEventListener('click', function () { sim.tipo = b.dataset.sim; $$('#sim-opts button').forEach(function (x) { x.classList.toggle('active', x === b); }); chkMaterial(); });
    });
    $('#begin-quiz').addEventListener('click', comecaSim);
    $('#sim-again').addEventListener('click', comecaSim);
    $('#next-question').addEventListener('click', function () { if (sim.i < sim.lista.length - 1) { sim.i++; simQuestao(); } else simResultado(); });
    var tempo = null;
    window.addEventListener('resize', function () { clearTimeout(tempo); tempo = setTimeout(function () { figuras.forEach(function (f) { f.redesenhar(); }); }, 120); });
    document.addEventListener('keydown', function (e) {
      if (e.target.closest && e.target.closest('input,textarea,select,dialog')) return;
      if (document.querySelector('dialog[open]')) return;
      if (e.ctrlKey || e.metaKey || e.altKey || ui.view !== 'questao') return;
      var r = $('#view-questao').getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      var k = e.key.toLowerCase(), idx = 'abcde'.indexOf(k);
      if (idx < 0 && /^[1-5]$/.test(k)) idx = +k - 1;
      if (idx >= 0 && porId[ui.qid] && !st.resp[ui.qid]) { responder(porId[ui.qid], idx); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { navegar(1); e.preventDefault(); }
      else if (e.key === 'ArrowLeft') { navegar(-1); e.preventDefault(); }
    });
  }

  liga();
  progresso();
  renderHoje();
  renderTrilha();
  renderSimCard();
  ui.sem = semanaAtual();
  if (!questoesDa('ga', ui.sem).length) ui.sem = 1;
  ui.qid = primeiraPendente('ga', ui.sem);
  ui.view = 'conceito';
  renderEstudo();
  $('#rodape-info').textContent = 'Tecnologia em Banco de Dados · UFTM/CEDD · conteúdo gerado em ' + D.geradoEm;
})();
