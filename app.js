'use strict';
// CyberLernapp: Lektionen, Übungen und Prüfungen, alles offline. Der Lernstand liegt nur im localStorage dieses Geräts.
(() => {
  const DATEN = window.CYBER;
  const SPEICHER = 'cyberlernapp.v1';
  const BESTANDEN = 0.8;
  const PRUEF_ANZAHL = 20, UEBEN_ANZAHL = 10, GESAMT_ANZAHL = 30;
  const $app = document.getElementById('app');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const mischen = liste => { const a = [...liste]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const ICON_ZURUECK = '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>';

  // ---------- Lernstand ----------
  const leer = () => ({gelesen: {}, fehler: {}, richtig: {}, pruefungen: {}, gesamt: [], seit: new Date().toISOString()});
  let stand = laden();
  function laden() {
    try { const s = JSON.parse(localStorage.getItem(SPEICHER) || 'null'); return s && typeof s === 'object' ? {...leer(), ...s} : leer(); }
    catch (e) { return leer(); }
  }
  function sichern() {
    try { localStorage.setItem(SPEICHER, JSON.stringify(stand)); } catch (e) { hinweis('Lernstand konnte nicht gespeichert werden.'); }
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  // ---------- Daten ----------
  const bereiche = DATEN.bereiche;
  const lektionNach = {}, frageNach = {};
  for (const b of bereiche) {
    for (const l of b.lektionen) lektionNach[l.id] = {...l, bereich: b};
    for (const f of b.fragen) frageNach[f.id] = {...f, bereich: b};
  }
  const alleFragen = Object.values(frageNach);
  const bereichNr = n => bereiche.find(b => b.n === n);

  function bereichStand(b) {
    const gelesen = b.lektionen.filter(l => stand.gelesen[l.id]).length;
    const versuche = stand.pruefungen['b' + b.n] || [];
    const beste = versuche.reduce((m, v) => Math.max(m, v.punkte / v.von), 0);
    const fehler = b.fragen.filter(f => stand.fehler[f.id]).length;
    return {gelesen, von: b.lektionen.length, beste, bestanden: versuche.some(v => v.punkte / v.von >= BESTANDEN), versuche: versuche.length, fehler};
  }

  // ---------- Router ----------
  window.addEventListener('hashchange', zeigen);
  function zeigen() {
    const teile = (location.hash.replace(/^#\/?/, '') || '').split('/');
    stopTon();
    const seite = teile[0];
    markiereTab(seite === 'pruefen' || seite === 'quiz' ? 'pruefen' : seite === 'stand' ? 'stand' : 'start');
    if (seite === 'b' && bereichNr(+teile[1])) return seiteBereich(bereichNr(+teile[1]));
    if (seite === 'l' && lektionNach[teile[1]]) return seiteLektion(lektionNach[teile[1]]);
    if (seite === 'pruefen') return seitePruefen();
    if (seite === 'stand') return seiteStand();
    if (seite === 'quiz' && quiz) return quizZeigen();
    return seiteStart();
  }
  function markiereTab(name) {
    document.querySelectorAll('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === name));
  }
  function render(html) { $app.innerHTML = html; window.scrollTo(0, 0); }
  const kopf = (titel, zurueck) => `<div class="top">${zurueck ? `<a class="back" href="${zurueck}" aria-label="Zurück">${ICON_ZURUECK}</a>` : ''}<h1>${titel}</h1></div>`;

  // ---------- Seiten ----------
  function seiteStart() {
    const gelesen = Object.keys(stand.gelesen).filter(id => lektionNach[id]).length;
    const gesamtL = Object.keys(lektionNach).length;
    const naechste = Object.values(lektionNach).find(l => !stand.gelesen[l.id]);
    render(`<div class="top"><div class="brand">Cyber<span>Lern</span>app</div></div>
      <div class="card"><h2>${gelesen === 0 ? 'Willkommen!' : 'Weiter geht\'s'}</h2>
        <p class="muted small">${gelesen} von ${gesamtL} Lektionen gelesen. Jede Lektion dauert etwa 5 Minuten, danach festigst du das Wissen mit Fragen.</p>
        <div class="bar"><i style="width:${Math.round(gelesen / gesamtL * 100)}%"></i></div>
        ${naechste ? `<div class="row"><a class="btn primary" href="#/l/${naechste.id}">${gelesen === 0 ? 'Erste Lektion starten' : 'Nächste Lektion: ' + esc(naechste.titel)}</a></div>` : '<p class="hint">Alle Lektionen gelesen. Stark! Ab in die Prüfungen.</p>'}
      </div>
      <div class="list">${bereiche.map(b => {
        const s = bereichStand(b);
        return `<a class="tile" href="#/b/${b.n}"><span class="num${s.bestanden ? ' done' : ''}">${s.bestanden ? '✓' : b.n}</span><span class="body"><b>${esc(b.titel)}</b><small>${s.gelesen}/${s.von} Lektionen${s.versuche ? ' · beste Prüfung ' + Math.round(s.beste * 100) + ' %' : ''}</small><span class="bar"><i style="width:${Math.round(s.gelesen / s.von * 100)}%"></i></span></span><span class="chev">›</span></a>`;
      }).join('')}</div>
      <p class="hint" style="margin-top:16px">Private Lernhilfe, kein offizielles Angebot von Trend Micro oder TrendAI. Dein Lernstand bleibt nur auf diesem Gerät.</p>`);
  }

  function seiteBereich(b) {
    const s = bereichStand(b);
    render(kopf(`${b.n}. ${esc(b.titel)}`, '#/') + `
      <div class="card"><p class="muted small">${esc(b.beschreibung)}</p>
        <div class="stats"><div class="stat"><b>${s.gelesen}/${s.von}</b><small>gelesen</small></div><div class="stat"><b>${s.versuche ? Math.round(s.beste * 100) + ' %' : '–'}</b><small>beste Prüfung</small></div><div class="stat"><b>${s.fehler}</b><small>offene Fehler</small></div></div>
      </div>
      <div class="list">${b.lektionen.map(l => `<a class="tile" href="#/l/${l.id}"><span class="num${stand.gelesen[l.id] ? ' done' : ''}">${stand.gelesen[l.id] ? '✓' : l.nr}</span><span class="body"><b>${esc(l.titel)}</b><small>ca. ${l.minuten} Min.${l.ton ? ' · zum Anhören' : ''}</small></span><span class="chev">›</span></a>`).join('')}</div>
      <div class="card" style="margin-top:14px"><h3>Fragen zu diesem Bereich</h3><p class="muted small">${b.fragen.length} Fragen im Pool, jedes Mal neu gemischt.</p>
        <div class="row"><button class="btn" data-quiz="ueben" data-b="${b.n}">Üben (${UEBEN_ANZAHL})</button><button class="btn primary" data-quiz="pruefung" data-b="${b.n}">Prüfung (${PRUEF_ANZAHL})</button></div>
        ${s.fehler ? `<div class="row"><button class="btn" data-quiz="fehler" data-b="${b.n}">${s.fehler} Fehler wiederholen</button></div>` : ''}
        <p class="hint">Prüfung bestanden ab ${Math.round(BESTANDEN * 100)} %. ${s.bestanden ? '<span class="badge ok">bestanden</span>' : ''}</p>
      </div>`);
    quizKnoepfe();
  }

  function seiteLektion(l) {
    const b = l.bereich;
    const i = b.lektionen.findIndex(x => x.id === l.id);
    const naechste = b.lektionen[i + 1] || (bereichNr(b.n + 1) || {}).lektionen?.[0];
    const grafik = l.grafik ? `<figure>${l.grafik.svg}${l.grafik.unterschrift ? `<figcaption>${esc(l.grafik.unterschrift)}</figcaption>` : ''}</figure>` : '';
    const abschnitte = l.abschnitte.map((a, k) => `<div class="card"><h3>${esc(a.titel)}</h3>${a.html}${l.grafik && l.grafik.nach_abschnitt === k + 1 ? grafik : ''}</div>`).join('');
    const fragenZahl = b.fragen.filter(f => f.lektion === l.id).length;
    render(kopf(esc(l.titel), '#/b/' + b.n) + `
      <div class="card"><span class="badge">Bereich ${b.n} · Lektion ${l.nr}</span> <span class="badge gold">ca. ${l.minuten} Min.</span>
        ${l.ton ? `<audio controls preload="none" src="${l.ton}"></audio><p class="hint">Vorgelesen von einer lokalen Computerstimme. Kurzfassung der Lektion.</p>` : ''}
      </div>
      ${l.grafik && l.grafik.nach_abschnitt === 0 ? `<div class="card">${grafik}</div>` : ''}
      ${abschnitte}
      <div class="box merke"><b class="t">Merke dir</b>${esc(l.merke)}</div>
      ${l.ehrlich ? `<div class="box ehrlich"><b class="t">Ehrlich bleiben</b>${esc(l.ehrlich)}</div>` : ''}
      ${l.quellen && l.quellen.length ? `<div class="card"><details><summary>Quellen</summary><ul class="src">${l.quellen.map(q => `<li>${esc(q.titel)}<br>${esc(q.url)}${q.abgerufen ? ' · abgerufen ' + esc(q.abgerufen) : ''}</li>`).join('')}</ul></details></div>` : ''}
      <div class="row">${fragenZahl ? `<button class="btn" id="lektion-ueben">${fragenZahl} Fragen dazu üben</button>` : ''}${naechste ? `<a class="btn primary" href="#/l/${naechste.id}">Nächste Lektion</a>` : `<a class="btn primary" href="#/pruefen">Zu den Prüfungen</a>`}</div>`);
    if (!stand.gelesen[l.id]) { stand.gelesen[l.id] = new Date().toISOString(); sichern(); }
    const knopf = document.getElementById('lektion-ueben');
    if (knopf) knopf.onclick = () => quizStarten({art: 'ueben', titel: l.titel, fragen: b.fragen.filter(f => f.lektion === l.id), zurueck: '#/l/' + l.id});
  }

  function seitePruefen() {
    const fehlerZahl = alleFragen.filter(f => stand.fehler[f.id]).length;
    const gesamtBestanden = stand.gesamt.some(v => v.punkte / v.von >= BESTANDEN);
    render(kopf('Prüfen') + `
      <div class="card"><h2>Abschlussprüfung</h2><p class="muted small">${GESAMT_ANZAHL} Fragen aus allen Bereichen, Ergebnis am Ende, bestanden ab ${Math.round(BESTANDEN * 100)} %. ${gesamtBestanden ? '<span class="badge ok">schon bestanden</span>' : ''}</p>
        <div class="row"><button class="btn primary" data-quiz="gesamt">Abschlussprüfung starten</button></div></div>
      ${fehlerZahl ? `<div class="card"><h2>Fehler wiederholen</h2><p class="muted small">${fehlerZahl} Fragen hast du zuletzt falsch beantwortet. Wer sie richtig beantwortet, ist sie los.</p><div class="row"><button class="btn" data-quiz="fehler">Alle Fehler üben</button></div></div>` : ''}
      <div class="list">${bereiche.map(b => { const s = bereichStand(b);
        return `<div class="card"><h3>${b.n}. ${esc(b.titel)} ${s.bestanden ? '<span class="badge ok">bestanden</span>' : ''}</h3><p class="muted small">${b.fragen.length} Fragen${s.versuche ? ' · beste Prüfung ' + Math.round(s.beste * 100) + ' %' : ''}</p><div class="row"><button class="btn" data-quiz="ueben" data-b="${b.n}">Üben</button><button class="btn primary" data-quiz="pruefung" data-b="${b.n}">Prüfung</button></div></div>`; }).join('')}</div>`);
    quizKnoepfe();
  }

  function seiteStand() {
    const gelesen = Object.keys(stand.gelesen).filter(id => lektionNach[id]).length;
    const bestandenZahl = bereiche.filter(b => bereichStand(b).bestanden).length;
    const letzte = Object.entries(stand.pruefungen).flatMap(([k, v]) => v.map(x => ({...x, k}))).concat(stand.gesamt.map(x => ({...x, k: 'gesamt'}))).sort((a, b) => b.datum.localeCompare(a.datum)).slice(0, 8);
    render(kopf('Fortschritt') + `
      <div class="card"><div class="stats"><div class="stat"><b>${gelesen}</b><small>Lektionen gelesen</small></div><div class="stat"><b>${bestandenZahl}/6</b><small>Bereiche bestanden</small></div><div class="stat"><b>${alleFragen.filter(f => stand.fehler[f.id]).length}</b><small>offene Fehler</small></div></div></div>
      ${letzte.length ? `<div class="card"><h3>Letzte Prüfungen</h3>${letzte.map(v => `<div class="review"><b class="${v.punkte / v.von >= BESTANDEN ? 'ok' : 'bad'}">${v.k === 'gesamt' ? 'Abschlussprüfung' : 'Bereich ' + v.k.slice(1)}: ${v.punkte}/${v.von} (${Math.round(v.punkte / v.von * 100)} %)</b><span class="muted small">${new Date(v.datum).toLocaleString('de-DE', {dateStyle: 'medium', timeStyle: 'short'})}</span></div>`).join('')}</div>` : ''}
      <div class="card"><h3>Lernstand sichern</h3><p class="muted small">Dein Fortschritt liegt nur auf diesem Gerät. Sichere ihn ab und zu als Datei (zum Beispiel in „Dateien“ oder iCloud), dann kannst du ihn bei einem Handywechsel wieder laden.</p>
        <div class="row"><button class="btn" id="export">Als Datei sichern</button><button class="btn" id="import">Aus Datei laden</button></div><input type="file" id="import-datei" accept="application/json,.json" hidden></div>
      <div class="card"><h3>Offline lernen</h3><p class="muted small">Texte, Grafiken und Fragen funktionieren schon ohne Internet. Die Vorlesungen werden beim ersten Abspielen gespeichert. Mit diesem Knopf lädst du alle auf einmal (etwa ${DATEN.tonMB} MB, am besten im WLAN).</p>
        <div class="row"><button class="btn" id="ton-laden">Alle Vorlesungen offline laden</button></div><p class="hint" id="ton-stand"></p></div>
      <div class="card"><h3>Neu anfangen</h3><p class="muted small">Löscht deinen gesamten Lernstand auf diesem Gerät.</p><div class="row"><button class="btn warn" id="reset">Lernstand zurücksetzen</button></div></div>
      <p class="hint">Version ${esc(DATEN.version)} · Inhalte geprüft am ${esc(DATEN.geprueft)}. Private Lernhilfe, kein offizielles Angebot von Trend Micro oder TrendAI. Produkt- und Firmennamen gehören ihren Inhabern.</p>`);
    document.getElementById('export').onclick = exportieren;
    document.getElementById('import').onclick = () => document.getElementById('import-datei').click();
    document.getElementById('import-datei').onchange = importieren;
    document.getElementById('reset').onclick = () => { if (confirm('Wirklich den gesamten Lernstand löschen?')) { stand = leer(); sichern(); hinweis('Lernstand zurückgesetzt.'); seiteStand(); } };
    document.getElementById('ton-laden').onclick = toeneLaden;
  }

  function exportieren() {
    const datei = new Blob([JSON.stringify({app: 'cyberlernapp', stand}, null, 1)], {type: 'application/json'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(datei);
    a.download = `cyberlernapp-lernstand-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  function importieren(e) {
    const datei = e.target.files && e.target.files[0]; if (!datei) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const d = JSON.parse(r.result);
        if (!d || d.app !== 'cyberlernapp' || typeof d.stand !== 'object') throw new Error('falsch');
        stand = {...leer(), ...d.stand}; sichern(); hinweis('Lernstand geladen.'); seiteStand();
      } catch (err) { hinweis('Das ist keine Lernstand-Datei der CyberLernapp.'); }
    };
    r.readAsText(datei);
  }
  function toeneLaden() {
    const dateien = Object.values(lektionNach).map(l => l.ton).filter(Boolean);
    if (!navigator.serviceWorker || !navigator.serviceWorker.controller) { hinweis('Offline-Speicher ist noch nicht bereit. Öffne die App einmal neu.'); return; }
    navigator.serviceWorker.controller.postMessage({typ: 'ton-laden', dateien});
    document.getElementById('ton-stand').textContent = 'Lädt …';
  }
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', e => {
    if (e.data && e.data.typ === 'ton-fortschritt') {
      const el = document.getElementById('ton-stand');
      if (el) el.textContent = e.data.fertig === e.data.gesamt ? 'Alle Vorlesungen sind offline verfügbar.' : `${e.data.fertig} von ${e.data.gesamt} geladen …`;
    }
  });

  // ---------- Quiz ----------
  let quiz = null;
  function quizKnoepfe() {
    document.querySelectorAll('[data-quiz]').forEach(k => k.onclick = () => {
      const art = k.dataset.quiz, b = k.dataset.b ? bereichNr(+k.dataset.b) : null;
      const zurueck = location.hash || '#/';
      if (art === 'ueben') quizStarten({art, titel: b.titel, fragen: mischen(b.fragen).slice(0, UEBEN_ANZAHL), zurueck});
      if (art === 'pruefung') quizStarten({art, titel: b.titel, fragen: mischen(b.fragen).slice(0, PRUEF_ANZAHL), zurueck, schluessel: 'b' + b.n});
      if (art === 'fehler') quizStarten({art: 'ueben', titel: 'Fehler wiederholen', fragen: (b ? b.fragen : alleFragen).filter(f => stand.fehler[f.id]), zurueck, fehlerModus: true});
      if (art === 'gesamt') {
        const jeBereich = Math.floor(GESAMT_ANZAHL / bereiche.length);
        const auswahl = bereiche.flatMap(x => mischen(x.fragen).slice(0, jeBereich));
        quizStarten({art: 'pruefung', titel: 'Abschlussprüfung', fragen: auswahl, zurueck, gesamt: true});
      }
    });
  }
  function quizStarten(o) {
    if (!o.fragen.length) { hinweis('Keine Fragen gefunden.'); return; }
    quiz = {...o, pos: 0, antworten: [], laeufe: mischen(o.fragen).map(f => {
      const v = f.fassungen[Math.floor(Math.random() * f.fassungen.length)];
      return {f, text: v.frage, optionen: mischen(v.antworten.map((t, i) => ({t, richtig: i === 0})))};
    })};
    if (location.hash === '#/quiz') quizZeigen(); else location.hash = '#/quiz';
  }
  function quizZeigen() {
    const q = quiz, r = q.laeufe[q.pos];
    const beantwortet = q.antworten[q.pos] != null;
    render(kopf(esc(q.titel), q.zurueck) + `<div class="card">
      <div class="q-head"><span>Frage ${q.pos + 1} von ${q.laeufe.length}</span><span>${q.art === 'pruefung' ? 'Prüfung' : 'Üben'}</span></div>
      <div class="progress"><i style="width:${q.pos / q.laeufe.length * 100}%"></i></div>
      <p class="q-text">${esc(r.text)}</p>
      <div class="answers">${r.optionen.map((o, i) => `<button class="answer" data-i="${i}">${esc(o.t)}</button>`).join('')}</div>
      <div class="explain" id="erkl" hidden></div>
      <div class="row"><button class="btn primary" id="weiter" ${beantwortet ? '' : 'disabled'}>${q.pos === q.laeufe.length - 1 ? 'Auswerten' : 'Weiter'}</button></div></div>`);
    if (beantwortet) markieren(q.antworten[q.pos]);
    document.querySelector('.answers').onclick = e => {
      const k = e.target.closest('.answer'); if (!k) return;
      if (q.art !== 'pruefung' && q.antworten[q.pos] != null) return;
      q.antworten[q.pos] = +k.dataset.i;
      markieren(+k.dataset.i);
      document.getElementById('weiter').disabled = false;
    };
    document.getElementById('weiter').onclick = () => { if (q.pos < q.laeufe.length - 1) { q.pos++; quizZeigen(); } else quizAuswerten(); };
  }
  function markieren(i) {
    const q = quiz, r = q.laeufe[q.pos], knoepfe = [...document.querySelectorAll('.answer')];
    if (q.art === 'pruefung') { knoepfe.forEach((k, j) => k.classList.toggle('picked', j === i)); return; }
    knoepfe.forEach((k, j) => { if (r.optionen[j].richtig) k.classList.add('right'); else if (j === i) k.classList.add('wrong'); });
    const e = document.getElementById('erkl');
    e.innerHTML = (r.optionen[i].richtig ? '<b class="ok">Richtig.</b> ' : '<b class="bad">Nicht ganz.</b> ') + esc(r.f.erklaerung);
    e.hidden = false;
  }
  function quizAuswerten() {
    const q = quiz;
    const ergebnis = q.laeufe.map((r, i) => ({r, ok: !!(r.optionen[q.antworten[i]] || {}).richtig}));
    for (const {r, ok} of ergebnis) {
      if (ok) { delete stand.fehler[r.f.id]; stand.richtig[r.f.id] = (stand.richtig[r.f.id] || 0) + 1; }
      else stand.fehler[r.f.id] = (stand.fehler[r.f.id] || 0) + 1;
    }
    const punkte = ergebnis.filter(x => x.ok).length, von = ergebnis.length, quote = punkte / von;
    if (q.art === 'pruefung') {
      const eintrag = {datum: new Date().toISOString(), punkte, von};
      if (q.gesamt) stand.gesamt.push(eintrag);
      else (stand.pruefungen[q.schluessel] = stand.pruefungen[q.schluessel] || []).push(eintrag);
    }
    sichern();
    const falsche = ergebnis.filter(x => !x.ok).map(x => x.r.f);
    render(kopf(q.art === 'pruefung' ? 'Ergebnis' : 'Übung beendet', q.zurueck) + `<div class="card">
      <h2>${esc(q.titel)}</h2>
      <p class="result-big ${quote >= BESTANDEN ? 'ok' : 'bad'}">${punkte} / ${von}</p>
      <p class="muted">${Math.round(quote * 100)} % richtig${q.art === 'pruefung' ? (quote >= BESTANDEN ? ' · bestanden' : ` · noch nicht bestanden (ab ${Math.round(BESTANDEN * 100)} %)`) : ''}</p>
      <div class="row">${falsche.length ? '<button class="btn primary" id="nur-fehler">Nur die Fehler wiederholen</button>' : ''}<button class="btn" id="nochmal">Neu gemischt nochmal</button></div></div>
      <div class="card"><h3>Auswertung</h3>${ergebnis.map(({r, ok}) => `<div class="review"><b class="${ok ? 'ok' : 'bad'}">${ok ? '✓' : '✗'} ${esc(r.text)}</b>${ok ? '' : `<span class="muted small">Richtig: ${esc(r.optionen.find(o => o.richtig).t)}</span><br>`}<span class="small">${esc(r.f.erklaerung)}</span></div>`).join('')}</div>`);
    document.getElementById('nochmal').onclick = () => quizStarten({...q, fragen: q.fragen});
    const nf = document.getElementById('nur-fehler');
    if (nf) nf.onclick = () => quizStarten({art: 'ueben', titel: 'Fehler wiederholen', fragen: falsche, zurueck: q.zurueck});
  }

  // ---------- Kleinkram ----------
  function stopTon() { document.querySelectorAll('audio').forEach(a => { try { a.pause(); } catch (e) {} }); }
  function hinweis(text) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = text;
    document.body.appendChild(t); setTimeout(() => t.remove(), 2600);
  }
  if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
  zeigen();
})();
