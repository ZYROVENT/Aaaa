import * as THREE from 'three';

export interface TextureBank {
  voxelFloorAlbedo: THREE.CanvasTexture;
  voxelGrassAlbedo: THREE.CanvasTexture;
  voxelWallAlbedo: THREE.CanvasTexture;
  voxelBrickAlbedo: THREE.CanvasTexture;
  crateWoodAlbedo: THREE.CanvasTexture;
  containerAlbedo: THREE.CanvasTexture;
  sandbagAlbedo: THREE.CanvasTexture;
  steelDeckAlbedo: THREE.CanvasTexture;
  metalDoorAlbedo: THREE.CanvasTexture;
  hazardAlbedo: THREE.CanvasTexture;
  tntAlbedo: THREE.CanvasTexture;
  voxelArmorAlbedo: THREE.CanvasTexture;
  voxelClothAlbedo: THREE.CanvasTexture;
  woodGrain: THREE.CanvasTexture;
  bombsiteADecal: THREE.CanvasTexture;
  bombsiteBDecal: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  skyGradient: THREE.CanvasTexture;
  techFloorAlbedo: THREE.CanvasTexture;
  techWallAlbedo: THREE.CanvasTexture;
  serverRackAlbedo: THREE.CanvasTexture;
  techSkyGradient: THREE.CanvasTexture;
  concreteAlbedo: THREE.CanvasTexture;
  asphaltAlbedo: THREE.CanvasTexture;
  redBrickAlbedo: THREE.CanvasTexture;
  woodPlankAlbedo: THREE.CanvasTexture;
  rustMetalAlbedo: THREE.CanvasTexture;
  carbonTileAlbedo: THREE.CanvasTexture;
  cyberGridAlbedo: THREE.CanvasTexture;
  marbleAlbedo: THREE.CanvasTexture;
  stuccoWallAlbedo: THREE.CanvasTexture;
  facadeTileAlbedo: THREE.CanvasTexture;
  roofShingleAlbedo: THREE.CanvasTexture;
  sidewalkTileAlbedo: THREE.CanvasTexture;
  corrugatedMetalAlbedo: THREE.CanvasTexture;
  windowLitAlbedo: THREE.CanvasTexture;
  windowDarkAlbedo: THREE.CanvasTexture;
  // Expanded detailed textures (weapons, architecture, interiors & data maps)
  gunmetalAlbedo: THREE.CanvasTexture;
  gunmetalRoughness: THREE.CanvasTexture;
  polymerGripAlbedo: THREE.CanvasTexture;
  damascusAlbedo: THREE.CanvasTexture;
  brassGoldAlbedo: THREE.CanvasTexture;
  stoneAshlarAlbedo: THREE.CanvasTexture;
  curtainWallAlbedo: THREE.CanvasTexture;
  terracottaRoofAlbedo: THREE.CanvasTexture;
  drywallInteriorAlbedo: THREE.CanvasTexture;
  ceramicTileAlbedo: THREE.CanvasTexture;
  carpetPlushAlbedo: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  brickBump: THREE.CanvasTexture;
  woodPlankBump: THREE.CanvasTexture;
  clapboardSidingAlbedo: THREE.CanvasTexture;
  wallpaperInteriorAlbedo: THREE.CanvasTexture;
  darkWoodAlbedo: THREE.CanvasTexture;
  modernFacadeDarkAlbedo: THREE.CanvasTexture;
  artDecoStoneAlbedo: THREE.CanvasTexture;
  spanishPlasterAlbedo: THREE.CanvasTexture;
  kitchenBacksplashAlbedo: THREE.CanvasTexture;
  dispose: () => void;
}

