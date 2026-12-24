// AI 답 원문에서 세는 규칙. 순수 함수만 둔다.
// 입력은 GenRank.com API v2 /questions/{slug}/results 의 responses[] 를 줄인 모양이다:
//   { model_id, measured_at, week_start, text, entities: [{ id, slug, name, rank }] }

// "울"은 겨울, 서울, 거울, 울트라, 울산에도 들어 있어서 앞뒤 글자를 본다.
const WOOL = /(?<![가-힣])울(?=\s*(?:[·,\/&)\]]|이나|이랑|과|은|는|에|을|의|도|및|또는|소재|니트|의류|전용|코스|섬유|혼방|스웨터|실크|제품|샴푸|드라이|100|$|\s))|양모|모직|캐시미어|램스울|메리노|\bwool\b/i;
const SILK = /실크|견직물|(?<![가-힣])견(?=\s*[,·\/)(])|\bsilk\b/i;
const NEUTRAL = /중성\s*세제|울\s*전용\s*세제|울\s*샴푸|울샴푸/;
const LABEL = /세탁\s*(?:라벨|표시|택)|취급\s*표시|케어\s*라벨|라벨(?:을|의)?\s*(?:확인|표시)/;
const ENZYME = /효소|프로테아제|\benzyme/i;
const SOFTENER_AVOID = /(?:수건|타월|기능성|운동복|등산복|패딩|다운)[^.!?\n]{0,40}(?:피하|쓰지|사용하지|넣지|금지|좋지 않|떨어)/;
const DETERGENT = /세제|세탁법|세탁 방법|손세탁|드라이클리닝|세탁망|세탁기/;

export const RULES = { WOOL, SILK, NEUTRAL, LABEL, ENZYME, SOFTENER_AVOID, DETERGENT };

/** 규칙에 걸린 첫 문장을 짧게 잘라 돌려준다. */
export function sentenceWith(text, rule, max = 110) {
  const parts = String(text).split(/(?<=[.!?。])\s+|\n+/).map((s) => s.replace(/[*#`>|]/g, "").replace(/\s+/g, " ").trim()).filter(Boolean);
  const hit = parts.find((s) => rule.test(s));
  if (!hit) return null;
  return hit.length > max ? hit.slice(0, max - 1).trimEnd() + "…" : hit;
}

export function readAnswer(answer) {
  const t = answer.text || "";
  const wool = WOOL.test(t) || SILK.test(t);
  return {
    wool,
    neutral: NEUTRAL.test(t),
    enzyme: ENZYME.test(t),
    label: LABEL.test(t),
    softenerAvoid: SOFTENER_AVOID.test(t),
    washing: DETERGENT.test(t),
    quote: sentenceWith(t, WOOL) || sentenceWith(t, SILK) || sentenceWith(t, NEUTRAL),
  };
}

const norm = (s) => String(s || "").toLowerCase().replace(/[\s·・\-_,.()[\]'"’“”&+/]/g, "");

/**
 * 이름을 우리 라벨 목록과 잇는다. 똑같은 이름이 먼저, 그다음은 가장 긴 포함 관계.
 * 이름만으로 캡슐인지 액체인지 알 수 없으면 (예: "커클랜드 울트라 클린") 질문이 물은 형태를 따른다.
 */
export function matchProduct(name, products, { kind = null, form = null } = {}) {
  const n = norm(name);
  if (!n) return null;
  const wantForm = /캡슐|팩세제|디스크|\bdiscs?\b|\bpacs?\b/i.test(name) ? "capsule" : /가루|분말|powder/i.test(name) ? "powder" : /액체|액상|리퀴드|젤|겔|liquid/i.test(name) ? "liquid" : form;
  let best = null;
  for (const p of products) {
    if (kind && p.kind !== kind) continue;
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
  const n = norm(name);
  return brandCare.filter((b) => [b.brand, ...(b.aliases || [])].some((a) => { const k = norm(a); return k.length >= 2 && (n === k || n.startsWith(k)); }));
}

/**
 * @param {Record<string, {question: {slug,text}, answers: object[]}>} store  질문별 답
 * @param {{questions: object, products: object[], brandCare: object[]}} refs
 */
export function analyze(store, { questions, products, brandCare }) {
  const allWeeks = [...new Set(Object.values(store).flatMap((q) => q.answers.map((a) => a.week_start)))].filter(Boolean).sort();
  const week = allWeeks.at(-1) || null;
  const recent = new Set(allWeeks.slice(-4));

  const readQuestion = (q, group) => {
    const answers = (store[q.slug]?.answers || []).filter((a) => recent.has(a.week_start)).map((a) => ({
      model: a.model_id, name: a.model_name || a.model_id, week: a.week_start, entities: a.entities || [], ...readAnswer(a),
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
        const row = map.get(r.key) || { ...r, mentions: 0, latest: 0, models: new Set(), questions: new Set(), entitySlug: e.slug || null };
        row.mentions += 1;
        if (a.week === week) row.latest += 1;
        row.models.add(a.model); row.questions.add(q.slug);
        map.set(r.key, row);
      }
    }
    return [...map.values()].map((r) => ({ ...r, models: [...r.models], questions: [...r.questions] })).sort((a, b) => b.mentions - a.mentions || b.latest - a.latest || a.key.localeCompare(b.key));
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
  const woolBan = (l) => l.bans.includes("wool") || l.bans.includes("silk") || l.bans.includes("neutral_only");

  return {
    week, weeks: [...recent], groups,
    detergents, softeners, brands,
    stats: {
      detergentAnswers: total(groups.detergent),
      detergentWool: sum(groups.detergent, (a) => a.wool),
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
