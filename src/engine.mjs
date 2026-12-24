// 빨래 나누기 규칙. 화면(브라우저)과 빌드(Node)가 같은 파일을 쓴다. 외부 의존성 없음.
//
// 판단은 두 라벨을 맞대는 일이다.
//   세제 쪽: 세제 뒷면이 금지한 옷감과 코스 (label.bans, label.quote)
//   옷 쪽:   옷 라벨과 제조사 안내가 요구하는 세제 (care.detergent, brand.no_enzyme, brand.avoid_form)
// 둘 중 하나라도 "안 된다"고 하면 뺀다. 확인하지 못한 것은 확인하지 못했다고 말한다.

const has = (list, value) => Array.isArray(list) && list.includes(value);
const isProtein = (g) => has(g.traits, "protein");
const isDown = (g) => has(g.traits, "down");

/** 옷에 고른 브랜드 안내가 있으면 일반 규칙 위에 덮어쓴다. 다른 옷의 안내는 무시한다. */
export function applyBrand(garment, brand) {
  if (!brand || brand.garment !== garment.id) return garment;
  const care = { ...garment.care };
  for (const key of ["wash", "detergent", "softener", "dryer", "dry"]) if (brand[key]) care[key] = brand[key];
  if (brand.detergent) care.detergent_level = "must";
  return { ...garment, care, brand };
}

function groupOf(g) {
  if (g.care.wash === "no_water") return "shop";
  if (isProtein(g)) return "wool";
  if (isDown(g)) return "down";
  if (g.id === "underwear") return "under";
  if (g.id === "towel") return "towel";
  if (g.care.wash === "hand" || g.care.wash === "delicate" || g.care.detergent === "neutral" || has(g.traits, "waterproof")) return "delicate";
  if (has(g.traits, "white")) return "white";
  return has(g.traits, "dye") ? "dye" : "cotton";
}
const gentle = (g) => ["wool", "down", "delicate", "under"].includes(groupOf(g));

/** 옷 쪽 근거 한 줄. 고른 브랜드 안내가 그 주제를 말하면 그것을, 아니면 일반 근거를 쓴다. 맞는 문장이 없으면 null. */
function garmentSource(g, wanted) {
  const b = g.brand;
  if (b) for (const [text, ko] of [[b.quote, b.quote_ko], [b.quote2, null]]) if (text && wanted.test(text)) return { side: "garment", who: `${b.brand} 안내`, text, ko: ko || null, source: b.source };
  const s = (g.sources || []).find((x) => wanted.test(x.quote || ""));
  return s ? { side: "garment", who: b ? `일반 안내, ${s.publisher}` : s.publisher, text: s.quote, ko: s.quote_ko || null, source: s } : null;
}
const ABOUT = {
  neutral: /중성\s*세제|(?:gentle|mild|wool-safe)[^.]*detergent/i,
  enzyme: /효소|protease|enzyme/i,
  alkali: /알칼리/,
  strong: /heavy-duty|울 전용/i,
  down: /down specific detergent|다운 전용/i,
  liquid: /liquid detergent/i, powder: /powder detergent/i,
  shop: /드라이클리닝|dry.?clean/i,
  softener: /유연제|softener/i,
};
/** 고른 브랜드가 직접 한 말이 있으면 그 말이 먼저다. */
const firstOf = (g, ...topics) => { const all = topics.map((t) => garmentSource(g, ABOUT[t])).filter(Boolean); return all.find((q) => q.who.endsWith(" 안내")) || all[0] || null; };

/**
 * 세제 하나와 옷 하나를 맞대 본다.
 * status: "stop" 같이 쓰면 안 됨 | "check" 라벨 확인 필요 | "ok" 막는 문구 없음 | "shop" 물세탁 자체가 안 됨
 * side: 누가 막았나 "detergent" | "garment" | "both" | null
 * silent: 옷은 막는데 읽어 본 세제 뒷면에는 그 말이 없는 경우 true
 */