export function createTextureBank(renderer: THREE.WebGLRenderer): TextureBank {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
  const created: THREE.Texture[] = [];

  const registerTex = (
    tex: THREE.CanvasTexture,
    isColor: boolean,
    repeatX = 1,
    repeatY = 1,
    pixelCrisp = true
  ) => {
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.magFilter = pixelCrisp ? THREE.NearestFilter : THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    created.push(tex);
    return tex;
  };

  // Deterministic pseudo-random helper for repeatable procedural patterns
  const hash2d = (x: number, y: number, seed = 1337): number => {
    let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };

  const makeCanvas = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return [c, c.getContext('2d')!];
  };

  const makePixelGrid = (
    grid: number,
    pxPerCell: number,
    paintCell: (gx: number, gy: number) => string
  ): HTMLCanvasElement => {
    const [c, ctx] = makeCanvas(grid * pxPerCell, grid * pxPerCell);
    for (let gy = 0; gy < grid; gy++) {
      for (let gx = 0; gx < grid; gx++) {
        ctx.fillStyle = paintCell(gx, gy);
        ctx.fillRect(gx * pxPerCell, gy * pxPerCell, pxPerCell, pxPerCell);
      }
    }
    return c;
  };

  // 1. Voxel Sandstone Tile Floor (32x32 rich beveled sandstone slabs)
  const floorCanvas = makePixelGrid(32, 8, (gx, gy) => {
    const border = gx === 0 || gy === 0 || gx === 31 || gy === 31;
    const midSeam = gx === 16 || gy === 16;
    const bevel = gx === 1 || gy === 1 || gx === 17 || gy === 17;
    const n = Math.round((hash2d(gx, gy, 11) - 0.5) * 18);
    const speckle = hash2d(gx, gy, 99) > 0.88 ? -14 : 0;
    const base = border || midSeam ? 152 : bevel ? 216 + n : 200 + n + speckle;
    return `rgb(${base},${Math.round(base * 0.86)},${Math.round(base * 0.67)})`;
  });
  const voxelFloorAlbedo = registerTex(new THREE.CanvasTexture(floorCanvas), true, 22, 22, true);

  // 2. Voxel Desert Turf / Lush Urban Grass (128x128 layered blades + earth speckles)
  const [grassC, grassCtx] = makeCanvas(128, 128);
  grassCtx.fillStyle = '#537b35';
  grassCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1600; i++) {
    const x = Math.floor(hash2d(i, 1, 21) * 128);
    const y = Math.floor(hash2d(i, 2, 21) * 128);
    const tone = hash2d(i, 3, 21);
    grassCtx.fillStyle =
      tone < 0.25 ? '#3f6226' : tone < 0.6 ? '#628d3e' : tone < 0.88 ? '#729e49' : '#85ad56';
    grassCtx.fillRect(x, y, 2, 4 + Math.floor(tone * 4));
  }
  const voxelGrassAlbedo = registerTex(new THREE.CanvasTexture(grassC), true, 28, 28, false);

  // 3. Voxel Sandstone Block Wall (64x64 with mortar & subtle weathering)
  const wallCanvas = makePixelGrid(32, 4, (gx, gy) => {
    const row = Math.floor(gy / 8);
    const colShift = row % 2 === 0 ? 0 : 8;
    const isHJoint = gy % 8 === 0;
    const isVJoint = (gx + colShift) % 16 === 0;
    const highlight = gy % 8 === 1;
    const blockHash = Math.round((hash2d(Math.floor((gx + colShift) / 16), row, 33) - 0.5) * 20);
    const grain = Math.round((hash2d(gx, gy, 34) - 0.5) * 10);
    const shade = isHJoint || isVJoint ? 142 : highlight ? 214 + blockHash : 196 + blockHash + grain;
    return `rgb(${shade},${Math.round(shade * 0.88)},${Math.round(shade * 0.7)})`;
  });
  const voxelWallAlbedo = registerTex(new THREE.CanvasTexture(wallCanvas), true, 2, 1, true);

  // 4. Voxel Stone Brick Citadel Wall
  const brickCanvas = makePixelGrid(32, 4, (gx, gy) => {
    const row = Math.floor(gy / 8);
    const colShift = row % 2 === 0 ? 0 : 8;
    const isJoint = gy % 8 === 0 || (gx + colShift) % 16 === 0;
    const blockVar = Math.round(hash2d(Math.floor((gx + colShift) / 16), row, 44) * 22);
    const grain = Math.round((hash2d(gx, gy, 45) - 0.5) * 8);
    const v = isJoint ? 60 : 94 + blockVar + grain;
    return `rgb(${v},${v + 6},${v + 15})`;
  });
  const voxelBrickAlbedo = registerTex(new THREE.CanvasTexture(brickCanvas), true, 2, 1, true);

  // 5. Military Wooden Crate (128x128 planks, framing, diagonal brace, stencil corners)
  const [crateC, crateCtx] = makeCanvas(128, 128);
  crateCtx.fillStyle = '#8b5e34';
  crateCtx.fillRect(0, 0, 128, 128);
  for (let py = 0; py < 128; py += 16) {
    crateCtx.fillStyle = (py / 16) % 2 === 0 ? '#966b40' : '#855a33';
    crateCtx.fillRect(0, py, 128, 14);
    crateCtx.fillStyle = '#5c3b1e';
    crateCtx.fillRect(0, py + 14, 128, 2);
  }
  for (let g = 0; g < 220; g++) {
    const gx = hash2d(g, 1, 51) * 128;
    const gy = hash2d(g, 2, 51) * 128;
    crateCtx.fillStyle = 'rgba(65,36,14,0.22)';
    crateCtx.fillRect(gx, gy, 18 + hash2d(g, 3, 51) * 22, 2);
  }
  // Diagonal brace
  crateCtx.save();
  crateCtx.translate(64, 64);
  crateCtx.rotate(Math.PI / 4);
  crateCtx.fillStyle = '#6f4824';
  crateCtx.fillRect(-82, -10, 164, 20);
  crateCtx.strokeStyle = '#472c14';
  crateCtx.lineWidth = 2;
  crateCtx.strokeRect(-82, -10, 164, 20);
  crateCtx.restore();
  // Frame & bolts
  crateCtx.strokeStyle = '#5c3b1e';
  crateCtx.lineWidth = 18;
  crateCtx.strokeRect(9, 9, 110, 110);
  crateCtx.fillStyle = '#334155';
  [12, 112].forEach((bx) =>
    [12, 112].forEach((by) => {
      crateCtx.beginPath();
      crateCtx.arc(bx, by, 3.5, 0, Math.PI * 2);
      crateCtx.fill();
    })
  );
  const crateWoodAlbedo = registerTex(new THREE.CanvasTexture(crateC), true, 1, 1, false);

  // 5b. Corrugated Steel Shipping Container (128x128)
  const [contC, contCtx] = makeCanvas(128, 128);
  contCtx.fillStyle = '#2b475c';
  contCtx.fillRect(0, 0, 128, 128);
  for (let rx = 8; rx < 120; rx += 8) {
    contCtx.fillStyle = '#1e3547';
    contCtx.fillRect(rx, 8, 3, 112);
    contCtx.fillStyle = '#3e627d';
    contCtx.fillRect(rx + 3, 8, 3, 112);
  }
  contCtx.fillStyle = '#d97706';
  contCtx.fillRect(0, 32, 128, 8);
  contCtx.strokeStyle = '#182430';
  contCtx.lineWidth = 10;
  contCtx.strokeRect(5, 5, 118, 118);
  const containerAlbedo = registerTex(new THREE.CanvasTexture(contC), true, 2, 1, false);

  // 5c. Tactical Sandbag Barrier (64x64 woven burlap seams)
  const sandCanvas = makePixelGrid(32, 4, (gx, gy) => {
    const row = Math.floor(gy / 8);
    const shift = row % 2 === 0 ? 0 : 8;
    const seam = gy % 8 === 0 || (gx + shift) % 16 === 0;
    if (seam) return '#665237';
    const weave = ((gx + gy) % 2 === 0 ? 6 : -6) + Math.round((hash2d(gx, gy, 55) - 0.5) * 14);
    return `rgb(${168 + weave},${142 + weave},${98 + Math.round(weave * 0.7)})`;
  });
  const sandbagAlbedo = registerTex(new THREE.CanvasTexture(sandCanvas), true, 2, 1, true);

  // 6. Industrial Steel Diamond-Plate Deck (128x128)
  const [steelC, steelCtx] = makeCanvas(128, 128);
  steelCtx.fillStyle = '#353f4e';
  steelCtx.fillRect(0, 0, 128, 128);
  steelCtx.strokeStyle = '#1f2732';
  steelCtx.lineWidth = 4;
  steelCtx.strokeRect(2, 2, 124, 124);
  for (let gy = 8; gy < 124; gy += 16) {
    for (let gx = 8; gx < 124; gx += 16) {
      steelCtx.save();
      steelCtx.translate(gx, gy);
      steelCtx.rotate(((gx + gy) / 16) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4);
      steelCtx.fillStyle = '#607084';
      steelCtx.fillRect(-4, -1.5, 8, 3);
      steelCtx.restore();
    }
  }
  const steelDeckAlbedo = registerTex(new THREE.CanvasTexture(steelC), true, 3, 3, false);

  // 7. Double Metal Doors (128x128)
  const [doorC, doorCtx] = makeCanvas(128, 128);
  doorCtx.fillStyle = '#3d4c3e';
  doorCtx.fillRect(0, 0, 128, 128);
  doorCtx.strokeStyle = '#222b23';
  doorCtx.lineWidth = 10;
  doorCtx.strokeRect(5, 5, 118, 118);
  doorCtx.fillStyle = '#29352b';
  doorCtx.fillRect(16, 16, 96, 40);
  doorCtx.fillRect(16, 72, 96, 40);
  doorCtx.fillStyle = '#586959';
  doorCtx.fillRect(102, 56, 8, 18);
  const metalDoorAlbedo = registerTex(new THREE.CanvasTexture(doorC), true, 1, 1, false);

  // 8. Hazard Stripes (128x128 diagonal industrial stripes + scuffing)
  const [hazC, hazCtx] = makeCanvas(128, 128);
  hazCtx.fillStyle = '#191e26';
  hazCtx.fillRect(0, 0, 128, 128);
  hazCtx.fillStyle = '#eab308';
  for (let i = -128; i < 256; i += 32) {
    hazCtx.beginPath();
    hazCtx.moveTo(i, 0);
    hazCtx.lineTo(i + 16, 0);
    hazCtx.lineTo(i - 112, 128);
    hazCtx.lineTo(i - 128, 128);
    hazCtx.closePath();
    hazCtx.fill();
  }
  for (let s = 0; s < 160; s++) {
    hazCtx.fillStyle = 'rgba(0,0,0,0.16)';
    hazCtx.fillRect(hash2d(s, 1, 71) * 128, hash2d(s, 2, 71) * 128, 6, 2);
  }
  const hazardAlbedo = registerTex(new THREE.CanvasTexture(hazC), true, 3, 1, false);

  // 9. Explosive TNT Crate (256x256 crisp tactical dynamite crate)
  const [tntCanvas, tCtx] = makeCanvas(256, 256);
  tCtx.fillStyle = '#991b1b';
  tCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) {
    const sx = i * 32;
    tCtx.fillStyle = '#7f1d1d';
    tCtx.fillRect(sx, 0, 4, 256);
    tCtx.fillStyle = '#b91c1c';
    tCtx.fillRect(sx + 4, 0, 6, 256);
    tCtx.fillStyle = '#dc2626';
    tCtx.fillRect(sx + 10, 0, 12, 256);
    tCtx.fillStyle = '#ef4444';
    tCtx.fillRect(sx + 13, 0, 5, 256);
    tCtx.fillStyle = '#991b1b';
    tCtx.fillRect(sx + 22, 0, 10, 256);
  }
  tCtx.fillStyle = '#291c14';
  tCtx.fillRect(0, 0, 256, 24);
  tCtx.fillRect(0, 232, 256, 24);
  tCtx.fillStyle = '#4a3222';
  tCtx.fillRect(0, 4, 256, 14);
  tCtx.fillRect(0, 238, 256, 14);
  tCtx.fillStyle = '#27272a';
  tCtx.fillRect(0, 0, 14, 256);
  tCtx.fillRect(242, 0, 14, 256);
  for (let rx = 24; rx <= 232; rx += 52) {
    tCtx.fillStyle = '#94a3b8';
    tCtx.fillRect(rx, 9, 6, 6);
    tCtx.fillRect(rx, 241, 6, 6);
  }
  tCtx.fillStyle = '#18181b';
  tCtx.fillRect(0, 74, 256, 10);
  tCtx.fillRect(0, 172, 256, 10);
  tCtx.fillStyle = '#52525b';
  tCtx.fillRect(0, 76, 256, 4);
  tCtx.fillRect(0, 174, 256, 4);
  tCtx.fillStyle = '#f1f5f9';
  tCtx.fillRect(14, 84, 228, 88);
  tCtx.fillStyle = '#e2e8f0';
  tCtx.fillRect(14, 152, 228, 20);
  for (let hx = 14; hx < 46; hx += 12) {
    tCtx.fillStyle = '#eab308';
    tCtx.fillRect(hx, 84, 6, 88);
    tCtx.fillStyle = '#18181b';
    tCtx.fillRect(hx + 6, 84, 6, 88);
  }
  for (let hx = 210; hx < 242; hx += 12) {
    tCtx.fillStyle = '#18181b';
    tCtx.fillRect(hx, 84, 6, 88);
    tCtx.fillStyle = '#eab308';
    tCtx.fillRect(hx + 6, 84, 6, 88);
  }
  tCtx.fillStyle = '#94a3b8';
  tCtx.font = 'bold 62px monospace';
  tCtx.textAlign = 'center';
  tCtx.textBaseline = 'middle';
  tCtx.fillText('TNT', 131, 131);
  tCtx.fillStyle = '#0f172a';
  tCtx.fillText('TNT', 128, 128);
  tCtx.fillStyle = '#dc2626';
  tCtx.fillRect(58, 92, 140, 4);
  tCtx.fillRect(58, 160, 140, 4);
  const tntAlbedo = registerTex(new THREE.CanvasTexture(tntCanvas), true, 1, 1, true);

  // 10. Voxel Character Tactical Armor & Ripstop Cloth (64x64)
  const armorCanvas = makePixelGrid(32, 4, (gx, gy) => {
    const edge = gx <= 1 || gy <= 1 || gx >= 30 || gy >= 30;
    const molle = gy % 6 === 0 && gx >= 4 && gx <= 27 && gx % 4 !== 0;
    if (edge) return '#b9c4d2';
    if (molle) return '#c8d2df';
    return (gx * 7 + gy * 11) % 5 === 0 ? '#eef2f6' : '#dfe6ee';
  });
  const voxelArmorAlbedo = registerTex(new THREE.CanvasTexture(armorCanvas), true, 1, 1, true);

  const clothCanvas = makePixelGrid(32, 4, (gx, gy) => {
    const ripstop = gx % 4 === 0 || gy % 4 === 0;
    if (ripstop) return '#c6cfd9';
    return (gx + gy) % 2 === 0 ? '#dde3eb' : '#d0d7e1';
  });
  const voxelClothAlbedo = registerTex(new THREE.CanvasTexture(clothCanvas), true, 2, 2, true);

  // 11. Rich Walnut Wood Grain (128x128 smooth anisotropic wood rings for AK-47, RPG, Axe)
  const [woodC, woodCtx] = makeCanvas(128, 128);
  woodCtx.fillStyle = '#753c1b';
  woodCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y++) {
    const wave = Math.sin(y * 0.24) * 14 + Math.cos(y * 0.08) * 10;
    const tone = Math.round(wave + (hash2d(1, y, 81) - 0.5) * 12);
    woodCtx.fillStyle = `rgb(${114 + tone},${58 + Math.round(tone * 0.55)},${26 + Math.round(tone * 0.25)})`;
    woodCtx.fillRect(0, y, 128, 1);
  }
  for (let i = 0; i < 80; i++) {
    const x = hash2d(i, 1, 82) * 128;
    const y = hash2d(i, 2, 82) * 128;
    woodCtx.fillStyle = 'rgba(42,18,6,0.28)';
    woodCtx.fillRect(x, y, 24 + hash2d(i, 3, 82) * 32, 1.5);
  }
  const woodGrain = registerTex(new THREE.CanvasTexture(woodC), true, 2, 2, false);

  // 12. Bombsite Stencils
  const makeSiteDecal = (letter: string) => {
    const [c, ctx] = makeCanvas(128, 128);
    ctx.clearRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.88)';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 108, 108);
    ctx.fillStyle = 'rgba(220, 38, 38, 0.88)';
    ctx.font = 'bold 76px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, 64, 68);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    created.push(tex);
    return tex;
  };
  const bombsiteADecal = makeSiteDecal('A');
  const bombsiteBDecal = makeSiteDecal('B');

  // 13. Contact Shadow
  const [shCanvas, shCtx] = makeCanvas(64, 64);
  const shGrad = shCtx.createRadialGradient(32, 32, 6, 32, 32, 30);
  shGrad.addColorStop(0, 'rgba(0,0,0,0.52)');
  shGrad.addColorStop(0.65, 'rgba(0,0,0,0.22)');
  shGrad.addColorStop(1, 'rgba(0,0,0,0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 64, 64);
  const contactShadow = new THREE.CanvasTexture(shCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;
  created.push(contactShadow);

  // 14. Sky Dome Gradient
  const [skyCanvas, skCtx] = makeCanvas(16, 256);
  const skyGrad = skCtx.createLinearGradient(0, 0, 0, 256);
  skyGrad.addColorStop(0.0, '#1e60ad');
  skyGrad.addColorStop(0.38, '#4f96d9');
  skyGrad.addColorStop(0.62, '#99ccf0');
  skyGrad.addColorStop(0.78, '#e3d6be');
  skyGrad.addColorStop(1.0, '#b59a74');
  skCtx.fillStyle = skyGrad;
  skCtx.fillRect(0, 0, 16, 256);
  const skyGradient = new THREE.CanvasTexture(skyCanvas);
  skyGradient.colorSpace = THREE.SRGBColorSpace;
  skyGradient.needsUpdate = true;
  created.push(skyGradient);

  // 15. Cyber Nexus Tech Floor
  const techFloorCanvas = makePixelGrid(32, 4, (gx, gy) => {
    const border = gx === 0 || gy === 0 || gx === 31 || gy === 31;
    if (border) return '#153a52';
    const circuit = (gx === 8 && gy >= 8 && gy <= 22) || (gy === 22 && gx >= 8 && gx <= 20);
    if (circuit) return '#124e66';
    const n = Math.round((hash2d(gx, gy, 101) - 0.5) * 10);
    const base = 24 + n;
    return `rgb(${base},${base + 6},${base + 14})`;
  });
  const techFloorAlbedo = registerTex(new THREE.CanvasTexture(techFloorCanvas), true, 26, 26, true);

  // 16. Cyber Nexus Brushed Titanium Wall
  const techWallCanvas = makePixelGrid(32, 4, (gx, gy) => {
    const panelEdge = gx === 0 || gx === 31 || gy === 0 || gy === 16 || gy === 31;
    if (panelEdge) return '#161e29';
    const vent = gy >= 6 && gy <= 10 && gx >= 6 && gx <= 24 && gx % 2 === 0;
    if (vent) return '#1e2c3d';
    const strip = gy === 24 && gx >= 4 && gx <= 27;
    if (strip) return '#0ea5e9';
    const n = Math.round((hash2d(gx, gy, 102) - 0.5) * 10);
    const c = 44 + n;
    return `rgb(${c},${c + 8},${c + 18})`;
  });
  const techWallAlbedo = registerTex(new THREE.CanvasTexture(techWallCanvas), true, 2, 1, true);

  // 17. Glowing Server Rack Front Face
  const rackCanvas = makePixelGrid(16, 16, (gx, gy) => {
    const frame = gx <= 1 || gx >= 14 || gy === 0 || gy === 15;
    if (frame) return '#0c1118';
    const bladeSep = gy % 2 === 1;
    if (bladeSep) return '#161f2c';
    if (gx === 3 || gx === 4) {
      return (gy * 7 + gx) % 3 === 0 ? '#22d3ee' : '#10b981';
    }
    if (gx === 11 && gy % 4 === 0) return '#f59e0b';
    return gx >= 6 && gx <= 12 ? '#1d2838' : '#131a24';
  });
  const serverRackAlbedo = registerTex(new THREE.CanvasTexture(rackCanvas), true, 1, 2, true);

  // 18. Cyber Dusk Sky Dome
  const [techSkyCanvas, tskCtx] = makeCanvas(16, 256);
  const techGrad = tskCtx.createLinearGradient(0, 0, 0, 256);
  techGrad.addColorStop(0.0, '#040914');
  techGrad.addColorStop(0.38, '#0b1930');
  techGrad.addColorStop(0.66, '#143252');
  techGrad.addColorStop(0.84, '#1b4965');
  techGrad.addColorStop(1.0, '#0d1826');
  tskCtx.fillStyle = techGrad;
  tskCtx.fillRect(0, 0, 16, 256);
  const techSkyGradient = new THREE.CanvasTexture(techSkyCanvas);
  techSkyGradient.colorSpace = THREE.SRGBColorSpace;
  techSkyGradient.needsUpdate = true;
  created.push(techSkyGradient);

  // 19. Hormigón Arquitectónico (256x256 crisp cast-in-place slabs, weathering, aggregate & bump)
  const [concC, concCtx] = makeCanvas(256, 256);
  const [concBC, concBCtx] = makeCanvas(256, 256);
  concCtx.fillStyle = '#9aa3ae';
  concCtx.fillRect(0, 0, 256, 256);
  concBCtx.fillStyle = '#828282';
  concBCtx.fillRect(0, 0, 256, 256);
  // Subtle panel variation across 4 formwork slabs
  for (let py = 0; py < 2; py++) {
    for (let px = 0; px < 2; px++) {
      const tint = Math.round((hash2d(px, py, 205) - 0.5) * 14);
      const base = 152 + tint;
      concCtx.fillStyle = `rgb(${base},${base + 6},${base + 14})`;
      concCtx.fillRect(px * 128 + 2, py * 128 + 2, 124, 124);
      // Soft top-edge specular & bottom rain shadow
      const g = concCtx.createLinearGradient(0, py * 128, 0, (py + 1) * 128);
      g.addColorStop(0, 'rgba(255,255,255,0.08)');
      g.addColorStop(0.14, 'rgba(255,255,255,0)');
      g.addColorStop(0.86, 'rgba(15,23,42,0)');
      g.addColorStop(1, 'rgba(15,23,42,0.14)');
      concCtx.fillStyle = g;
      concCtx.fillRect(px * 128 + 2, py * 128 + 2, 124, 124);
    }
  }
  for (let i = 0; i < 3600; i++) {
    const x = hash2d(i, 1, 201) * 256;
    const y = hash2d(i, 2, 201) * 256;
    const d = Math.round((hash2d(i, 3, 201) - 0.5) * 26);
    const sz = hash2d(i, 4, 201) > 0.72 ? 3 : 2;
    concCtx.fillStyle = d > 0 ? `rgba(255,255,255,${d * 0.006})` : `rgba(15,23,42,${-d * 0.008})`;
    concCtx.fillRect(x, y, sz, sz);
    concBCtx.fillStyle = `rgb(${128 + d * 2},${128 + d * 2},${128 + d * 2})`;
    concBCtx.fillRect(x, y, sz, sz);
  }
  // Crisp bevel seams & formwork tie-rod recesses
  concCtx.strokeStyle = '#5c6674';
  concCtx.lineWidth = 3;
  concCtx.strokeRect(1.5, 1.5, 253, 125);
  concCtx.strokeRect(1.5, 129.5, 253, 125);
  concCtx.beginPath();
  concCtx.moveTo(128, 0);
  concCtx.lineTo(128, 256);
  concCtx.stroke();
  concBCtx.strokeStyle = '#2e2e2e';
  concBCtx.lineWidth = 3;
  concBCtx.strokeRect(1.5, 1.5, 253, 125);
  concBCtx.strokeRect(1.5, 129.5, 253, 125);
  [28, 100, 156, 228].forEach((tx) =>
    [32, 96, 160, 224].forEach((ty) => {
      concCtx.fillStyle = '#47505c';
      concCtx.beginPath();
      concCtx.arc(tx, ty, 3.2, 0, Math.PI * 2);
      concCtx.fill();
      concCtx.fillStyle = 'rgba(255,255,255,0.22)';
      concCtx.beginPath();
      concCtx.arc(tx + 0.8, ty + 0.8, 1.4, 0, Math.PI * 2);
      concCtx.fill();
      concBCtx.fillStyle = '#242424';
      concBCtx.beginPath();
      concBCtx.arc(tx, ty, 3.2, 0, Math.PI * 2);
      concBCtx.fill();
    })
  );
  const concreteAlbedo = registerTex(new THREE.CanvasTexture(concC), true, 2, 2, false);
  const concreteBump = registerTex(new THREE.CanvasTexture(concBC), false, 2, 2, false);

  // 20. Asfalto Urbano (256x256 realistic tarmac aggregate + worn tire tracks & crisp lane dashes)
  const [aspC, aspCtx] = makeCanvas(256, 256);
  aspCtx.fillStyle = '#282d35';
  aspCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const x = hash2d(i, 1, 301) * 256;
    const y = hash2d(i, 2, 301) * 256;
    const v = 32 + Math.round(hash2d(i, 3, 301) * 32);
    aspCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    aspCtx.fillRect(x, y, 2, 2);
  }
  aspCtx.fillStyle = 'rgba(12,15,20,0.3)';
  aspCtx.fillRect(32, 0, 52, 256);
  aspCtx.fillRect(172, 0, 52, 256);
  aspCtx.fillStyle = '#d4dce6';
  aspCtx.fillRect(122, 24, 12, 74);
  aspCtx.fillRect(122, 154, 12, 74);
  const asphaltAlbedo = registerTex(new THREE.CanvasTexture(aspC), true, 6, 6, false);

  // 21. Ladrillo Rojo Clásico (256x256 rich kiln-fired bricks, recessed mortar, surface texture & bump)
  const [rbC, rbCtx] = makeCanvas(256, 256);
  const [rbBC, rbBCtx] = makeCanvas(256, 256);
  rbCtx.fillStyle = '#beb5a8';
  rbCtx.fillRect(0, 0, 256, 256);
  rbBCtx.fillStyle = '#323232';
  rbBCtx.fillRect(0, 0, 256, 256);
  const brickH = 24;
  const brickW = 56;
  for (let row = 0; row < 11; row++) {
    const shift = (row % 2) * (brickW / 2);
    for (let col = -1; col < 6; col++) {
      const bx = col * brickW + shift;
      const by = row * brickH;
      const tone = Math.round((hash2d(col + 10, row, 401) - 0.5) * 44);
      const warm = Math.round((hash2d(col + 3, row + 7, 402) - 0.5) * 22);
      const r = Math.min(210, Math.max(108, 158 + tone));
      const g = Math.min(105, Math.max(40, 64 + Math.round(tone * 0.48) + Math.round(warm * 0.35)));
      const b = Math.min(82, Math.max(30, 48 + Math.round(tone * 0.32)));
      rbCtx.fillStyle = `rgb(${r},${g},${b})`;
      rbCtx.fillRect(bx + 2.5, by + 2.5, brickW - 5, brickH - 5);
      // Top bevel highlight & lower shadow lip
      rbCtx.fillStyle = 'rgba(255,220,190,0.18)';
      rbCtx.fillRect(bx + 3, by + 3, brickW - 6, 3);
      rbCtx.fillStyle = 'rgba(25,10,6,0.22)';
      rbCtx.fillRect(bx + 3, by + brickH - 5, brickW - 6, 2.5);
      // Kiln micro-speckles on brick face
      for (let s = 0; s < 5; s++) {
        const sx = bx + 4 + hash2d(col * 7 + s, row, 409) * (brickW - 10);
        const sy = by + 4 + hash2d(row * 7 + s, col, 410) * (brickH - 10);
        rbCtx.fillStyle = s % 2 === 0 ? 'rgba(30,14,10,0.18)' : 'rgba(240,190,150,0.14)';
        rbCtx.fillRect(sx, sy, 4, 2);
      }
      const bVal = Math.min(240, Math.max(155, 198 + tone));
      rbBCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      rbBCtx.fillRect(bx + 2.5, by + 2.5, brickW - 5, brickH - 5);
    }
  }
  const redBrickAlbedo = registerTex(new THREE.CanvasTexture(rbC), true, 2, 1, false);
  const brickBump = registerTex(new THREE.CanvasTexture(rbBC), false, 2, 1, false);

  // 22. Tablones de Madera Clara (256x256 oak floorboards with flowing organic grain, knots & bump)
  const [wpC, wpCtx] = makeCanvas(256, 256);
  const [wpBC, wpBCtx] = makeCanvas(256, 256);
  wpCtx.fillStyle = '#b17c48';
  wpCtx.fillRect(0, 0, 256, 256);
  wpBCtx.fillStyle = '#909090';
  wpBCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const py = row * 32;
    const shift = ((row * 3) % 4) * 64;
    const tint = Math.round((hash2d(row, 3, 501) - 0.5) * 28);
    const r = 178 + tint;
    const g = 124 + Math.round(tint * 0.72);
    const b = 74 + Math.round(tint * 0.5);
    wpCtx.fillStyle = `rgb(${r},${g},${b})`;
    wpCtx.fillRect(0, py, 256, 30);
    // Subtle satin highlight along top edge of each plank
    wpCtx.fillStyle = 'rgba(255,236,204,0.14)';
    wpCtx.fillRect(0, py + 1, 256, 4);
    // Flowing organic wood grain fibers
    for (let f = 0; f < 16; f++) {
      const fy = py + 2 + f * 1.7;
      wpCtx.strokeStyle = f % 3 === 0 ? 'rgba(82,46,16,0.2)' : 'rgba(255,220,175,0.1)';
      wpCtx.lineWidth = 1.2;
      wpCtx.beginPath();
      wpCtx.moveTo(0, fy);
      for (let x = 16; x <= 256; x += 32) {
        const wave = Math.sin(x * 0.03 + row * 1.7 + f * 0.4) * 1.6;
        wpCtx.lineTo(x, fy + wave);
      }
      wpCtx.stroke();
    }
    // Occasional wood knot
    if (hash2d(row, 9, 505) > 0.45) {
      const kx = 36 + hash2d(row, 10, 505) * 184;
      const ky = py + 15;
      wpCtx.fillStyle = 'rgba(72,38,14,0.36)';
      wpCtx.beginPath();
      wpCtx.ellipse(kx, ky, 7, 3.2, 0.08, 0, Math.PI * 2);
      wpCtx.fill();
    }
    // Crisp dark plank groove & end-butt seam
    wpCtx.fillStyle = '#4e3118';
    wpCtx.fillRect(0, py + 30, 256, 2);
    wpCtx.fillRect(shift, py, 2, 32);
    wpBCtx.fillStyle = '#2c2c2c';
    wpBCtx.fillRect(0, py + 30, 256, 2);
    wpBCtx.fillRect(shift, py, 2, 32);
  }
  const woodPlankAlbedo = registerTex(new THREE.CanvasTexture(wpC), true, 2, 2, false);
  const woodPlankBump = registerTex(new THREE.CanvasTexture(wpBC), false, 2, 2, false);

  // 23. Chapa Oxidada Industrial (128x128)
  const [rustC, rustCtx] = makeCanvas(128, 128);
  rustCtx.fillStyle = '#475569';
  rustCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 420; i++) {
    const x = hash2d(i, 1, 601) * 128;
    const y = hash2d(i, 2, 601) * 128;
    const sz = 4 + hash2d(i, 3, 601) * 10;
    rustCtx.fillStyle = hash2d(i, 4, 601) > 0.45 ? 'rgba(154,64,28,0.45)' : 'rgba(120,48,22,0.5)';
    rustCtx.fillRect(x, y, sz, sz * 0.7);
  }
  rustCtx.strokeStyle = '#272424';
  rustCtx.lineWidth = 6;
  rustCtx.strokeRect(3, 3, 122, 122);
  const rustMetalAlbedo = registerTex(new THREE.CanvasTexture(rustC), true, 2, 1, false);

  // 24. Fibra de Carbono Táctica (64x64 woven twill)
  const carbonCanvas = makePixelGrid(16, 4, (gx, gy) => {
    const weave = (gx + gy) % 4 < 2;
    return weave ? '#141820' : '#252d3a';
  });
  const carbonTileAlbedo = registerTex(new THREE.CanvasTexture(carbonCanvas), true, 3, 3, false);

  // 25. Rejilla Neón Cyber
  const cyberGridCanvas = makePixelGrid(16, 8, (gx, gy) => {
    const outer = gx === 0 || gy === 0 || gx === 15 || gy === 15;
    if (outer) return '#06b6d4';
    const inner = gx === 8 || gy === 8;
    if (inner) return '#164e63';
    return '#0b1322';
  });
  const cyberGridAlbedo = registerTex(new THREE.CanvasTexture(cyberGridCanvas), true, 4, 4, true);

  // 26. Mármol Calacatta Pulido (256x256 veined luxury marble tiles with subtle warm gold veining)
  const [marC, marCtx] = makeCanvas(256, 256);
  marCtx.fillStyle = '#f4f6f9';
  marCtx.fillRect(0, 0, 256, 256);
  for (let v = 0; v < 14; v++) {
    marCtx.strokeStyle =
      v % 4 === 0 ? 'rgba(180,152,102,0.22)' : 'rgba(130,148,170,0.28)';
    marCtx.lineWidth = v % 3 === 0 ? 2.4 : 1.1;
    marCtx.beginPath();
    let vx = hash2d(v, 1, 701) * 256;
    let vy = 0;
    marCtx.moveTo(vx, vy);
    for (let s = 1; s <= 10; s++) {
      vx += (hash2d(v, s + 2, 701) - 0.5) * 44;
      vy = (s / 10) * 256;
      marCtx.lineTo(vx, vy);
    }
    marCtx.stroke();
  }
  marCtx.strokeStyle = '#cbd5e1';
  marCtx.lineWidth = 2.5;
  marCtx.strokeRect(1.5, 1.5, 253, 253);
  marCtx.beginPath();
  marCtx.moveTo(128, 0);
  marCtx.lineTo(128, 256);
  marCtx.moveTo(0, 128);
  marCtx.lineTo(256, 128);
  marCtx.stroke();
  const marbleAlbedo = registerTex(new THREE.CanvasTexture(marC), true, 2, 2, false);

  // 27. Estuco Urbano (256x256 warm hand-troweled stucco plaster with crisp architectural bands)
  const [stuC, stuCtx] = makeCanvas(256, 256);
  stuCtx.fillStyle = '#dfd3be';
  stuCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3600; i++) {
    const x = hash2d(i, 1, 801) * 256;
    const y = hash2d(i, 2, 801) * 256;
    const d = Math.round((hash2d(i, 3, 801) - 0.5) * 24);
    stuCtx.fillStyle = `rgb(${224 + d},${212 + d},${190 + d})`;
    stuCtx.fillRect(x, y, 5, 3);
  }
  stuCtx.fillStyle = '#c5b79f';
  stuCtx.fillRect(0, 0, 256, 10);
  stuCtx.fillRect(0, 244, 256, 12);
  stuCtx.fillStyle = 'rgba(255,250,240,0.22)';
  stuCtx.fillRect(0, 10, 256, 3);
  const stuccoWallAlbedo = registerTex(new THREE.CanvasTexture(stuC), true, 2, 1, false);

  // 28. Paneles de Fachada Comercial (256x256 sleek architectural aluminum & stone composite cladding)
  const [facC, facCtx] = makeCanvas(256, 256);
  facCtx.fillStyle = '#475569';
  facCtx.fillRect(0, 0, 256, 256);
  for (let py = 0; py < 256; py += 64) {
    for (let px = 0; px < 256; px += 128) {
      const n = Math.round((hash2d(px, py, 901) - 0.5) * 16);
      const grad = facCtx.createLinearGradient(px, py, px, py + 60);
      grad.addColorStop(0, `rgb(${98 + n},${112 + n},${130 + n})`);
      grad.addColorStop(1, `rgb(${78 + n},${92 + n},${110 + n})`);
      facCtx.fillStyle = grad;
      facCtx.fillRect(px + 3, py + 3, 122, 58);
      facCtx.fillStyle = 'rgba(255,255,255,0.12)';
      facCtx.fillRect(px + 3, py + 3, 122, 4);
      facCtx.fillStyle = 'rgba(15,23,42,0.22)';
      facCtx.fillRect(px + 3, py + 58, 122, 3);
    }
  }
  const facadeTileAlbedo = registerTex(new THREE.CanvasTexture(facC), true, 2, 2, false);

  // 29. Teja de Pizarra Oscura (256x256 layered slate shingles with cast shadow edges & mineral grain)
  const [roofC, roofCtx] = makeCanvas(256, 256);
  roofCtx.fillStyle = '#2c2224';
  roofCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 10; row++) {
    const sy = row * 26;
    const shift = (row % 2) * 22;
    for (let sx = -24; sx < 280; sx += 44) {
      const n = Math.round((hash2d(sx + 20, row, 910) - 0.5) * 24);
      roofCtx.fillStyle = `rgb(${84 + n},${68 + Math.round(n * 0.7)},${72 + Math.round(n * 0.6)})`;
      roofCtx.fillRect(sx + shift + 2, sy + 2, 40, 22);
      roofCtx.fillStyle = 'rgba(255,255,255,0.1)';
      roofCtx.fillRect(sx + shift + 2, sy + 2, 40, 2.5);
      roofCtx.fillStyle = '#1d1517';
      roofCtx.fillRect(sx + shift, sy + 23, 44, 3);
    }
  }
  const roofShingleAlbedo = registerTex(new THREE.CanvasTexture(roofC), true, 3, 2, false);

  // 30. Losas de Acera (256x256 crisp concrete sidewalk blocks with subtle expansion joints)
  const [swC, swCtx] = makeCanvas(256, 256);
  swCtx.fillStyle = '#8b97a8';
  swCtx.fillRect(0, 0, 256, 256);
  for (let py = 0; py < 256; py += 128) {
    for (let px = 0; px < 256; px += 128) {
      const n = Math.round((hash2d(px, py, 920) - 0.5) * 16);
      swCtx.fillStyle = `rgb(${160 + n},${168 + n},${178 + n})`;
      swCtx.fillRect(px + 3, py + 3, 122, 122);
      swCtx.fillStyle = 'rgba(255,255,255,0.1)';
      swCtx.fillRect(px + 3, py + 3, 122, 3);
    }
  }
  for (let i = 0; i < 1400; i++) {
    swCtx.fillStyle = 'rgba(30,41,59,0.08)';
    swCtx.fillRect(hash2d(i, 1, 921) * 256, hash2d(i, 2, 921) * 256, 2, 2);
  }
  const sidewalkTileAlbedo = registerTex(new THREE.CanvasTexture(swC), true, 4, 4, false);

  // 31. Chapa Ondulada Industrial (128x128)
  const [corC, corCtx] = makeCanvas(128, 128);
  for (let x = 0; x < 128; x++) {
    const wave = Math.sin((x / 128) * Math.PI * 16) * 20;
    const c = Math.round(92 + wave);
    corCtx.fillStyle = `rgb(${c},${c + 6},${c + 14})`;
    corCtx.fillRect(x, 0, 1, 128);
  }
  corCtx.fillStyle = 'rgba(15,23,42,0.35)';
  corCtx.fillRect(0, 4, 128, 3);
  corCtx.fillRect(0, 121, 128, 3);
  const corrugatedMetalAlbedo = registerTex(new THREE.CanvasTexture(corC), true, 2, 1, false);

  // 32. Ventana Iluminada (128x128 detailed window with mullions, blinds & warm gradient)
  const [wlC, wlCtx] = makeCanvas(128, 128);
  wlCtx.fillStyle = '#1e293b';
  wlCtx.fillRect(0, 0, 128, 128);
  const wlGrad = wlCtx.createLinearGradient(0, 8, 0, 120);
  wlGrad.addColorStop(0, '#fcd34d');
  wlGrad.addColorStop(0.55, '#fde68a');
  wlGrad.addColorStop(1, '#f59e0b');
  wlCtx.fillStyle = wlGrad;
  wlCtx.fillRect(8, 8, 112, 112);
  // Venetian blinds top strip & reflection diagonal
  wlCtx.fillStyle = 'rgba(180,83,9,0.22)';
  for (let by = 12; by < 52; by += 8) {
    wlCtx.fillRect(10, by, 108, 3);
  }
  wlCtx.fillStyle = 'rgba(255,255,255,0.25)';
  wlCtx.beginPath();
  wlCtx.moveTo(14, 116);
  wlCtx.lineTo(54, 12);
  wlCtx.lineTo(74, 12);
  wlCtx.lineTo(34, 116);
  wlCtx.closePath();
  wlCtx.fill();
  // Window frame crossbars
  wlCtx.fillStyle = '#1e293b';
  wlCtx.fillRect(60, 0, 8, 128);
  wlCtx.fillRect(0, 60, 128, 8);
  const windowLitAlbedo = registerTex(new THREE.CanvasTexture(wlC), true, 1, 1, false);

  // 33. Ventana Apagada (128x128 reflective dark architectural glass)
  const [wdC, wdCtx] = makeCanvas(128, 128);
  wdCtx.fillStyle = '#1e293b';
  wdCtx.fillRect(0, 0, 128, 128);
  const wdGrad = wdCtx.createLinearGradient(0, 8, 120, 120);
  wdGrad.addColorStop(0, '#334e70');
  wdGrad.addColorStop(0.5, '#1b314d');
  wdGrad.addColorStop(1, '#0f172a');
  wdCtx.fillStyle = wdGrad;
  wdCtx.fillRect(8, 8, 112, 112);
  wdCtx.fillStyle = 'rgba(186,230,253,0.16)';
  wdCtx.beginPath();
  wdCtx.moveTo(16, 112);
  wdCtx.lineTo(58, 14);
  wdCtx.lineTo(72, 14);
  wdCtx.lineTo(30, 112);
  wdCtx.closePath();
  wdCtx.fill();
  wdCtx.fillStyle = '#1e293b';
  wdCtx.fillRect(60, 0, 8, 128);
  wdCtx.fillRect(0, 60, 128, 8);
  const windowDarkAlbedo = registerTex(new THREE.CanvasTexture(wdC), true, 1, 1, false);

  // --- NEW HIGH-DETAIL TEXTURES FOR WEAPONS, BUILDINGS & INTERIORS ---

  // 34 & 35. Brushed Gunmetal Albedo + Roughness (128x128 anodized weapon steel)
  const [gmC, gmCtx] = makeCanvas(128, 128);
  const [gmrC, gmrCtx] = makeCanvas(128, 128);
  gmCtx.fillStyle = '#2d3642';
  gmCtx.fillRect(0, 0, 128, 128);
  gmrCtx.fillStyle = '#5c5c5c';
  gmrCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y++) {
    const streak = Math.round((hash2d(1, y, 1001) - 0.5) * 14);
    gmCtx.fillStyle = `rgb(${44 + streak},${52 + streak},${64 + streak})`;
    gmCtx.fillRect(0, y, 128, 1);
    const rv = 84 + streak * 2;
    gmrCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    gmrCtx.fillRect(0, y, 128, 1);
  }
  for (let i = 0; i < 120; i++) {
    const sx = hash2d(i, 1, 1002) * 100;
    const sy = hash2d(i, 2, 1002) * 128;
    gmCtx.fillStyle = 'rgba(200,215,235,0.08)';
    gmCtx.fillRect(sx, sy, 18 + hash2d(i, 3, 1002) * 28, 1);
  }
  const gunmetalAlbedo = registerTex(new THREE.CanvasTexture(gmC), true, 2, 2, false);
  const gunmetalRoughness = registerTex(new THREE.CanvasTexture(gmrC), false, 2, 2, false);

  // 36. Tactical Polymer Stippled Grip (64x64)
  const [polC, polCtx] = makeCanvas(64, 64);
  polCtx.fillStyle = '#181c23';
  polCtx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      const bump = (x + y) % 4 === 0 ? 10 : -4;
      const n = Math.round((hash2d(x, y, 1010) - 0.5) * 10) + bump;
      const c = Math.max(12, Math.min(48, 26 + n));
      polCtx.fillStyle = `rgb(${c},${c + 2},${c + 6})`;
      polCtx.fillRect(x, y, 2, 2);
    }
  }
  const polymerGripAlbedo = registerTex(new THREE.CanvasTexture(polC), true, 4, 4, false);

  // 37. Damascus Steel Blade Pattern (128x128 rippled high-contrast forging)
  const [damC, damCtx] = makeCanvas(128, 128);
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x += 2) {
      const v = Math.sin(x * 0.16 + Math.sin(y * 0.14) * 2.2) * 0.5 + Math.cos(y * 0.22) * 0.5;
      const lum = Math.round(148 + v * 46);
      damCtx.fillStyle = `rgb(${lum},${lum + 6},${lum + 14})`;
      damCtx.fillRect(x, y, 2, 1);
    }
  }
  const damascusAlbedo = registerTex(new THREE.CanvasTexture(damC), true, 1, 2, false);

  // 38. Brushed Metallic Gold / Brass (128x128)
  const [goldC, goldCtx] = makeCanvas(128, 128);
  const gGrad = goldCtx.createLinearGradient(0, 0, 128, 128);
  gGrad.addColorStop(0, '#d97706');
  gGrad.addColorStop(0.5, '#fbbf24');
  gGrad.addColorStop(1, '#b45309');
  goldCtx.fillStyle = gGrad;
  goldCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y++) {
    const a = (hash2d(1, y, 1020) - 0.5) * 0.14;
    goldCtx.fillStyle = a > 0 ? `rgba(255,250,210,${a})` : `rgba(80,40,0,${-a})`;
    goldCtx.fillRect(0, y, 128, 1);
  }
  const brassGoldAlbedo = registerTex(new THREE.CanvasTexture(goldC), true, 1, 1, false);

  // 39. Architectural Ashlar Stone Blocks (256x256 chiseled limestone masonry)
  const [stC, stCtx] = makeCanvas(256, 256);
  stCtx.fillStyle = '#7e838c';
  stCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 6; r++) {
    const sy = r * 43;
    const sh = (r % 2) * 44;
    for (let c = -1; c < 4; c++) {
      const sx = c * 88 + sh;
      const d = Math.round((hash2d(c + 5, r, 1030) - 0.5) * 24);
      stCtx.fillStyle = `rgb(${182 + d},${179 + d},${170 + d})`;
      stCtx.fillRect(sx + 3, sy + 3, 82, 37);
      stCtx.fillStyle = 'rgba(255,255,255,0.2)';
      stCtx.fillRect(sx + 3, sy + 3, 82, 3);
      stCtx.fillStyle = 'rgba(30,41,59,0.22)';
      stCtx.fillRect(sx + 3, sy + 37, 82, 3);
      for (let m = 0; m < 8; m++) {
        stCtx.fillStyle = m % 2 === 0 ? 'rgba(40,44,50,0.08)' : 'rgba(255,255,255,0.09)';
        stCtx.fillRect(
          sx + 5 + hash2d(c * 11 + m, r, 1032) * 72,
          sy + 6 + hash2d(r * 11 + m, c, 1033) * 28,
          6,
          3
        );
      }
    }
  }
  const stoneAshlarAlbedo = registerTex(new THREE.CanvasTexture(stC), true, 2, 2, false);

  // 40. Curtain Wall Glass Tower Facade (256x256 high-rise window bay grid with reflections & blinds)
  const [cwC, cwCtx] = makeCanvas(256, 256);
  cwCtx.fillStyle = '#182230';
  cwCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 4; row++) {
    const py = row * 64;
    cwCtx.fillStyle = '#2d3b4e';
    cwCtx.fillRect(0, py + 48, 256, 16);
    cwCtx.fillStyle = 'rgba(255,255,255,0.12)';
    cwCtx.fillRect(0, py + 48, 256, 2);
    for (let col = 0; col < 4; col++) {
      const px = col * 64;
      const lit = hash2d(col, row, 1040) > 0.56;
      const g = cwCtx.createLinearGradient(px, py, px + 56, py + 46);
      if (lit) {
        g.addColorStop(0, '#bae6fd');
        g.addColorStop(0.5, '#fef08a');
        g.addColorStop(1, '#38bdf8');
      } else {
        g.addColorStop(0, '#60a5fa');
        g.addColorStop(0.45, '#1e3a8a');
        g.addColorStop(1, '#0f172a');
      }
      cwCtx.fillStyle = g;
      cwCtx.fillRect(px + 4, py + 4, 56, 42);
      // Diagonal glass glare streak
      cwCtx.fillStyle = 'rgba(255,255,255,0.16)';
      cwCtx.beginPath();
      cwCtx.moveTo(px + 8, py + 44);
      cwCtx.lineTo(px + 26, py + 6);
      cwCtx.lineTo(px + 36, py + 6);
      cwCtx.lineTo(px + 18, py + 44);
      cwCtx.closePath();
      cwCtx.fill();
      // Subtle office blinds at top of pane
      if (lit) {
        cwCtx.fillStyle = 'rgba(180,83,9,0.18)';
        for (let b = 0; b < 3; b++) cwCtx.fillRect(px + 6, py + 7 + b * 5, 52, 2);
      }
    }
  }
  const curtainWallAlbedo = registerTex(new THREE.CanvasTexture(cwC), true, 2, 4, false);

  // 41. Terracotta Clay Barrel Roof Tiles (256x256 sculptural Mediterranean curved clay tiles)
  const [terC, terCtx] = makeCanvas(256, 256);
  terCtx.fillStyle = '#7c3220';
  terCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 24) {
    const shade = Math.round((hash2d(x, 1, 1044) - 0.5) * 18);
    const g = terCtx.createLinearGradient(x, 0, x + 24, 0);
    g.addColorStop(0, `rgb(${94 + shade},${35},${22})`);
    g.addColorStop(0.32, `rgb(${188 + shade},${82},${52})`);
    g.addColorStop(0.58, `rgb(${214 + shade},${102},${66})`);
    g.addColorStop(1, `rgb(${102 + shade},${38},${24})`);
    terCtx.fillStyle = g;
    terCtx.fillRect(x, 0, 24, 256);
  }
  for (let y = 0; y < 256; y += 36) {
    terCtx.fillStyle = 'rgba(38,14,8,0.48)';
    terCtx.fillRect(0, y, 256, 4);
    terCtx.fillStyle = 'rgba(255,196,158,0.18)';
    terCtx.fillRect(0, y + 4, 256, 3);
  }
  const terracottaRoofAlbedo = registerTex(new THREE.CanvasTexture(terC), true, 3, 2, false);

  // 42. Warm Interior Drywall with Wainscoting, Chair Rail & Crown Molding (256x256)
  const [dryC, dryCtx] = makeCanvas(256, 256);
  dryCtx.fillStyle = '#f2ece1';
  dryCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const d = Math.round((hash2d(i, 1, 1050) - 0.5) * 8);
    dryCtx.fillStyle = `rgb(${242 + d},${236 + d},${225 + d})`;
    dryCtx.fillRect(hash2d(i, 2, 1050) * 256, hash2d(i, 3, 1050) * 256, 4, 4);
  }
  // Crown molding at ceiling
  dryCtx.fillStyle = '#ffffff';
  dryCtx.fillRect(0, 0, 256, 12);
  dryCtx.fillStyle = 'rgba(120,110,95,0.22)';
  dryCtx.fillRect(0, 12, 256, 3);
  // Lower wainscot panels & chair rail
  dryCtx.fillStyle = '#e5dfd3';
  dryCtx.fillRect(0, 174, 256, 82);
  dryCtx.fillStyle = '#ffffff';
  dryCtx.fillRect(0, 170, 256, 6);
  dryCtx.strokeStyle = 'rgba(148,136,118,0.35)';
  dryCtx.lineWidth = 2;
  for (let px = 12; px < 248; px += 62) {
    dryCtx.strokeRect(px, 184, 46, 44);
  }
  // Baseboard trim
  dryCtx.fillStyle = '#d6cebe';
  dryCtx.fillRect(0, 238, 256, 18);
  const drywallInteriorAlbedo = registerTex(new THREE.CanvasTexture(dryC), true, 2, 1, false);

  // 43. Interior Glazed Ceramic Floor Tile (256x256)
  const [cerC, cerCtx] = makeCanvas(256, 256);
  cerCtx.fillStyle = '#b9c6d6';
  cerCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const tx = c * 64;
      const ty = r * 64;
      cerCtx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#e6edf5';
      cerCtx.fillRect(tx + 3, ty + 3, 58, 58);
      cerCtx.fillStyle = 'rgba(255,255,255,0.45)';
      cerCtx.fillRect(tx + 5, ty + 5, 54, 4);
    }
  }
  const ceramicTileAlbedo = registerTex(new THREE.CanvasTexture(cerC), true, 3, 3, false);

  // 44. Woven Plush Rug / Carpet (256x256 warm textured area rug with woven trim)
  const [carC, carCtx] = makeCanvas(256, 256);
  carCtx.fillStyle = '#364559';
  carCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    for (let x = 0; x < 256; x += 3) {
      const n = Math.round((hash2d(x, y, 1060) - 0.5) * 20) + ((x + y) % 6 === 0 ? 7 : -4);
      carCtx.fillStyle = `rgb(${60 + n},${74 + n},${92 + n})`;
      carCtx.fillRect(x, y, 3, 3);
    }
  }
  carCtx.strokeStyle = 'rgba(226,204,160,0.35)';
  carCtx.lineWidth = 6;
  carCtx.strokeRect(14, 14, 228, 228);
  carCtx.lineWidth = 2;
  carCtx.strokeRect(24, 24, 208, 208);
  const carpetPlushAlbedo = registerTex(new THREE.CanvasTexture(carC), true, 2, 2, false);

  // 45. Classic Painted Clapboard Wood Siding (256x256 coastal blue-grey residential clapboard)
  const [clapC, clapCtx] = makeCanvas(256, 256);
  clapCtx.fillStyle = '#c8d6df';
  clapCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 12; row++) {
    const sy = row * 21.33;
    const tint = Math.round((hash2d(row, 1, 1070) - 0.5) * 10);
    const g = clapCtx.createLinearGradient(0, sy, 0, sy + 21);
    g.addColorStop(0, `rgb(${214 + tint},${224 + tint},${232 + tint})`);
    g.addColorStop(0.78, `rgb(${194 + tint},${206 + tint},${216 + tint})`);
    g.addColorStop(1, `rgb(${128 + tint},${140 + tint},${152 + tint})`);
    clapCtx.fillStyle = g;
    clapCtx.fillRect(0, sy, 256, 21.5);
    clapCtx.fillStyle = 'rgba(30,41,59,0.28)';
    clapCtx.fillRect(0, sy + 19.5, 256, 2);
  }
  const clapboardSidingAlbedo = registerTex(new THREE.CanvasTexture(clapC), true, 2, 1, false);

  // 46. Warm Boutique Interior Wallpaper (256x256 sage-cream vertical stripes + wainscot trim)
  const [wallpC, wallpCtx] = makeCanvas(256, 256);
  wallpCtx.fillStyle = '#e7ece4';
  wallpCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 24) {
    wallpCtx.fillStyle = 'rgba(134,158,136,0.22)';
    wallpCtx.fillRect(x, 12, 10, 160);
    wallpCtx.fillStyle = 'rgba(255,255,255,0.26)';
    wallpCtx.fillRect(x + 12, 12, 4, 160);
  }
  wallpCtx.fillStyle = '#ffffff';
  wallpCtx.fillRect(0, 0, 256, 12);
  wallpCtx.fillRect(0, 172, 256, 7);
  wallpCtx.fillStyle = '#dce0d8';
  wallpCtx.fillRect(0, 179, 256, 77);
  wallpCtx.fillStyle = '#c8cec4';
  wallpCtx.fillRect(0, 240, 256, 16);
  const wallpaperInteriorAlbedo = registerTex(new THREE.CanvasTexture(wallpC), true, 2, 1, false);

  // 47. Rich Dark Walnut / Espresso Wood (256x256 for kitchen cabinets, beds, TV consoles, timber beams)
  const [dwC, dwCtx] = makeCanvas(256, 256);
  dwCtx.fillStyle = '#4e3120';
  dwCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const streak = Math.round((hash2d(1, y, 1080) - 0.5) * 20);
    dwCtx.fillStyle = `rgb(${78 + streak},${50 + Math.round(streak * 0.65)},${32 + Math.round(streak * 0.45)})`;
    dwCtx.fillRect(0, y, 256, 2);
  }
  for (let p = 0; p < 4; p++) {
    dwCtx.strokeStyle = 'rgba(24,12,6,0.45)';
    dwCtx.lineWidth = 2;
    dwCtx.strokeRect(p * 64 + 2, 2, 60, 252);
  }
  const darkWoodAlbedo = registerTex(new THREE.CanvasTexture(dwC), true, 2, 2, false);

  // 48. Modern Dark Anthracite Architectural Cladding (256x256 luxury villas & contemporary towers)
  const [mdC, mdCtx] = makeCanvas(256, 256);
  mdCtx.fillStyle = '#1e242d';
  mdCtx.fillRect(0, 0, 256, 256);
  for (let py = 0; py < 256; py += 64) {
    for (let px = 0; px < 256; px += 128) {
      const n = Math.round((hash2d(px, py, 1090) - 0.5) * 10);
      mdCtx.fillStyle = `rgb(${38 + n},${44 + n},${54 + n})`;
      mdCtx.fillRect(px + 3, py + 3, 122, 58);
      mdCtx.fillStyle = 'rgba(255,255,255,0.07)';
      mdCtx.fillRect(px + 3, py + 3, 122, 3);
      mdCtx.fillStyle = '#927248';
      mdCtx.fillRect(px + 3, py + 59, 122, 2);
    }
  }
  const modernFacadeDarkAlbedo = registerTex(new THREE.CanvasTexture(mdC), true, 2, 2, false);

  // 49. Art-Deco Fluted Travertine Limestone (256x256 historic towers & duplexes with gilded trim)
  const [adC, adCtx] = makeCanvas(256, 256);
  adCtx.fillStyle = '#ddd2be';
  adCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    const g = adCtx.createLinearGradient(x, 0, x + 16, 0);
    g.addColorStop(0, '#c2b59d');
    g.addColorStop(0.45, '#ece3d2');
    g.addColorStop(1, '#baa98f');
    adCtx.fillStyle = g;
    adCtx.fillRect(x, 0, 16, 256);
  }
  // Gilded Art-Deco horizontal frieze band
  adCtx.fillStyle = '#b48a3e';
  adCtx.fillRect(0, 0, 256, 12);
  adCtx.fillRect(0, 244, 256, 12);
  adCtx.fillStyle = '#f5d482';
  for (let x = 8; x < 256; x += 24) {
    adCtx.fillRect(x, 3, 12, 6);
    adCtx.fillRect(x, 247, 12, 6);
  }
  const artDecoStoneAlbedo = registerTex(new THREE.CanvasTexture(adC), true, 2, 2, false);

  // 50. Sun-Warmed Mediterranean Venetian Plaster (256x256 warm ochre-terracotta villa stucco)
  const [spC, spCtx] = makeCanvas(256, 256);
  spCtx.fillStyle = '#dfa876';
  spCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const x = hash2d(i, 1, 1100) * 256;
    const y = hash2d(i, 2, 1100) * 256;
    const d = Math.round((hash2d(i, 3, 1100) - 0.5) * 28);
    spCtx.fillStyle = `rgb(${224 + d},${168 + Math.round(d * 0.78)},${116 + Math.round(d * 0.6)})`;
    spCtx.fillRect(x, y, 6, 4);
  }
  spCtx.fillStyle = '#c98e5b';
  spCtx.fillRect(0, 0, 256, 10);
  spCtx.fillRect(0, 244, 256, 12);
  const spanishPlasterAlbedo = registerTex(new THREE.CanvasTexture(spC), true, 2, 1, false);

  // 51. Glossy Subway Tile Kitchen Backsplash (256x256)
  const [kbC, kbCtx] = makeCanvas(256, 256);
  kbCtx.fillStyle = '#cbd5e1';
  kbCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 12; row++) {
    const sy = row * 21.33;
    const shift = (row % 2) * 24;
    for (let sx = -24; sx < 280; sx += 48) {
      const tint = Math.round((hash2d(sx + 30, row, 1110) - 0.5) * 10);
      kbCtx.fillStyle = `rgb(${238 + tint},${244 + tint},${248 + tint})`;
      kbCtx.fillRect(sx + shift + 2, sy + 2, 44, 17.5);
      kbCtx.fillStyle = 'rgba(255,255,255,0.6)';
      kbCtx.fillRect(sx + shift + 3, sy + 3, 42, 3);
    }
  }
  const kitchenBacksplashAlbedo = registerTex(new THREE.CanvasTexture(kbC), true, 2, 2, false);

  return {
    voxelFloorAlbedo,
    voxelGrassAlbedo,
    voxelWallAlbedo,
    voxelBrickAlbedo,
    crateWoodAlbedo,
    containerAlbedo,
    sandbagAlbedo,
    steelDeckAlbedo,
    metalDoorAlbedo,
    hazardAlbedo,
    tntAlbedo,
    voxelArmorAlbedo,
    voxelClothAlbedo,
    woodGrain,
    bombsiteADecal,
    bombsiteBDecal,
    contactShadow,
    skyGradient,
    techFloorAlbedo,
    techWallAlbedo,
    serverRackAlbedo,
    techSkyGradient,
    concreteAlbedo,
    asphaltAlbedo,
    redBrickAlbedo,
    woodPlankAlbedo,
    rustMetalAlbedo,
    carbonTileAlbedo,
    cyberGridAlbedo,
    marbleAlbedo,
    stuccoWallAlbedo,
    facadeTileAlbedo,
    roofShingleAlbedo,
    sidewalkTileAlbedo,
    corrugatedMetalAlbedo,
    windowLitAlbedo,
    windowDarkAlbedo,
    gunmetalAlbedo,
    gunmetalRoughness,
    polymerGripAlbedo,
    damascusAlbedo,
    brassGoldAlbedo,
    stoneAshlarAlbedo,
    curtainWallAlbedo,
    terracottaRoofAlbedo,
    drywallInteriorAlbedo,
    ceramicTileAlbedo,
    carpetPlushAlbedo,
    concreteBump,
    brickBump,
    woodPlankBump,
    clapboardSidingAlbedo,
    wallpaperInteriorAlbedo,
    darkWoodAlbedo,
    modernFacadeDarkAlbedo,
    artDecoStoneAlbedo,
    spanishPlasterAlbedo,
    kitchenBacksplashAlbedo,
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}
