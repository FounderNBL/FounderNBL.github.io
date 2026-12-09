// Local-only art canvas. No exports, analytics, storage, or network writes.
(() => {
  "use strict";
  function mount(container, getColor) {
    const wrapper = document.createElement("div");
    wrapper.className = "family-art";
    const canvas = document.createElement("canvas");
    canvas.width = 1536;
    canvas.height = 1024;
    canvas.tabIndex = 0;
    canvas.setAttribute("aria-label", "Color Beans, Nova, Grey and Virgo. Tap an area or use arrow keys and press Enter.");
    const cursor = document.createElement("span");
    cursor.className = "art-cursor";
    cursor.setAttribute("aria-hidden", "true");
    const status = document.createElement("span");
    status.setAttribute("role", "status");
    status.className = "art-status";
    wrapper.append(canvas, cursor);
    container.replaceChildren(wrapper, status);
    const ctx = canvas.getContext("2d", {willReadFrequently:true});
    if (!ctx) { status.textContent = "The canvas is unavailable. Try the printable workbook."; return; }
    const art = new Image();
    art.decoding = "async";
    let original, position = [397, 255];
    const w = canvas.width, h = canvas.height;
    function showCursor() {
      cursor.style.left = (100 * position[0] / w) + "%";
      cursor.style.top = (100 * position[1] / h) + "%";
    }
    showCursor();
    art.onload = () => {
      ctx.drawImage(art, 0, 0, w, h);
      original = ctx.getImageData(0, 0, w, h).data;
      status.textContent = "Tap to color. On a keyboard, use the arrows and press Enter.";
    };
    art.onerror = () => { status.textContent = "This picture could not load. Try the printable workbook."; };
    art.src = "assets/nbl-kidz-family-coloring.png";
    function paint(x, y) {
      if (!original) return;
      const color = getColor();
      if (!/^#[a-f0-9]{6}$/i.test(color)) return;
      const rgb = [1,3,5].map(i => Number.parseInt(color.slice(i, i + 2), 16));
      const image = ctx.getImageData(0, 0, w, h);
      const pixels = image.data, seed = y * w + x;
      const channels = [0,1,2].map(c => pixels[4 * seed + c]);
      const seen = new Uint8Array(w * h), queue = new Int32Array(w * h);
      let head = 0, tail = 0;
      function add(i) {
        if (seen[i]) return;
        seen[i] = 1;
        const j = i * 4;
        if (original[j] < 161 || original[j + 1] < 161 || original[j + 2] < 161) return;
        if (channels.some((c, k) => Math.abs(c - pixels[j + k]) > 42)) return;
        queue[tail++] = i;
      }
      add(seed);
      while (head < tail) {
        const i = queue[head++], j = i * 4;
        for (let k = 0; k < 3; k++) pixels[j + k] = Math.round(rgb[k] * original[j + k] / 255);
        if (i % w) add(i - 1);
        if ((i + 1) % w) add(i + 1);
        if (i >= w) add(i - w);
        if (i < w * (h - 1)) add(i + w);
      }
      if (tail) { ctx.putImageData(image, 0, 0); status.textContent = "Color added."; }
      else status.textContent = "Try tapping inside a shape.";
    }
    canvas.addEventListener("click", e => {
      const bounds = canvas.getBoundingClientRect();
      position = [
        Math.min(w - 1, Math.max(0, Math.floor((e.clientX - bounds.left) * w / bounds.width))),
        Math.min(h - 1, Math.max(0, Math.floor((e.clientY - bounds.top) * h / bounds.height)))
      ];
      showCursor();
      paint(...position);
    });
    canvas.addEventListener("keydown", e => {
      const directions = {ArrowLeft:[-24,0],ArrowRight:[24,0],ArrowUp:[0,-24],ArrowDown:[0,24]};
      if (Object.hasOwn(directions, e.key)) {
        e.preventDefault();
        let [dx,dy] = directions[e.key];
        const ratio = e.shiftKey ? 0.25 : 1;
        position = [Math.min(w-1, Math.max(0, position[0] + dx*ratio)), Math.min(h-1, Math.max(0, position[1] + dy*ratio))];
        showCursor();
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        paint(...position);
      }
    });
  }
  window.NBLFamilyColoring = Object.freeze({mount});
})();