export function matchDetergent(g, d) {
  const label = d?.label || {};
  const bans = label.bans || [];
  const known = label.status === "verified" || label.status === "same_line";
  const protein = isProtein(g);
  const needsNeutral = g.care.detergent === "neutral";
  const must = g.care.detergent_level !== "prefer";

  const namesFiber = protein && has(bans, g.id === "silk" ? "silk" : "wool");
  const namesNeutralOnly = needsNeutral && must && has(bans, "neutral_only");
  const namesCourse = gentle(g) && has(bans, "delicate_course");
  const detergentSays = namesFiber || namesNeutralOnly || namesCourse || (isDown(g) && has(bans, "down"));
  const quotes = [];
  if (detergentSays && label.quote) quotes.push({ side: "detergent", who: `${d.name} 뒷면`, text: label.quote, source: label.source });

  const done = (status, side, reason, extra = null) => {
    if (extra) quotes.push(extra);
    return { status, side, silent: side === "garment" && known, reason, quotes };
  };
  if (g.care.wash === "no_water") return done("shop", detergentSays ? "both" : "garment", "물에 넣지 않는 옷입니다.", firstOf(g, "shop"));
  if (!d) return done("check", null, "세제를 아직 고르지 않았습니다.");

  // 옷 쪽: 브랜드가 막은 형태와 효소, 단백질 섬유, 중성세제 요구
  const formClash = has(g.brand?.avoid_form, d.form);
  const enzymeClash = g.brand?.no_enzyme === true && (label.enzyme === true || label.protease === true);
  let side = null, status = null, reason = "", why = null;
  if (formClash) {
    [status, reason, why] = ["stop", `${g.brand.brand} 안내가 ${{ powder: "가루", liquid: "액체" }[d.form]} 세제를 쓰지 말라고 합니다.`, firstOf(g, d.form)];
  } else if (enzymeClash) {
    [status, reason, why] = ["stop", `${g.brand.brand} 안내가 강력효소 세제를 쓰지 말라고 합니다.`, firstOf(g, "enzyme")];
  } else if (protein && !(d.role === "wool_ok" && known) && !has(label.allows, g.id === "silk" ? "silk" : "wool")) {
    if (label.protease) [status, reason, why] = ["stop", `${/중성/.test(label.ph || "") ? "중성이라고 적혀 있지만 " : ""}단백질 분해 효소가 들어 있습니다. 울과 실크는 단백질 섬유입니다.`, firstOf(g, "enzyme", "strong")];
    else if (/알칼리/.test(label.ph || "")) [status, reason, why] = ["stop", "약알칼리성 세제입니다. 울과 실크에는 중성세제를 씁니다.", firstOf(g, "alkali", "neutral")];
    else if (label.ph === "중성" && known) [status, reason, why] = ["check", "중성이지만 울이나 실크에 써도 된다는 말은 뒷면에 없습니다.", firstOf(g, "neutral", "strong")];
    else [status, reason, why] = ["stop", known ? "울과 실크에는 중성세제를 쓰는데, 뒷면에서 중성이라는 표시를 찾지 못했습니다." : "뒷면을 확인하지 못했습니다. 울과 실크는 울 전용 중성세제로 빱니다.", firstOf(g, "neutral", "strong")];
  } else if (isDown(g) && label.protease) {
    [status, reason, why] = ["stop", "단백질 분해 효소가 들어 있습니다. 솜털도 단백질입니다.", firstOf(g, "down", "neutral")];
  } else if (needsNeutral && !protein && label.ph !== "중성" && d.role !== "wool_ok") {
    const ph = label.ph ? `이 세제는 ${label.ph}입니다` : "이 세제가 중성이라는 표시를 찾지 못했습니다";
    [status, reason, why] = [must && label.ph ? "stop" : "check", `${must ? "중성세제를 쓰는 옷인데" : "중성세제가 권장되는 옷인데"} ${ph}.`, firstOf(g, "neutral", "down")];
  }
  if (status) side = "garment";
  if (detergentSays) {
    const says = namesFiber ? `세제 뒷면이 ${g.id === "silk" ? "실크" : "울"}에 쓰지 말라고 합니다.` : namesCourse ? "세제 뒷면이 울·섬세 코스에는 쓰지 말라고 합니다." : "세제 뒷면이 중성세제 전용 옷에는 쓰지 말라고 합니다.";
    return done("stop", side ? "both" : "detergent", says, why);
  }
  if (status) return done(status, side, reason, why);
  if (!known) return done("check", null, "이 세제의 뒷면 문구를 아직 확인하지 못했습니다.");
  if (d.role === "wool_ok" && (protein || needsNeutral)) return done("ok", null, protein ? "중성이고 울에 쓰라고 만든 세제입니다." : "중성세제라 이 옷에 써도 됩니다.");
  if (d.role === "wool_ok") return done("ok", null, "막는 말이 없습니다. 이 옷에는 일반 세제를 써도 됩니다.");
  if (protein) return done("ok", null, "물세탁이 되는 울과 실크에 쓰라고 뒷면에 적혀 있습니다.");
  return done("ok", null, "세제 뒷면에도 옷 라벨에도 막는 말이 없습니다.");
}

