// AI 답 원문에서 세는 규칙. 순수 함수만 둔다.
// 입력은 GenRank.com API v2 /questions/{slug}/results 의 responses[] 를 줄인 모양이다:
//   { model_id, measured_at, week_start, text, entities: [{ slug, name, rank }] }
// 저장할 때는 digest()로 줄여 답 전문(text)을 버린다.

// "울"은 겨울, 서울, 거울, 울트라, 울산에도 있고 "아이가 울 때"도 있어서 앞뒤를 본다.
// "실크처럼 부드러운", "캐시미어 터치"는 옷감이 아니라 광고 표현이라 뺀다.
const FEEL = String.raw`(?!\s*(?:처럼|같[은이]|터치|향|촉감|감촉|느낌))`;
const WOOL = new RegExp(String.raw`(?<![가-힣])울(?=["”'’)\]\/·,&(]|\s*[\/·,&(]|\s?(?:이나|이랑|과 |은 |을 |의 |도 |만 |에는|에도|에 |이 섞|이 들|로 된|로 만든|및|또는|소재|니트|의류|전용|코스|섬유|혼방|스웨터|실크|제품|샴푸|드라이|100|세탁|세제|옷|코트|양모|캐시미어|등))|양모|모직|순모|램스울|메리노|캐시미어${FEEL}|(?<![가-힣])모\s*(?:소재|섬유|[·,\/]\s*(?:견|울|실크))|\bwool\b`, "i");
const SILK = new RegExp(String.raw`(?<!트라 )실크${FEEL}|견직물|(?<![가-힣])견\s*(?:소재|섬유|의류|[·,\/)(])|\bsilk\b`, "i");
const NEUTRAL = /중성\s*(?:액상\s*|액체\s*|세탁\s*)?세제(?!\s*(?:가|는)?\s*아니|\s*(?:가|는)?\s*아닙)|울\s*전용\s*세제|울\s*샴푸|pH[가는은이]?\s*중성/i;
const LABEL = /세탁\s*(?:라벨|표시|택)|취급\s*표시|케어\s*라벨|라벨(?:을|의)?\s*(?:확인|표시)/;
const ENZYME = /효소|프로테아제|\benzyme/i;
const SOFTENER_AVOID = /(?:수건|타월|기능성|운동복|등산복|패딩|다운)[^.!?\n]{0,40}(?:피하세|피하는|쓰지 마|쓰지 않는|사용하지 마|사용하지 않는|넣지 마|넣지 않는|금지|좋지 않|떨어뜨|떨어질|떨어집)/;
const DETERGENT = /세제|세탁\s*(?:법|방법|시|할|하[는면고지]|은|을|후|망|코스|주의)|손세탁|물세탁|드라이클리닝|건조기|세탁기(?!\s*(?:광고|브랜드|회사))/;

export const RULES = { WOOL, SILK, NEUTRAL, LABEL, ENZYME, SOFTENER_AVOID, DETERGENT };

