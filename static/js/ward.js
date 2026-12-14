// StandardScaler (population variance), then Ward's minimum variance method.
// Active IDs stay sorted, matching SciPy's default left/right child ordering.
function wardLinkage(rows) {
  const n = rows.length;
  const mean = rows[0].slice(1).map((_, j) => rows.reduce((s, r) => s + r[j+1], 0) / n);
  const sd = mean.map((m, j) => Math.sqrt(rows.reduce((s, r) => s + (r[j+1]-m)**2, 0) / n) || 1);
  const centers = rows.map(r => mean.map((m, j) => (r[j+1]-m)/sd[j]));
  const sizes = rows.map(() => 1);
  let active = rows.map((_, i) => i);
  const merges = [];
  while (active.length > 1) {
    let best = Infinity, a, b;
    for (const i of active) {
      for (const j of active) {
        if (j <= i) continue;
        const d2 = centers[i].reduce((sum, x, k) => sum + (x-centers[j][k])**2, 0);
        const cost = 2 * sizes[i] * sizes[j] / (sizes[i]+sizes[j]) * d2;
        if (cost < best) { best = cost; a = i; b = j; }
      }
    }
    const size = sizes[a]+sizes[b];
    merges.push([a, b, Math.sqrt(best), size]);
    active = active.filter(id => id !== a && id !== b);
    active.push(centers.length);
    sizes.push(size);
    centers.push(centers[a].map((x, k) => (sizes[a]*x + sizes[b]*centers[b][k])/size));
  }
  return merges;
}

function wardPlot(rows, windowDays) {
  const tree = wardLinkage(rows);
  const panel = document.createElement("div");
  panel.className = "ward-plot";
  panel.tabIndex = 0;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  panel.append(svg);
  svg.setAttribute("viewBox", "0 0 700 500");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "Dendrogram Ward MA-" + windowDays);
  svg.setAttribute("font-family", "Arial, sans-serif");
  function add(tag, attrs, text, parent = svg) {
    const el = document.createElementNS(svg.namespaceURI, tag);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    if (text !== undefined) el.textContent = text;
    parent.append(el);
    return el;
  }
  const max = tree[tree.length-1][2] * 1.05 || 1;
  const y = value => 336 - value/max * 302;
  add("text", {x:372,y:24,"text-anchor":"middle","font-size":17}, "Norm MA" + windowDays);
  add("text", {transform:"translate(17 185) rotate(-90)","text-anchor":"middle","font-size":14}, "Ward Distance");
  const step = max > 8 ? 2 : 1;
  for (let tick = 0; tick <= max; tick += step) {
    add("line", {x1:52,x2:57,y1:y(tick),y2:y(tick),stroke:"black"});
    add("text", {x:47,y:y(tick)+5,"font-size":14,"text-anchor":"end"}, tick);
  }
  let position = 0;
  function branch(id) {
    if (id < rows.length) {
      const x = 57 + 630 * (position++ + 0.5) / rows.length;
      add("line", {x1:x,x2:x,y1:336,y2:341,stroke:"black"});
      add("text", {transform:"translate("+x+" 347) rotate(-90)","text-anchor":"end","font-size":10},rows[id][0]);
      return {x, y:336};
    }
    const [a,b,d,size] = tree[id-rows.length];
    const left = branch(a), right = branch(b), top = y(d);
    const path = add("path", {
      d: "M"+left.x+" "+left.y+" V"+top+" H"+right.x+" V"+right.y,
      fill:"none", stroke:"#287C8E", "stroke-width":2
    });
    add("title", {}, size+" provinsi · Jarak Ward "+d.toFixed(4), path);
    return {x:(left.x+right.x)/2, y:top};
  }
  branch(2*rows.length-2);
  add("rect", {x:57,y:34,width:630,height:302,stroke:"black",fill:"none"});
  return panel;
}

function renderWardTrees(features) {
  const charts = document.getElementById("wardPlots");
  charts.replaceChildren(...[7,15].map(w => wardPlot(features[w], w)));
  const dialog = document.getElementById("wardDialog");
  document.getElementById("wardExpand").onclick = () => {
    dialog.querySelector(".ward-plots").replaceChildren(...Array.from(charts.children, el => el.cloneNode(true)));
    dialog.showModal();
    dialog.scrollTop = 0;
  };
}
