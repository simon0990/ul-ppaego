// 취급표시 기호. KS K 0021이 쓰는 모양(글자가 들어간 대야, 삼각 플라스크, 옷걸이 그림)을 따라 직접 그렸다.
// 60×60 판, 검은 단색. 글자는 기호의 일부라 그림 안에 둔다.
const T = (x, y, text, size = 10) => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" class="st">${text}</text>`;
const X = `<path class="sx" d="M8 8L52 52M52 8L8 52"/>`;
const basin = `<path class="sl" d="M5 16L11 50H49L55 16"/><path class="sl" d="M7 24q5.750 -5 11.5 0t11.5 0t11.5 0t11.5 0"/>`;
const machine = `<path class="sl" d="M9 8H51V52H9Z"/><path class="sl" d="M9 19H51"/><circle class="sl" cx="16" cy="13.5" r="1.6"/>`;
const flask = `<path class="sl" d="M30 6L54 50H6Z"/>`;
const hanger = `<path class="sl" d="M30 14v-3q0 -4 4 -4"/><path class="sl" d="M30 14L52 26V50H8V26Z"/>`;
const square = `<path class="sl" d="M8 8H52V52H8Z"/>`;
const shade = `<path class="sl" d="M8 20L20 8M8 30L30 8"/>`;

const DRAW = {
  hand: (t, neutral) => basin + T(30, 36.5, "손세탁", 11) + T(30, 47.5, `${t}${neutral ? " 중성" : "℃"}`, 10),
  machine: (t, { weak, neutral } = {}) => machine + T(30, neutral ? 33 : 40, `${weak ? "약" : ""}${t}℃`, weak ? 12 : 14) + (neutral ? T(30, 46, "중성", 11.5) : ""),
  nowash: () => basin + X,
  bleach: () => flask + T(30, 36, "염소", 10) + T(30, 47, "표백", 10),
  nobleach: () => flask + T(30, 36, "염소", 9) + T(30, 46, "표백", 9) + X,
  oxygen: () => flask + T(30, 36, "산소", 9) + T(30, 46, "표백", 9),
  hang: (shadeOn) => hanger + T(30, 42.5, "옷걸이", 10.5) + (shadeOn ? `<path class="sl" d="M8 34L14 29.300M8 42L20 32.500"/>` : ""),
  flat: (shadeOn) => hanger + T(30, 42.5, "뉘어서", 10.5) + (shadeOn ? `<path class="sl" d="M8 34L14 29.300M8 42L20 32.500"/>` : ""),
  tumble: (low) => square + `<circle class="sl" cx="30" cy="30" r="16"/>` + (low ? `<circle class="sf" cx="30" cy="30" r="2.6"/>` : `<circle class="sf" cx="24" cy="30" r="2.6"/><circle class="sf" cx="36" cy="30" r="2.6"/>`),
  notumble: () => square + `<circle class="sl" cx="30" cy="30" r="16"/>` + X,
  dryclean: () => `<circle class="sl" cx="30" cy="30" r="23"/>` + T(30, 34, "드라이", 12),
  nodryclean: () => `<circle class="sl" cx="30" cy="30" r="23"/>` + T(30, 34, "드라이", 12) + X,
};

const svg = (inner, label, size) => `<svg class="sym" width="${size}" height="${size}" viewBox="0 0 60 60" role="img" aria-label="${label}">${inner}</svg>`;

/** data/garments.json 의 symbols 문장 하나를 기호로 바꾼다. 모르는 문장은 null. */
export function symbolFromText(text, size = 52) {
  const t = String(text);
  const temp = (/(\d{2})\s*℃/.exec(t) || [])[1] || "30";
  let inner = null;
  if (/물세탁 금지/.test(t)) inner = DRAW.nowash();
  else if (/손세탁/.test(t)) inner = DRAW.hand(temp, /중성/.test(t));
  else if (/℃/.test(t) && /세탁/.test(t)) inner = DRAW.machine(temp, { weak: /약하게/.test(t), neutral: /중성/.test(t) });
  else if (/염소표백 금지/.test(t)) inner = DRAW.nobleach();
  else if (/염소표백 가능/.test(t)) inner = DRAW.bleach();
  else if (/산소표백/.test(t)) inner = DRAW.oxygen();
  else if (/기계건조 금지/.test(t)) inner = DRAW.notumble();
  else if (/기계건조 가능/.test(t)) inner = DRAW.tumble(false);
  else if (/뉘어서/.test(t)) inner = DRAW.flat(/그늘/.test(t));
  else if (/옷걸이/.test(t)) inner = DRAW.hang(/그늘/.test(t));
  else if (/드라이클리닝 금지/.test(t)) inner = DRAW.nodryclean();
  else if (/드라이클리닝/.test(t)) inner = DRAW.dryclean();
  return inner ? svg(inner, t, size) : null;
}

/** 통 하나(sortBasket의 load)에 붙일 기호들. [{svg, text}] */
export function symbolsForLoad(load, size = 54) {
  const out = [];
  const add = (inner, text) => out.push({ svg: svg(inner, text, size), text });
  if (load.id === "shop") { add(DRAW.nowash(), "물세탁 금지"); add(DRAW.dryclean(), "드라이클리닝"); return out; }
  const temp = load.maxTemp || 30;
  const neutral = load.detergent.use === "neutral";
  if (load.id === "wool" && !load.machine) add(DRAW.hand(temp, true), `손세탁 ${temp}℃ 중성세제`);
  else add(DRAW.machine(temp, { weak: /약하게/.test(load.spin), neutral }), `${temp}℃ 이하${/약하게/.test(load.spin) ? " 약하게" : ""}${neutral ? " 중성세제" : ""}`);
  if (load.dryer === "no") add(DRAW.notumble(), "건조기 금지");
  else if (load.dryer === "mixed") { /* 옷마다 달라서 말로만 적는다 */ }
  else if (load.dryer === "low") add(DRAW.tumble(true), "건조기 저온");
  else if (load.dryer === "ok") add(DRAW.tumble(false), "건조기 가능");
  if (/뉘어/.test(load.dry)) add(DRAW.flat(/그늘/.test(load.dry)), "뉘어서 건조");
  else if (/옷걸이|걸어/.test(load.dry)) add(DRAW.hang(/그늘/.test(load.dry)), "옷걸이 건조");
  return out;
}
