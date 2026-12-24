// 세제 하나와 옷 하나를 맞대 보는 규칙. 화면(브라우저)과 빌드(Node)가 같은 파일을 쓴다. 외부 의존성 없음.
//
//   세제 쪽: 세제 뒷면이 금지한 옷감과 코스 (label.bans, label.quote)
//   옷 쪽:   옷 만드는 곳과 가전 회사 안내가 요구하는 세제 (care.detergent)
// 둘 중 하나라도 "안 된다"고 하면 뺀다. 확인하지 못한 것은 확인하지 못했다고 말한다.

const has = (list, value) => Array.isArray(list) && list.includes(value);
export const isKnown = (d) => d?.label?.status === "verified" || d?.label?.status === "same_line";
export const isProtein = (g) => has(g.traits, "protein");
const isDown = (g) => has(g.traits, "down");
const isGentle = (g) => isProtein(g) || isDown(g) || g.care.wash !== "normal" || g.care.detergent === "neutral" || has(g.traits, "waterproof");

const ABOUT = {
  neutral: /중성\s*세제|(?:gentle|mild|wool-safe)[^.]*detergent/i,
  enzyme: /효소|protease|enzyme/i,
  alkali: /알칼리/,
  strong: /heavy-duty|울 전용/i,
  down: /down specific detergent|다운 전용/i,
  shop: /드라이클리닝|dry.?clean/i,
  softener: /유연제|softener/i,
};
/** 옷 쪽 근거 한 줄. 앞에 적은 주제부터 찾는다. 맞는 문장이 없으면 null. */
function firstOf(g, ...topics) {
  for (const t of topics) { const s = (g.sources || []).find((x) => ABOUT[t].test(x.quote || "")); if (s) return { side: "garment", who: s.publisher, text: s.quote, ko: s.quote_ko || null, source: s }; }
  return null;
}

/**
 * status: "stop" 같이 쓰면 안 됨 | "check" 세제 통을 봐야 함 | "ok" 막는 말 없음 | "shop" 물에 넣으면 안 됨
 * side: 누가 막았나 "detergent" | "garment" | "both" | null
 */
export function matchDetergent(g, d) {
  const label = d?.label || {}, bans = label.bans || [], known = isKnown(d);
  const protein = isProtein(g), silk = g.id === "silk";
  const fiber = silk ? "실크" : "울", eun = silk ? "실크는" : "울은";
  const needsNeutral = g.care.detergent === "neutral", must = g.care.detergent_level !== "prefer";

  const namesFiber = protein && has(bans, silk ? "silk" : "wool");
  const namesNeutralOnly = needsNeutral && must && has(bans, "neutral_only");
  const namesCourse = isGentle(g) && has(bans, "delicate_course");
  const detergentSays = namesFiber || namesNeutralOnly || namesCourse || (isDown(g) && has(bans, "down"));
  const quotes = [];
  if (detergentSays && label.quote) quotes.push({ side: "detergent", who: `${d.name} 뒷면`, text: label.quote, source: label.source });
  const done = (status, side, reason, extra = null) => { if (extra) quotes.push(extra); return { status, side, reason, quotes }; };

  if (g.care.wash === "no_water") return done("shop", detergentSays ? "both" : "garment", "물에 넣으면 줄어들 수 있어요. 세탁소에 맡기세요.", firstOf(g, "shop"));
  if (!d) return done("check", null, "세제를 아직 안 골랐어요.");

  const unread = d.own ? "뒷면을 봐도 모르겠으면 빼는 게 안전해요." : "이 세제 뒷면은 아직 못 읽었어요.";
  if (d.role === "wool_ok" && !known) return done("check", null, "이름은 울 세제인데, 뒷면은 아직 못 읽었어요.");
  let status = null, reason = "", why = null;
  if (protein && !(d.role === "wool_ok" && known) && !has(label.allows, silk ? "silk" : "wool")) {
    if (label.protease) [status, reason, why] = ["stop", `이 세제엔 단백질을 분해하는 효소가 들어 있어요. ${fiber}도 단백질이라 상할 수 있어요.`, firstOf(g, "enzyme", "strong")];
    else if (/알칼리/.test(label.ph || "")) [status, reason, why] = ["stop", `이 세제는 ${label.ph}이에요. ${eun} 중성세제로 빨아야 해요.`, firstOf(g, "alkali", "neutral")];
    else if (label.ph === "중성" && known) [status, reason, why] = ["check", `중성세제이긴 한데, ${fiber}에 써도 된다는 말은 없어요.`, firstOf(g, "neutral", "strong")];
    else [status, reason, why] = ["stop", known ? `${eun} 중성세제로 빨아야 하는데, 이 세제엔 중성이라는 말이 없어요.` : `${unread} ${eun} 중성세제로 빨아야 해요.`, firstOf(g, "neutral", "strong")];
  } else if (isDown(g) && label.protease) {
    [status, reason, why] = ["stop", "이 세제엔 단백질을 분해하는 효소가 들어 있어요. 솜털도 단백질이에요.", firstOf(g, "down", "neutral")];
  } else if (needsNeutral && !protein && label.ph !== "중성" && d.role !== "wool_ok") {
    [status, reason, why] = [must && label.ph ? "stop" : "check", !must ? "중성세제로 빨면 더 좋아요." : !known ? `${unread} 중성세제로 빨아야 하는 옷이에요.` : label.ph ? `중성세제로 빨아야 하는데, 이 세제는 ${label.ph}이에요.` : "중성세제로 빨아야 하는데, 이 세제엔 중성이라는 말이 없어요.", firstOf(g, "neutral", "down")];
  }
  if (detergentSays) {
    const says = namesFiber ? `뒷면에 ${fiber}에는 쓰지 말라고 적혀 있어요.` : namesCourse ? "뒷면에 울 코스로는 돌리지 말라고 적혀 있어요." : "뒷면에 중성세제로 빠는 옷에는 쓰지 말라고 적혀 있어요.";
    return done("stop", status ? "both" : "detergent", says, why);
  }
  if (status) return done(status, "garment", reason, why);
  if (!known) return done("check", null, unread);
  if (d.role === "wool_ok" && protein) return done("ok", null, "울에 쓰라고 만든 중성세제예요.");
  if (protein) return done("ok", null, `뒷면에 물세탁하는 ${fiber}에는 써도 된다고 적혀 있어요.`);
  if (needsNeutral) return done("ok", null, "중성세제라 괜찮아요.");
  return done("ok", null, "세제에도 옷에도 안 된다는 말이 없어요.");
}

/** 주소: ?b=knit,towel&d=persil-disc */
export const encodeBasket = ({ garments, detergent }) => [garments.length && `b=${garments.join(",")}`, detergent && `d=${detergent}`].filter(Boolean).join("&");

/** 주소는 누구나 고칠 수 있으니 아는 값만 받는다. */
export function decodeBasket(search, valid) {
  const p = new URLSearchParams(search), d = p.get("d");
  return { garments: [...new Set((p.get("b") || "").slice(0, 500).split(","))].filter((id) => valid.garments.has(id)), detergent: valid.detergents.has(d) ? d : null };
}
