// 분홍 고무장갑 한 짝. 240×270 판에 그린다. 손 모양 셋: 집기, 엄지, 가리키기.
// 손가락은 굵은 둥근 선, 손바닥과 팔목은 면이다. 테두리를 한꺼번에 먼저 깔고 색을 덮어 이음매가 안 보이게 한다.
const P = "#f0597a", D = "#8f1d3c", L = "#ffb7c6", W = 4;
const line = (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** parts: [길, 굵기] 는 손가락, [길] 은 면 */
const glove = (...parts) => parts.map(([d, w]) => (w ? line(d, D, w + W * 2) : `<path d="${d}" fill="${D}" stroke="${D}" stroke-width="${W * 2}" stroke-linejoin="round"/>`)).join("") + parts.map(([d, w]) => (w ? line(d, P, w) : `<path d="${d}" fill="${P}"/>`)).join("");
const crease = (...ds) => ds.map((d) => line(d, D, 3)).join(""), shine = (...ds) => ds.map((d) => line(d, L, 5)).join("");
const arm = (d) => `<path d="${d}" fill="#f6c9a4" stroke="#9a5b30" stroke-width="${W}"/>`;

const pinchBack = arm("M232 62L282 48V122L240 128Z")
  + glove(["M150 74Q136 48 118 34", 22], ["M164 66Q156 40 153 16", 23], ["M180 66Q184 44 193 28", 20], ["M146 88Q104 70 85 116", 23], ["M142 74Q164 56 190 62Q208 66 240 54L250 132Q214 132 196 128Q168 146 148 130Q132 104 142 74Z"])
  + glove(["M236 46Q246 44 248 54L258 132Q258 142 249 143Q240 143 239 134L229 56Q229 48 236 46Z"])
  + crease("M206 70Q212 96 208 122", "M217 68Q223 96 219 124", "M139 62L148 56", "M156 46L167 45", "M178 53L188 56") + shine("M118 88Q104 92 98 106", "M121 34L130 43");
const pinchFront = glove(["M160 122Q126 146 90 134", 23]) + `<path d="M146 92Q176 92 178 124L160 134Q142 122 146 92Z" fill="${P}"/>` + crease("M124 128Q128 134 127 142") + shine("M100 130Q112 133 122 131");

const fist = ["M96 96Q122 86 160 98Q180 104 214 94V206Q180 196 160 200Q122 212 96 202Z"], cuffs = arm("M206 116L282 110V188L206 184Z");
const hem = glove(["M206 88Q216 86 218 96V204Q218 214 208 214Q198 213 198 204V96Q198 88 206 88Z"]);
const curls = [["M118 109H80", 22], ["M118 135H75", 23], ["M118 161H77", 23], ["M118 186H84", 21]], gaps = crease("M72 122H122", "M70 148H124", "M74 174H122", "M174 110Q178 148 174 190", "M185 108Q189 148 185 192");
const ok = cuffs + glove(["M118 104Q98 80 104 34", 27], fist, ...curls) + hem + gaps + crease("M100 74L112 72") + shine("M97 56Q95 44 99 34");
const point = cuffs + glove(["M118 110Q72 106 20 100", 23], fist, ...curls.slice(1)) + hem + gaps + crease("M66 97L64 110") + glove(["M150 136Q124 128 102 132", 21]) + `<path d="M142 122Q166 126 164 146L146 150Z" fill="${P}"/>` + shine("M26 95Q46 98 60 99");

export const GLOVES = { pinch: pinchBack, front: pinchFront, ok, point };
export const gloveSprite = () => Object.entries(GLOVES).map(([k, v]) => `<symbol id="h-${k}" viewBox="0 0 240 270" overflow="visible">${v}</symbol>`).join("");
