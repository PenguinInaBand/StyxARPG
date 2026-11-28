import Phaser from 'phaser';

// Textures drawn in code: the floor, lighting, grain and small effects.
// These are "free" layers that sit over or under the art and aren't meant to be hand-drawn.

function canvas(scene: Phaser.Scene, key: string, w: number, h: number) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, w, h)!;
  return { tex, ctx: tex.getContext() };
}

export function makeTextures(scene: Phaser.Scene) {
  // Flagstones laid in uneven courses: rows of different heights, stones of different widths,
  // each row offset from the last. The tile is large (1024 px) and wraps seamlessly.
  {
    const S = 1024;
    const { tex, ctx } = canvas(scene, 'flags', S, S);
    let seed = 11;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    ctx.fillStyle = '#1c1511';
    ctx.fillRect(0, 0, S, S);
    const tones = ['#3b3129', '#41362d', '#372e26', '#3e342b', '#463a30', '#342b24', '#4a3e33'];
    const rows: number[] = [];
    let total = 0;
    while (total < S) { const h = 54 + Math.floor(rnd() * 56); rows.push(h); total += h; }
    rows[rows.length - 1] -= total - S;
    let y = 0;
    for (const h of rows) {
      let x = -Math.floor(rnd() * 140);
      while (x < S) {
        const w = Math.min(70 + Math.floor(rnd() * 120), S - x + 200);
        // Some stones are split into two smaller ones, so the joints between rows don't run in straight lines.
        const split = rnd() < 0.35 && h > 64 ? Math.floor(h * (0.35 + rnd() * 0.3)) : 0;
        const split2 = rnd() < 0.3 && w > 110 ? Math.floor(w * (0.4 + rnd() * 0.2)) : 0;
        for (const dx of [0, S, -S]) {
          if (split) { stone(x + dx, y, w, split); stone(x + dx, y + split, w, h - split); }
          else if (split2) { stone(x + dx, y, split2, h); stone(x + dx + split2, y, w - split2, h); }
          else stone(x + dx, y, w, h);
        }
        x += w;
      }
      y += h;
    }
    function stone(x: number, y: number, w: number, h: number) {
      if (x > S || x + w < 0) return;
      const j = () => (rnd() - 0.5) * 5;
      const g = 2.5;
      ctx.beginPath();
      ctx.moveTo(x + g + j(), y + g + j());
      ctx.lineTo(x + w - g + j(), y + g + j());
      ctx.lineTo(x + w - g + j(), y + h - g + j());
      ctx.lineTo(x + g + j(), y + h - g + j());
      ctx.closePath();
      ctx.fillStyle = tones[Math.floor(rnd() * tones.length)];
      ctx.fill();
      const grad = ctx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, 'rgba(150,125,100,0.16)');
      grad.addColorStop(0.5, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(8,5,3,0.3)');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.save();
      ctx.clip();
      for (let k = 0; k < (w * h) / 120; k++) {
        ctx.fillStyle = rnd() < 0.55 ? 'rgba(0,0,0,0.13)' : 'rgba(255,240,220,0.05)';
        ctx.fillRect(x + rnd() * w, y + rnd() * h, 1 + rnd() * 2.5, 1 + rnd() * 2.5);
      }
      if (rnd() < 0.3) {
        ctx.strokeStyle = 'rgba(12,8,5,0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        let cx = x + rnd() * w, cy = y + rnd() * h;
        ctx.moveTo(cx, cy);
        for (let s2 = 0; s2 < 5; s2++) { cx += (rnd() - 0.5) * 36; cy += (rnd() - 0.5) * 24; ctx.lineTo(cx, cy); }
        ctx.stroke();
      }
      if (rnd() < 0.12) {
        // a worn, darker patch
        const r = 10 + rnd() * 30;
        const px = x + rnd() * w, py = y + rnd() * h;
        const wg = ctx.createRadialGradient(px, py, 0, px, py, r);
        wg.addColorStop(0, 'rgba(10,6,4,0.35)'); wg.addColorStop(1, 'rgba(10,6,4,0)');
        ctx.fillStyle = wg;
        ctx.fillRect(px - r, py - r, r * 2, r * 2);
      }
      ctx.restore();
    }
    tex.refresh();
  }

  // Large soft patches of light and shadow, tiled at a different size from the stones so the floor never looks repeated.
  {
    const S = 512;
    const { tex, ctx } = canvas(scene, 'stains', S, S);
    let seed = 5;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 46; i++) {
      const x = rnd() * S, y = rnd() * S, r = 30 + rnd() * 110;
      const dark = rnd() < 0.65;
      for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
        const g = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        g.addColorStop(0, dark ? 'rgba(8,5,3,0.22)' : 'rgba(255,225,180,0.05)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
      }
    }
    tex.refresh();
  }

  // Torchlight: warm centre, dark edges. Stretched over the screen.
  {
    const S = 1024;
    const { tex, ctx } = canvas(scene, 'vignette', S, S);
    const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2 * 1.08);
    g.addColorStop(0, 'rgba(255,207,138,0.10)');
    // Kept light so enemies at the edges and corners stay readable.
    g.addColorStop(0.4, 'rgba(0,0,0,0)');
    g.addColorStop(0.85, 'rgba(8,5,3,0.32)');
    g.addColorStop(1, 'rgba(8,5,3,0.5)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    tex.refresh();
  }

  // Fresco grain.
  {
    const S = 256;
    const { tex, ctx } = canvas(scene, 'grain', S, S);
    const img = ctx.createImageData(S, S);
    for (let i = 0; i < S * S; i++) {
      const v = 180 + Math.random() * 75;
      img.data[i * 4] = v; img.data[i * 4 + 1] = v * 0.9; img.data[i * 4 + 2] = v * 0.75;
      img.data[i * 4 + 3] = Math.random() * 60;
    }
    ctx.putImageData(img, 0, 0);
    tex.refresh();
  }

  radial(scene, 'glow', 64, [[0, 'rgba(255,255,255,0.9)'], [0.35, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]);
  radial(scene, 'soulfire', 40, [[0, 'rgba(230,255,246,1)'], [0.3, 'rgba(124,196,174,0.9)'], [1, 'rgba(124,196,174,0)']]);
  // Oracle magic: sunlight is warm gold, lightning is cold white-blue.
  radial(scene, 'sunbolt', 36, [[0, 'rgba(255,252,235,1)'], [0.3, 'rgba(255,210,122,0.95)'], [0.65, 'rgba(255,160,60,0.4)'], [1, 'rgba(255,140,40,0)']]);
  // Psychopomp: black river water with a pale rim.
  radial(scene, 'styxbolt', 34, [[0, 'rgba(230,255,246,0.95)'], [0.25, 'rgba(124,196,174,0.9)'], [0.6, 'rgba(20,48,42,0.75)'], [1, 'rgba(10,24,21,0)']]);
  radial(scene, 'spark', 22, [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(190,225,255,0.9)'], [1, 'rgba(120,170,255,0)']]);

  // Javelin, facing up.
  {
    const { tex, ctx } = canvas(scene, 'javelin', 10, 60);
    const g = ctx.createLinearGradient(3, 0, 7, 0);
    g.addColorStop(0, '#5a3920'); g.addColorStop(0.5, '#c79a63'); g.addColorStop(1, '#4a2e18');
    ctx.fillStyle = g; ctx.fillRect(3.5, 12, 3, 48);
    ctx.fillStyle = '#c89344';
    ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(9, 13); ctx.lineTo(1, 13); ctx.closePath(); ctx.fill();
    tex.refresh();
  }

  // Huntress's arrow, facing up: silver head, dark shaft, grey-blue fletching.
  {
    const { tex, ctx } = canvas(scene, 'arrow', 8, 44);
    const g = ctx.createLinearGradient(2.5, 0, 5.5, 0);
    g.addColorStop(0, '#2a1c12'); g.addColorStop(0.5, '#8a6a48'); g.addColorStop(1, '#1e140c');
    ctx.fillStyle = g; ctx.fillRect(3, 8, 2, 34);
    ctx.fillStyle = '#e4e9f4';
    ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(7, 9); ctx.lineTo(1, 9); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8b9bc2';
    ctx.beginPath(); ctx.moveTo(3, 33); ctx.lineTo(0, 42); ctx.lineTo(3, 40); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(5, 33); ctx.lineTo(8, 42); ctx.lineTo(5, 40); ctx.closePath(); ctx.fill();
    tex.refresh();
  }

  // Styx wave, facing up.
  {
    const { tex, ctx } = canvas(scene, 'wave', 120, 48);
    const g = ctx.createLinearGradient(0, 0, 0, 48);
    g.addColorStop(0, 'rgba(230,255,246,0.95)'); g.addColorStop(0.4, 'rgba(124,196,174,0.8)'); g.addColorStop(1, 'rgba(29,61,55,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(4, 40); ctx.quadraticCurveTo(60, -16, 116, 40); ctx.quadraticCurveTo(60, 10, 4, 40); ctx.fill();
    tex.refresh();
  }

  // Chariot of Helios: a blazing arc of sunfire, facing up.
  {
    const { tex, ctx } = canvas(scene, 'chariot', 140, 60);
    const g = ctx.createLinearGradient(0, 0, 0, 60);
    g.addColorStop(0, 'rgba(255,252,235,1)'); g.addColorStop(0.35, 'rgba(255,200,90,0.9)'); g.addColorStop(1, 'rgba(200,90,20,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(4, 50); ctx.quadraticCurveTo(70, -20, 136, 50); ctx.quadraticCurveTo(70, 14, 4, 50); ctx.fill();
    tex.refresh();
  }

  // Obol coin.
  coin(scene, 'obol', '#fff1c2', '#e0b454', '#7a5518');
  coin(scene, 'toll', '#e6fff6', '#7cc4ae', '#1d3d37');

  // Healing draught.
  {
    const { tex, ctx } = canvas(scene, 'draught', 20, 26);
    ctx.fillStyle = '#d9cdb7'; ctx.fillRect(8, 1, 4, 6);
    const g = ctx.createRadialGradient(8, 13, 1, 10, 16, 10);
    g.addColorStop(0, '#f08a66'); g.addColorStop(1, '#6e1f10');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(10, 16, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2a120a'; ctx.lineWidth = 1.2; ctx.stroke();
    tex.refresh();
  }

  // Loot marker: a small diamond tinted by rarity.
  {
    const { tex, ctx } = canvas(scene, 'gem', 18, 18);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(18, 9); ctx.lineTo(9, 18); ctx.lineTo(0, 9); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
    tex.refresh();
  }

  // A vertical beam of light for heroic and unique drops (tinted by rarity).
  {
    const { tex, ctx } = canvas(scene, 'beam', 32, 256);
    const v = ctx.createLinearGradient(0, 0, 0, 256);
    v.addColorStop(0, 'rgba(255,255,255,0)'); v.addColorStop(0.7, 'rgba(255,255,255,0.55)'); v.addColorStop(1, 'rgba(255,255,255,0.9)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, 32, 256);
    ctx.globalCompositeOperation = 'destination-in';
    const h = ctx.createLinearGradient(0, 0, 32, 0);
    h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(0.5, 'rgba(0,0,0,1)'); h.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = h; ctx.fillRect(0, 0, 32, 256);
    ctx.globalCompositeOperation = 'source-over';
    tex.refresh();
  }

  // Soft round shadow for characters.
  radial(scene, 'shadow', 64, [[0, 'rgba(0,0,0,0.6)'], [0.6, 'rgba(0,0,0,0.35)'], [1, 'rgba(0,0,0,0)']]);
}

function radial(scene: Phaser.Scene, key: string, S: number, stops: [number, string][]) {
  const { tex, ctx } = canvas(scene, key, S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  for (const [o, c] of stops) g.addColorStop(o, c);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  tex.refresh();
}

function coin(scene: Phaser.Scene, key: string, hi: string, mid: string, lo: string) {
  const { tex, ctx } = canvas(scene, key, 16, 16);
  const g = ctx.createRadialGradient(5, 5, 1, 8, 8, 8);
  g.addColorStop(0, hi); g.addColorStop(0.5, mid); g.addColorStop(1, lo);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(8, 8, 7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = lo; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(8, 8, 4.5, 0, Math.PI * 2); ctx.stroke();
  tex.refresh();
}
