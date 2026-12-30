/* Source extraction for the Belief Systems Atlas.
   For every group with an encyclopedia article: reads the article, and follows each claim to the references the
   article itself cites (government records, court papers, scholarship, press). Produces:
   - rel:    group→group relations found in sentences with a relation cue (split from, influenced by, rival of…)
   - people: individuals who appear with a role (founder, leader, member…) in two or more groups' articles
   - acts:   state / war / law / economic actions in sentences that name a year and an actor
   - cref:   the sources behind each existing connection;  gref: key sources for each group
   Nothing from the article text itself is copied into the output: only relation labels, link targets, years and
   the cited sources' URLs and titles. Run in a browser tab:  window.__X = ATLAS_EXTRACT(); then poll __X.status. */
window.ATLAS_EXTRACT = function(){
  const API = "https://en.wikipedia.org/w/api.php";
  const st = { status:"starting", done:0, total:0, errors:0, out:null, log:[] };
  const norm = t => (t || "").replace(/_/g, " ").trim().replace(/^./, c => c.toUpperCase());
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  async function api(params){
    const u = API + "?" + new URLSearchParams(Object.assign({ format:"json", formatversion:"2", origin:"*" }, params));
    for (let a = 0; a < 4; a++) { try { const r = await fetch(u); if (r.status === 429) { await sleep(1500 * (a + 1)); continue; } return await r.json(); } catch (e) { await sleep(800 * (a + 1)); } }
    st.errors++; return null;
  }
  const KIND = u => {
    const h = (() => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; } })();
    if (/(^|\.)(gov|mil)(\.[a-z]{2})?$|\.gov\.|gouv\.fr|bund\.de|parliament\.uk|europa\.eu|(^|\.)un\.org|unesco\.org|state\.gov|congress\.gov|govinfo\.gov|loc\.gov/.test(h)) return "gov";
    if (/archives?\.|cia\.gov|vault\.fbi|nsarchive|maryferrell|archive\.org$|nationalarchives|britishnewspaperarchive|trove\.nla/.test(h)) return "archive";
    if (/courtlistener|justia|casetext|supremecourt|uscourts|law\.cornell|bailii|curia|echr|findlaw|caselaw/.test(h)) return "court";
    if (/\.edu$|\.ac\.[a-z]{2}$|doi\.org|jstor|cambridge\.org|oup\.com|academic\.oup|tandfonline|springer|wiley|sagepub|muse\.jhu|brill|degruyter|ucpress|press\.|sciencedirect|nature\.com|science\.org|ssrn|persee\.fr|cairn\.info|openedition|journals\.|scholar\.|books\.google|iranicaonline|britannica|oxfordreference|encyclopedia\.com|newadvent|jewishencyclopedia|stanford\.edu|worldhistory\.org/.test(h)) return /britannica|iranica|oxfordreference|encyclopedia\.com|newadvent|jewishencyclopedia|worldhistory/.test(h) ? "encyclopedia" : "academic";
    if (/splcenter|adl\.org|hopenothate|amnesty|hrw\.org|uscirf|cesnur|religionnews|pewresearch|brookings|cfr\.org|rand\.org|crisisgroup|icct\.nl|csis\.org|counterextremism|start\.umd|cfr\.org|sipri|transparency/.test(h)) return "ngo";
    if (/nytimes|washingtonpost|theguardian|bbc\.|reuters|apnews|latimes|wsj\.com|ft\.com|economist|npr\.org|cnn\.com|aljazeera|lemonde|spiegel|dw\.com|japantimes|scmp|haaretz|timesofindia|thehindu|independent\.co|telegraph\.co|nbcnews|cbsnews|abcnews|time\.com|newsweek|theatlantic|newyorker|politico|axios|bloomberg|forbes|vox\.com|vice\.com|propublica|sfgate|sfchronicle|chicagotribune|bostonglobe|usatoday|smh\.com|abc\.net\.au|cbc\.ca|globeandmail|elpais|corriere|repubblica|lefigaro|liberation|faz\.net|sueddeutsche|zeit\.de|nzz|yomiuri|asahi|mainichi|koreatimes|koreaherald|yna\.co|straitstimes|thejakartapost|rappler|dawn\.com|tribune\.com\.pk|hindustantimes|indianexpress|thewire|mg\.co\.za|nation\.africa|premiumtimesng|vanguardngr|guardian\.ng|folha|globo|clarin|lanacion|eluniversal|jornada|meduza|novayagazeta|kyivindependent|timesofisrael|jpost|arabnews|thenationalnews|middleeasteye|al-monitor|dailymaverick|news\.com\.au|nzherald|rnz\.co|irishtimes|scotsman|heraldscotland|theguardian/.test(h)) return "press";
    return "other";
  };
  const REL = [
    ["split", /\b(split (?:off )?from|broke away from|seceded from|schism (?:from|with)|splinter(?:ed)? (?:group )?(?:of|from)|offshoot of|breakaway|separated from|expelled from|excommunicated)/],
    ["successor", /\b(successor (?:of|to)|succeeded|predecessor|renamed|reorganized as|became known as|evolved into|grew out of|emerged from|developed from|revived|refounded|re-established)/],
    ["merged", /\b(merged (?:with|into)|absorbed|amalgamated|united with|joined forces)/],
    ["founded", /\b(founded|co-founded|established|set up|created|launched|organized)\b/],
    ["influence", /\b(influenced|inspired|drew (?:on|from|heavily)|based on|derived from|borrowed|adopted|modeled on|modelled on|syncretic|incorporat|draws on)/],
    ["members", /\b(members? of|membership|joined|initiated into|initiate of|belonged to|affiliated|affiliate|lodge|chapter of|branch of|wing of|front (?:group|organization))/],
    ["alliance", /\b(allied|alliance|cooperat|collaborat|partnered|supported|backed|funded|financed|sponsored|protected|patron)/],
    ["conflict", /\b(rival|opposed|opposition to|conflict with|clashed|fought|war (?:with|against)|attacked|persecuted|suppressed|condemned|denounced|hostile|enemy|enemies|feud|massacre)/],
  ];
  const ROLE = [
    ["founder", /\b(founded|co-founded|founder|established|created|started)\b/],
    ["leader", /\b(led|leader|leadership|headed|head of|president|grand master|imperator|high priest|chief|director|chairman|guru|prophet|outer head|primate|patriarch|archbishop|bishop of|emir|commander)\b/],
    ["member", /\b(member|joined|initiated|initiate|belonged|adept|disciple|follower|student of|recruited)\b/],
    ["left", /\b(left|expelled|resigned|defected|quit|broke with|excommunicated)\b/],
    ["agent", /\b(informant|agent|operative|spy|handler|undercover|infiltrat)\b/],
  ];
  const ACT = [
    ["LAW", "banned", /\b(banned|outlawed|proscribed|prohibited|declared (?:an? )?(?:extremist|illegal|terrorist)|designated (?:as )?(?:a )?(?:foreign )?terrorist|dissolved by|deregistered|liquidat)/],
    ["LAW", "prosecuted", /\b(convicted|indicted|prosecuted|sentenced|charged with|trial of|acquitted|lawsuit|sued|court ruled|supreme court)/],
    ["GOV", "persecuted", /\b(persecut|suppress|crackdown|purge|raided|arrested|detained|executed|deported|exiled|imprisoned)/],
    ["GOV", "recognized", /\b(state religion|official religion|recogni[sz]ed (?:as|by)|tax-exempt|tax exemption|granted|charter(?:ed)? by|patronage of|protected by|sponsored by|funded by|financed by)/],
    ["GOV", "investigated", /\b(investigat|inquiry|commission|hearing|surveillance|monitored|cointelpro|infiltrat|informant)/],
    ["WAR", "war", /\b(war\b|warfare|rebellion|revolt|uprising|insurgency|guerrilla|militia|massacre|bombing|attack(?:ed|s)?|coup|siege|battle|crusade|jihad|genocide)/],
    ["ECON", "economy", /\b(bank(?:ing|s)?\b|investment|invested|business|company|companies|corporation|fund(?:s)?\b|assets|wealth|property|real estate|trade|merchant|tax(?:es)?\b|donations|tithes|fraud|ponzi|bankrupt|embezzl|money laundering)/],
    ["MKT", "market", /\b(stock|shares|market crash|price(?:s)?\b|futures|commodit|speculat|bubble|currency|bitcoin|crypto|short sell)/],
    ["TECH", "technology", /\b(technology|scientific|laboratory|experiment|research program|software|internet|computer|artificial intelligence|rocket|nuclear|patent)/],
    ["CULT", "culture", /\b(film|novel|television|music|album|literature|art(?:ist|work)?s?\b|museum|festival|popular culture|media)/],
  ];
  const YEAR = /\b(1[0-9]{3}|20[0-2][0-9]|[1-9][0-9]{0,2} (?:BCE|BC))\b/;
  const refs = [], refKey = new Map();
  function addRef(url, title, pub, kind){
    if (!url) return -1; const k = url.replace(/[#?].*$/, "").replace(/\/$/, ""); if (refKey.has(k)) return refKey.get(k);
    const i = refs.length; refs.push([url, (title || "").slice(0, 110), (pub || "").slice(0, 60), kind || KIND(url)]); refKey.set(k, i); st.nrefs = refs.length; return i;
  }
  function parseRef(doc, li){
    if (!li) return -1;
    let node = li.querySelector(".reference-text") || li;
    const hl = node.querySelector('a[href^="#CITEREF"]'); let short = null;
    if (hl) { const tgt = doc.getElementById(decodeURIComponent(hl.getAttribute("href").slice(1))); if (tgt) { short = node; node = tgt; } }
    const exts = [...node.querySelectorAll("a.external")].map(a => a.getAttribute("href")).filter(h => h && /^https?:/.test(h));
    let url = exts.find(h => !/web\.archive\.org|archive\.(today|is|ph)|webcitation/.test(h)) || exts[0] || null;
    const cite = node.querySelector("cite") || node;
    let title = ""; const q = cite.querySelector("a.external, a"); const t1 = (cite.textContent || "").match(/"([^"]{4,140})"|“([^”]{4,140})”/);
    if (t1) title = t1[1] || t1[2]; else { const i = cite.querySelector("i"); title = i ? i.textContent : (cite.textContent || "").slice(0, 100); }
    const ii = [...cite.querySelectorAll("i")].map(x => x.textContent).filter(x => x && x !== title); const pub = ii[0] || "";
    if (!url) { const isbn = (cite.textContent.match(/ISBN[\s:]*([\d\-X]{10,17})/) || [])[1]; if (isbn) { url = "https://search.worldcat.org/search?q=bn:" + isbn.replace(/-/g, ""); return addRef(url, title, pub, "book"); } const doi = (cite.textContent.match(/doi:\s*(10\.[^\s]+)/i) || [])[1]; if (doi) return addRef("https://doi.org/" + doi, title, pub, "academic"); return -1; }
    return addRef(url, title.trim(), pub.trim());
  }
  // split a paragraph into sentences with their links and citation markers
  function sentences(p){
    const text = p.textContent; const bounds = [0]; const rx = /[.!?](?:["”’)\]]*)\s+(?=[A-Z“"(])/g; let m; while ((m = rx.exec(text))) bounds.push(m.index + m[0].length); bounds.push(text.length + 1);
    const items = []; let off = 0;
    const walk = n => { if (n.nodeType === 3) { off += n.nodeValue.length; return; } if (n.nodeType !== 1) return;
      if (n.tagName === "SUP" && n.classList.contains("reference")) { const a = n.querySelector("a"); if (a) items.push({ t:"ref", off, id: decodeURIComponent((a.getAttribute("href") || "").slice(1)) }); off += n.textContent.length; return; }
      if (n.tagName === "A" && (n.getAttribute("href") || "").startsWith("/wiki/") && !/^\/wiki\/(File|Help|Wikipedia|Category|Special|Template|Portal|Talk):/.test(n.getAttribute("href"))) { items.push({ t:"a", off, title: norm(decodeURIComponent(n.getAttribute("href").slice(6).split("#")[0])), text:n.textContent }); }
      for (const c of n.childNodes) walk(c); };
    walk(p);
    const out = []; for (let i = 0; i + 1 < bounds.length; i++) out.push({ s: text.slice(bounds[i], bounds[i + 1]).toLowerCase(), links:[], refs:[], a: bounds[i], b: bounds[i + 1] });
    const at = o => { let lo = 0; for (let i = 0; i < out.length; i++) if (o >= out[i].a && o < out[i].b) return i; return out.length - 1; };
    for (const it of items) { let k = at(it.off); if (it.t === "ref" && k > 0 && it.off - out[k].a < 3) k--; (it.t === "a" ? out[k].links : out[k].refs).push(it.t === "a" ? it : it.id); }
    return out;
  }
  async function run(){
    const inp = await fetch("extract_input.json?v=" + Date.now()).then(r => r.json());
    const byTitle = new Map(); for (const [gid, t] of inp.groups) { const k = norm(t); if (!byTitle.has(k)) byTitle.set(k, []); byTitle.get(k).push(gid); }
    const consBy = new Map(); for (const c of inp.cons) { const k = norm(c[2]); if (!consBy.has(k)) consBy.set(k, []); consBy.get(k).push(c); }
    const titles = [...new Set([...byTitle.keys(), ...consBy.keys()])]; st.total = titles.length; st.status = "reading articles";
    const canon = new Map(); // canonical article title -> gids
    const rel = [], acts = [], cref = {}, gref = {}, missing = [], linkUse = []; // linkUse: [gid, targetTitle, roleOrNull, refIdx[]]
    const relSeen = new Set();
    async function one(t){
      const j = await api({ action:"parse", page:t, prop:"text", redirects:"1", disableeditsection:"1", disabletoc:"1" });
      st.done++;
      if (!j || !j.parse) { missing.push(t); return; }
      const ct = norm(j.parse.title); const gids = byTitle.get(t) || []; if (gids.length) canon.set(ct, (canon.get(ct) || []).concat(gids));
      const doc = new DOMParser().parseFromString(j.parse.text, "text/html");
      doc.querySelectorAll(".navbox, .hatnote, .sidebar, .thumb, .mw-empty-elt, .metadata, .ambox, style").forEach(n => n.remove());
      const paras = [...doc.querySelectorAll(".mw-parser-output > p, .mw-parser-output > ul > li, .mw-parser-output > ol > li, .mw-parser-output > blockquote, table.infobox tr")].filter(p => !p.closest(".references, .reflist, .refbegin, .navbox"));
      const refOf = id => parseRef(doc, doc.getElementById(id));
      let lead = true; const leadRefs = [];
      for (const el of doc.querySelectorAll(".mw-parser-output > *")) { if (/^H[2-4]$/.test(el.tagName) || el.classList.contains("mw-heading")) { lead = false; break; } if (el.tagName === "P") el.__lead = true; }
      // infobox rows: label → linked values are strong relations
      for (const tr of doc.querySelectorAll("table.infobox tr")) {
        const th = tr.querySelector("th"), td = tr.querySelector("td"); if (!th || !td) continue; const lab = th.textContent.trim().toLowerCase();
        const rk = /separated|branched|split|parent|origin|predecessor|preceded|formerly/.test(lab) ? "split" : /successor|succeeded|merged/.test(lab) ? "successor" : /founder|leader|key people|head|grand master|imperator|chief|president|prophet/.test(lab) ? "role" : /allies|affiliat|associat|part of/.test(lab) ? "alliance" : /opponents|enemies|rival/.test(lab) ? "conflict" : /ideology|religion|theology|tradition|scripture/.test(lab) ? "influence" : null;
        if (!rk) continue;
        const rr = [...tr.querySelectorAll("sup.reference a")].map(a => refOf(decodeURIComponent(a.getAttribute("href").slice(1)))).filter(x => x >= 0);
        for (const a of td.querySelectorAll('a[href^="/wiki/"]')) { const tt = norm(decodeURIComponent(a.getAttribute("href").slice(6).split("#")[0])); if (rk === "role") linkUse.push([gids[0] || null, ct, tt, /founder/.test(lab) ? "founder" : "leader", rr, "infobox"]); else linkUse.push([gids[0] || null, ct, tt, rk, rr, "infobox-rel"]); }
      }
      const cs = consBy.get(t) || [];
      const conScore = cs.map(() => ({ best:0, refs:[] }));
      for (const p of paras) {
        if (p.closest("table.infobox")) continue;
        for (const S of sentences(p)) {
          const rIdx = () => S.refs.map(refOf).filter(x => x >= 0);
          let rcache = null; const R = () => rcache || (rcache = rIdx());
          if (p.__lead && gids.length && S.refs.length && leadRefs.length < 6) for (const x of R()) if (!leadRefs.includes(x)) leadRefs.push(x);
          // existing connections: best-matching sentence's citations
          cs.forEach((c, k) => { if (!S.refs.length) return; let sc = 0; for (const w of c[4]) { const wl = w.toLowerCase(); if (wl.length >= 4 && S.s.includes(wl)) sc += /^\d{4}$/.test(w) ? 2 : 1; } if (sc > conScore[k].best) { conScore[k] = { best:sc, refs: R() }; } });
          if (!gids.length) continue;
          let relk = null; for (const [k, rx] of REL) if (rx.test(S.s)) { relk = k; break; }
          let role = null; for (const [k, rx] of ROLE) if (rx.test(S.s)) { role = k; break; }
          for (const L of S.links) linkUse.push([gids[0], ct, L.title, relk ? relk + "|" + (role || "") : (role ? "|" + role : null), S.refs.length ? R() : [], "text", L.text.slice(0, 60)]);
          // actions
          const ym = S.s.match(YEAR);
          if (ym && S.links.length) for (const [type, verb, rx] of ACT) if (rx.test(S.s)) { acts.push([gids[0], type, verb, ym[1], S.links.map(l => [l.title, l.text.slice(0, 60)]).slice(0, 6), S.refs.length ? R() : []]); break; }
        }
      }
      cs.forEach((c, k) => { if (conScore[k].refs.length) cref[c[0]] = conScore[k].refs.slice(0, 3); });
      for (const g of gids) if (leadRefs.length) gref[g] = leadRefs.slice(0, 4);
    }
    // pool of 6
    let qi = 0; await Promise.all(Array.from({ length:4 }, async () => { while (qi < titles.length) { const t = titles[qi++]; try { await one(t); } catch (e) { st.errors++; } await sleep(120); } }));
    st.status = "resolving link targets";
    // resolve link targets: redirects → canonical titles, and short descriptions (to tell people apart)
    const targets = [...new Set(linkUse.filter(x => x[3]).map(x => x[2]).concat(acts.flatMap(a => a[4].map(l => l[0]))))];
    const resolved = new Map(), desc = new Map();
    const batches = []; for (let i = 0; i < targets.length; i += 50) batches.push(i); let bi = 0, bdone = 0;
    await Promise.all(Array.from({ length:4 }, async () => { while (bi < batches.length) { const i = batches[bi++];
      await sleep(100); const j = await api({ action:"query", titles: targets.slice(i, i + 50).join("|"), redirects:"1", prop:"description" });
      if (!j || !j.query) { bdone++; continue; }
      const map = new Map(targets.slice(i, i + 50).map(t => [t, t]));
      for (const n of (j.query.normalized || [])) for (const [k, v] of map) if (v === n.from) map.set(k, n.to);
      for (const r of (j.query.redirects || [])) for (const [k, v] of map) if (v === r.from) map.set(k, r.to);
      for (const [k, v] of map) resolved.set(k, v);
      for (const pg of (j.query.pages || [])) if (pg.description) desc.set(pg.title, pg.description);
      bdone++; st.status = "resolving link targets " + Math.min(targets.length, bdone * 50) + "/" + targets.length;
    } }));
    const gidOf = t => { const r = resolved.get(t) || t; return canon.get(norm(r)) || byTitle.get(norm(r)) || null; };
    const isPerson = t => { const d = desc.get(resolved.get(t) || t) || ""; return /\((?:c\.\s*|born |b\. )?\d{1,4}(?:\s*(?:BC|BCE|AD|CE))?\s*[–-]\s*(?:c\.\s*)?\d{0,4}|\(born \d{4}\)|\(born [A-Z][a-z]+ \d{1,2}, \d{4}\)|\(died \d{4}\)|\b(?:\d{1,2}(?:st|nd|rd|th)|\d{4}s)[ -]century (?:[A-Z][a-z]+ )?(?:[a-z]+ )?(?:philosopher|occultist|mystic|theologian|writer|poet|monk|saint|prophet|preacher|king|emperor|priest|bishop|rabbi|scholar|politician|leader|guru)/.test(d); };
    // relations between groups
    for (const [g, ct, tt, relk, rr, src] of linkUse) {
      if (!g) continue; const other = gidOf(tt); if (!other) continue;
      for (const o of other) { if (o === g) continue; if (!relk || relk.startsWith("|")) continue; const rk = relk.split("|")[0]; const key = g + ">" + o + ">" + rk; if (relSeen.has(key)) continue; relSeen.add(key); rel.push([g, o, rk, rr.slice(0, 3), src]); }
    }
    // people
    const ppl = new Map();
    for (const [g, ct, tt, relk, rr, src] of linkUse) {
      if (!g || !relk) continue; const role = src === "infobox" ? relk : (relk.split("|")[1] || ""); if (!role) continue;
      if (gidOf(tt)) continue; if (!isPerson(tt)) continue; const pt = resolved.get(tt) || tt;
      if (!ppl.has(pt)) ppl.set(pt, new Map()); const m = ppl.get(pt); const prev = m.get(g);
      const rank = { founder:5, leader:4, agent:3, member:2, left:1 };
      if (!prev || (rank[role] || 0) > (rank[prev[0]] || 0)) m.set(g, [role, rr.slice(0, 2)]);
    }
    const people = []; for (const [pt, m] of ppl) if (m.size >= 2) people.push([pt, desc.get(pt) || "", [...m].map(([g, v]) => [g, v[0], v[1]])]);
    const acts2 = acts.map(a => [a[0], a[1], a[2], a[3], a[4].map(([t, txt]) => [resolved.get(t) || t, txt, gidOf(t) ? 1 : 0, isPerson(t) ? 1 : 0]), a[5]]);
    st.out = { refs, rel, people, acts: acts2, cref, gref, missing, stats:{ articles: titles.length, refs: refs.length, rel: rel.length, people: people.length, acts: acts.length } };
    st.status = "saving";
    try { await window.ATLAS_SAVE(st.out); st.status = "done (saved in this site's browser storage)"; } catch (e) { st.status = "done (not saved: " + e + ")"; }
  }
  run().catch(e => { st.status = "failed: " + e; });
  return st;
};

/* Pack the result (gzip + base64) and offer a button that copies it, so it can be pasted into a file. */
window.ATLAS_PACK = async function(obj){
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  const cs = new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"));
  const buf = new Uint8Array(await new Response(cs).arrayBuffer());
  let bin = ""; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  window.__packed = btoa(bin);
  let b = document.getElementById("__copyout"); if (!b) { b = document.createElement("button"); b.id = "__copyout"; b.textContent = "Copy extraction output"; b.style.cssText = "position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:99999;padding:24px 40px;font-size:20px;background:#ff7a45;color:#000;border:0"; document.body.append(b);
    b.onclick = async () => { try { await navigator.clipboard.writeText(window.__packed); b.textContent = "Copied " + window.__packed.length + " chars"; } catch (e) { b.textContent = "Copy failed: " + e; } }; }
  return window.__packed.length;
};

/* Keep the result in this origin's IndexedDB, so it survives the tab navigating away; and offer it as a file download. */
window.ATLAS_DB = () => new Promise((res, rej) => { const r = indexedDB.open("atlas-extract", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
window.ATLAS_SAVE = async obj => { const db = await window.ATLAS_DB(); await new Promise((res, rej) => { const tx = db.transaction("kv", "readwrite"); tx.objectStore("kv").put(JSON.stringify(obj), "extract_out"); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); return true; };
window.ATLAS_LOAD = async () => { const db = await window.ATLAS_DB(); return await new Promise((res, rej) => { const tx = db.transaction("kv", "readonly"); const q = tx.objectStore("kv").get("extract_out"); q.onsuccess = () => res(q.result ? JSON.parse(q.result) : null); q.onerror = () => rej(q.error); }); };
window.ATLAS_DOWNLOAD = async () => { const obj = (window.__X && window.__X.out) || await window.ATLAS_LOAD(); if (!obj) return "nothing saved";
  const bytes = new TextEncoder().encode(JSON.stringify(obj)); const gz = new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip")); const blob = await new Response(gz).blob();
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "atlas_extract_out.json.gz"; document.body.append(a); a.click(); a.remove(); return "download started, " + blob.size + " bytes"; };
