// 빨래 나누기 규칙. 화면(브라우저)과 빌드(Node)가 같은 파일을 쓴다. 외부 의존성 없음.
//
// 판단은 두 라벨을 맞대는 일이다.
//   세제 쪽: 세제 뒷면이 금지한 옷감 (label.bans, label.quote)
//   옷 쪽:   옷 라벨과 제조사 안내가 요구하는 세제 (care.detergent, care.softener)
// 둘 중 하나라도 "안 된다"고 하면 뺀다. 확인하지 못한 것은 확인하지 못했다고 말한다.

export const GROUPS = {
  shop:     { order: 7, title: "세탁소로",        run: false },
  wool:     { order: 1, title: "울·실크 손세탁",   run: false },
  down:     { order: 2, title: "솜털 옷 통",       run: true },
  delicate: { order: 3, title: "약한 코스 통",     run: true },
  towel:    { order: 4, title: "수건 통",          run: true },
  white:    { order: 5, title: "흰옷 통",          run: true },
  color:    { order: 6, title: "색깔 옷 통",       run: true },
};

const has = (list, value) => Array.isArray(list) && list.includes(value);
const isProtein = (g) => has(g.traits, "protein");

/** 옷에 고른 브랜드 안내가 있으면 일반 규칙 위에 덮어쓴다. */
export function applyBrand(garment, brand) {
  if (!brand) return garment;
  const care = { ...garment.care };
  for (const key of ["wash", "detergent", "softener", "dryer"]) if (brand[key]) care[key] = brand[key];
  return { ...garment, care, brand };
}

function groupOf(g) {
  if (g.care.wash === "no_water") return "shop";
  if (isProtein(g)) return "wool";
  if (has(g.traits, "down")) return "down";
  if (g.id === "towel") return "towel";
  if (g.care.wash === "hand" || g.care.wash === "delicate" || g.care.detergent === "neutral") return "delicate";
  if (has(g.traits, "white")) return "white";
  return "color";
}

/** 옷 쪽 근거 한 줄. 고른 브랜드 안내가 그 주제를 말하면 그것을, 아니면 일반 근거를 쓴다. 맞는 문장이 없으면 null. */
function garmentSource(g, wanted) {
  if (g.brand && wanted(g.brand)) return { side: "garment", who: `${g.brand.brand} 안내`, text: g.brand.quote, ko: g.brand.quote_ko || null, source: g.brand.source };
  const s = (g.sources || []).find(wanted);
  return s ? { side: "garment", who: s.publisher, text: s.quote, ko: s.quote_ko || null, source: s } : null;
}

const neutralSource = (s) => /중성\s*세제|효소|알칼리|enzyme|(?:gentle|mild|specific|technical)[^.]*detergent/i.test(s.quote || "");
const softenerSource = (s) => /유연제|softener/i.test(s.quote || "");
const forbidsEnzyme = (g) => /효소|enzyme/i.test(g.brand?.quote || "");

/**
 * 세제 하나와 옷 하나를 맞대 본다.
 * status: "stop" 같이 쓰면 안 됨 | "ok" 막는 문구 없음 | "check" 라벨 확인 필요 | "shop" 물세탁 자체가 안 됨
 * side: 누가 막았나 "detergent" | "garment" | "both" | null
 * silent: 옷은 막는데 세제 뒷면에는 그 말이 없는 경우 true
 */
