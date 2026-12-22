// The small plot in chapter II: five families of curves, and through any point the curve that crosses them at right angles.
// This is its own short tracer. The full tool, linked below the plot, does the algebra in C++.
const W = 640, H = 400, X = 4, Y = X * H / W;   // the view is x from -4 to 4
// tangent: the direction of the family's curve through (x, y); seeds: where to draw a few curves of the family
const FAMILIES = {
  "y = c x²": { eq: "y=c x^2", tangent: (x, y) => [x, 2 * y], seeds: [-2, -1, -.4, -.12, .12, .4, 1, 2].flatMap((c) => [[1, c], [-1, c]]) },
  "x² + y² = c": { eq: "x^2+y^2=c", tangent: (x, y) => [-y, x], seeds: [.5, 1, 1.5, 2, 2.6, 3.3, 4].map((r) => [r, 0]).concat([[-3.3, 0], [-4, 0]]) },
  "x y = c": { eq: "x y=c", tangent: (x, y) => [x, -y], seeds: [.3, .8, 1.5, 2.2].flatMap((a) => [[a, a], [-a, a], [a, -a], [-a, -a]]) },
  "y = c eˣ": { eq: "y=c e^x", tangent: (x, y) => [1, y], seeds: [-2, -1, -.4, -.1, .1, .4, 1, 2].map((c) => [0, c]) },
  "y² = 4 c x": { eq: "y^2=4 c x", tangent: (x, y) => [2 * x, y], seeds: [.3, .8, 1.5, 2.4].flatMap((a) => [[1, a], [1, -a], [-1, a], [-1, -a]]) },
};
export const crossing = (f) => (x, y) => { const [a, b] = f.tangent(x, y); return [-b, a]; };

// Follows a direction field both ways from a point with fourth-order Runge–Kutta, in steps of equal length.
export function trace(field, x0, y0, step = .02, most = 1500) {
  const unit = (x, y) => { const [a, b] = field(x, y), l = Math.hypot(a, b); return l > 1e-9 && Number.isFinite(l) ? [a / l, b / l] : null; };
  const walk = (h) => {
    const out = []; let x = x0, y = y0;
    for (let i = 0; i < most; i++) {
      const k1 = unit(x, y), k2 = k1 && unit(x + h / 2 * k1[0], y + h / 2 * k1[1]), k3 = k2 && unit(x + h / 2 * k2[0], y + h / 2 * k2[1]), k4 = k3 && unit(x + h * k3[0], y + h * k3[1]);
      if (!k4 || k1[0] * k4[0] + k1[1] * k4[1] < .77) break;   // a point with no direction, or a corner
      x += h / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]); y += h / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
      out.push([x, y]);
      if (Math.abs(x) > X * 1.3 || Math.abs(y) > Y * 1.3) break;
      if (i > 20 && Math.hypot(x - x0, y - y0) < Math.abs(h) * .6) { out.push([x0, y0]); out.closed = true; break; }
    }
    return out;
  };
  const ahead = walk(step);
  return ahead.closed ? [[x0, y0], ...ahead] : [...walk(-step).reverse(), [x0, y0], ...ahead];
}

const sx = (x) => (x + X) / (2 * X) * W, sy = (y) => (Y - y) / (2 * Y) * H;
const path = (pts) => pts.map(([x, y], i) => `${i ? "L" : "M"}${sx(x).toFixed(1)} ${sy(y).toFixed(1)}`).join("");
const svg = (tag, attrs) => { const e = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

export function mount(box) {
  const pic = svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "img" }), fam = svg("g", {}), cross = svg("path", { class: "cross" }), spot = svg("circle", { class: "spot", r: 6 });
  pic.append(svg("path", { class: "axis", d: `M0 ${sy(0)}H${W}M${sx(0)} 0V${H}` }), fam, cross, spot);
  const pick = el("select", {}, ...Object.keys(FAMILIES).map((n) => new Option(n)));
  const slider = (value, max) => el("input", { type: "range", min: -max, max, step: .05, value });
  const px = slider(1.5, X - .2), py = slider(1, Y - .1), more = el("a", { textContent: "Solve this family in the full tool" });

  const drawFamily = () => {
    const f = FAMILIES[pick.value];
    fam.replaceChildren(...f.seeds.map(([x, y]) => svg("path", { class: "fam", d: path(trace(f.tangent, x, y, .03)) })));
    more.href = `https://ali-ioi.github.io/INFINITE-APPROXIMATION/#type=${f.eq.startsWith("y=") ? "explicit" : "implicit"}&eq=${encodeURIComponent(f.eq)}`;
    drawCross();
  };
  const drawCross = () => {
    const x = Number(px.value), y = Number(py.value), pts = trace(crossing(FAMILIES[pick.value]), x, y);
    cross.setAttribute("d", path(pts)); spot.setAttribute("cx", sx(x)); spot.setAttribute("cy", sy(y));
    pic.setAttribute("aria-label", `The family ${pick.value} in grey, and in red the curve through x = ${x}, y = ${y} that crosses it at right angles.`);
  };
  pick.addEventListener("change", drawFamily);
  px.addEventListener("input", drawCross); py.addEventListener("input", drawCross);
  pic.addEventListener("click", (e) => {
    const r = pic.getBoundingClientRect();
    px.value = (e.clientX - r.left) / r.width * 2 * X - X; py.value = Y - (e.clientY - r.top) / r.height * 2 * Y; drawCross();
  });
  box.prepend(pic, el("div", { className: "dials" }, el("label", {}, "Family ", pick), el("label", {}, "x ", px), el("label", {}, "y ", py)),
    el("p", {}, "Click the plot or move x and y: the red curve crosses every grey one at right angles. ", more, "."));
  drawFamily();
}
