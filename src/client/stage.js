// 빨간 고무대야, 빨랫줄, 세제 통. 390×300 판에 그린다.
// 서버(첫 HTML)와 브라우저가 같은 함수를 쓴다. 옷 그림은 쪽에 심어 둔 <symbol id="g-…"> 를 부른다.
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const shortName = (g) => g.name.replace(/^(울|실크|캐시미어) /, "");

const TUB = { cx: 158, cy: 196, rx: 146, ry: 30, irx: 130, iry: 20, base: 264, brx: 119, bry: 15 };

/** 통에 남는 옷과 줄에 거는 옷을 가른다. 규칙은 engine의 결과를 그대로 읽는다. */
export function stageModel(result) {
  const hung = [], pile = [];
  for (const load of result.loads) for (const it of load.items) {
    const st = it.match.status;
    const brand = it.garment.brand?.brand;
    const base = { key: it.garment.id, id: it.garment.id, short: shortName(it.garment), name: `${brand && result.loads.length && it.qty ? `${brand} ` : ""}${shortName(it.garment)}`, qty: it.qty };
    if (st === "shop") hung.push({ ...base, tag: "세탁소로", warn: true });
    else if (st === "stop") hung.push({ ...base, tag: it.match.side === "garment" ? "이 세제는 안 됨" : "뒷면이 금지", warn: true });
    else if (load.slot === "keep") hung.push({ ...base, tag: "모아 두기", warn: false });
    else if (load.slot !== "run") hung.push({ ...base, tag: load.slot === "hand" ? "손으로" : "따로", warn: false });
    else pile.push({ ...base, check: st === "check" });
  }
  return { hung, pile };
}

const SLOTS = [[196, 128, 6], [118, 134, -9], [262, 142, 20], [58, 146, -22], [158, 150, 0], [226, 152, 9], [92, 154, -6], [290, 156, 30], [30, 158, -32], [130, 160, 4], [196, 160, -4], [250, 162, 12]];
const PILE = 88;

/** 옷 조각마다 어디에 놓이는지. 브라우저는 이 값으로 옮겨 가는 움직임을 만든다. */
export function stageLayout(model) {
  const out = [];
  const n = model.hung.length;
  const size = n <= 3 ? 84 : n === 4 ? 74 : n <= 6 ? 54 : 42;
  model.hung.forEach((p, i) => {
    const x = 14 + (362 * (i + 0.5)) / Math.max(n, 1);
    const sag = 9 * (1 - ((x - 195) / 195) ** 2);
    out.push({ ...p, where: "line", x: x - size / 2, y: 13 + sag, k: size / 120, r: 0, size, showTag: n <= 4, slot: n > 4 && n <= 7 ? 362 / n : 0 });
  });
  model.pile.slice(0, SLOTS.length).forEach((p, i) => {
    const [cx, top, r] = SLOTS[i];
    out.push({ ...p, where: "tub", x: cx - PILE / 2, y: top, k: PILE / 120, r, size: PILE });
  });
  return out;
}

export const pieceTransform = (p) => `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) rotate(${p.r}deg) scale(${p.k.toFixed(3)})`;

function piece(p) {
  const copies = Math.min(p.qty, 3);
  let uses = "";
  for (let i = copies - 1; i >= 0; i--) uses += `<use href="#g-${p.id}" width="120" height="120" x="${-i * 9}" y="${-i * 7}"/>`;
  const badge = p.qty > 1 ? `<g class="pc-qty"><circle cx="104" cy="16" r="15"/><text x="104" y="22.500" text-anchor="middle">${p.qty}</text></g>` : "";
  const check = p.check ? `<g class="pc-check"><circle cx="16" cy="16" r="15"/><text x="16" y="23" text-anchor="middle">?</text></g>` : "";
  return `<g class="pc pc--${p.where}" data-key="${p.key}" style="transform:${pieceTransform(p)}"><rect class="pc-hit" x="8" y="4" width="104" height="112"/>${uses}${badge}${check}</g>`;
}