export function matchDetergent(g, d) {
  const quotes = [];
  if (g.care.wash === "no_water") {
    const q = garmentSource(g, (s) => /드라이|dry/i.test(s.quote || ""));
    return { status: "shop", side: "garment", silent: false, reason: "물에 넣지 않는 옷입니다.", quotes: q ? [q] : [] };
  }
  if (!d) return { status: "check", side: null, silent: false, reason: "세제를 아직 고르지 않았습니다.", quotes };

  const bans = d.label?.bans || [];
  const known = d.label?.status === "verified" || d.label?.status === "same_line";
  const needsNeutral = g.care.detergent === "neutral";
  const protein = isProtein(g);

  const fiberBan = protein && (g.id === "silk" ? has(bans, "silk") : has(bans, "wool"));
  const detergentSays =
    fiberBan || (needsNeutral && has(bans, "neutral_only")) || (has(g.traits, "down") && has(bans, "down"));
  if (detergentSays && d.label.quote) quotes.push({ side: "detergent", who: `${d.name} 뒷면`, text: d.label.quote, source: d.label.source });

  const enzymeClash = forbidsEnzyme(g) && d.label?.enzyme === true;
  let garmentSays = false;
  let reason = "";
  if (d.role === "wool_ok" && !enzymeClash) {
    return { status: "ok", side: null, silent: false, reason: "중성이고 울에 쓰라고 만든 세제입니다.", quotes };
  }
  if (protein) {
    garmentSays = true;
    reason = d.label?.protease ? `${d.label.ph === "중성" ? "중성이라고 적혀 있지만 " : ""}울과 실크를 상하게 하는 단백질 분해 효소가 들어 있습니다.`
      : d.label?.ph === "중성" ? "중성이라도 울에 써도 된다는 말이 뒷면에 없습니다."
      : "울과 실크는 울 전용 중성세제가 필요합니다.";
  } else if (enzymeClash) {
    garmentSays = true;
    reason = "옷 안내가 효소 세제를 쓰지 말라고 합니다.";
  } else if (needsNeutral && d.label?.ph !== "중성") {
    garmentSays = true;
    reason = d.label?.ph ? `옷은 중성세제를 쓰라는데 이 세제는 ${d.label.ph}입니다.` : "옷은 중성세제를 쓰라는데 이 세제가 중성이라는 표시를 찾지 못했습니다.";
  }
  if (garmentSays) {
    // 이유에 맞는 근거를 고른다. 효소 때문이면 효소 이야기, 액성 때문이면 알칼리 이야기.
    const wants = protein && !g.brand ? (d.label?.protease ? /protease|효소/i : /알칼리/.test(d.label?.ph || "") ? /알칼리/ : /heavy-duty|울 전용|중성\s*세제/i) : null;
    const q = (wants && garmentSource(g, (s) => wants.test(s.quote || ""))) || garmentSource(g, neutralSource);
    if (q) quotes.push(q);
  }
  if (detergentSays) reason = "세제 뒷면이 이 옷감에 쓰지 말라고 합니다.";

  if (detergentSays || garmentSays) {
    const soft = garmentSays && !detergentSays && !protein && !enzymeClash && !d.label?.ph;
    return {
      status: soft ? "check" : "stop",
      side: detergentSays && garmentSays ? "both" : detergentSays ? "detergent" : "garment",
      silent: garmentSays && !detergentSays && known,
      reason, quotes,
    };
  }
  if (!known) return { status: "check", side: null, silent: false, reason: "이 세제의 뒷면 문구를 아직 확인하지 못했습니다.", quotes };
  return { status: "ok", side: null, silent: false, reason: "세제 뒷면에도 옷 라벨에도 막는 말이 없습니다.", quotes };
}

/** 유연제와 옷. 유연제 뒷면은 대부분 말이 없어 옷 쪽 안내로 판단한다. */
export function matchSoftener(g, softener) {
  if (!softener) return { status: "none", reason: "", quotes: [] };
  const rule = g.care.softener;
  if (rule === "no" || rule === "avoid") {
    const q = garmentSource(g, softenerSource);
    return { status: "stop", reason: rule === "no" ? "유연제를 넣지 않습니다." : "유연제는 피하는 편이 낫습니다.", quotes: q ? [q] : [] };
  }
  return { status: "ok", reason: "유연제를 넣어도 됩니다.", quotes: [] };
}

/** 이보다 가벼운 섬세 의류 통은 "모아 두기"로 넘긴다 (kg, 무게는 추정). */
const SMALL_KG = 0.5;

