import Phaser from 'phaser';

// Textures drawn in code: the floor, lighting, grain and small effects.
// These are "free" layers that sit over or under the art and aren't meant to be hand-drawn.

function canvas(scene: Phaser.Scene, key: string, w: number, h: number) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, w, h)!;
  return { tex, ctx: tex.getContext() };
}

export function makeTextures(scene: Phaser.Scene) {
  // Marble flagstones, 3 x 3 stones per tile with slight colour variation.
  {
    const S = 96;
    const { tex, ctx } = canvas(scene, 'flags', S * 3, S * 3);
    ctx.fillStyle = '#1f1813';
    ctx.fillRect(0, 0, S * 3, S * 3);
    const tones = ['#3b3129', '#41362d', '#372e26', '#3e342b', '#463a30'];
    let seed = 7;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        const x = i * S + 2, y = j * S + 2, w = S - 4, h = S - 4;
        ctx.fillStyle = tones[Math.floor(rnd() * tones.length)];
        ctx.fillRect(x, y, w, h);
        const g = ctx.createLinearGradient(x, y, x + w, y + h);
        g.addColorStop(0, 'rgba(120,100,80,0.18)');
        g.addColorStop(1, 'rgba(10,6,4,0.28)');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, w, h);
        for (let k = 0; k < 40; k++) {
          ctx.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,240,220,0.05)';
          ctx.fillRect(x + rnd() * w, y + rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
        }
        if (rnd() < 0.35) {
          ctx.strokeStyle = 'rgba(15,10,6,0.45)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          let cx = x + rnd() * w, cy = y + rnd() * h;
          ctx.moveTo(cx, cy);
          for (let s = 0; s < 4; s++) { cx += (rnd() - 0.5) * 30; cy += (rnd() - 0.5) * 30; ctx.lineTo(cx, cy); }
          ctx.stroke();
        }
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
    g.addColorStop(0.32, 'rgba(0,0,0,0)');
    g.addColorStop(0.75, 'rgba(8,5,3,0.55)');
    g.addColorStop(1, 'rgba(8,5,3,0.85)');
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

  // Styx wave, facing up.
  {
    const { tex, ctx } = canvas(scene, 'wave', 120, 48);
    const g = ctx.createLinearGradient(0, 0, 0, 48);
    g.addColorStop(0, 'rgba(230,255,246,0.95)'); g.addColorStop(0.4, 'rgba(124,196,174,0.8)'); g.addColorStop(1, 'rgba(29,61,55,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(4, 40); ctx.quadraticCurveTo(60, -16, 116, 40); ctx.quadraticCurveTo(60, 10, 4, 40); ctx.fill();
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
