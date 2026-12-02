/* MOVIMENTOS 2026 · camada de dados
   Firebase (produção) + fotos no Google Drive, ou demonstração local (config.js vazio). */
(() => {
  const CFG = window.MOVIMENTOS_CONFIG || {};
  const FB = CFG.FIREBASE || {};
  const READY = !!(FB.apiKey && FB.projectId && window.firebase);
  const DOM = CFG.DOMINIO_EMAIL || "revvo.com.br";

  const norm = s => String(s || "").trim().toLowerCase();
  const nomeDoEmail = e => String(e).split("@")[0].split(/[._-]+/).filter(Boolean).map(p => p[0].toUpperCase() + p.slice(1)).join(" ");
  const primeiro = n => String(n || "").trim().split(/\s+/)[0] || "";

  /** Reduz a foto no celular (máx. 1600px, JPEG ~80%) antes de enviar. */
  function compress(file, max = 1600, q = 0.8) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(b => b ? resolve(b) : reject(new Error("Não consegui processar a foto.")), "image/jpeg", q);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Não consegui ler essa imagem. Tente outra foto.")); };
      img.src = url;
    });
  }
  const toDataUrl = blob => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = () => rej(new Error("Não consegui ler a foto.")); fr.readAsDataURL(blob); });

  /* ---------- dinâmicas ----------
     Pontos (não aparecem para as pessoas): home office 0,5 · festa 1,0 ou 1,5 pela dificuldade · relâmpago 1,5 */
  const FESTA = [
    [1, 1, "Conexões que movimentam", "Tire uma foto com alguém com quem você ainda não teve a oportunidade de conversar hoje."],
    [2, 1, "Riso espontâneo", "Registre um momento de risada genuína com alguém."],
    [3, 1, "Brinde coletivo", "Registre um brinde com pessoas de áreas diferentes da sua."],
    [4, 1, "Cheguei no movimento", "Faça uma selfie com o painel ou a marca MOVIMENTOS do evento."],
    [5, 1, "Memórias em construção", "Tire uma selfie com alguém que fez parte de um momento importante do seu ano."],
    [6, 1.5, "Movimento congelado", "Convide três pessoas para fazer uma pose que represente a palavra MOVIMENTOS."],
    [7, 1, "Fora da área", "Faça uma foto criativa com alguém de uma área diferente da sua."],
    [8, 1, "Da câmera para a vida real", "Foto com alguém que você só conhecia pela tela das reuniões on-line."],
    [9, 1, "Eterno aprendiz", "Foto com alguém que te ensinou algo importante em 2026. Vale fazer o gesto de \"obrigado(a)\"."],
    [10, 1.5, "Energia que contagia", "Monte uma foto com 6 ou mais pessoas que transmita a energia do happy hour."],
    [11, 1.5, "Nosso jeito de ser", "Reúna pessoas para representar, em uma foto, um dos valores da Revvo."],
    [12, 1, "Torcida do Prêmio Valores", "Faça uma foto comemorando com uma pessoa indicada ou premiada no Prêmio Valores."],
    [13, 1.5, "REVVO em movimento", "Forme a palavra REVVO usando pessoas, mãos ou braços: uma letra por pessoa."],
    [14, 1.5, "Liderança de perto", "Foto com alguém da liderança fazendo exatamente a mesma pose que você."],
    [15, 1.5, "Time maior que o indivíduo", "Uma única foto com 8 ou mais pessoas de pelo menos 3 áreas diferentes."]
  ].map(([id, points, title, description]) => ({ id, title, category: "FESTA", points, description, kind: "cartao", active: true }));
  const HOME = [
    [201, "Parceiro de home office", "Foto com o seu parceiro de home office: gente, planta ou pet."],
    [202, "Natal Solidário", "Foto ou print do comprovante da adoção da sua cartinha do Natal Solidário."],
    [203, "Momento de leitura", "Registre um momento de leitura ou mostre o seu livro de cabeceira do momento."],
    [204, "Autocuidado do dia", "Registre uma pausa de autocuidado: alongamento, água, caminhada, respiro."],
    [205, "Daily em movimento", "Print da sua daily com o time (com todo mundo de acordo)."],
    [206, "Revvo Saúde em ação", "Foto da sua atividade física da semana."],
    [207, "Meu cantinho Revvo", "Mostre o cantinho de onde você trabalha."],
    [208, "Contagem regressiva", "Uma foto mostrando como você está se preparando para o evento."],
    [209, "Eu faço parte do movimento", "Peça para a sua IA favorita criar uma frase ou imagem que mostre que você faz parte do MOVIMENTO e poste a foto ou o print."]
  ].map(([id, title, description]) => ({ id, title, category: "HOME OFFICE", points: 0.5, description, kind: "esquenta", active: true }));
  const REL_PTS = 1.5;
  const REL_TXT = { 101: "Foto com o maior número de pessoas fazendo o gesto do MOVIMENTO!", 102: "Escreva aqui o desafio da 2ª rodada.", 103: "Escreva aqui o desafio da 3ª rodada." };
  const CIDADE = { rj: "RJ", sp: "SP" };

  const DEFAULT_CFG = {
    modoTeste: true, esquentaAberto: true, top: 10, maxMarcados: 15, abreAntesMin: 30, fechaDepoisMin: 15,
    relAtivo: 0, relTextos: { "101": REL_TXT[101], "102": REL_TXT[102], "103": REL_TXT[103] },
    eventos: {
      rj: { cidade: "Rio de Janeiro", local: "Frontera Lounge Península", endereco: "Av. João Cabral de Mello Neto, 850 · Barra da Tijuca", inicio: new Date("2026-12-08T18:30:00-03:00"), fim: new Date("2026-12-08T22:30:00-03:00") },
      sp: { cidade: "São Paulo", local: "Pasquim Bar e Prosa", endereco: "R. Aspicuelta, 524 · Vila Madalena", inicio: new Date("2026-12-10T18:30:00-03:00"), fim: new Date("2026-12-10T22:30:00-03:00") }
    }
  };
  const mergeCfg = cfg => {
    const c = Object.assign({}, DEFAULT_CFG, cfg || {});
    c.eventos = Object.assign({}, DEFAULT_CFG.eventos, (cfg && cfg.eventos) || {});
    c.relTextos = Object.assign({}, DEFAULT_CFG.relTextos, (cfg && cfg.relTextos) || {});
    return c;
  };
  const toDate = v => v && v.toDate ? v.toDate() : v ? new Date(v) : null;
  const iso = v => { const d = toDate(v); return d ? d.toISOString() : new Date().toISOString(); };

  function todasDinamicas(c) {
    return FESTA.concat(HOME.map(e => ({ ...e, active: !!c.esquentaAberto })))
      .concat([101, 102, 103].map(id => ({ id, title: "Relâmpago", category: "RELÂMPAGO", points: REL_PTS, description: c.relTextos[id] || REL_TXT[id], kind: "relampago", active: c.relAtivo === id })));
  }

  /** Evento da vez: teste (se ligado) > o de hoje > o próximo > o último. */
  function eventoAtual(c, p) {
    const agora = Date.now(), abreMs = c.abreAntesMin * 60e3, fechaMs = c.fechaDepoisMin * 60e3;
    const lista = Object.entries(c.eventos).map(([id, e]) => ({ id, ...e, ini: toDate(e.inicio), end: toDate(e.fim) })).filter(e => e.ini).sort((a, b) => a.ini - b.ini);
    let e = null;
    if (p && p !== "teste") e = lista.find(x => x.id === p);
    if (!e && (p === "teste" || c.modoTeste)) return { id: "teste", cidade: "Teste", local: "Modo teste", status: c.modoTeste ? "aberto" : "encerrado", top: c.top, max_marcados: c.maxMarcados };
    const dia = d => d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
    if (!e) e = lista.find(x => dia(x.ini) === dia(new Date()));
    if (!e) e = lista.find(x => x.end.getTime() + fechaMs > agora);
    if (!e) e = lista[lista.length - 1];
    const abre = new Date(e.ini.getTime() - abreMs), fecha = new Date(e.end.getTime() + fechaMs);
    return { id: e.id, cidade: e.cidade, local: e.local, endereco: e.endereco, starts_at: e.ini.toISOString(), ends_at: e.end.toISOString(), abre: abre.toISOString(), fecha: fecha.toISOString(),
      status: agora < abre ? "antes" : agora <= fecha ? "aberto" : "encerrado", top: c.top, max_marcados: c.maxMarcados };
  }

  /** Ranking geral: cada pessoa pontua 1 vez por dinâmica; a cidade vem da festa em que ela pontuou. */
  function calcRanking(lista, c, nome) {
    const pts = new Map(todasDinamicas(c).map(d => [d.id, d.points])), feitos = new Set(), agg = new Map();
    lista.filter(s => s.valido && (s.evento !== "teste" || c.modoTeste))
      .sort((a, b) => toDate(a.criadoEm) - toDate(b.criadoEm))
      .forEach(s => (s.marcados || []).forEach(pid => {
        const a = agg.get(pid) || { participant_id: pid, name: nome(pid), points: 0, challenges: 0, home: 0, festa: 0, cidade: "", reached_at: "" };
        if (!a.cidade && CIDADE[s.evento]) a.cidade = CIDADE[s.evento];
        const k = pid + "|" + s.desafio;
        if (!feitos.has(k)) { feitos.add(k); a.points += pts.get(s.desafio) || 0; a.challenges++; s.desafio > 200 ? a.home++ : a.festa++; a.reached_at = iso(s.criadoEm); }
        agg.set(pid, a);
      }));
    return [...agg.values()].sort((a, b) => b.points - a.points || a.reached_at.localeCompare(b.reached_at));
  }

  function filtraMural(lista, escopo, teste) {
    return lista.filter(s => s.valido && s.fotoId !== undefined && (
      escopo === "home" ? s.evento === "esquenta" :
      escopo === "rj" || escopo === "sp" ? s.evento === escopo :
      escopo === "teste" ? s.evento === "teste" :
      (s.evento !== "teste" || teste)));
  }

  /* ================= FIREBASE ================= */
  const fire = (() => {
    if (!READY) return null;
    firebase.initializeApp(FB);
    const auth = firebase.auth();
    const db = firebase.firestore();
    try { db.enablePersistence({ synchronizeTabs: true }).catch(() => { }); } catch (e) { }
    const FV = firebase.firestore.FieldValue;
    const fotoUrl = (id, w = 1200) => id ? `https://lh3.googleusercontent.com/d/${encodeURIComponent(id)}=w${w}` : "";
    const fbErr = e => {
      const c = e && e.code || "";
      if (/permission-denied/.test(c)) return new Error("Não foi possível concluir: os envios podem estar fechados agora ou sua sessão expirou. Entre de novo e tente outra vez.");
      if (/unavailable|network/.test(c)) return new Error("Sem conexão. Verifique a internet e tente de novo.");
      if (/too-many-requests/.test(c)) return new Error("Muita gente entrando ao mesmo tempo. Tente de novo em alguns segundos.");
      return new Error((e && e.message) || "Algo deu errado. Tente de novo.");
    };

    let cfg = null, cfgExiste = false, cfgPronto = null, pessoasPronto = null, enviosPronto = null, meuPid = null;
    const pessoas = new Map(), envios = new Map();
    let unsubs = [];
    function ouvir() {
      if (unsubs.length) return;
      cfgPronto = new Promise(res => unsubs.push(db.doc("config/geral").onSnapshot(s => { cfgExiste = s.exists; cfg = s.exists ? s.data() : null; res(); }, () => res())));
      pessoasPronto = new Promise(res => unsubs.push(db.collection("pessoas").onSnapshot(s => { s.docChanges().forEach(ch => ch.type === "removed" ? pessoas.delete(ch.doc.id) : pessoas.set(ch.doc.id, ch.doc.data())); res(); }, er => { console.error(er); res(); })));
      // todos os envios: lidos uma vez por celular; depois só chegam as novidades
      enviosPronto = new Promise(res => unsubs.push(db.collection("envios").onSnapshot(s => {
        s.docChanges().forEach(ch => ch.type === "removed" ? envios.delete(ch.doc.id) : envios.set(ch.doc.id, { id: ch.doc.id, ...ch.doc.data({ serverTimestamps: "estimate" }) })); res();
      }, er => { console.error(er); res(); })));
    }
    function parar() { unsubs.forEach(u => u()); unsubs = []; envios.clear(); pessoas.clear(); cfg = null; }
    const C = () => mergeCfg(cfg);
    const nome = pid => (pessoas.get(pid) || {}).nome || nomeDoEmail(pid);
    const lista = async () => { if (enviosPronto) await enviosPronto; return [...envios.values()]; };
    const dinamica = id => todasDinamicas(C()).find(d => d.id === id);

    const authPronto = new Promise(res => { const u = auth.onAuthStateChanged(() => { u(); res(); }); });
    async function sessao() {
      await authPronto;
      const u = auth.currentUser; if (!u) { meuPid = null; return null; }
      if (!meuPid) { const s = await db.doc("sessoes/" + u.uid).get().catch(() => null); meuPid = s && s.exists ? s.data().pessoa : null; }
      if (meuPid) ouvir();
      return meuPid ? { user: { id: u.uid } } : null;
    }
    const mural = s => { const d = dinamica(s.desafio) || {}; return { submission_id: s.id, por: s.por, photo_path: s.fotoId, url: fotoUrl(s.fotoId), thumb: fotoUrl(s.fotoId, 600), challenge_id: s.desafio, title: d.title || "", kind: d.kind || "", evento: s.evento, cidade: CIDADE[s.evento] || "", names: s.nomes || [s.por].concat((s.marcados || []).filter(x => x !== s.por)).map(p => primeiro(nome(p))), created_at: iso(s.criadoEm) }; };

    const api = {
      demo: false,
      async event(p) { await sessao(); if (cfgPronto) await cfgPronto; return eventoAtual(C(), p); },
      async challenges() { if (cfgPronto) await cfgPronto; return todasDinamicas(C()).filter(d => d.kind === "cartao" || d.active); },
      session: sessao,
      onAuth(cb) { auth.onAuthStateChanged(u => cb(u && meuPid ? { user: { id: u.uid } } : null)); },
      async login(email) {
        const e = norm(email);
        if (!e.endsWith("@" + DOM)) throw new Error(`Use seu e-mail @${DOM}.`);
        const pid = e.split("@")[0];
        if (!/^[a-z0-9._-]{2,60}$/.test(pid)) throw new Error("Confira o e-mail digitado.");
        try {
          if (!auth.currentUser) await auth.signInAnonymously();
          const uid = auth.currentUser.uid;
          const p = await db.doc("pessoas/" + pid).get();
          const b = db.batch();
          if (!p.exists) b.set(db.doc("pessoas/" + pid), { nome: nomeDoEmail(e), area: "", admin: (CFG.RH_EMAILS || []).map(norm).includes(e), criadoEm: FV.serverTimestamp() });
          b.set(db.doc("sessoes/" + uid), { pessoa: pid, em: FV.serverTimestamp() });
          await b.commit();
          meuPid = pid; ouvir();
        } catch (er) { throw fbErr(er); }
      },
      async signOut() { const u = auth.currentUser; try { if (u) await db.doc("sessoes/" + u.uid).delete(); } catch (e) { } parar(); meuPid = null; await auth.signOut(); },
      async profile() {
        if (!(await sessao())) return null;
        const p = pessoas.get(meuPid) || (await db.doc("pessoas/" + meuPid).get()).data();
        return p ? { id: meuPid, full_name: p.nome, area: p.area || "", is_admin: !!p.admin } : null;
      },
      async roster() { ouvir(); await pessoasPronto; return [...pessoas.entries()].map(([id, p]) => ({ id, full_name: p.nome, area: p.area || "" })).sort((a, b) => a.full_name.localeCompare(b.full_name, "pt-BR")); },
      async leaderboard() { return calcRanking(await lista(), C(), nome); },
      async myChallenges() { const c = C(); return [...new Set((await lista()).filter(s => s.valido && (s.evento !== "teste" || c.modoTeste) && (s.marcados || []).includes(meuPid)).map(s => s.desafio))]; },
      async feed(escopo = "todos", limit = 120) { return filtraMural(await lista(), escopo, C().modoTeste).sort((a, b) => toDate(b.criadoEm) - toDate(a.criadoEm)).slice(0, limit).map(mural); },
      url: id => fotoUrl(id),
      /** Mural público (HUB/telão): só as fotos mais recentes, sem precisar entrar com e-mail. */
      async assinarMural(cb, limit = 80) {
        await authPronto;
        if (!auth.currentUser) await auth.signInAnonymously();
        if (!cfgPronto) cfgPronto = new Promise(res => db.doc("config/geral").onSnapshot(s => { cfgExiste = s.exists; cfg = s.exists ? s.data() : null; res(); }, () => res()));
        await cfgPronto;
        ouvirPublico(cb, limit);
      },
      async submit(cid, ids, file) {
        if (!(await sessao())) throw new Error("Sua sessão expirou. Entre de novo.");
        const c = C(), d = dinamica(cid); if (!d || (d.kind !== "cartao" && !d.active)) throw new Error("Esta dinâmica não está disponível agora.");
        const ev = d.kind === "esquenta" ? { id: "esquenta", status: "aberto", max_marcados: c.maxMarcados } : eventoAtual(c);
        if (ev.status === "antes") throw new Error("As dinâmicas do evento abrem só no dia e horário do evento. Enquanto isso, faça as de home office!");
        if (ev.status !== "aberto") throw new Error("Os envios do evento foram encerrados. Obrigado por participar!");
        const todos = [...new Set([meuPid, ...ids])];
        if (todos.length > ev.max_marcados + 1) throw new Error(`Marque no máximo ${ev.max_marcados} colegas por foto.`);
        if (!CFG.DRIVE_UPLOAD_URL) throw new Error("O envio de fotos ainda não foi configurado (DRIVE_UPLOAD_URL no config.js).");
        const antesPos = calcRanking(await lista(), c, nome).findIndex(x => x.participant_id === meuPid);
        const tinha = pid => [...envios.values()].some(s => s.valido && s.desafio === cid && (s.marcados || []).includes(pid));
        const ja = tinha(meuPid), novos = todos.filter(p => !tinha(p)).length;

        const blob = await compress(file);
        const token = await auth.currentUser.getIdToken();
        let r;
        try {
          const resp = await fetch(CFG.DRIVE_UPLOAD_URL, { method: "POST", body: JSON.stringify({ token, evento: ev.id, desafio: cid, pessoa: meuPid, data: (await toDataUrl(blob)).split(",")[1] }) });
          r = await resp.json();
        } catch (e) { throw new Error("Não consegui enviar a foto. Verifique a internet e tente de novo."); }
        if (!r || !r.ok) throw new Error((r && r.erro) || "Não consegui salvar a foto. Tente de novo.");

        const novo = { evento: ev.id, desafio: cid, por: meuPid, marcados: todos, nomes: todos.map(p => primeiro(nome(p))).slice(0, 16), fotoId: r.id, valido: true };
        try {
          const ref = await db.collection("envios").add({ ...novo, criadoEm: FV.serverTimestamp() });
          if (!envios.has(ref.id)) envios.set(ref.id, { id: ref.id, ...novo, criadoEm: new Date() });
        } catch (er) { throw fbErr(er); }
        const l = calcRanking(await lista(), c, nome), pos = l.findIndex(x => x.participant_id === meuPid);
        return { pontuou: !ja, colegas_pontuaram: novos - (ja ? 0 : 1), posicao: pos + 1, subiu: antesPos < 0 ? pos >= 0 : pos < antesPos };
      },
      /** Apaga uma foto que EU enviei: sai do mural e do ranking (de todos marcados nela) e vai para a lixeira do Drive. */
      async apagarMinha(id) {
        if (!(await sessao())) throw new Error("Sua sessão expirou. Entre de novo.");
        const s = envios.get(id);
        if (!s || s.por !== meuPid) throw new Error("Você só pode apagar fotos que você enviou.");
        try { await db.doc("envios/" + id).delete(); } catch (e) { throw fbErr(e); }
        envios.delete(id);
        if (CFG.DRIVE_UPLOAD_URL && s.fotoId) {
          try { const token = await auth.currentUser.getIdToken(); await fetch(CFG.DRIVE_UPLOAD_URL, { method: "POST", body: JSON.stringify({ acao: "apagar", token, id: s.fotoId }) }); } catch (e) { console.warn(e); }
        }
      },
      admin: {
        async ensure() { if (cfgPronto) await cfgPronto; if (!cfgExiste) await db.doc("config/geral").set(DEFAULT_CFG); },
        async list(escopo) {
          await api.admin.ensure();
          return (await lista()).filter(s => !escopo || escopo === "todos" || (escopo === "home" ? s.evento === "esquenta" : s.evento === escopo))
            .sort((a, b) => toDate(b.criadoEm) - toDate(a.criadoEm))
            .map(s => { const d = dinamica(s.desafio) || {}; return { id: s.id, created_at: iso(s.criadoEm), event_id: s.evento, challenge_id: s.desafio, title: d.title, enviado_por: nome(s.por), pessoas: (s.marcados || []).map(nome).join(", "), url: fotoUrl(s.fotoId, 300), valid: s.valido }; });
        },
        async setValid(id, v) { try { await db.doc("envios/" + id).update({ valido: !!v }); const s = envios.get(id); if (s) s.valido = !!v; } catch (e) { throw fbErr(e); } },
        async setLightning(id, active, desc) {
          await api.admin.ensure();
          const up = { relAtivo: active ? id : (C().relAtivo === id ? 0 : C().relAtivo) };
          if (desc && desc.trim()) up["relTextos." + id] = desc.trim();
          try { await db.doc("config/geral").update(up); } catch (e) { throw fbErr(e); }
        },
        async lightningAll() { await api.admin.ensure(); const c = C(); return [101, 102, 103].map(id => ({ id, description: c.relTextos[id], active: c.relAtivo === id })); },
        async settings() { await api.admin.ensure(); const c = C(); return { modoTeste: !!c.modoTeste, esquentaAberto: !!c.esquentaAberto }; },
        async setSetting(k, v) { if (!["modoTeste", "esquentaAberto"].includes(k)) return; try { await db.doc("config/geral").update({ [k]: !!v }); } catch (e) { throw fbErr(e); } },
        async importar(linhas) {
          let n = 0;
          for (let i = 0; i < linhas.length; i += 400) {
            const b = db.batch();
            linhas.slice(i, i + 400).forEach(l => { b.set(db.doc("pessoas/" + l.id), { nome: l.nome, area: l.area || "", admin: !!l.admin, criadoEm: FV.serverTimestamp() }, { merge: true }); n++; });
            try { await b.commit(); } catch (e) { throw fbErr(e); }
          }
          return n;
        },
        async limparTeste() {
          const ids = [...envios.values()].filter(s => s.evento === "teste").map(s => s.id);
          for (let i = 0; i < ids.length; i += 400) {
            const b = db.batch(); ids.slice(i, i + 400).forEach(id => b.delete(db.doc("envios/" + id)));
            try { await b.commit(); } catch (e) { throw fbErr(e); }
          }
          ids.forEach(id => envios.delete(id)); return ids.length;
        },
        async export() {
          const c = C(), pts = new Map(todasDinamicas(c).map(d => [d.id, d.points]));
          return (await lista()).sort((a, b) => toDate(a.criadoEm) - toDate(b.criadoEm)).flatMap(s => { const d = dinamica(s.desafio) || {}; return (s.marcados || []).map(pid => ({ evento: s.evento, data_hora: iso(s.criadoEm), dinamica: s.desafio, titulo: d.title, pontos: String(pts.get(s.desafio) || 0).replace(".", ","), participante: nome(pid), email: pid + "@" + DOM, area: (pessoas.get(pid) || {}).area || "", enviado_por: nome(s.por), valida: s.valido, foto: s.fotoId ? "https://drive.google.com/file/d/" + s.fotoId + "/view" : "" })); });
        }
      }
    };
    let pubUnsub = null;
    function ouvirPublico(cb, limit) {
      if (pubUnsub) pubUnsub();
      const m = new Map();
      pubUnsub = db.collection("envios").orderBy("criadoEm", "desc").limit(limit).onSnapshot(s => {
        s.docChanges().forEach(ch => ch.type === "removed" ? m.delete(ch.doc.id) : m.set(ch.doc.id, { id: ch.doc.id, ...ch.doc.data({ serverTimestamps: "estimate" }) }));
        cb(filtraMural([...m.values()], "todos", C().modoTeste).sort((a, b) => toDate(b.criadoEm) - toDate(a.criadoEm)).map(mural));
      }, er => console.error(er));
    }
    return api;
  })();

  /* ================= DEMONSTRAÇÃO LOCAL ================= */
  const demo = (() => {
    const KEY = "movimentos2026_demo_v5";
    const NOMES = [];
    const ROSTER = NOMES.map((n, i) => ({ id: n.toLowerCase().replace(" ", "."), full_name: n, area: ["G&G", "Tecnologia", "Comercial", "Produção", "Design"][i % 5] }));
    const cores = [["#ff6000", "#ffd200"], ["#006bff", "#00baff"], ["#ffd200", "#ff6000"], ["#00baff", "#006bff"], ["#1b2440", "#006bff"]];
    const ph = (i, h) => { const [a, b] = cores[i % cores.length]; const H = h || [1000, 800, 1200, 900][i % 4]; return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 ${H}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="800" height="${H}" fill="url(#g)"/><g fill="#05070d" opacity=".82"><circle cx="300" cy="${H * .42}" r="80"/><circle cx="500" cy="${H * .42}" r="80"/><path d="M150 ${H * .78}c0-130 70-200 150-200s150 70 150 200z"/><path d="M350 ${H * .78}c0-130 70-200 150-200s150 70 150 200z"/></g><text x="400" y="${H - 60}" font-family="sans-serif" font-size="30" text-anchor="middle" fill="#05070d">Foto de exemplo</text></svg>`); };
    let st; try { st = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { }
    if (!st) {
      st = { subs: [], cfg: { modoTeste: true, esquentaAberto: true, relAtivo: 0, relTextos: {} }, extra: [] };
      // começa vazio: sem envios de exemplo
    }
    st.extra.forEach(r => { if (!ROSTER.some(x => x.id === r.id)) ROSTER.push(r); });
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { } };
    let me = null; try { me = JSON.parse(localStorage.getItem(KEY + "_me") || "null"); } catch (e) { }
    let authCb = () => { };
    const C = () => mergeCfg({ ...st.cfg, relTextos: st.cfg.relTextos });
    const nome = pid => (ROSTER.find(r => r.id === pid) || {}).full_name || nomeDoEmail(pid);
    const dinamica = id => todasDinamicas(C()).find(d => d.id === id);
    const fakeEv = () => ({ id: "teste", cidade: "Teste", local: "Modo teste", status: "aberto", top: 10, max_marcados: 15 });
    const mural = s => { const d = dinamica(s.desafio) || {}; return { submission_id: s.id, por: s.por, url: s.foto, thumb: s.foto, challenge_id: s.desafio, title: d.title || "", kind: d.kind, evento: s.evento, cidade: CIDADE[s.evento] || "", names: s.marcados.map(p => primeiro(nome(p))), created_at: s.criadoEm }; };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const api = {
      demo: true,
      async event() { return C().modoTeste ? fakeEv() : eventoAtual(C()); },
      async challenges() { return todasDinamicas(C()).filter(d => d.kind === "cartao" || d.active); },
      async session() { return me ? { user: { id: me.id } } : null; },
      onAuth(cb) { authCb = cb; },
      async login(email) {
        await wait(350); const e = norm(email);
        if (!e.endsWith("@" + DOM)) throw new Error(`Use seu e-mail @${DOM}.`);
        const id = e.split("@")[0];
        let r = ROSTER.find(x => x.id === id);
        if (!r) { r = { id, full_name: nomeDoEmail(e), area: "" }; ROSTER.push(r); st.extra.push(r); save(); }
        me = { id: r.id }; try { localStorage.setItem(KEY + "_me", JSON.stringify(me)); } catch (e2) { } authCb(await api.session());
      },
      async signOut() { me = null; try { localStorage.removeItem(KEY + "_me"); } catch (e) { } authCb(null); },
      async profile() { const r = me && ROSTER.find(x => x.id === me.id); return r && { id: r.id, full_name: r.full_name, area: r.area, is_admin: true }; },
      async roster() { return ROSTER.map(({ id, full_name, area }) => ({ id, full_name, area })); },
      async leaderboard() { return calcRanking(st.subs, C(), nome); },
      async myChallenges() { return me ? [...new Set(st.subs.filter(s => s.valido && s.marcados.includes(me.id)).map(s => s.desafio))] : []; },
      async feed(escopo = "todos") { return filtraMural(st.subs.map(s => ({ ...s, fotoId: "" })), escopo).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm)).map(mural); },
      url: () => null,
      async apagarMinha(id) { const i = st.subs.findIndex(s => s.id === id && me && s.por === me.id); if (i < 0) throw new Error("Você só pode apagar fotos que você enviou."); st.subs.splice(i, 1); save(); },
      async assinarMural(cb) { const go = () => cb(filtraMural(st.subs.map(s => ({ ...s, fotoId: "" })), "todos").sort((a, b) => b.criadoEm.localeCompare(a.criadoEm)).slice(0, 80).map(mural)); go(); setInterval(() => { try { st = JSON.parse(localStorage.getItem(KEY)) || st; } catch (e) { } go(); }, 5000); },
      async submit(cid, ids, file) {
        await wait(600);
        const d = dinamica(cid); if (!d || (d.kind !== "cartao" && !d.active)) throw new Error("Esta dinâmica não está disponível agora.");
        const todos = [...new Set([me.id, ...ids])];
        const tinha = pid => st.subs.some(s => s.valido && s.desafio === cid && s.marcados.includes(pid));
        const ja = tinha(me.id), novos = todos.filter(p => !tinha(p)).length;
        const antes = calcRanking(st.subs, C(), nome).findIndex(x => x.participant_id === me.id);
        const blob = await compress(file, 900, .75);
        st.subs.push({ id: "s" + Date.now(), evento: d.kind === "esquenta" ? "esquenta" : (C().modoTeste ? "rj" : eventoAtual(C()).id), desafio: cid, por: me.id, marcados: todos, foto: await toDataUrl(blob), valido: true, criadoEm: new Date().toISOString() }); save();
        const l = calcRanking(st.subs, C(), nome), pos = l.findIndex(x => x.participant_id === me.id);
        return { pontuou: !ja, colegas_pontuaram: novos - (ja ? 0 : 1), posicao: pos + 1, subiu: antes < 0 ? pos >= 0 : pos < antes };
      },
      admin: {
        async list(escopo) { return st.subs.filter(s => !escopo || escopo === "todos" || (escopo === "home" ? s.evento === "esquenta" : s.evento === escopo)).slice().sort((a, b) => b.criadoEm.localeCompare(a.criadoEm)).map(s => ({ id: s.id, created_at: s.criadoEm, event_id: s.evento, challenge_id: s.desafio, title: (dinamica(s.desafio) || {}).title, enviado_por: nome(s.por), pessoas: s.marcados.map(nome).join(", "), url: s.foto, valid: s.valido })); },
        async setValid(id, v) { const s = st.subs.find(x => x.id === id); if (s) s.valido = v; save(); },
        async setLightning(id, active, desc) { st.cfg.relAtivo = active ? id : (st.cfg.relAtivo === id ? 0 : st.cfg.relAtivo); if (desc) st.cfg.relTextos[id] = desc; save(); },
        async lightningAll() { const c = C(); return [101, 102, 103].map(id => ({ id, description: c.relTextos[id], active: c.relAtivo === id })); },
        async limparTeste() { const n = st.subs.length; st.subs = []; save(); return n; },
        async settings() { return { modoTeste: !!st.cfg.modoTeste, esquentaAberto: !!st.cfg.esquentaAberto }; },
        async setSetting(k, v) { st.cfg[k] = !!v; save(); },
        async importar(linhas) { linhas.forEach(l => { const r = { id: l.id, full_name: l.nome, area: l.area || "" }; const i = ROSTER.findIndex(x => x.id === l.id); if (i >= 0) ROSTER[i] = r; else ROSTER.push(r); st.extra = st.extra.filter(x => x.id !== r.id).concat(r); }); save(); return linhas.length; },
        async export() { const pts = new Map(todasDinamicas(C()).map(d => [d.id, d.points])); return st.subs.flatMap(s => s.marcados.map(pid => ({ evento: s.evento, data_hora: s.criadoEm, dinamica: s.desafio, titulo: (dinamica(s.desafio) || {}).title, pontos: String(pts.get(s.desafio) || 0).replace(".", ","), participante: nome(pid), email: pid + "@" + DOM, area: "", enviado_por: nome(s.por), valida: s.valido, foto: "" }))); }
      }
    };
    return api;
  })();

  window.MovApi = fire || demo;
  window.MovApi.compress = compress;
})();