/** 유연제와 옷. 유연제 뒷면은 대부분 말이 없어 옷 쪽 안내로 판단한다. */
export function matchSoftener(g, softener) {
  if (!softener) return { status: "none", reason: "", quotes: [] };
  const rule = g.care.softener;
  if (rule === "no" || rule === "avoid") {
    const q = firstOf(g, "softener");
    return { status: "stop", reason: rule === "no" ? "유연제를 넣지 않습니다." : "유연제는 피하는 편이 낫습니다.", quotes: q ? [q] : [] };
  }
  return { status: "ok", reason: "유연제를 넣어도 됩니다.", quotes: [] };
}

const HAND = { method: "대야에서 손으로, 또는 울 코스", minutes: 20, spin: "비틀지 말고 눌러서 물기 빼기" };
const SOFT = { method: "울·섬세 코스, 세탁망", minutes: 45, spin: "약하게" };
const NORMAL = { method: "표준 코스", minutes: 60, spin: "보통" };
const LOADS = {
  wool: { order: 3, title: "울·실크 손세탁", ...HAND },
  down: { order: 4, title: "솜털 옷 통", ...SOFT, method: "울·섬세 코스" },
  delicate: { order: 5, title: "약한 코스 통", ...SOFT },
  under: { order: 6, title: "속옷 통", ...SOFT },
  light: { order: 1, title: "", ...NORMAL },
  dark: { order: 2, title: "색깔 옷 통", ...NORMAL, method: "표준 코스, 뒤집어서" },
  shop: { order: 7, title: "세탁소로", method: "물에 넣지 않기", minutes: 0, spin: "" },
};
/** 이보다 가벼운 섬세 의류 통은 "모아 두기"로 넘긴다. 이보다 무거우면 나눠 돌리라고 말한다 (kg, 무게는 추정). */
const SMALL_KG = 0.5, HEAVY_KG = 7;

/** 표준 코스로 도는 빨래를 통으로 모은다. 흰옷과 청바지는 섞지 않는다. */
function plainLoad(kind, kinds, compact) {
  if (kind === "white") return "light";
  if (kind === "towel") return kinds.has("white") || !(compact && kinds.has("dye")) ? "light" : "dark";
  if (kind === "cotton") return kinds.has("white") || (compact && kinds.has("dye")) ? "dark" : "light";
  return "dark";
}
function lightTitle(items) {
  const ids = new Set(items.map((i) => groupOf(i.garment)));
  const w = ids.has("white"), t = ids.has("towel");
  return w && t ? "흰옷과 수건 통" : w ? "흰옷 통" : t && ids.size > 1 ? "면 빨래 통" : t ? "수건 통" : "면 옷 통";
}

function doseNote(load, d) {
  if (!d || load.slot !== "run" || load.detergent.use !== "mine") return null;
  const kg = load.weightKg;
  if (d.form === "capsule") {
    const cap = d.dose?.capsule_kg || parseFloat(d.kca?.capsule_kg_text) || null;
    if (!cap) return { text: "캡슐 1개. 몇 kg용인지는 뒷면에서 확인하세요.", over: false };
    if (kg <= cap / 3) return { text: `캡슐 하나가 ${cap}kg용이라 약 ${kg}kg인 이 통에는 많습니다. 빨래를 더 모으거나 액체 세제를 쓰세요.`, over: true };
    return { text: `캡슐 ${Math.max(1, Math.ceil(kg / cap))}개 (약 ${kg}kg, 하나에 ${cap}kg용)`, over: false };
  }
  return { text: d.dose?.text ? `뒷면 표준사용량: ${d.dose.text}` : "뒷면 표준사용량대로 넣으세요.", over: false };
}

