/* ==========================================================
   Candidatures (admin / direction uniquement)
   Les données restent dans le Google Sheet « R&D Traitement des candidatures ».
   Elles passent par le script Apps Script du Sheet (Application Web), qui vérifie
   le jeton de connexion Firebase de la personne (admin ou direction) avant de répondre.
   BCCandidatures.mount(el, { url, getToken })
   ========================================================== */
(function () {
  "use strict";

  var STATUTS = ["nouveau", "contacté", "retenu", "refusé"];
  var PERIODES = [
    { id: "14", jours: 14 }, { id: "31", jours: 31 }, { id: "62", jours: 62 },
    { id: "183", jours: 183 }, { id: "all", jours: 0 }
  ];
  var LANGUES = [
    { code: "fr", mot: "français" }, { code: "pt", mot: "portugais" }, { code: "en", mot: "anglais" },
    { code: "es", mot: "espagnol" }, { code: "it", mot: "italien" }, { code: "de", mot: "allemand" },
    { code: "tr", mot: "turc" }
  ];

  var T = {
    fr: {
      title: "Candidatures", sub: "Toutes les candidatures reçues (site, e-mails, LinkedIn…). Confidentiel : visible uniquement par Admin et Direction.",
      refresh: "Actualiser", loading: "Chargement des candidatures…", search: "Rechercher un nom, un e-mail, une compétence…",
      p14: "2 dernières semaines", p31: "Dernier mois", p62: "2 derniers mois", p183: "6 derniers mois", pall: "Tout",
      all: "Tous", nouveau: "Nouveau", "contacté": "Contacté", retenu: "Retenu", "refusé": "Refusé",
      langAll: "Toutes les langues", fr: "Français", pt: "Portugais", en: "Anglais", es: "Espagnol", it: "Italien", de: "Allemand", tr: "Turc",
      date: "Reçue", name: "Candidat", langs: "Langues", contact: "Contact", status: "Statut", cv: "CV",
      seeCv: "Voir le CV", noCv: "Pas de CV", site: "Site", exp: "Expérience", skills: "Compétences", post: "Poste visé",
      note: "Note", saveNote: "Enregistrer la note", saved: "Enregistré", error: "Erreur : la modification n'a pas été enregistrée.",
      empty: "Aucune candidature pour ces filtres.", count: "candidature(s)",
      noUrl: "La page n'est pas encore reliée au Google Sheet : il manque l'adresse de l'Application Web Apps Script dans config.js (candidaturesConfig.webAppUrl).",
      denied: "Accès refusé par le script : ce compte n'est ni admin ni direction, ou la connexion a expiré. Recharge la page.",
      failed: "Impossible de charger les candidatures. Vérifie la connexion internet puis clique sur Actualiser.",
      today: "Aujourd'hui", yesterday: "Hier", daysAgo: "Il y a {n} j", more: "Détails", less: "Masquer"
    },
    pt: {
      title: "Candidaturas", sub: "Todas as candidaturas recebidas (site, e-mails, LinkedIn…). Confidencial: visível apenas para Admin e Direção.",
      refresh: "Atualizar", loading: "A carregar as candidaturas…", search: "Pesquisar um nome, um e-mail, uma competência…",
      p14: "Últimas 2 semanas", p31: "Último mês", p62: "Últimos 2 meses", p183: "Últimos 6 meses", pall: "Tudo",
      all: "Todos", nouveau: "Novo", "contacté": "Contactado", retenu: "Selecionado", "refusé": "Recusado",
      langAll: "Todas as línguas", fr: "Francês", pt: "Português", en: "Inglês", es: "Espanhol", it: "Italiano", de: "Alemão", tr: "Turco",
      date: "Recebida", name: "Candidato", langs: "Línguas", contact: "Contacto", status: "Estado", cv: "CV",
      seeCv: "Ver o CV", noCv: "Sem CV", site: "Site", exp: "Experiência", skills: "Competências", post: "Função pretendida",
      note: "Nota", saveNote: "Guardar a nota", saved: "Guardado", error: "Erro: a alteração não foi guardada.",
      empty: "Nenhuma candidatura para estes filtros.", count: "candidatura(s)",
      noUrl: "A página ainda não está ligada ao Google Sheet: falta o endereço da Aplicação Web Apps Script em config.js (candidaturesConfig.webAppUrl).",
      denied: "Acesso recusado pelo script: esta conta não é admin nem direção, ou a sessão expirou. Recarrega a página.",
      failed: "Não foi possível carregar as candidaturas. Verifica a ligação à internet e clica em Atualizar.",
      today: "Hoje", yesterday: "Ontem", daysAgo: "Há {n} d", more: "Detalhes", less: "Ocultar"
    }
  };

  var state = { el: null, opts: null, rows: [], periode: "62", statut: "all", langue: "", q: "", open: {}, loading: false, error: "" };

  function lang() { var l = ""; try { l = localStorage.getItem("bc_lang") || ""; } catch (e) {} return l === "pt" ? "pt" : "fr"; }
  function t(k) { var d = T[lang()]; return d[k] != null ? d[k] : (T.fr[k] != null ? T.fr[k] : k); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function safeUrl(u) { u = String(u || "").trim(); return /^https:\/\//i.test(u) ? u : ""; }
  function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }

  function daysAgo(iso) {
    if (!iso) return 99999;
    var d = new Date(iso + "T12:00:00");
    return Math.floor((Date.now() - d.getTime()) / 86400000);
  }
  function fmtDate(iso) {
    if (!iso) return "—";
    var n = daysAgo(iso);
    if (n <= 0) return t("today");
    if (n === 1) return t("yesterday");
    if (n < 7) return t("daysAgo").replace("{n}", n);
    var d = new Date(iso + "T12:00:00");
    return d.toLocaleDateString(lang() === "pt" ? "pt-PT" : "fr-FR", { day: "2-digit", month: "short", year: n > 300 ? "numeric" : undefined });
  }
  function isSite(r) { return /source\s*:\s*site/i.test(r.comm || ""); }
  function statutKey(s) { s = norm(s); if (s === "contacte" || s === "entretien") return "contacté"; if (s === "retenu") return "retenu"; if (s === "refuse") return "refusé"; return "nouveau"; }

  function inPeriode(r) {
    var p = PERIODES.filter(function (x) { return x.id === state.periode; })[0];
    return !p || !p.jours || daysAgo(r.date) < p.jours;
  }
  function hasLangue(r, code) {
    var l = LANGUES.filter(function (x) { return x.code === code; })[0];
    return !l || norm(r.langues).indexOf(l.mot) !== -1;
  }
  function matches(r) {
    if (!state.q) return true;
    var hay = norm([r.nom, r.mail, r.tel, r.langues, r.comp, r.poste, r.comm, r.expDetail].join(" "));
    return norm(state.q).split(/\s+/).every(function (w) { return hay.indexOf(w) !== -1; });
  }

  function css() {
    if (document.getElementById("cand-css")) return;
    var s = document.createElement("style");
    s.id = "cand-css";
    s.textContent = [
      ".cand-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px;}",
      ".cand-chip{border:1px solid var(--border);background:var(--surface);color:var(--ink-soft);padding:6px 12px;border-radius:999px;font:500 12.5px Inter,sans-serif;cursor:pointer;}",
      ".cand-chip.on{background:var(--ink);border-color:var(--ink);color:#fff;}",
      ".cand-chip b{font-weight:600;margin-left:4px;opacity:.8;}",
      ".cand-tools{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;}",
      ".cand-tools input{flex:1 1 260px;width:auto;}.cand-tools select{flex:0 0 190px;width:auto;}",
      ".cand-count{color:var(--muted);font-size:12.5px;margin:0 0 8px;}",
      ".cand-list{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);}",
      ".cand-row{display:grid;grid-template-columns:92px minmax(160px,1.4fr) minmax(140px,1.2fr) minmax(170px,1.3fr) 150px 96px;gap:12px;align-items:center;padding:12px 14px;border-top:1px solid var(--border);}",
      ".cand-row:first-child{border-top:0;}",
      ".cand-head{font:600 11.5px Manrope,sans-serif;color:var(--muted);text-transform:none;background:var(--surface-2);}",
      ".cand-name{font-weight:600;color:var(--ink);cursor:pointer;}",
      ".cand-name small{display:block;font-weight:400;color:var(--muted);font-size:12px;}",
      ".cand-tag{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:999px;background:var(--warm-soft);color:#7d5c0b;font-size:11px;font-weight:600;vertical-align:middle;}",
      ".cand-langs{font-size:12.5px;color:var(--ink-soft);}",
      ".cand-contact{font-size:12.5px;overflow-wrap:anywhere;}.cand-contact a{color:var(--ink);}",
      ".cand-status{font:500 12.5px Inter,sans-serif;padding:6px 8px;border-radius:999px;border:1px solid var(--border);width:100%;}",
      ".cand-status.s-nouveau{background:#EEF0F2;}.cand-status.s-contacte{background:#E7ECFF;color:#1B2C54;}",
      ".cand-status.s-retenu{background:#E3F2E6;color:#24683A;}.cand-status.s-refuse{background:var(--danger-soft);color:var(--danger);}",
      ".cand-cv{font-size:12.5px;font-weight:600;color:var(--ink);text-decoration:none;border:1px solid var(--border);padding:5px 10px;border-radius:999px;white-space:nowrap;}",
      ".cand-cv:hover{border-color:var(--ink);}.cand-nocv{color:var(--muted);font-size:12px;}",
      ".cand-detail{grid-column:1/-1;background:#FAF7F1;border:1px solid var(--border);border-radius:var(--radius);padding:12px 14px;font-size:13px;}",
      ".cand-detail p{margin:0 0 6px;}.cand-detail b{color:var(--ink);}",
      ".cand-detail textarea{width:100%;min-height:64px;font:13px Inter,sans-serif;border:1px solid var(--border);border-radius:var(--radius);padding:8px;margin-top:4px;}",
      ".cand-detail .btn{width:auto;margin-top:6px;}",
      ".cand-msg{font-size:12px;margin-left:8px;color:var(--muted);}.cand-msg.err{color:var(--danger);}",
      ".cand-flash{color:var(--danger);font-size:12.5px;margin:0 0 10px;}",
      "@media (max-width:900px){.cand-head{display:none;}.cand-row{grid-template-columns:1fr 1fr;}.cand-row>*{min-width:0;}}"
    ].join("\n");
    document.head.appendChild(s);
  }

  function api(action, extra) {
    var url = state.opts && state.opts.url;
    return state.opts.getToken().then(function (token) {
      var body = { token: token, action: action };
      Object.keys(extra || {}).forEach(function (k) { body[k] = extra[k]; });
      return fetch(url, { method: "POST", body: JSON.stringify(body) });
    }).then(function (r) { return r.json(); });
  }

  function load() {
    if (!state.opts.url) { state.error = t("noUrl"); draw(); return; }
    state.loading = true; state.error = ""; draw();
    api("list").then(function (res) {
      state.loading = false;
      if (!res || !res.ok) { state.error = res && res.error === "acces_refuse" ? t("denied") : t("failed"); draw(); return; }
      state.rows = (res.rows || []).sort(function (a, b) { return (b.date || "").localeCompare(a.date || "") || (Number(b.id) - Number(a.id)); });
      draw();
    }).catch(function (e) {
      console.warn("Candidatures", e);
      state.loading = false; state.error = t("failed"); draw();
    });
  }

  function update(id, fields, msgEl, onFail) {
    if (msgEl) { msgEl.className = "cand-msg"; msgEl.textContent = "…"; }
    return api("update", Object.assign({ id: id }, fields)).then(function (res) {
      if (!res || !res.ok) throw new Error(res && res.error || "erreur");
      if (msgEl) { msgEl.textContent = t("saved"); setTimeout(function () { msgEl.textContent = ""; }, 2000); }
    }).catch(function (e) {
      console.warn("Candidatures update", e);
      if (msgEl) { msgEl.className = "cand-msg err"; msgEl.textContent = t("error"); }
      else alert(t("error"));
      if (onFail) onFail();
    });
  }

  function draw() {
    var el = state.el;
    if (!el) return;
    var head = '<div class="page-head"><div><h1>' + esc(t("title")) + ' 🔒</h1><p>' + esc(t("sub")) + '</p></div>' +
      '<div class="head-actions"><button class="btn" data-act="refresh" style="width:auto;">' + esc(t("refresh")) + '</button></div></div>';

    if (state.error && !state.rows.length) { el.innerHTML = head + '<div class="empty-state">' + esc(state.error) + '</div>'; bind(); return; }
    if (state.loading && !state.rows.length) { el.innerHTML = head + '<div class="empty-state">' + esc(t("loading")) + '</div>'; bind(); return; }

    var base = state.rows.filter(function (r) { return inPeriode(r) && hasLangue(r, state.langue) && matches(r); });
    var counts = { all: base.length };
    STATUTS.forEach(function (s) { counts[s] = 0; });
    base.forEach(function (r) { counts[statutKey(r.statut)]++; });
    var rows = base.filter(function (r) { return state.statut === "all" || statutKey(r.statut) === state.statut; });

    var h = head;
    if (state.error) h += '<p class="cand-flash">' + esc(state.error) + '</p>';
    h += '<div class="cand-bar">' + PERIODES.map(function (p) {
      return '<button class="cand-chip' + (state.periode === p.id ? " on" : "") + '" data-periode="' + p.id + '">' + esc(t("p" + p.id)) + '</button>';
    }).join("") + '</div>';
    h += '<div class="cand-bar">' + ["all"].concat(STATUTS).map(function (s) {
      return '<button class="cand-chip' + (state.statut === s ? " on" : "") + '" data-statut="' + esc(s) + '">' + esc(t(s)) + '<b>' + counts[s] + '</b></button>';
    }).join("") + '</div>';
    h += '<div class="cand-tools"><input type="search" data-act="q" placeholder="' + esc(t("search")) + '" value="' + esc(state.q) + '">' +
      '<select data-act="langue"><option value="">' + esc(t("langAll")) + '</option>' + LANGUES.map(function (l) {
        return '<option value="' + l.code + '"' + (state.langue === l.code ? " selected" : "") + '>' + esc(t(l.code)) + '</option>';
      }).join("") + '</select></div>';
    h += '<p class="cand-count">' + rows.length + ' ' + esc(t("count")) + '</p>';

    if (!rows.length) {
      h += '<div class="empty-state">' + esc(t("empty")) + '</div>';
    } else {
      h += '<div class="cand-list"><div class="cand-row cand-head"><div>' + esc(t("date")) + '</div><div>' + esc(t("name")) + '</div><div>' + esc(t("langs")) +
        '</div><div>' + esc(t("contact")) + '</div><div>' + esc(t("status")) + '</div><div>' + esc(t("cv")) + '</div></div>';
      h += rows.map(rowHtml).join("") + '</div>';
    }
    el.innerHTML = h;
    bind();
  }

  function rowHtml(r) {
    var sk = statutKey(r.statut), cv = safeUrl(r.cv), open = state.open[r.id];
    var mail = r.mail ? '<a href="mailto:' + esc(r.mail) + '">' + esc(r.mail) + '</a>' : "";
    var tel = r.tel ? '<a href="tel:' + esc(String(r.tel).replace(/[^\d+]/g, "")) + '">' + esc(r.tel) + '</a>' : "";
    var h = '<div class="cand-row" data-id="' + esc(r.id) + '">' +
      '<div>' + esc(fmtDate(r.date)) + '</div>' +
      '<div class="cand-name name-cell" data-toggle="' + esc(r.id) + '">' + esc(r.nom || "—") + (isSite(r) ? '<span class="cand-tag">' + esc(t("site")) + '</span>' : "") +
        '<small>' + esc(open ? t("less") : t("more")) + ' ▾</small></div>' +
      '<div class="cand-langs">' + esc(r.langues || "—") + '</div>' +
      '<div class="cand-contact">' + [mail, tel].filter(String).join("<br>") + '</div>' +
      '<div><select class="cand-status s-' + norm(sk) + '" data-status="' + esc(r.id) + '">' + STATUTS.map(function (s) {
        return '<option value="' + esc(s) + '"' + (s === sk ? " selected" : "") + '>' + esc(t(s)) + '</option>';
      }).join("") + '</select></div>' +
      '<div>' + (cv ? '<a class="cand-cv" href="' + esc(cv) + '" target="_blank" rel="noopener">' + esc(t("seeCv")) + '</a>' : '<span class="cand-nocv">' + esc(t("noCv")) + '</span>') + '</div>';
    if (open) {
      h += '<div class="cand-detail">' +
        (r.expDetail || r.exp ? '<p><b>' + esc(t("exp")) + ' :</b> ' + esc([r.exp, r.expDetail].filter(String).join(" — ")) + '</p>' : "") +
        (r.comp ? '<p><b>' + esc(t("skills")) + ' :</b> ' + esc(r.comp) + '</p>' : "") +
        (r.poste ? '<p><b>' + esc(t("post")) + ' :</b> ' + esc(r.poste) + '</p>' : "") +
        '<label><b>' + esc(t("note")) + '</b><textarea data-note="' + esc(r.id) + '">' + esc(r.comm) + '</textarea></label>' +
        '<button class="btn" data-savenote="' + esc(r.id) + '">' + esc(t("saveNote")) + '</button><span class="cand-msg" data-msg="' + esc(r.id) + '"></span>' +
        '</div>';
    }
    return h + '</div>';
  }

  function findRow(id) { return state.rows.filter(function (r) { return r.id === id; })[0]; }

  function bind() {
    var el = state.el;
    el.querySelectorAll("[data-act=refresh]").forEach(function (b) { b.onclick = load; });
    el.querySelectorAll("[data-periode]").forEach(function (b) { b.onclick = function () { state.periode = b.getAttribute("data-periode"); draw(); }; });
    el.querySelectorAll("[data-statut]").forEach(function (b) { b.onclick = function () { state.statut = b.getAttribute("data-statut"); draw(); }; });
    var q = el.querySelector("[data-act=q]");
    if (q) q.oninput = function () {
      state.q = q.value; var pos = q.selectionStart; draw();
      var q2 = state.el.querySelector("[data-act=q]"); if (q2) { q2.focus(); try { q2.setSelectionRange(pos, pos); } catch (e) {} }
    };
    var sl = el.querySelector("[data-act=langue]");
    if (sl) sl.onchange = function () { state.langue = sl.value; draw(); };
    el.querySelectorAll("[data-toggle]").forEach(function (n) {
      n.onclick = function () { var id = n.getAttribute("data-toggle"); state.open[id] = !state.open[id]; draw(); };
    });
    el.querySelectorAll("[data-status]").forEach(function (s) {
      s.onchange = function () {
        var id = s.getAttribute("data-status"), r = findRow(id), avant = r.statut;
        r.statut = s.value; draw();
        update(id, { statut: s.value }, null, function () { r.statut = avant; draw(); });
      };
    });
    el.querySelectorAll("[data-savenote]").forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute("data-savenote"), r = findRow(id);
        var ta = el.querySelector('[data-note="' + id + '"]'), msg = el.querySelector('[data-msg="' + id + '"]');
        var val = ta.value;
        update(id, { commentaire: val }, msg).then(function () { r.comm = val; });
      };
    });
  }

  window.BCCandidatures = {
    mount: function (el, opts) {
      css();
      var first = state.el !== el || !state.rows.length;
      state.el = el; state.opts = opts || {};
      if (first) load(); else draw();
    },
    reload: load
  };
  window.addEventListener("bc-lang", function () { if (state.el) draw(); });
})();
