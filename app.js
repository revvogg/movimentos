(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const API = window.MovApi;
  const CFG = window.MOVIMENTOS_CONFIG || {};
  let ev = null, challenges = [], profile = null, roster = [], board = [], done = new Set(), feedAll = [], current = null, busy = false, modo = null, mural = "todos", rkFiltro = "geral";

  const pad = n => String(n).padStart(2, "0");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const tz = { timeZone: "America/Sao_Paulo" };
  const hora = d => new Date(d).toLocaleTimeString("pt-BR", { ...tz, hour: "2-digit", minute: "2-digit" });
  const dataBR = d => new Date(d).toLocaleDateString("pt-BR", { ...tz, day: "2-digit", month: "2-digit" });
  const shortName = n => { const p = String(n || "").trim().split(/\s+/); return p.length > 1 ? p[0] + " " + p[p.length - 1] : p[0]; };
  const iniciais = n => { const p = String(n || "").trim().split(/\s+/); return ((p[0] || "")[0] || "") + ((p.length > 1 ? p[p.length - 1][0] : "") || ""); };
  const fmt = n => Number(n || 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  const fold = t => String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const GAL = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/></svg>';
  const cards = () => challenges.filter(c => c.kind === "cartao").sort((a, b) => a.id - b.id);
  const homes = () => challenges.filter(c => c.kind === "esquenta").sort((a, b) => a.id - b.id);
  const aberto = () => !ev || ev.status === "aberto";
  const vibrar = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { } };
  function toast(msg, stop) { const t = $("#toast"); t.textContent = msg; t.className = "toast show" + (stop ? " stop" : ""); clearTimeout(t._t); t._t = setTimeout(() => t.className = "toast", 3600); }
  function show(id) {
    document.body.classList.toggle("sem-topo", id === "welcome" && !profile);
    ["welcome", "app"].forEach(x => $("#" + x).classList.toggle("hidden", x !== id));
    const dentro = !!profile; document.body.classList.toggle("dentro", dentro);
    $("#tabs").classList.toggle("hidden", !dentro); $("#menuWrap").classList.toggle("hidden", !dentro); $("#meChip").classList.toggle("hidden", !dentro);
    $("#emailForm").classList.toggle("hidden", dentro); $("#logadoBox").classList.toggle("hidden", !dentro);
    if (dentro) $("#logadoNome").textContent = profile.full_name;
    if (id === "welcome") $$("#tabs button").forEach(b => b.dataset.v === "inicio" ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
  }
  function go(v) {
    if (v === "inicio") { $("#admin").classList.add("hidden"); show("welcome"); window.scrollTo({ top: 0 }); return; }
    if ($("#app").classList.contains("hidden")) show("app");
    $("#admin").classList.toggle("hidden", v !== "rh");
    ["desafios", "ranking", "fotos"].forEach(x => $("#v-" + x).classList.toggle("hidden", x !== v));
    $$("#tabs button").forEach(b => b.dataset.v === v ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
    window.scrollTo({ top: 0 });
    if (v === "desafios") requestAnimationFrame(efeitoDeck);
  }
  $$("#tabs button").forEach(b => b.onclick = () => go(b.dataset.v));
  $("#meChip").onclick = () => go("ranking");
  // menu do topo (Como funciona · Área do RH · Sair)
  const menu = $("#menu"), menuBtn = $("#menuBtn");
  const fecharMenu = () => { menu.hidden = true; menuBtn.setAttribute("aria-expanded", "false"); };
  menuBtn.onclick = e => { e.stopPropagation(); const abrir = menu.hidden; menu.hidden = !abrir; menuBtn.setAttribute("aria-expanded", String(abrir)); };
  document.addEventListener("click", e => { if (!menu.hidden && !menu.contains(e.target)) fecharMenu(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") fecharMenu(); });
  menu.querySelectorAll("button").forEach(b => b.addEventListener("click", fecharMenu));
  const RH = (CFG.RH_EMAILS || []).map(x => String(x).trim().toLowerCase()).filter(Boolean);
  const ehRH = p => !!p && RH.includes((p.id + "@" + (CFG.DOMINIO_EMAIL || "revvo.com.br")).toLowerCase()) && (API.demo || p.is_admin);

  /* ---------- entrada: e-mail + concordo + entrar ---------- */
  $("#emailForm").onsubmit = async e => {
    e.preventDefault();
    const email = $("#email").value.trim().toLowerCase(), msg = $("#emailMessage"), dom = CFG.DOMINIO_EMAIL;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return msg.textContent = "Digite um e-mail válido.";
    if (dom && !email.endsWith("@" + dom)) return msg.textContent = `Use seu e-mail @${dom}.`;
    if (!$("#consent").checked) return msg.textContent = "Para entrar, marque que está de acordo com o uso das fotos.";
    msg.textContent = ""; $("#sendCodeBtn").disabled = true; $("#sendCodeBtn").textContent = "ENTRANDO…";
    try { await API.login(email); await afterLogin(); }
    catch (er) { msg.textContent = er.message; }
    finally { $("#sendCodeBtn").disabled = false; $("#sendCodeBtn").textContent = "BORA COMEÇAR"; }
  };
  $("#changeUser").onclick = async () => { await API.signOut(); profile = null; $("#email").value = ""; done = new Set(); carSig = ""; posicionado = false; modo = null; $("#admin").classList.add("hidden"); show("welcome"); window.scrollTo({ top: 0 }); };
  $("#verRanking").onclick = () => go("ranking");
  $("#minhasFotos").onclick = () => { go("fotos"); setMural("minhas"); };
  $("#rulesBtn").onclick = () => $("#rulesDialog").showModal();
  $("#adminBtn").onclick = () => { if (!ehRH(profile)) return; go("rh"); loadAdmin(); };
  $("#fecharAdmin").onclick = () => go("desafios");
  $("#continuarBtn").onclick = () => go("desafios");

  async function afterLogin() {
    profile = await API.profile();
    if (!profile) { await API.signOut(); show("welcome"); $("#emailMessage").textContent = "Não foi possível entrar com esse e-mail. Fale com o G&G."; return; }
    $("#adminBtn").hidden = !ehRH(profile); if (!ehRH(profile)) $("#admin").classList.add("hidden");
    $("#menuIni").textContent = (iniciais(profile.full_name) || "··").toUpperCase(); $("#menuNome").textContent = String(profile.full_name || "").split(/\s+/)[0] || "Você"; $("#menuWho").innerHTML = `<b>${esc(profile.full_name)}</b>${esc(profile.id)}@${esc(CFG.DOMINIO_EMAIL || "revvo.com.br")}`;
    show("app"); go("desafios");
    roster = await API.roster().catch(() => []);
    await refresh();
  }

  /* ---------- dinâmicas: deck que passa com o dedo ---------- */
  let carSig = "", posicionado = false, pendente = null;
  const principais = () => modo === "esquenta" ? homes() : cards();
  const podeEnviar = c => c.kind === "esquenta" || aberto();
  const ordem = () => modo === "esquenta" ? homes() : challenges.filter(c => c.kind === "relampago" && aberto()).concat(cards());
  function setModo(m) {
    if (m === "esquenta" && !homes().length) m = "festa";
    modo = m; carSig = ""; posicionado = false;
    $("#segEsq").setAttribute("aria-selected", String(m === "esquenta")); $("#segFesta").setAttribute("aria-selected", String(m === "festa"));
    $(".seg").dataset.on = m; $("#segEsq").hidden = !homes().length; $(".seg").style.gridTemplateColumns = homes().length ? "" : "1fr";
    renderDesafios(); renderStatus();
  }
  $$("[data-modo]").forEach(b => b.onclick = () => setModo(b.dataset.modo));
  function renderDesafios() {
    if (!modo) { setModo(ev && ev.status !== "aberto" && homes().length ? "esquenta" : "festa"); return; }
    const lista = principais(), feitos = lista.filter(c => done.has(c.id)).length;
    $("#progressText").innerHTML = `<b>${feitos}</b> de ${lista.length} feitas`;
    $("#progressBar").style.width = (lista.length ? feitos / lista.length * 100 : 0) + "%";
    const itens = ordem();
    const sig = modo + itens.map(c => c.id + ":" + (done.has(c.id) ? 1 : 0) + ":" + c.description).join("|") + aberto();
    if (sig === carSig) return;
    carSig = sig;
    const car = $("#carousel"), scroll = car.scrollLeft;
    car.innerHTML = itens.map(c => {
      const rel = c.kind === "relampago", home = c.kind === "esquenta", feito = done.has(c.id);
      return `<article class="card ${feito ? "feito" : ""} ${rel ? "rel-card" : ""} ${home ? "esq" : ""}" data-id="${c.id}">
        <span class="tag">${rel ? "RELÂMPAGO · VALE AGORA" : home ? "HOME OFFICE" : "NO EVENTO"}</span>
        <span class="selo">✓ FEITA</span>
        <div class="num">${rel ? "!" : pad(home ? c.id - 200 : c.id)}</div>
        <h3>${esc(rel ? "Desafio Relâmpago" : c.title)}</h3>
        <p class="tarefa">${esc(c.description)}</p>
        <div class="acoes">${podeEnviar(c)
          ? `<button class="btn btn-go" data-cam="${c.id}">${feito ? "ENVIAR OUTRA" : "TIRAR FOTO"}</button><button class="btn btn-line gal" data-gal="${c.id}" aria-label="${home ? "Escolher foto ou print" : "Escolher da galeria"}">${GAL}</button>`
          : `<button class="btn btn-go" disabled style="grid-column:1/-1">${ev && ev.status === "antes" ? "ABRE NO EVENTO" : "ENVIOS ENCERRADOS"}</button>`}</div>
      </article>`;
    }).join("") || `<div class="empty" style="flex:1">Nenhuma dinâmica disponível agora.</div>`;
    car.scrollLeft = scroll;
    car.querySelectorAll("[data-cam]").forEach(b => b.onclick = () => escolher(+b.dataset.cam, "#camInput"));
    car.querySelectorAll("[data-gal]").forEach(b => b.onclick = () => escolher(+b.dataset.gal, "#galInput"));
    $("#dots").innerHTML = itens.map(c => `<i class="${c.kind === "relampago" ? "rel" : done.has(c.id) ? "feito" : ""}"></i>`).join("");
    if (!posicionado && itens.length) { posicionado = true; requestAnimationFrame(() => irPara(proximoAFazer(), false)); }
    requestAnimationFrame(efeitoDeck);
  }
  const proximoAFazer = depoisDe => {
    const it = ordem(), cs = principais().filter(c => !done.has(c.id));
    const alvo = cs.find(c => depoisDe != null && c.id > depoisDe) || cs[0];
    const k = alvo ? it.findIndex(c => c.id === alvo.id) : 0; return k < 0 ? 0 : k;
  };
  function irPara(k, suave = true) {
    const car = $("#carousel"), card = car.children[k]; if (!card) return;
    car.scrollTo({ left: card.offsetLeft - (car.clientWidth - card.offsetWidth) / 2, behavior: suave ? "smooth" : "auto" });
    setTimeout(efeitoDeck, suave ? 380 : 0);
  }
  function idxAtual() {
    const car = $("#carousel"), meio = car.scrollLeft + car.clientWidth / 2; let best = 0, d = 1e9;
    [...car.children].forEach((k, i) => { const dd = Math.abs(k.offsetLeft + k.offsetWidth / 2 - meio); if (dd < d) { d = dd; best = i; } });
    return best;
  }
  // cards vizinhos ficam menores e mais apagados enquanto a pessoa arrasta
  function efeitoDeck() {
    const car = $("#carousel"), meio = car.scrollLeft + car.clientWidth / 2;
    [...car.children].forEach(k => { const dist = Math.min(1, Math.abs(k.offsetLeft + k.offsetWidth / 2 - meio) / (k.offsetWidth || 1)); k.style.setProperty("--s", (1 - dist * .1).toFixed(3)); });
    const i = idxAtual();
    [...car.children].forEach((k, j) => k.classList.toggle("atual", j === i));
    [...$("#dots").children].forEach((d, j) => d.classList.toggle("on", j === i));
  }
  let ultimoIdx = -1, dica = true;
  $("#carousel").addEventListener("scroll", () => {
    requestAnimationFrame(efeitoDeck);
    const i = idxAtual(); if (i !== ultimoIdx) { if (ultimoIdx >= 0) { vibrar(8); if (dica) { dica = false; $("#swipeHint").classList.add("off"); } } ultimoIdx = i; }
  }, { passive: true });
  window.addEventListener("resize", () => requestAnimationFrame(efeitoDeck));
  $("#prevCard").onclick = () => irPara(Math.max(0, idxAtual() - 1));
  $("#nextCard").onclick = () => irPara(Math.min(ordem().length - 1, idxAtual() + 1));

  function renderStatus() {
    const b = $("#statusBanner");
    if (modo === "esquenta" || !ev || ev.status === "aberto") { b.classList.add("hidden"); return; }
    b.classList.remove("hidden");
    b.innerHTML = ev.status === "antes"
      ? `<b>AS DINÂMICAS DO EVENTO ABREM NO DIA</b>A partir das ${hora(ev.abre)} do dia ${dataBR(ev.starts_at)}, em ${esc(ev.cidade)}.${homes().length ? " Até lá, faça as de home office." : ""}`
      : `<b>ENVIOS ENCERRADOS</b>O evento de ${esc(ev.cidade)} terminou. Confira o ranking e o mural.`;
  }

  /* ---------- foto e envio ---------- */
  let photoFile = null, tagged = new Set();
  function escolher(id, input) {
    const ch = challenges.find(c => c.id === id); if (ch && !podeEnviar(ch)) { toast("Os envios estão fechados agora.", true); return; }
    pendente = id; const el = $(input); el.value = ""; el.click();
  }
  ["#camInput", "#galInput"].forEach(sel => $(sel).addEventListener("change", e => { const f = e.target.files && e.target.files[0]; if (f && pendente != null) abrirEnvio(pendente, f); }));
  function abrirEnvio(id, file) {
    current = challenges.find(c => c.id === id); if (!current) return;
    const c = current, rel = c.kind === "relampago", home = c.kind === "esquenta";
    photoFile = file; tagged = new Set();
    $("#dialogContent").innerHTML = `
      <p class="kicker ${rel ? "stop" : "amarelo"}">${rel ? "DESAFIO RELÂMPAGO" : home ? "HOME OFFICE · " + pad(c.id - 200) : "NO EVENTO · " + pad(c.id)}</p>
      <h3>${esc(rel ? "Relâmpago" : c.title)}</h3>
      <img class="prev-photo" id="preview" alt="Sua foto">
      <button type="button" class="troca" id="trocaFoto">Trocar foto</button>
      <form id="submissionForm" novalidate>
        <details class="tag-box" ${home ? "" : "open"}><summary>Quem mais está na foto? <span class="count" id="tagCount">${home ? "opcional" : "todo mundo marcado pontua"}</span></summary>
          <input id="tagSearch" class="search" type="search" placeholder="Buscar pelo nome" autocomplete="off" aria-label="Buscar colega pelo nome"><div id="people" class="people"></div></details>
        <button class="btn btn-go" type="submit" id="submitBtn">ENVIAR FOTO</button>
        <p id="submitMessage" class="msg-stop" role="alert" style="margin-top:12px"></p>
      </form>`;
    $("#preview").src = URL.createObjectURL(file);
    if (!$("#challengeDialog").open) $("#challengeDialog").showModal();
    $("#trocaFoto").onclick = () => escolher(id, "#galInput");
    $("#tagSearch").oninput = renderPeople;
    renderPeople();
    API.roster().then(r => { if (r && r.length) { roster = r; if ($("#challengeDialog").open && $("#people")) renderPeople(); } }).catch(() => { });
    $("#submissionForm").onsubmit = submitChallenge;
  }
  function renderPeople() {
    const q = fold($("#tagSearch").value || ""), max = (ev && ev.max_marcados) || 15;
    const outros = roster.filter(r => r.id !== profile.id && (!q || fold(r.full_name).includes(q)));
    const lista = q ? outros : outros.filter(r => tagged.has(r.id)).concat(outros.filter(r => !tagged.has(r.id)));
    $("#people").innerHTML = lista.slice(0, 60).map(r => `<label><input type="checkbox" value="${esc(r.id)}" ${tagged.has(r.id) ? "checked" : ""}>${esc(r.full_name)}</label>`).join("") || `<label class="me">Ninguém encontrado</label>`;
    $("#people").querySelectorAll("input[value]").forEach(i => i.onchange = () => {
      if (i.checked && tagged.size >= max) { i.checked = false; $("#submitMessage").textContent = `Máximo de ${max} colegas por foto.`; return; }
      i.checked ? tagged.add(i.value) : tagged.delete(i.value); vibrar(6);
      $("#tagCount").textContent = tagged.size ? `${tagged.size} marcado${tagged.size > 1 ? "s" : ""}` : "todo mundo marcado pontua";
    });
  }
  async function submitChallenge(e) {
    e.preventDefault(); if (busy) return;
    const msg = $("#submitMessage");
    if (!photoFile || !/^image\//.test(photoFile.type)) return msg.textContent = "O arquivo precisa ser uma foto.";
    busy = true; $("#submitBtn").disabled = true; $("#submitBtn").textContent = "ENVIANDO…"; msg.textContent = "";
    try {
      const r = await API.submit(current.id, [...tagged], photoFile);
      $("#challengeDialog").close();
      await refresh();
      celebrate(r); vibrar([20, 60, 30]);
    } catch (er) { msg.textContent = er.message; $("#submitBtn").disabled = false; $("#submitBtn").textContent = "ENVIAR FOTO"; }
    finally { busy = false; }
  }
  function celebrate(r) {
    const o = $("#done"), home = current && current.kind === "esquenta";
    const faltam = principais().filter(c => !done.has(c.id)).length;
    const col = r.colegas_pontuaram > 0 ? ` ${r.colegas_pontuaram} colega${r.colegas_pontuaram > 1 ? "s" : ""} também pontu${r.colegas_pontuaram > 1 ? "aram" : "ou"}.` : "";
    const pos = r.posicao ? `Você está em <b>${r.posicao}º</b> no ranking${r.subiu ? " e subiu!" : "."}` : "";
    o.innerHTML = `<div class="rush">${Array.from({ length: 8 }, (_, i) => `<i style="top:${10 + i * 11}%;animation-delay:${i * .05}s"></i>`).join("")}</div>
      <div class="box"><div class="ok">✓</div>
        <h2>${r.pontuou ? (home ? "Você está no movimento!" : "Dinâmica concluída!") : "Foto enviada!"}</h2>
        <p>${r.pontuou ? pos : "Você já tinha feito esta dinâmica: a foto vai para o mural."}${col}</p>
        <div class="next">${faltam ? `<small>AINDA FALTAM</small><b>${faltam} dinâmica${faltam > 1 ? "s" : ""}${home ? " de home office" : " do evento"}</b>` : `<small>TUDO FEITO</small><b>${home ? "Agora é esperar o evento!" : "Você fez todas as dinâmicas!"}</b>`}</div>
        <button class="btn btn-go" id="doneBtn">${faltam ? "PRÓXIMA DINÂMICA" : "VER RANKING"}</button></div>`;
    o.classList.remove("hidden"); $("#doneBtn").focus();
    $("#doneBtn").onclick = () => { o.classList.add("hidden"); if (faltam) { go("desafios"); irPara(proximoAFazer(current ? current.id : null)); } else go("ranking"); };
  }

  /* ---------- ranking geral (com RJ e SP) ---------- */
  $$("#rankChips button").forEach(b => b.onclick = () => { rkFiltro = b.dataset.rk; $$("#rankChips button").forEach(x => x.setAttribute("aria-selected", String(x === b))); renderRanking(); });
  function renderRanking() {
    const top = (ev && ev.top) || 10;
    const gi = profile ? board.findIndex(b => b.participant_id === profile.id) : -1, me = gi >= 0 ? board[gi] : null;
    $("#chipPos").textContent = me ? `${gi + 1}º` : "—";
    $("#menuPos").textContent = me ? `${gi + 1}º no ranking` : "faça a 1ª dinâmica";
    const corte = board[top - 1];
    const hint = !me ? "Faça a primeira dinâmica para entrar no ranking." : gi < top ? `Você está no top ${top}. Continue se movimentando!` : `Faltam poucas dinâmicas para o top ${top}.${corte ? "" : ""}`;
    $("#rankMe").innerHTML = `<div><small>Sua posição</small><div class="big">${me ? gi + 1 + "º" : "—"}</div></div><div>${me && me.cidade ? `<span class="cid ${me.cidade}">${me.cidade}</span>` : ""}</div><div class="pts"><small>Pontos</small><div class="big">${me ? fmt(me.points) : 0}</div></div><span class="hint">${hint}</span>`;
    const lista = rkFiltro === "geral" ? board : board.filter(b => b.cidade === rkFiltro);
    const pos = p => board.indexOf(p) + 1;
    const p3 = lista.slice(0, 3);
    $("#podio").innerHTML = p3.length >= 3 ? [p3[1], p3[0], p3[2]].map((p, k) => `<div class="p${[2, 1, 3][k]}"><span class="pos">${pos(p)}º</span><span class="av">${esc(iniciais(p.name).toUpperCase())}</span><span class="nm">${esc(shortName(p.name))}</span>${p.cidade ? `<span class="cid ${p.cidade}">${p.cidade}</span>` : ""}<span class="pt">${fmt(p.points)}</span></div>`).join("") : "";
    const row = p => `<li class="${pos(p) <= top ? "top" : ""} ${profile && p.participant_id === profile.id ? "eu" : ""}"><span class="pos">${pos(p)}º</span><span class="nm">${esc(shortName(p.name))}</span>${p.cidade ? `<span class="cid ${p.cidade}">${p.cidade}</span>` : "<span></span>"}<span class="pts">${fmt(p.points)}</span></li>`;
    const resto = (p3.length >= 3 ? lista.slice(3) : lista).slice(0, 47);
    let html = resto.map(row).join("");
    if (me && !lista.slice(0, 50).includes(me) && (rkFiltro === "geral" || me.cidade === rkFiltro)) html += `<li class="cut">SUA POSIÇÃO</li>` + row(me);
    $("#rankingRows").innerHTML = html || (p3.length >= 3 ? "" : `<li class="empty" style="display:block">Ninguém pontuou ainda${rkFiltro !== "geral" ? " em " + rkFiltro : ""}.</li>`);
    $("#rankingNote").textContent = `Ranking geral da Revvo: home office + eventos de RJ e SP. Os ${top} primeiros ganham brinde. Empate: vence quem chegou primeiro à pontuação.`;
  }

  /* ---------- mural ---------- */
  function setMural(m) { mural = m; $$("#muralChips button").forEach(x => x.setAttribute("aria-selected", String(x.dataset.mural === m))); feedSig = ""; renderFeed(); }
  $$("#muralChips button").forEach(b => b.onclick = () => setMural(b.dataset.mural));
  let feedSig = "", feedVis = [];
  const TRASH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>';
  const minha = f => profile && f.por === profile.id;
  const legenda = f => `<b>${f.kind === "relampago" ? "Relâmpago" : esc(f.title)}</b>${esc((f.names || []).slice(0, 4).join(", "))}${f.names && f.names.length > 4 ? ` +${f.names.length - 4}` : ""}${f.cidade ? ` · ${f.cidade}` : f.kind === "esquenta" ? " · Home office" : ""}`;
  function renderFeed() {
    feedVis = feedAll.filter(f => mural === "todos" ? true : mural === "minhas" ? minha(f) : mural === "home" ? f.evento === "esquenta" : f.evento === mural);
    const sig = mural + feedVis.map(f => f.submission_id).join("|"); if (sig === feedSig) return; feedSig = sig;
    $("#feed").innerHTML = feedVis.length ? feedVis.map((f, i) => `<figure data-i="${i}">${minha(f) ? `<button class="del" type="button" data-del="${esc(f.submission_id)}" aria-label="Apagar minha foto">${TRASH}</button>` : ""}<img loading="lazy" src="${esc(f.thumb || f.url)}" alt="${esc(f.title)}"><figcaption>${legenda(f)}</figcaption></figure>`).join("")
      : `<div class="empty">${mural === "minhas" ? "Você ainda não enviou fotos. Bora para as dinâmicas!" : mural === "home" ? "As fotos de home office aparecem aqui. Que tal ser a primeira?" : "As fotos aparecem aqui assim que forem enviadas."}</div>`;
    $("#feed").querySelectorAll("figure").forEach(f => f.onclick = () => abrirFoto(+f.dataset.i));
    $("#feed").querySelectorAll("[data-del]").forEach(b => b.onclick = ev => { ev.stopPropagation(); apagar(b.dataset.del); });
  }
  function abrirFoto(i) {
    $("#lbTrack").innerHTML = feedVis.map(f => `<figure><img src="${esc(f.url)}" alt="${esc(f.title)}"><figcaption>${legenda(f)}${minha(f) ? `<button class="btn btn-small btn-line lb-del" type="button" data-del="${esc(f.submission_id)}">${TRASH} APAGAR MINHA FOTO</button>` : ""}</figcaption></figure>`).join("");
    $("#lbTrack").querySelectorAll("[data-del]").forEach(b => b.onclick = () => apagar(b.dataset.del));
    $("#lightbox").showModal();
    requestAnimationFrame(() => { $("#lbTrack").scrollLeft = i * $("#lbTrack").clientWidth; });
  }
  async function apagar(id) {
    const f = feedAll.find(x => x.submission_id === id);
    const outros = f && f.names && f.names.length > 1 ? " Os pontos dela também saem do ranking de quem foi marcado." : "";
    if (!confirm("Apagar esta foto? Ela sai do mural do app e do HUB." + outros + " Isso não pode ser desfeito.")) return;
    try {
      await API.apagarMinha(id);
      if ($("#lightbox").open) $("#lightbox").close();
      toast("Foto apagada."); feedSig = ""; await refresh();
    } catch (er) { toast(er.message, true); }
  }

  /* ---------- área do RH ---------- */
  $("#adminReload").onclick = loadAdmin;
  $("#adminEvent").onchange = loadAdmin;
  const muralUrl = () => new URL("./mural.html", (CFG.APP_URL || location.href)).href;
  async function loadAdmin() {
    const msg = $("#adminMessage"); msg.textContent = "Carregando…";
    $("#embedCode").value = `<iframe src="${muralUrl()}" style="width:100%;height:720px;border:0;border-radius:16px" loading="lazy" title="Mural MOVIMENTOS 2026"></iframe>`;
    try {
      const s = await API.admin.settings();
      const linha = (k, t, d) => `<div class="al-row ${s[k] ? "on" : ""}"><span><b>${t}</b> · ${s[k] ? "ligado" : "desligado"}</span><button class="btn btn-small ${s[k] ? "btn-line" : "btn-go"}" data-set="${k}" data-v="${s[k] ? 0 : 1}">${s[k] ? "DESLIGAR" : "LIGAR"}</button><small class="note" style="grid-column:1/-1;margin:0">${d}</small></div>`;
      $("#adminSettings").innerHTML = linha("modoTeste", "Modo teste", "Ligado: as dinâmicas do evento valem a qualquer hora, só para teste. <b>Desligue antes de 08/12.</b>")
        + linha("esquentaAberto", "Home office", "Ligado: as dinâmicas de home office aparecem e aceitam fotos.");
      $("#adminSettings").querySelectorAll("[data-set]").forEach(b => b.onclick = async () => { await API.admin.setSetting(b.dataset.set, b.dataset.v === "1"); toast("Configuração salva."); await refresh(); loadAdmin(); });
      const rel = await API.admin.lightningAll();
      $("#adminLightning").innerHTML = rel.map(r => `<div class="al-row ${r.active ? "on" : ""}"><span><b>Relâmpago ${r.id - 100}</b>${r.active ? " · NO AR" : ""}</span><button class="btn btn-small ${r.active ? "btn-stop" : "btn-line"}" data-light="${r.id}" data-on="${r.active ? 0 : 1}">${r.active ? "DESLIGAR" : "LIGAR"}</button><textarea data-id="${r.id}" rows="2" aria-label="Texto do relâmpago ${r.id - 100}">${esc(r.description)}</textarea></div>`).join("");
      $("#adminLightning").querySelectorAll("[data-light]").forEach(b => b.onclick = async () => { const id = +b.dataset.light; await API.admin.setLightning(id, b.dataset.on === "1", $(`#adminLightning textarea[data-id="${id}"]`).value); toast(b.dataset.on === "1" ? "Relâmpago no ar: já aparece no app e no telão." : "Relâmpago desligado."); await refresh(); loadAdmin(); });
      const list = await API.admin.list($("#adminEvent").value);
      msg.textContent = `${list.length} envio(s)${list.length > 60 ? " · mostrando os 60 mais recentes (o CSV traz todos)" : ""}. "Retirar" tira a foto do mural e os pontos.`;
      $("#adminList").innerHTML = list.slice(0, 60).map(s => `<div class="adm ${s.valid ? "" : "off"}"><div class="th" style="background-image:url('${esc(s.url || "")}')"></div><div><b>${s.challenge_id > 200 ? "Home office" : s.challenge_id > 100 ? "Relâmpago" : pad(s.challenge_id)} · ${esc(s.title)}</b><span>${esc(s.pessoas)}</span><span>${dataBR(s.created_at)} ${hora(s.created_at)} · ${esc(s.event_id)} · por ${esc(s.enviado_por)}</span></div><button class="btn btn-small ${s.valid ? "btn-line" : "btn-go"}" data-valid="${esc(s.id)}" data-v="${s.valid ? 0 : 1}">${s.valid ? "RETIRAR" : "VOLTAR"}</button></div>`).join("");
      $("#adminList").querySelectorAll("[data-valid]").forEach(b => b.onclick = async () => { await API.admin.setValid(b.dataset.valid, b.dataset.v === "1"); await refresh(); loadAdmin(); });
    } catch (er) { msg.textContent = er.message; }
  }
  $("#csvInput").onchange = async e => {
    const f = e.target.files && e.target.files[0], m = $("#importMessage"); if (!f) return;
    try {
      const txt = (await f.text()).replace(/^﻿/, ""), l0 = txt.split("\n")[0];
      const sep = (l0.match(/;/g) || []).length > (l0.match(/,/g) || []).length ? ";" : ",";
      const linhas = txt.split(/\r?\n/).map(l => l.split(sep).map(x => x.trim().replace(/^"|"$/g, ""))).filter(l => l.length >= 2 && l[1]);
      const cab = linhas[0].map(fold);
      const iN = cab.findIndex(x => /nome|name/.test(x)), iE = cab.findIndex(x => /mail/.test(x)), iA = cab.findIndex(x => /area/.test(x)), iR = cab.findIndex(x => /^rh$|admin/.test(x));
      if (iN < 0 || iE < 0) throw new Error("O CSV precisa das colunas nome e email.");
      const dom = "@" + (CFG.DOMINIO_EMAIL || "revvo.com.br");
      const dados = linhas.slice(1).map(l => ({ email: (l[iE] || "").toLowerCase(), nome: l[iN], area: iA >= 0 ? l[iA] : "", admin: iR >= 0 && /^(sim|s|true|1|x|yes)$/i.test(l[iR] || "") }))
        .filter(d => d.nome && d.email.endsWith(dom)).map(d => ({ id: d.email.split("@")[0], nome: d.nome.slice(0, 80), area: (d.area || "").slice(0, 60), admin: d.admin }))
        .filter(d => /^[a-z0-9._-]{2,60}$/.test(d.id));
      if (!dados.length) throw new Error(`Nenhuma linha com e-mail ${dom} encontrada.`);
      m.textContent = "Importando…";
      const n = await API.admin.importar(dados);
      m.textContent = `${n} colaborador(es) importado(s).`; roster = await API.roster().catch(() => roster);
    } catch (er) { m.textContent = er.message; }
    finally { e.target.value = ""; }
  };
  $("#limparBtn").onclick = async () => {
    if (!confirm("Apagar todos os envios feitos no modo teste? Eles saem do mural e do ranking. Isso não pode ser desfeito.")) return;
    try { const n = await API.admin.limparTeste(); toast(`${n} envio(s) de teste apagado(s).`); await refresh(); loadAdmin(); }
    catch (er) { $("#adminMessage").textContent = er.message; }
  };
  $("#exportBtn").onclick = async () => {
    try {
      const rows = await API.admin.export();
      const cols = ["evento", "data_hora", "dinamica", "titulo", "pontos", "participante", "email", "area", "enviado_por", "valida", "foto"];
      const csv = [cols.join(";")].concat(rows.map(r => cols.map(k => `"${String(r[k] ?? "").replace(/"/g, '""')}"`).join(";"))).join("\n");
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" })); a.download = "movimentos-2026.csv"; a.click(); URL.revokeObjectURL(a.href);
    } catch (er) { $("#adminMessage").textContent = er.message; }
  };

  /* ---------- atualização (os dados chegam ao vivo; a tela se redesenha) ---------- */
  async function refresh() {
    try {
      [ev, challenges] = await Promise.all([API.event(), API.challenges()]);
      $("#topN").textContent = $("#topN2").textContent = (ev && ev.top) || 10;
      if (profile) {
        const [b, d, f] = await Promise.all([API.leaderboard(), API.myChallenges(), API.feed("todos")]);
        board = b; done = new Set(d); feedAll = f;
        if (modo === "esquenta" && !homes().length) modo = null;
        renderDesafios(); renderStatus(); renderRanking(); renderFeed();
      }
    } catch (er) { console.error(er); }
  }

  async function init() {
    if (API.demo && CFG.FIREBASE && CFG.FIREBASE.apiKey) { document.body.insertAdjacentHTML("afterbegin", `<div class="signal" style="margin:12px;position:relative;z-index:50"><b>SEM CONEXÃO COM O BANCO</b>Não foi possível carregar o Firebase. Recarregue a página; se continuar, avise o G&G.</div>`); }
    try { ev = await API.event(); $("#topN").textContent = (ev && ev.top) || 10; } catch (e) { console.error(e); }
    API.onAuth(s => { if (!s && profile) { profile = null; show("welcome"); } });
    if (await API.session()) { await afterLogin().catch(() => show("welcome")); } else { show("welcome"); }
    setInterval(() => { if (!document.hidden && !busy && $("#done").classList.contains("hidden")) refresh(); }, (CFG.ATUALIZAR_A_CADA_SEG || 10) * 1000);
  }
  init();
})();