const COURSES = {
  wool:     { method: "대야에서 손으로, 또는 울 코스", minutes: 20, spin: "비틀지 말고 눌러서 물기 빼기" },
  down:     { method: "울·섬세 코스", minutes: 45, spin: "약하게" },
  delicate: { method: "울·섬세 코스, 세탁망", minutes: 45, spin: "약하게" },
  towel:    { method: "표준 코스", minutes: 70, spin: "강하게" },
  white:    { method: "표준 코스", minutes: 70, spin: "보통" },
  color:    { method: "표준 코스, 뒤집어서", minutes: 60, spin: "보통" },
  shop:     { method: "물에 넣지 않기", minutes: 0, spin: "" },
};

function doseNote(load, d) {
  if (!d || !load.run || load.detergent.use !== "mine") return null;
  const kg = load.weightKg;
  if (d.form === "capsule") {
    const cap = d.dose?.capsule_kg || parseFloat(d.kca?.capsule_kg_text) || null;
    if (!cap) return { text: "캡슐 1개. 몇 kg용인지는 뒷면에서 확인하세요.", over: false };
    const n = Math.max(1, Math.ceil(kg / cap));
    if (kg <= cap / 3) return { text: `캡슐 하나가 ${cap}kg용입니다. 이 통은 약 ${kg}kg이라 세제가 많이 남을 수 있습니다. 빨래를 더 모으거나 액체 세제를 쓰세요.`, over: true };
    return { text: `캡슐 ${n}개 (약 ${kg}kg, 하나에 ${cap}kg용)`, over: false };
  }
  return { text: d.dose?.text ? `뒷면 표준사용량: ${d.dose.text}` : "뒷면 표준사용량대로 넣으세요.", over: false };
}

/**
 * 바구니를 통으로 나눈다.
 * @param {{garments: {garment: object, qty: number, brand?: object}[], detergent?: object, softener?: object, compact?: boolean}} basket
 */
export function sortBasket({ garments, detergent = null, softener = null, compact = false }) {
  const loads = new Map();
  const pulled = [];
  for (const { garment, qty = 1, brand = null } of garments) {
    if (!garment || qty < 1) continue;
    const g = applyBrand(garment, brand);
    let key = groupOf(g);
    if (compact && (key === "white" || key === "towel")) key = "towel";
    const match = matchDetergent(g, detergent);
    const soft = matchSoftener(g, softener);
    if (!loads.has(key)) loads.set(key, { id: key, ...GROUPS[key], ...COURSES[key], items: [] });
    loads.get(key).items.push({ garment: g, qty, match, softener: soft });
    if (match.status === "stop" || match.status === "shop") pulled.push({ garment: g, qty, match, group: key });
  }

  const out = [...loads.values()].sort((a, b) => a.order - b.order).map((load) => {
    const temps = load.items.map((i) => i.garment.care.max_temp).filter((t) => typeof t === "number");
    const grams = load.items.reduce((sum, i) => sum + (i.garment.weight_g || 0) * i.qty, 0);
    load.maxTemp = load.id === "shop" || !temps.length ? null : Math.min(...temps);
    load.weightKg = Math.round(grams / 100) / 10;
    const statuses = load.items.map((i) => i.match.status);
    const use = load.id === "shop" ? "none" : statuses.includes("stop") ? "neutral" : statuses.includes("check") ? "check" : "mine";
    load.detergent = { use, wool: load.id === "wool" };
    load.softenerUse = !softener ? "none" : load.items.some((i) => i.softener.status === "stop") ? "no" : "ok";
    const dryers = load.items.map((i) => i.garment.care.dryer);
    load.dryer = dryers.includes("no") ? "no" : dryers.includes("low") ? "low" : dryers.includes("ok") ? "ok" : null;
    load.dry = load.items[0].garment.care.dry;
    load.dose = doseNote(load, detergent);
    load.coldNote = use === "mine" && load.run && detergent?.kca?.cold8 === 1
      ? "한국소비자원 시험에서 8℃ 찬물에 녹는 속도가 가장 낮은 단계(별 1개)였습니다. 겨울에는 찬물 코스를 피하세요." : null;
    return load;
  });

  // 아주 적은 통은 기계를 돌리는 대신 손으로 빨거나 모아 두게 한다. 다른 통이 하나도 없으면 그냥 돌린다.
  const small = (l) => l.run && l.weightKg < SMALL_KG && (l.id === "delicate" || l.id === "down");
  const others = out.some((l) => l.run && !small(l));
  for (const l of out) l.now = l.run && !(small(l) && others);

  const runs = out.filter((l) => l.now).length;
  return { loads: out, runs, pulled, headline: headline(out, runs, pulled) };
}