/** 옷마다 말리는 법이 다르면 이름을 붙여 따로 적는다. */
function dryText(items) {
  const texts = [...new Set(items.map((i) => i.garment.care.dry))];
  if (texts.length === 1) return texts[0];
  return items.map((i) => `${shortName(i.garment)}: ${i.garment.care.dry}`).join(" ");
}

/**
 * 바구니를 통으로 나눈다.
 * slot: "run" 우리 집 세제로 돌리는 통 | "apart" 중성세제로 따로 | "hand" 손세탁 | "keep" 모아 두기 | "shop" 세탁소
 * @param {{garments: {garment: object, qty: number, brand?: object}[], detergent?: object, softener?: object, compact?: boolean}} basket
 */
export function sortBasket({ garments, detergent = null, softener = null, compact = false }) {
  const items = garments.filter(({ garment, qty = 1 }) => garment && qty >= 1).map(({ garment, qty = 1, brand = null }) => {
    const g = applyBrand(garment, brand);
    return { garment: g, qty, kind: groupOf(g), match: matchDetergent(g, detergent), softener: matchSoftener(g, softener) };
  });
  const kinds = new Set(items.map((i) => i.kind));
  const map = new Map();
  for (const item of items) {
    const key = LOADS[item.kind] ? item.kind : plainLoad(item.kind, kinds, compact);
    if (!map.has(key)) map.set(key, { id: key, ...LOADS[key], items: [] });
    map.get(key).items.push(item);
  }
  const loads = [...map.values()].sort((a, b) => a.order - b.order);
  for (const load of loads) {
    const temps = load.items.map((i) => i.garment.care.max_temp).filter((t) => typeof t === "number");
    load.maxTemp = load.id === "shop" || !temps.length ? null : Math.min(...temps);
    load.weightKg = Math.round(load.items.reduce((sum, i) => sum + (i.garment.weight_g || 0) * i.qty, 0) / 100) / 10;
    if (load.id === "light") load.title = lightTitle(load.items);
    // 브랜드가 세탁기 약한 코스를 허락한 옷만 있으면 손세탁이라고 하지 않는다.
    if (load.id === "wool" && load.items.every((i) => i.garment.care.wash !== "hand")) Object.assign(load, { ...SOFT, title: "울·실크 약한 코스", machine: true });
    const st = load.items.map((i) => i.match.status);
    load.detergent = { use: load.id === "shop" ? "none" : st.includes("stop") ? "neutral" : st.includes("check") ? "check" : "mine", wool: load.id === "wool" };
  }
  const machine = (l) => l.id !== "shop" && (l.id !== "wool" || l.machine);
  const small = (l) => l.weightKg < SMALL_KG && ["wool", "delicate", "down", "under"].includes(l.id);
  const main = loads.some((l) => machine(l) && !small(l));
  for (const load of loads) {
    load.slot = load.id === "shop" ? "shop" : load.id === "wool" && !load.machine ? "hand" : load.id !== "wool" && small(load) && main ? "keep" : load.detergent.use === "neutral" ? "apart" : "run";
    load.now = load.slot === "run" || load.slot === "apart";
    load.softenerUse = !softener ? "none" : load.items.some((i) => i.softener.status === "stop") ? "no" : "ok";
    const dryers = load.items.map((i) => i.garment.care.dryer);
    load.dryer = new Set(dryers).size > 1 && load.items.some((i) => i.garment.care.dry !== load.items[0].garment.care.dry) ? (dryers.includes("no") ? "mixed" : "low") : dryers[0] || null;
    load.dry = dryText(load.items);
    load.cautions = [...new Set(load.items.map((i) => (i.garment.brand ? null : i.garment.caution)).filter(Boolean))];
    load.dose = doseNote(load, detergent);
    load.heavy = machine(load) && load.weightKg > HEAVY_KG ? `약 ${load.weightKg}kg입니다. 세탁기 용량을 넘으면 나눠 돌리세요.` : null;
    load.coldNote = load.slot === "run" && load.detergent.use === "mine" && detergent?.kca?.cold8 === 1
      ? "한국소비자원 시험에서 8℃ 찬물에 녹는 속도가 '보통'(별 1개)이었습니다. 겨울에는 찬물 코스를 피하세요." : null;
  }
  const runs = loads.filter((l) => l.slot === "run").length;
  const pulled = loads.filter((l) => l.slot !== "run").flatMap((l) => l.items.map((i) => ({ ...i, group: l.id, slot: l.slot })));
  return { loads, runs, pulled, headline: headline(loads) };
}

