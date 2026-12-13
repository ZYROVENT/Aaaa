import * as THREE from 'three';
import { BotWeaponSlot, CharacterRig } from './characterRig';
import {
  CosmeticLoadout,
  CriminalPhase,
  DEFAULT_COSMETICS,
  WEAPON_SPECS,
  WeaponId,
} from './types';

export interface RemotePlayerEntity {
  clientId: string;
  name: string;
  clanTag: string | null;
  team: 'ct' | 't';
  criminalPhase: CriminalPhase;
  weapon: WeaponId;
  hp: number;
  maxHp: number;
  armor: number;
  alive: boolean;
  kills: number;
  deaths: number;
  score: number;
  vehicleId: number | null;
  seatIndex: number;
  pos: THREE.Vector3;
  targetPos: THREE.Vector3;
  yaw: number;
  targetYaw: number;
  pitch: number;
  targetPitch: number;
  anim: string;
  lastAnim: string;
  driveByTimer: number;
  rig: CharacterRig;
  nameSprite: THREE.Sprite;
  cosmetics: CosmeticLoadout;
  mountedVehicleId: number | null;
  mountedSeatIndex: number;
}

export function weaponIdToRigSlot(weaponId: WeaponId | string): BotWeaponSlot {
  const spec = WEAPON_SPECS[weaponId as WeaponId];
  if (!spec) return 'primary';
  if (spec.category === 'secondary') return 'secondary';
  if (spec.category === 'melee') return 'melee';
  return 'primary';
}

export function sanitizeCosmeticLoadout(raw?: Partial<CosmeticLoadout> | null): CosmeticLoadout {
  const rawColor = typeof raw?.shirtColor === 'string' ? raw.shirtColor : '';
  return {
    shirt:
      raw?.shirt === 'stripes' ||
      raw?.shirt === 'camo' ||
      raw?.shirt === 'punk' ||
      raw?.shirt === 'number' ||
      raw?.shirt === 'plaid' ||
      raw?.shirt === 'hazard' ||
      raw?.shirt === 'tie' ||
      raw?.shirt === 'skull' ||
      raw?.shirt === 'gradient' ||
      raw?.shirt === 'jungle' ||
      raw?.shirt === 'retro' ||
      raw?.shirt === 'jersey' ||
      raw?.shirt === 'checker'
        ? raw.shirt
        : DEFAULT_COSMETICS.shirt,
    shirtColor: /^#[0-9a-fA-F]{6}$/.test(rawColor)
      ? rawColor.toUpperCase()
      : DEFAULT_COSMETICS.shirtColor,
    vest: raw?.vest === false ? false : true,
    pants:
      raw?.pants === 'cargo' ||
      raw?.pants === 'jeans' ||
      raw?.pants === 'sweatpants' ||
      raw?.pants === 'baggy' ||
      raw?.pants === 'ripped'
        ? raw.pants
        : 'tactical',
    pantsColor: /^#[0-9a-fA-F]{6}$/.test(typeof raw?.pantsColor === 'string' ? raw.pantsColor : '')
      ? (raw!.pantsColor as string).toUpperCase()
      : '#243447',
    gloves:
      raw?.gloves === 'none' ||
      raw?.gloves === 'leather' ||
      raw?.gloves === 'fingerless' ||
      raw?.gloves === 'riot'
        ? raw.gloves
        : 'tactical',
    glovesColor: /^#[0-9a-fA-F]{6}$/.test(typeof raw?.glovesColor === 'string' ? raw.glovesColor : '')
      ? (raw!.glovesColor as string).toUpperCase()
      : '#1F2937',
    outfit: raw?.outfit === 'casual' ? 'casual' : 'tactical',
    hair:
      raw?.hair === 'buzz' ||
      raw?.hair === 'short' ||
      raw?.hair === 'long' ||
      raw?.hair === 'mohawk' ||
      raw?.hair === 'bun' ||
      raw?.hair === 'fade' ||
      raw?.hair === 'afro' ||
      raw?.hair === 'ponytail' ||
      raw?.hair === 'wavy' ||
      raw?.hair === 'undercut' ||
      raw?.hair === 'long_man'
        ? raw.hair
        : 'none',
    hairColor: /^#[0-9a-fA-F]{6}$/.test(typeof raw?.hairColor === 'string' ? raw.hairColor : '')
      ? (raw!.hairColor as string).toUpperCase()
      : '#2B2118',
    glasses:
      raw?.glasses === 'none' || raw?.glasses === 'shades' || raw?.glasses === 'round'
        ? raw.glasses
        : 'goggles',
    face:
      raw?.face === 'scar' || raw?.face === 'freckles' || raw?.face === 'stern'
        ? raw.face
        : 'classic',
    mask:
      raw?.mask === 'balaclava' || raw?.mask === 'halfmask' ? raw.mask : 'none',
    beard:
      raw?.beard === 'stubble' || raw?.beard === 'goatee' || raw?.beard === 'full'
        ? raw.beard
        : 'none',
    helmet:
      raw?.helmet === 'specops' ||
      raw?.helmet === 'exo' ||
      raw?.helmet === 'beret' ||
      raw?.helmet === 'cap' ||
      raw?.helmet === 'beanie' ||
      raw?.helmet === 'bandana' ||
      raw?.helmet === 'none' ||
      raw?.helmet === 'tactical'
        ? raw.helmet
        : DEFAULT_COSMETICS.helmet,
    suit:
      raw?.suit === 'stealth' ||
      raw?.suit === 'cyber' ||
      raw?.suit === 'gold_ops' ||
      raw?.suit === 'crimson' ||
      raw?.suit === 'cobalt'
        ? raw.suit
        : DEFAULT_COSMETICS.suit,
    killEffect:
      raw?.killEffect === 'plasma' ||
      raw?.killEffect === 'ember' ||
      raw?.killEffect === 'cyber' ||
      raw?.killEffect === 'default'
        ? raw.killEffect
        : DEFAULT_COSMETICS.killEffect,
  };
}

