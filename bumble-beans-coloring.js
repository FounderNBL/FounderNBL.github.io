(() => {
"use strict";
const scenes = [
{title: "Meet Bumble Beans", caption: "This is Bumble Beans, the honey bee. Color Bumble and the flowers.", shapes: [
["circle", "Sun", {cx: 380, cy: 45, r: 30}],
["ellipse", "Cloud", {cx: 80, cy: 50, rx: 55, ry: 22}],
["ellipse", "Bee body", {cx: 220, cy: 170, rx: 70, ry: 48}],
["circle", "Bee head", {cx: 290, cy: 140, r: 34}],
["ellipse", "Left wing", {cx: 195, cy: 110, rx: 34, ry: 20}],
["ellipse", "Right wing", {cx: 250, cy: 105, rx: 34, ry: 20}],
["path", "Stripe one", {d: "M185 150 L255 150 L250 172 L190 172Z"}],
["path", "Stripe two", {d: "M190 185 L250 185 L245 205 L195 205Z"}],
["circle", "Flower one", {cx: 70, cy: 250, r: 26}],
["rect", "Flower stem one", {x: 66, y: 270, width: 8, height: 40}],
["circle", "Flower two", {cx: 370, cy: 250, r: 26}],
["rect", "Flower stem two", {x: 366, y: 270, width: 8, height: 40}],
["path", "Grass", {d: "M0 300 Q110 280 220 300 T440 300 L440 320 L0 320Z"}]
]},
{title: "Bumble flies to the flowers", caption: "Bumble is flying to the flowers. What colors are they?", shapes: [
["circle", "Sun", {cx: 55, cy: 45, r: 28}],
["ellipse", "Cloud", {cx: 350, cy: 48, rx: 55, ry: 20}],
["ellipse", "Bee body", {cx: 220, cy: 130, rx: 60, ry: 42}],
["circle", "Bee head", {cx: 282, cy: 105, r: 30}],
["ellipse", "Left wing", {cx: 200, cy: 80, rx: 30, ry: 18}],
["ellipse", "Right wing", {cx: 245, cy: 75, rx: 30, ry: 18}],
["path", "Stripe", {d: "M195 115 L250 115 L245 135 L200 135Z"}],
["circle", "Flower one", {cx: 80, cy: 250, r: 26}],
["rect", "Flower stem one", {x: 76, y: 270, width: 8, height: 40}],
["circle", "Flower two", {cx: 220, cy: 260, r: 26}],
["rect", "Flower stem two", {x: 216, y: 278, width: 8, height: 32}],
["circle", "Flower three", {cx: 360, cy: 250, r: 26}],
["rect", "Flower stem three", {x: 356, y: 270, width: 8, height: 40}]
]},
{title: "The honey pot", caption: "Bumble found a pot of honey. Yum!", shapes: [
["path", "Honey pot", {d: "M150 150 L290 150 L275 280 Q220 295 165 280Z"}],
["ellipse", "Honey", {cx: 220, cy: 150, rx: 70, ry: 18}],
["path", "Honey drip", {d: "M200 165 Q195 190 205 195 Q215 190 210 165Z"}],
["ellipse", "Bee body", {cx: 330, cy: 90, rx: 48, ry: 34}],
["circle", "Bee head", {cx: 378, cy: 70, r: 26}],
["ellipse", "Bee wing", {cx: 315, cy: 55, rx: 24, ry: 14}],
["circle", "Flower", {cx: 70, cy: 250, r: 26}],
["rect", "Flower stem", {x: 66, y: 270, width: 8, height: 40}],
["circle", "Sun", {cx: 60, cy: 50, r: 26}]
]},
{title: "Bumble in the garden", caption: "Bumble helps the garden grow.", shapes: [
["path", "Watering can", {d: "M120 180 L210 180 L200 260 L130 260Z"}],
["path", "Watering spout", {d: "M210 190 L260 160 L268 175 L218 205Z"}],
["circle", "Water drop one", {cx: 275, cy: 195, r: 10}],
["circle", "Water drop two", {cx: 295, cy: 215, r: 10}],
["circle", "Water drop three", {cx: 265, cy: 225, r: 10}],
["circle", "Flower one", {cx: 320, cy: 250, r: 26}],
["rect", "Flower stem one", {x: 316, y: 270, width: 8, height: 40}],
["circle", "Flower two", {cx: 80, cy: 260, r: 22}],
["ellipse", "Bee body", {cx: 330, cy: 90, rx: 48, ry: 34}],
["circle", "Bee head", {cx: 378, cy: 70, r: 26}],
["ellipse", "Bee wing", {cx: 315, cy: 55, rx: 24, ry: 14}],
["circle", "Sun", {cx: 60, cy: 50, r: 26}]
]},
{title: "Ducks at the pond", caption: "Bumble visits the ducks at the pond.", shapes: [
["ellipse", "Pond", {cx: 220, cy: 260, rx: 190, ry: 45}],
["ellipse", "Duck one body", {cx: 150, cy: 220, rx: 55, ry: 32}],
["circle", "Duck one head", {cx: 198, cy: 190, r: 24}],
["path", "Duck one beak", {d: "M218 185 L248 194 L218 203Z"}],
["ellipse", "Duck two body", {cx: 300, cy: 230, rx: 48, ry: 28}],
["circle", "Duck two head", {cx: 340, cy: 204, r: 22}],
["path", "Duck two beak", {d: "M358 200 L384 208 L358 216Z"}],
["ellipse", "Bee body", {cx: 220, cy: 90, rx: 48, ry: 34}],
["circle", "Bee head", {cx: 268, cy: 70, r: 26}],
["ellipse", "Bee wing", {cx: 205, cy: 55, rx: 24, ry: 14}],
["circle", "Sun", {cx: 60, cy: 50, r: 26}],
["rect", "Reed", {x: 400, y: 180, width: 10, height: 70}]
]},
{title: "Count with Bumble", caption: "Count with Bumble: one, two, three!", shapes: [
["text", "Number one", {x: 60, y: 210, "font-size": 120, "data-text": "1"}],
["text", "Number two", {x: 180, y: 210, "font-size": 120, "data-text": "2"}],
["text", "Number three", {x: 300, y: 210, "font-size": 120, "data-text": "3"}],
["ellipse", "Bee body", {cx: 330, cy: 60, rx: 45, ry: 32}],
["circle", "Bee head", {cx: 375, cy: 42, r: 24}],
["ellipse", "Bee wing", {cx: 315, cy: 30, rx: 22, ry: 13}],
["path", "Star one", {d: "M60 40 L68 58 L88 60 L73 73 L77 93 L60 83 L43 93 L47 73 L32 60 L52 58Z"}],
["path", "Star two", {d: "M180 30 L187 46 L205 48 L191 60 L195 78 L180 69 L165 78 L169 60 L155 48 L173 46Z"}]
]},
{title: "Story time", caption: "Bumble reads a book under the big tree.", shapes: [
["rect", "Tree trunk", {x: 60, y: 150, width: 34, height: 130}],
["circle", "Tree top", {cx: 77, cy: 110, r: 70}],
["path", "Left page", {d: "M180 180 Q230 160 270 185 L270 260 Q230 240 180 260Z"}],
["path", "Right page", {d: "M270 185 Q310 160 360 180 L360 260 Q310 240 270 260Z"}],
["ellipse", "Bee body", {cx: 330, cy: 80, rx: 42, ry: 30}],
["circle", "Bee head", {cx: 372, cy: 62, r: 23}],
["ellipse", "Bee wing", {cx: 318, cy: 50, rx: 21, ry: 12}],
["circle", "Sun", {cx: 390, cy: 40, r: 24}],
["path", "Grass", {d: "M0 300 Q110 282 220 300 T440 300 L440 320 L0 320Z"}]
]},
{title: "Rocket ride", caption: "Bumble blasts off in a rocket to the stars.", shapes: [
["path", "Rocket body", {d: "M170 205 Q150 90 220 25 Q290 90 270 205Z"}],
["circle", "Rocket window", {cx: 220, cy: 110, r: 32}],
["path", "Left fin", {d: "M170 150 L110 230 L170 205Z"}],
["path", "Right fin", {d: "M270 150 L330 230 L270 205Z"}],
["path", "Flame", {d: "M190 205 Q180 250 220 305 Q260 250 250 205Z"}],
["circle", "Planet", {cx: 65, cy: 70, r: 32}],
["ellipse", "Bee body", {cx: 350, cy: 250, rx: 42, ry: 30}],
["circle", "Bee head", {cx: 390, cy: 232, r: 23}],
["ellipse", "Bee wing", {cx: 338, cy: 222, rx: 21, ry: 12}],
["path", "Star", {d: "M90 200 L96 214 L112 216 L100 227 L103 243 L90 235 L77 243 L80 227 L68 216 L84 214Z"}]
]},
{title: "Rainbow day", caption: "After the rain, Bumble sees a rainbow.", shapes: [
["path", "Rainbow outer", {d: "M40 280 A180 180 0 0 1 400 280 L370 280 A150 150 0 0 0 70 280Z"}],
["path", "Rainbow middle", {d: "M70 280 A150 150 0 0 1 370 280 L340 280 A120 120 0 0 0 100 280Z"}],
["path", "Rainbow inner", {d: "M100 280 A120 120 0 0 1 340 280 L310 280 A90 90 0 0 0 130 280Z"}],
["circle", "Sun", {cx: 55, cy: 50, r: 26}],
["ellipse", "Cloud one", {cx: 340, cy: 55, rx: 50, ry: 20}],
["ellipse", "Cloud two", {cx: 120, cy: 70, rx: 40, ry: 16}],
["ellipse", "Bee body", {cx: 220, cy: 130, rx: 45, ry: 32}],
["circle", "Bee head", {cx: 265, cy: 110, r: 25}],
["ellipse", "Bee wing", {cx: 205, cy: 95, rx: 23, ry: 13}],
["circle", "Flower", {cx: 395, cy: 270, r: 20}]
]},
{title: "Your turn!", caption: "Draw your own Bumble here. What is Bumble doing today?", shapes: [
["rect", "Drawing frame", {x: 40, y: 30, width: 360, height: 230}],
["ellipse", "Little bee body", {cx: 90, cy: 90, rx: 30, ry: 22}],
["circle", "Little bee head", {cx: 120, cy: 76, r: 17}],
["ellipse", "Little bee wing", {cx: 82, cy: 64, rx: 15, ry: 9}],
["circle", "Sun", {cx: 370, cy: 70, r: 22}],
["path", "Pencil", {d: "M330 210 L370 180 L380 190 L340 220Z"}],
["path", "Star", {d: "M60 230 L65 242 L78 244 L68 252 L71 265 L60 258 L49 265 L52 252 L42 244 L55 242Z"}]
]}
];
const by = id => document.getElementById(id);
const ns = "http://www.w3.org/2000/svg";
const colors = [["Gold", "#f0bd36"], ["Red", "#ef4444"], ["Blue", "#3b82f6"], ["Green", "#34b76b"], ["Purple", "#a78bfa"], ["Pink", "#f9a8d4"], ["Orange", "#fb923c"], ["Brown", "#795548"], ["White", "#ffffff"]];
let color = colors[0][1];
let index = 0;
const fills = scenes.map(scene => scene.shapes.map(() => "#ffffff"));
const select = by("page");
for (const [name, value] of colors) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "swatch";
  b.style.backgroundColor = value;
  b.setAttribute("aria-label", name === "White" ? "White (eraser)" : name);
  b.setAttribute("aria-pressed", String(color === value));
  b.onclick = () => {
    color = value;
    for (const x of by("colors").children) x.setAttribute("aria-pressed", String(x === b));
    by("chosen").textContent = "Selected color: " + (name === "White" ? "White (eraser)" : name);
  };
  by("colors").append(b);
}
scenes.forEach((scene, i) => {
  const o = document.createElement("option");
  o.value = String(i);
  o.textContent = (i + 1) + ". " + scene.title;
  select.append(o);
});
function buildSvg(scene, saved) {
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 440 320");
  svg.setAttribute("role", "group");
  svg.setAttribute("aria-label", scene.title);
  scene.shapes.forEach(([tag, name, attrs], i) => {
    const shape = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attrs)) shape.setAttribute(key, String(value));
    if (tag === "text") shape.textContent = shape.getAttribute("data-text") || "";
    shape.setAttribute("fill", saved ? saved[i] : "#ffffff");
    shape.setAttribute("stroke", "#18212b");
    shape.setAttribute("stroke-width", tag === "text" ? 2 : 4);
    shape.setAttribute("stroke-linejoin", "round");
    shape.setAttribute("data-part", "");
    shape.setAttribute("tabindex", "0");
    shape.setAttribute("role", "button");
    shape.setAttribute("aria-label", "Color " + name);
    const paint = () => { shape.setAttribute("fill", color); if (saved) saved[i] = color; };
    shape.addEventListener("click", paint);
    shape.addEventListener("keydown", e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); paint(); } });
    svg.append(shape);
  });
  return svg;
}
function show(n) {
  if (!Number.isInteger(n) || n < 0 || n >= scenes.length) return;
  index = n;
  const scene = scenes[n];
  by("scene").replaceChildren(buildSvg(scene, fills[n]));
  select.value = String(n);
  by("page-status").textContent = "Page " + (n + 1) + " of " + scenes.length + " — " + scene.title;
  by("caption").textContent = scene.caption;
  by("previous").disabled = n === 0;
  by("next").disabled = n === scenes.length - 1;
}
by("previous").onclick = () => show(index - 1);
by("next").onclick = () => show(index + 1);
select.onchange = () => show(Number(select.value));
by("clear").onclick = () => { fills[index] = scenes[index].shapes.map(() => "#ffffff"); show(index); };
by("print").onclick = () => window.print();
by("print-book").onclick = () => {
  const book = by("print-book-pages");
  book.replaceChildren();
  scenes.forEach((scene, i) => {
    const page = document.createElement("div");
    page.className = "print-page";
    const heading = document.createElement("h2");
    heading.textContent = (i + 1) + ". " + scene.title;
    page.append(heading, buildSvg(scene, fills[i]));
    book.append(page);
  });
  document.body.classList.add("print-all");
  window.print();
};
window.addEventListener("afterprint", () => {
  document.body.classList.remove("print-all");
  by("print-book-pages").replaceChildren();
});
show(0);
})();