export const shortName = (g) => g.name.replace(/^(울|실크|캐시미어) /, "");
const COUNT = ["", "한", "두", "세", "네", "다섯", "여섯"];
const hasFinal = (word) => { const c = word.charCodeAt(word.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 !== 0; };
export const topic = (word) => word + (hasFinal(word) ? "은" : "는");
function nameList(items) {
  const names = [...new Set(items.map((i) => shortName(i.garment)))];
  return names.length > 2 ? `${names.slice(0, 2).join(", ")} 외 ${names.length - 2}가지는` : topic(names.join(", "));
}

/** 화면에서 가장 크게 읽히는 한 줄. "돌리세요"는 우리 집 세제로 도는 통만 센다. */
export function headline(loads) {
  if (!loads.length) return "바구니가 비었습니다.";
  const by = (...slots) => loads.filter((l) => slots.includes(l.slot));
  const items = (ls) => ls.flatMap((l) => l.items);
  const run = by("run"), out = by("apart", "hand", "keep", "shop");
  if (run.length) {
    const n = COUNT[run.length] || run.length;
    // 막힌 옷은 "빼고", 막힌 것은 아니지만 따로 가는 옷은 어떻게 할지를 말한다.
    const held = (i) => i.match.status !== "ok";
    const say = (list, verb) => (list.length ? `${nameList(list)} ${verb}, ` : "");
    const ways = say(items(out).filter(held), "빼고") + say(items(by("hand")).filter((i) => !held(i)), "손으로") + say(items(by("apart")).filter((i) => !held(i)), "따로") + say(items(by("keep")).filter((i) => !held(i)), "모아 두고");
    if (ways) return `${ways}${run.every((l) => l.detergent.use === "mine") ? "이 세제로 " : ""}${n} 번 돌리세요.`;
    return run.some((l) => l.detergent.use === "check") ? `뒷면을 확인하고 ${n} 번 돌리세요.` : run.length > 1 ? `빼야 할 옷은 없습니다. ${n} 번에 나눠 돌리세요.` : "빼야 할 옷은 없습니다. 한 번에 돌리세요.";
  }
  if (by("apart").length) return `${nameList(items(by("apart")))} 중성세제로 따로 빠세요.`;
  const hand = by("hand");
  if (hand.length) return `${nameList(items(hand))} ${hand[0].detergent.use === "mine" ? "이 세제로 손세탁하세요." : "울 전용 중성세제로 손세탁하세요."}`;
  return "세탁기에 넣지 말고 세탁소에 맡기세요.";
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

/** 주소는 누구나 고칠 수 있으므로 아는 값만 받는다. brands는 안내 id → 옷 id. */
export function decodeBasket(search, valid) {
  const p = new URLSearchParams(search);
  const seen = new Set(), garments = [];
  for (const part of (p.get("b") || "").slice(0, 2000).split(",")) {
    const m = /^([a-z]+)(?:\*(\d{1,2}))?(?:@([a-z0-9-]+))?$/.exec(part.trim());
    if (!m || !valid.garments.has(m[1]) || seen.has(m[1])) continue;
    seen.add(m[1]);
    garments.push({ id: m[1], qty: Math.min(9, Math.max(1, Number(m[2] || 1))), brand: valid.brands.get(m[3]) === m[1] ? m[3] : null });
  }
  const pick = (key, set) => (set.has(p.get(key)) ? p.get(key) : null);
  return { garments, detergent: pick("d", valid.detergents), softener: pick("s", valid.softeners), compact: p.get("c") === "1" };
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