const COUNT = ["", "한", "두", "세", "네", "다섯", "여섯"];
const lastHasFinal = (word) => { const c = word.charCodeAt(word.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 !== 0; };
export const topic = (word) => word + (lastHasFinal(word) ? "은" : "는");

export function headline(loads, runs, pulled) {
  if (!loads.length) return "바구니가 비었습니다.";
  const short = (g) => g.name.replace(/^(울|실크|캐시미어) /, "");
  const out0 = pulled.map((p) => p.garment);
  for (const l of loads) if (!l.now) for (const i of l.items) if (!out0.some((g) => g.id === i.garment.id)) out0.push(i.garment);
  const names = [...new Set(out0.map(short))];
  const out = names.length ? (names.length > 2 ? `${names.slice(0, 2).join(", ")} 외 ${names.length - 2}가지는` : `${topic(names.join(", "))}`) : "";
  if (!runs) return pulled.some((p) => p.match.status === "shop") && loads.length === 1 ? "세탁기에 넣지 말고 세탁소로 보내세요." : "세탁기 말고 손으로 빠세요.";
  const turn = `${COUNT[runs] || runs} 번 돌리세요.`;
  return names.length ? `${out} 빼고, ${turn}` : `이대로 ${turn}`;
}

/** 공유 주소: ?b=knit,towel*2,leggings@andar-airwarm&d=persil-disc&s=downy-mystique */
export function encodeBasket({ garments, detergent, softener, compact }) {
  const b = garments.map(({ id, qty = 1, brand }) => id + (qty > 1 ? `*${qty}` : "") + (brand ? `@${brand}` : "")).join(",");
  const p = new URLSearchParams();
  if (b) p.set("b", b);
  if (detergent) p.set("d", detergent);
  if (softener) p.set("s", softener);
  if (compact) p.set("c", "1");
  return p.toString().replace(/%2C/g, ",").replace(/%40/g, "@").replace(/%2A/g, "*");
}

export function decodeBasket(search, valid) {
  const p = new URLSearchParams(search);
  const garments = (p.get("b") || "").split(",").map((part) => {
    const m = /^([a-z]+)(?:\*(\d{1,2}))?(?:@([a-z0-9-]+))?$/.exec(part.trim());
    if (!m || !valid.garments.has(m[1])) return null;
    return { id: m[1], qty: Math.min(9, Math.max(1, Number(m[2] || 1))), brand: valid.brands.has(m[3]) ? m[3] : null };
  }).filter(Boolean);
  const pick = (key, set) => (set.has(p.get(key)) ? p.get(key) : null);
  return { garments, detergent: pick("d", valid.products), softener: pick("s", valid.products), compact: p.get("c") === "1" };
}

/** 꺼낼 시간 알림. 한국 시간 문자열이 아니라 UTC로 적어 어느 기기에서도 맞는다. */
export function pickupIcs({ minutes, title, now = new Date() }) {
  const at = new Date(now.getTime() + minutes * 60000);
  const z = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ul-ppaego//KO", "BEGIN:VEVENT",
    `UID:${at.getTime()}@ul-ppaego`, `DTSTAMP:${z(now)}`, `DTSTART:${z(at)}`, `DTEND:${z(new Date(at.getTime() + 600000))}`,
    `SUMMARY:${title}`, "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:PT0S", `DESCRIPTION:${title}`, "END:VALARM",
    "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
}