function pegAndTag(p) {
  const cx = p.x + p.size / 2, top = p.y;
  const peg = `<rect class="peg${p.warn ? " peg--warn" : ""}" x="${(cx - 4).toFixed(1)}" y="${(top - 6).toFixed(1)}" width="8" height="19" rx="2"/><path class="pegline" d="M${(cx - 4).toFixed(1)} ${(top + 3).toFixed(1)}h8"/>`;
  if (p.slot) { // 옷이 많으면 이름만 적은 작은 꼬리표
    const name = p.short, w = p.slot - 4, x = cx - w / 2, y = top + p.size - 4, fs = Math.min(10.5, (w - 5) / name.replace(/ /g, "").length);
    return `<g class="tagg" data-for="${p.key}">${peg}<rect class="tag${p.warn ? " tag--warn" : ""}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="17" rx="1.5"/><text class="tag-n" style="font-size:${fs.toFixed(1)}px" x="${cx.toFixed(1)}" y="${(y + 12).toFixed(1)}" text-anchor="middle">${esc(name)}</text></g>`;
  }
  if (!p.showTag) return `<g class="tagg" data-for="${p.key}">${peg}</g>`;
  const w = Math.max(50, Math.max(p.name.replace(/ /g, "").length * 10.8 + 4, p.tag.length * 8.8) + 14), x = cx - w / 2, y = top + p.size - 13;
  return `<g class="tagg" data-for="${p.key}">${peg}<rect class="tag${p.warn ? " tag--warn" : ""}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="31" rx="1.5"/><text class="tag-n" x="${cx.toFixed(1)}" y="${(y + 12.500).toFixed(1)}" text-anchor="middle">${esc(p.name)}</text><text class="tag-t" x="${cx.toFixed(1)}" y="${(y + 25).toFixed(1)}" text-anchor="middle">${esc(p.tag)}</text></g>`;
}

