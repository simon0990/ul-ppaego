// 바구니를 보고 한마디로 답한다. "울 니트만 빼고 돌리세요."
// items: [{ garment, match }]. match 는 engine.mjs 의 matchDetergent 결과다.

const hasFinal = (w) => (w.charCodeAt(w.length - 1) - 0xac00) % 28 > 0;
export const josa = (w, a, b) => w + (hasFinal(w) ? a : b);
export const eun = (w) => josa(w, "은", "는");
const COUNT = ["", "한", "두", "세", "네", "다섯", "여섯", "일곱", "여덟", "아홉", "열"];

// 빼는 까닭이 여럿이면 앞에 적은 것부터 말한다.
const ORDER = ["shop", "stop", "check", "hand", "alone"];
/** 이 옷을 왜 빼는지. 안 빼도 되면 null. */
function pull({ garment: g, match: m }, others) {
  const strict = g.care.detergent === "neutral" && g.care.detergent_level !== "prefer";
  if (m.status === "shop" || m.status === "stop") return m.status;
  if (m.status === "check" && strict) return "check";
  if (g.care.wash === "hand" && strict) return "hand";
  return g.alone && others ? "alone" : null;
}
/** 까닭 한마디 */
const say = ({ garment: g, match: m, kind }, det) => ({
  shop: `${eun(g.say)} ${m.reason}`,
  stop: m.side === "garment" ? m.reason : `${det.short} ${m.reason}`,
  check: m.reason,
  hand: `세제는 괜찮아요. 그래도 ${eun(g.say)} 손으로 빨아야 해요.`,
  alone: `${eun(g.say)} ${g.alone}`,
})[kind];

/** title: 두 줄로 끊어 쓰는 큰 글씨. why: 까닭 한마디. out: 빼는 옷. mood: 고무장갑 손 모양. */
export function answer(items, det) {
  const plain = (mood, title, why = "") => ({ mood, title, why, out: [], button: null });
  if (!items.length) return plain("point", ["빨 옷을", "눌러 보세요"]);
  const marked = items.map((i) => ({ ...i, kind: pull(i, items.length > 1) }));
  const out = marked.filter((i) => i.kind).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind)), rest = marked.filter((i) => !i.kind);

  if (!out.length) {
    if (rest.some((i) => i.match.status === "check" && !i.match.side)) return plain("ok", ["돌려도", "될 것 같아요"], det.own ? "보통 옷은 괜찮아요. 울이나 실크가 섞였는지만 봐 주세요." : "그런데 이 세제 뒷면은 아직 못 읽었어요. 통에서 ‘사용할 수 없는 것’만 한번 봐 주세요.");
    const temp = Math.min(...rest.map((i) => i.garment.care.max_temp)), soft = rest.some((i) => i.garment.care.wash !== "normal");
    return plain("ok", [rest.length > 1 ? "다 같이" : "네,", "돌려도 돼요"], `${temp}도 이하, ${soft ? "약한" : "평소"} 코스로 돌리면 돼요.`);
  }
  for (const i of out) i.why = say(i, det);
  const [first] = out, name = first.garment.say, n = out.length;
  const button = n > 1 ? "뺀 옷 빠는 법" : first.kind === "shop" ? `${eun(name)} 어떻게 해요?` : `${name} 빠는 법`;
  if (rest.length) {
    const title = n > 2 ? [`표시한 ${COUNT[n]} 벌만`, "빼고 돌리세요"] : n > 1 ? [`${josa(name, "이랑", "랑")} ${out[1].garment.say}만`, "빼고 돌리세요"] : [`${name}만 빼고`, "돌리세요"];
    return { mood: "pinch", title, why: first.why, out, button };
  }
  if (n > 1) return { mood: "pinch", title: ["다 따로", "빨아야 해요"], why: first.why, out, button };
  if (first.kind === "shop") return { mood: "pinch", title: [eun(name), "세탁소로 보내세요"], why: "물에 넣으면 줄어들 수 있어요.", out, button };
  if (first.kind === "hand") return { mood: "pinch", title: [eun(name), "손으로 빠세요"], why: "세제는 이거 써도 돼요.", out, button };
  if (first.kind === "check") return { mood: "pinch", title: ["통 뒷면을", "한번 봐 주세요"], why: first.why, out, button };
  return { mood: "pinch", title: ["이 세제로는", "빨지 마세요"], why: first.why, out, button };
}

/** 친구한테 보내는 글. 그림이 안 보이니 옷 이름을 다 적는다. */
export const message = (a) => { const names = a.out.map((i) => i.garment.say); return `${names.length > 2 && a.title[0].startsWith("표시한") ? `${names.join(", ")}만 빼고 돌리세요` : a.title.join(" ")}. ${a.why}`.trim(); };