/** 답 원문을 문장으로 나눈다. 마크다운 기호, 각주 번호, 주소는 지운다. */
const sentences = (text) => String(text).replace(/\[([^\]]*)\]\(https?:[^)]*\)/g, "$1").replace(/\[\d+\]|https?:\/\/\S+/g, "")
  .split(/(?<=[.!?。])\s+|\n+/).map((s) => s.replace(/[*#`>|]/g, "").replace(/\s+/g, " ").trim()).filter(Boolean);

/** 규칙에 걸린 첫 문장을 짧게 잘라 돌려준다. mask로 이름을 가리고 찾되, 돌려주는 것은 원문이다. */
export function sentenceWith(text, rule, max = 110, mask = (s) => s) {
  const parts = sentences(text);
  const hit = parts.find((s) => rule.test(mask(s)));
  if (!hit) return null;
  return hit.length > max ? hit.slice(0, max - 1).trimEnd() + "…" : hit;
}

/** 답이 이 이름을 두고 한 말 한 토막. 이름만 있는 제목 줄이면 바로 다음 문장까지 잇는다. */
export function sentenceAbout(text, name, max = 100) {
  const parts = sentences(text).map((s) => s.replace(/^(?:\d+[.)]|[-•·])\s*/, "")), key = norm(name);
  const i = key ? parts.findIndex((s) => norm(s).includes(key)) : -1;
  if (i < 0) return null;
  let s = parts[i];
  if (norm(s).length < key.length + 8 && parts[i + 1]) s = `${s.replace(/[:：]\s*$/, "")}: ${parts[i + 1]}`;
  return s.length > max ? s.slice(0, max - 1).trimEnd() + "…" : s;
}

/** 제품 이름 속의 "중성 세제", "울드라이" 같은 말은 답이 한 이야기가 아니므로 이름을 지우고 센다. */
function maskNames(answer) {
  const names = (answer.entities || []).map((e) => e.name || "").filter((n) => n.length >= 3).sort((a, b) => b.length - a.length);
  return (text) => names.reduce((t, n) => t.replaceAll(n, " ○ "), String(text));
}

export function readAnswer(answer) {
  const mask = maskNames(answer), raw = answer.text || "", t = mask(raw);
  const wool = WOOL.test(t) || SILK.test(t);
  return {
    wool,
    neutral: NEUTRAL.test(t),
    enzyme: ENZYME.test(t),
    label: LABEL.test(t),
    softenerAvoid: SOFTENER_AVOID.test(t),
    washing: DETERGENT.test(t),
    quote: sentenceWith(raw, WOOL, 110, mask) || sentenceWith(raw, SILK, 110, mask) || sentenceWith(raw, NEUTRAL, 110, mask),
  };
}

/** 세는 규칙을 바꾸면 이 숫자를 올린다. 저장해 둔 답을 새 규칙으로 다시 받아 센다. */
export const RULES_VERSION = 1;

/**
 * 답 하나를 화면에 필요한 만큼만 줄인다. 답 전문은 남기지 않는다.
 * 남는 것: 답이 부른 이름, 울·중성세제·세탁 이야기를 했는지, 그 말을 한 짧은 문장, 이름을 두고 한 말 한 토막(about).
 */
export function digest(answer, { about = true } = {}) {
  const { text, ...rest } = answer, said = {};
  if (about) for (const e of answer.entities || []) { const t = sentenceAbout(text, e.name); if (t) said[e.name] = t; }
  return { ...rest, ...readAnswer(answer), ...(Object.keys(said).length ? { about: said } : {}) };
}

function norm(s) { return String(s || "").toLowerCase().replace(/[\s·・\-_,.()[\]'"’“”&+/]/g, ""); }

/**
 * 이름을 우리 라벨 목록과 잇는다. 똑같은 이름이 먼저, 그다음은 가장 긴 포함 관계.
 * 이름만으로 캡슐인지 액체인지 알 수 없으면 (예: "커클랜드 울트라 클린") 질문이 물은 형태를 따른다.
 */
export function matchProduct(name, products, { kind = null, form = null } = {}) {
  const n = norm(name);
  if (!n) return null;
  // 이름이 "울"용이라고 하면 울용 제품하고만 잇는다.
  const forWool = /(?<![가-힣])울(?!트라)/.test(name);
  const named = /캡슐|팩세제|디스크|\bdiscs?\b|\bpacs?\b/i.test(name) ? "capsule" : /가루|분말|powder/i.test(name) ? "powder" : /액체|액상|리퀴드|젤|겔|liquid/i.test(name) ? "liquid" : null;
  const wantForm = named || form;
  let best = null;
  for (const p of products) {
    if (kind && p.kind !== kind) continue;
    if (forWool && p.role !== "wool_ok") continue;
    if (named && p.form !== named) continue;
    for (const key of [p.name, ...(p.aliases || [])]) {
      const k = norm(key);
      if (!k) continue;
      const exact = k === n;
      if (!exact && !(k.length >= 5 && n.includes(k))) continue;
      const score = (exact ? 1000 : 0) + k.length * 2 + (wantForm && p.form === wantForm ? 7 : 0) - (wantForm && p.form !== wantForm ? 7 : 0);
      if (!best || score > best.score) best = { p, score };
    }
  }
  return best?.p || null;
}

export function matchBrand(name, brandCare) {
  const raw = String(name || "").toLowerCase().trim(), n = norm(name);
  // "코스메틱"이 COS로, "안다르크"가 안다르로 이어지지 않게 뒤에 빈칸이나 괄호가 올 때만 앞부분 일치를 받는다.
  return brandCare.filter((b) => [b.brand, ...(b.aliases || [])].some((a) => { const k = String(a).toLowerCase().trim(); return k.length >= 2 && (norm(k) === n || raw.startsWith(k + " ") || raw.startsWith(k + "(")); }));
}

/**
 * @param {Record<string, {question: {slug,text}, answers: object[]}>} store  질문별 답
 * @param {{questions: object, products: object[], brandCare: object[]}} refs
 */
export function analyze(store, { questions, products, brandCare }) {
  const allWeeks = [...new Set(Object.values(store).flatMap((q) => q.answers.map((a) => a.week_start)))].filter(Boolean).sort();
  const week = allWeeks.at(-1) || null;
  const recent = new Set(allWeeks.slice(-4)), before = allWeeks.at(-2) || null;

  const readQuestion = (q, group) => {
    const answers = (store[q.slug]?.answers || []).filter((a) => recent.has(a.week_start)).map((a) => (a.text === undefined ? a : digest(a))).map((a) => ({
      ...a, model: a.model_id, name: a.model_name || a.model_id, week: a.week_start, entities: a.entities || [],
    }));
    return { ...q, group, answers, total: answers.length };
  };
  const groups = {};
  for (const g of ["detergent", "softener", "clothes"]) groups[g] = questions[g].map((q) => readQuestion(q, g));

  // 이름별로 몇 개의 답에 나왔는지 센다. 한 답에 두 번 나와도 한 번이다.
  const count = (qs, resolve) => {
    const map = new Map();
    for (const q of qs) for (const a of q.answers) {
      const seen = new Set();
      for (const e of a.entities) {
        const r = resolve(e, q);
        if (!r || seen.has(r.key)) continue;
        seen.add(r.key);
        const row = map.get(r.key) || { ...r, mentions: 0, latest: 0, prev: 0, told: 0, said: null, models: new Set(), now: new Set(), questions: new Set(), entitySlug: e.slug || null };
        row.mentions += 1;
        if (a.week === week) { row.latest += 1; row.now.add(a.model); }
        if (a.week === before) row.prev += 1;
        // 화면에 옮겨 보일 답 한 토막: 가장 최근 주에서, 이름을 두고 가장 길게 말한 답
        const about = a.about?.[e.name], old = row.said;
        if (about && (!old || a.week > old.week || (a.week === old.week && about.length > old.text.length))) row.said = { model: a.name, week: a.week, q: q.slug, text: about, by: a.model, entity: e.name };
        if (a.wool || a.neutral) row.told += 1; // 이 이름을 부르면서 울이나 중성세제 이야기도 한 답
        row.models.add(a.model); row.questions.add(q.slug);
        map.set(r.key, row);
      }
    }
    return [...map.values()].map((r) => ({ ...r, models: [...r.models], now: r.now.size, questions: [...r.questions] })).sort((a, b) => b.mentions - a.mentions || b.latest - a.latest || a.key.localeCompare(b.key));
  };
  const cleaning = /세제|캡슐|디스크|젤|겔|세탁|파워|클린|워시|비트|퍼실|액츠|리큐|테크|커클랜드|persil|kirkland/i;
  const productRow = (e, q) => {
    const p = matchProduct(e.name, products, { kind: "detergent", form: q.form });
    if (p) return { key: p.id, id: p.id, name: p.name, matched: true };
    return cleaning.test(e.name) ? { key: `name:${norm(e.name)}`, id: null, name: e.name, matched: false } : null;
  };
  const detergents = count(groups.detergent, productRow);
  const softeners = count(groups.softener, (e) => { const p = matchProduct(e.name, products, { kind: "softener" }); return p ? { key: p.id, id: p.id, name: p.name, matched: true } : { key: `name:${norm(e.name)}`, id: null, name: e.name, matched: false }; });
  const brands = {};
  for (const q of groups.clothes) brands[q.garment] = count([q], (e) => ({ key: norm(e.name), name: e.name, care: matchBrand(e.name, brandCare).filter((b) => b.garment === q.garment).map((b) => b.id) }));

  const sum = (qs, f) => qs.reduce((n, q) => n + q.answers.filter(f).length, 0);
  const total = (qs) => qs.reduce((n, q) => n + q.total, 0);
  const byId = new Map(products.map((p) => [p.id, p]));
  const found = detergents.filter((r) => r.id).map((r) => ({ ...r, label: byId.get(r.id).label }));
  const read = found.filter((r) => r.label.status !== "not_found");
  // "중성"이라고 적혔는데 단백질 분해 효소 이름이 성분에 있는 것
  const neutralProtease = read.filter((r) => /중성/.test(r.label.ph || "") && r.label.protease);
  const woolBan = (l) => ["wool", "silk", "neutral_only"].some((b) => l.bans.includes(b));

  return {
    week, weeks: [...recent], groups,
    detergents, softeners, brands,
    // 이번 주에 처음 나온 세제 이름 (지난 3주 답에는 없던 것)
    fresh: recent.size > 1 ? detergents.filter((d) => d.latest > 0 && d.latest === d.mentions).map((d) => ({ key: d.key, id: d.id, name: d.name, bans: d.id ? woolBan(byId.get(d.id).label) : null })) : [],
    stats: {
      detergentAnswers: total(groups.detergent),
      weeks: recent.size,
      models: new Set(groups.detergent.flatMap((q) => q.answers.filter((a) => a.week === week).map((a) => a.model))).size,
      detergentWool: sum(groups.detergent, (a) => a.wool),
      detergentCare: sum(groups.detergent, (a) => a.wool || a.neutral),
      detergentNeutral: sum(groups.detergent, (a) => a.neutral),
      detergentLabel: sum(groups.detergent, (a) => a.label),
      clothesAnswers: total(groups.clothes),
      clothesWashing: sum(groups.clothes, (a) => a.washing),
      knitAnswers: total(groups.clothes.filter((q) => q.garment === "knit")),
      knitWashing: sum(groups.clothes.filter((q) => q.garment === "knit"), (a) => a.washing),
      softenerAnswers: total(groups.softener),
      softenerAvoid: sum(groups.softener, (a) => a.softenerAvoid),
      productsNamed: detergents.length,
      labelsRead: read.length,
      labelsBanWool: read.filter((r) => woolBan(r.label)).length,
      labelsNeutralProtease: neutralProtease.length,
      labelsSilent: read.filter((r) => !woolBan(r.label)).length,
    },
  };
}