function jug(detergent) {
  const x = 318, y = 176;
  if (!detergent) return `<g class="jug jug--none"><path class="jug-o" stroke-dasharray="4 3" d="M${x + 8} ${y + 22}h44v70h-44z"/><text class="jug-t" x="${x + 30}" y="${y + 64}" text-anchor="middle">세제?</text></g>`;
  const word = esc(String(detergent.short || detergent.name).split(/[\s(]/)[0].slice(0, 4));
  let body;
  if (detergent.form === "capsule") body = `<path class="jug-o" d="M${x + 4} ${y + 30}h56l-4 62h-48z"/><path class="jug-o" d="M${x + 1} ${y + 20}h62v10h-62z"/><ellipse class="jug-o" cx="${x + 14}" cy="${y + 12}" rx="9" ry="6"/><path class="jug-d" d="M${x + 6} ${y + 12}q8 -5 16 0"/>`;
  else if (detergent.form === "powder") body = `<path class="jug-o" d="M${x + 6} ${y + 16}h50v76h-50z"/><path class="jug-d" d="M${x + 6} ${y + 28}h50M${x + 22} ${y + 16}v-7h18v7"/>`;
  else body = `<path class="jug-o" d="M${x + 22} ${y + 2}h16v10h-16z"/><path class="jug-o" d="M${x + 20} ${y + 12}h20q18 4 18 22v50q0 8 -8 8h-38q-8 0 -8 -8v-44q0 -20 16 -28z"/><path class="jug-d" d="M${x + 44} ${y + 26}q7 3 7 12v16q0 5 -4 5t-4 -5v-22q0 -4 1 -6z"/>`;
  return `<g class="jug">${body}<rect class="jug-l" x="${x + 9}" y="${y + 52}" width="${detergent.form === "liquid" || !detergent.form ? 30 : 44}" height="24"/><text class="jug-t" x="${x + (detergent.form === "liquid" || !detergent.form ? 24 : 31)}" y="${y + 68}" text-anchor="middle" ${word.length > 3 ? 'textLength="26" lengthAdjust="spacingAndGlyphs"' : ""}>${word}</text></g>`;
}

const tubBack = () => {
  const t = TUB;
  return `<ellipse class="floor" cx="${t.cx}" cy="${t.base + 8}" rx="${t.brx + 26}" ry="${t.bry}"/>` +
    `<ellipse class="tub-rim" cx="${t.cx}" cy="${t.cy}" rx="${t.rx}" ry="${t.ry}"/><ellipse class="tub-in" cx="${t.cx}" cy="${t.cy + 2}" rx="${t.irx}" ry="${t.iry}"/>` +
    `<path class="tub-inlite" d="M${t.cx - 96} ${t.cy - 11}Q${t.cx} ${t.cy - 24} ${t.cx + 96} ${t.cy - 11}"/>`;
};
const tubFront = () => {
  const t = TUB, l = t.cx - t.rx, r = t.cx + t.rx, bl = t.cx - t.brx, br = t.cx + t.brx;
  const wall = `M${l + 3} ${t.cy + 4}L${bl} ${t.base}A${t.brx} ${t.bry} 0 0 0 ${br} ${t.base}L${r - 3} ${t.cy + 4}A${t.rx} ${t.ry} 0 0 1 ${l + 3} ${t.cy + 4}Z`;
  const band = (f) => { const y = t.cy + (t.base - t.cy) * f, rx = t.rx - (t.rx - t.brx) * f - 2, ry = t.ry - (t.ry - t.bry) * f; return `M${(t.cx - rx).toFixed(1)} ${y.toFixed(1)}A${rx.toFixed(1)} ${ry.toFixed(1)} 0 0 0 ${(t.cx + rx).toFixed(1)} ${y.toFixed(1)}`; };
  return `<path class="tub-wall" d="${wall}"/>` +
    `<path class="tub-shade" d="M${t.cx + 30} ${t.cy + 34}L${t.cx + 44} ${t.base + 13}A${t.brx} ${t.bry} 0 0 0 ${br} ${t.base}L${r - 3} ${t.cy + 4}A${t.rx} ${t.ry} 0 0 1 ${t.cx + 30} ${t.cy + 34}Z"/>` +
    `<path class="tub-band" d="${band(0.36)}"/><path class="tub-band" d="${band(0.43)}"/>` +
    `<path class="tub-lite" d="M${l + 30} ${t.cy + 40}L${bl + 22} ${t.base - 2}"/>` +
    `<path class="tub-rimfill" d="M${l} ${t.cy}A${t.rx} ${t.ry} 0 0 0 ${r} ${t.cy}L${t.cx + t.irx} ${t.cy + 2}A${t.irx} ${t.iry} 0 0 1 ${t.cx - t.irx} ${t.cy + 2}Z"/>` +
    `<path class="tub-rimline" d="M${l} ${t.cy}A${t.rx} ${t.ry} 0 0 0 ${r} ${t.cy}M${t.cx + t.irx} ${t.cy + 2}A${t.irx} ${t.iry} 0 0 1 ${t.cx - t.irx} ${t.cy + 2}"/>` +
    // 말린 테두리 아래 홈
    `<path class="tub-lip" d="M${l + 5} ${t.cy + 9}A${t.rx - 4} ${t.ry + 1} 0 0 0 ${r - 5} ${t.cy + 9}"/>` +
    `<path class="tub-rimlite" d="M${l + 16} ${t.cy + 12}A${t.rx} ${t.ry} 0 0 0 ${t.cx - 30} ${t.cy + 28}"/>`;
};

/** 무대 SVG의 안쪽. result는 sortBasket의 결과. */
export function stageInner(result, detergent) {
  const layout = stageLayout(stageModel(result));
  const line = layout.filter((p) => p.where === "line"), tub = layout.filter((p) => p.where === "tub");
  const more = stageModel(result).pile.length - tub.length;
  return `<path class="rope" d="M-6 12Q195 32 396 12"/>` +
    `<g class="l-back">${tubBack()}</g>` +
    `<g class="l-pile">${tub.map(piece).join("")}</g>` +
    `<g class="l-front">${tubFront()}${more > 0 ? `<text class="tub-more" x="${TUB.cx}" y="${TUB.base - 22}" text-anchor="middle">그 밖에 ${more}가지 더</text>` : ""}${!layout.length ? `<text class="tub-more" x="${TUB.cx}" y="${TUB.base - 40}" text-anchor="middle">빈 대야</text>` : ""}</g>` +
    jug(detergent) +
    `<g class="l-line">${line.map(piece).join("")}</g><g class="l-tags">${line.map(pegAndTag).join("")}</g>`;
}

/** 화면 낭독기와 대체 글에 쓰는 한 문장. */
export function stageAlt(result, detergent) {
  const m = stageModel(result);
  const list = (xs) => xs.map((p) => p.name + (p.qty > 1 ? ` ${p.qty}장` : "")).join(", ");
  return `빨간 고무대야. 안에 ${m.pile.length ? list(m.pile) : "아무것도 없음"}. ${m.hung.length ? `빨랫줄에 빼 둔 옷: ${list(m.hung)}.` : ""} 세제: ${detergent ? detergent.name : "고르지 않음"}.`;
}