export function createRemoteNameplateSprite(
  name: string,
  clanTag: string | null,
  team: 'ct' | 't'
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const label = clanTag ? `[${clanTag}] ${name}` : name;
    ctx.font = 'bold 24px Inter, system-ui, sans-serif';
    const textW = Math.min(280, Math.ceil(ctx.measureText(label).width));
    const pillW = Math.max(110, textW + 28);
    const x = (canvas.width - pillW) / 2;

    ctx.fillStyle = 'rgba(7, 10, 16, 0.82)';
    ctx.fillRect(x, 10, pillW, 40);

    ctx.strokeStyle = team === 'ct' ? '#38BDF8' : '#F43F5E';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, 10, pillW, 40);

    ctx.fillStyle = team === 'ct' ? '#E0F2FE' : '#FFE4E6';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.slice(0, 22), canvas.width / 2, 31, pillW - 14);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.position.set(0, 2.38, 0);
  sprite.scale.set(2.35, 0.48, 1);
  return sprite;
}

export function stampRemoteClientHitMeshes(rig: CharacterRig, clientId: string): void {
  for (let i = 0; i < rig.hitMeshes.length; i++) {
    rig.hitMeshes[i].userData.remoteClientId = clientId;
  }
}

export function disposeRemotePlayer(rp: RemotePlayerEntity): void {
  rp.nameSprite.removeFromParent();
  const spriteMat = rp.nameSprite.material as THREE.SpriteMaterial;
  spriteMat.map?.dispose();
  spriteMat.dispose();
  rp.rig.group.removeFromParent();
  rp.rig.dispose();
}

export type TeamSkins = { ct: CosmeticLoadout; t: CosmeticLoadout };

/** Acepta tanto el formato nuevo {ct,t} como el antiguo plano */
export function sanitizeTeamSkins(raw: unknown): TeamSkins {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  if (obj.ct || obj.t) {
    return {
      ct: sanitizeCosmeticLoadout((obj.ct ?? null) as Partial<CosmeticLoadout> | null),
      t: sanitizeCosmeticLoadout((obj.t ?? null) as Partial<CosmeticLoadout> | null),
    };
  }
  const flat = sanitizeCosmeticLoadout(raw as Partial<CosmeticLoadout> | null);
  return { ct: flat, t: flat };
}
