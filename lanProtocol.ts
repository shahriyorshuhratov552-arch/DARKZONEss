import type {
  AkSkinId,
  AwpSkinId,
  GloveSkinId,
  KnifeSkinId,
  ShowcaseKnifeModel,
  WeaponId,
} from './types.ts';

export type DevicePlatform = 'phone' | 'pc';

export interface LanPlayerLoadout {
  weapon: WeaponId;
  knifeModel: ShowcaseKnifeModel;
  knifeSkin: KnifeSkinId;
  gloveSkin: GloveSkinId;
  akSkin: AkSkinId;
  awpSkin: AwpSkinId;
}

export interface LanPlayerInfo {
  slot: 0 | 1;
  callsign: string;
  platform: DevicePlatform;
  loadout: LanPlayerLoadout;
}

export interface LanRoomSummary {
  code: string;
  hostName: string;
  hostPlatform: DevicePlatform;
  playerCount: number;
  status: 'waiting' | 'active';
}

export interface LanSpawnTransform {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface LanVec3 {
  x: number;
  y: number;
  z: number;
}

export type LanClientMessage =
  | { type: 'list_rooms' }
  | {
      type: 'create_room';
      callsign: string;
      platform: DevicePlatform;
      loadout: LanPlayerLoadout;
    }
  | {
      type: 'join_room';
      code: string;
      callsign: string;
      platform: DevicePlatform;
      loadout: LanPlayerLoadout;
    }
  | { type: 'leave_room' }
  | {
      type: 'state';
      x: number;
      y: number;
      z: number;
      yaw: number;
      pitch: number;
      weapon: WeaponId;
      firing: boolean;
    }
  | {
      type: 'loadout';
      loadout: LanPlayerLoadout;
    }
  | {
      type: 'shoot';
      weapon: WeaponId;
      origin: LanVec3;
      endPoint: LanVec3;
      hit: boolean;
      headshot: boolean;
    }
  | {
      type: 'melee';
      heavy: boolean;
      origin: LanVec3;
      endPoint: LanVec3;
      hit: boolean;
      headshot: boolean;
    }
  | { type: 'ping'; t: number };

export type LanServerMessage =
  | { type: 'rooms_list'; rooms: LanRoomSummary[] }
  | { type: 'room_created'; code: string; slot: 0 }
  | {
      type: 'match_start';
      code: string;
      yourSlot: 0 | 1;
      roundsToWin: number;
      players: [LanPlayerInfo, LanPlayerInfo];
      spawns: [LanSpawnTransform, LanSpawnTransform];
    }
  | {
      type: 'opponent_state';
      x: number;
      y: number;
      z: number;
      yaw: number;
      pitch: number;
      weapon: WeaponId;
      firing: boolean;
      serverTime: number;
    }
  | {
      type: 'opponent_loadout';
      loadout: LanPlayerLoadout;
    }
  | {
      type: 'remote_shot';
      weapon: WeaponId;
      origin: LanVec3;
      endPoint: LanVec3;
    }
  | {
      type: 'damage_applied';
      targetSlot: 0 | 1;
      attackerSlot: 0 | 1;
      newHp: number;
      newArmor: number;
      damage: number;
      headshot: boolean;
      killed: boolean;
    }
  | {
      type: 'round_over';
      winnerSlot: 0 | 1;
      rounds: [number, number];
      nextRound: number;
    }
  | {
      type: 'round_start';
      round: number;
      rounds: [number, number];
      spawns: [LanSpawnTransform, LanSpawnTransform];
    }
  | {
      type: 'match_over';
      winnerSlot: 0 | 1;
      rounds: [number, number];
    }
  | {
      type: 'opponent_left';
      reason: 'disconnected' | 'left';
    }
  | { type: 'error'; message: string }
  | { type: 'pong'; t: number };

export const LAN_ROUNDS_TO_WIN = 5;

export const LAN_WEAPON_SPECS: Record<
  WeaponId,
  { damage: number; heavyDamage?: number; pellets: number; minIntervalMs: number }
> = {
  ak47: { damage: 34, pellets: 1, minIntervalMs: 85 },
  m4a1: { damage: 28, pellets: 1, minIntervalMs: 65 },
  pistol: { damage: 27, pellets: 1, minIntervalMs: 130 },
  sniper: { damage: 120, pellets: 1, minIntervalMs: 650 },
  shotgun: { damage: 19, pellets: 7, minIntervalMs: 500 },
  karambit: { damage: 55, heavyDamage: 95, pellets: 1, minIntervalMs: 320 },
};

export function sanitizeRoomCode(raw: string): string {
  return raw.replace(/[^0-9A-Za-z]/g, '').toUpperCase().slice(0, 6);
}

export function sanitizeCallsignInput(raw: unknown): string {
  if (typeof raw !== 'string') return 'PLAYER';
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9А-Яа-яЁё_\- ]/g, '').slice(0, 16);
  return cleaned.length >= 2 ? cleaned : 'PLAYER';
}

export function getLanSpawnTransform(slot: 0 | 1): LanSpawnTransform {
  return slot === 0
    ? { x: 0, y: 0, z: 21.5, yaw: 0 }
    : { x: 0, y: 0, z: -21.5, yaw: Math.PI };
}

export function computeLanWeaponDamage(
  weapon: WeaponId,
  headshot: boolean,
  heavy = false,
): number {
  const spec = LAN_WEAPON_SPECS[weapon] ?? LAN_WEAPON_SPECS.ak47;
  if (weapon === 'karambit') {
    const base = heavy ? (spec.heavyDamage ?? 95) : spec.damage;
    return Math.round(base * (headshot ? 1.6 : 1.0));
  }
  const perHit = Math.round(spec.damage * (headshot ? 1.8 : 1.0));
  return spec.pellets > 1 ? Math.min(130, perHit * 4) : perHit;
}

export function applyLanServerDamage(
  hp: number,
  armor: number,
  rawDamage: number,
): { hp: number; armor: number; killed: boolean } {
  const dmg = Math.max(0, rawDamage);
  const armorAbsorbed = Math.min(armor, Math.round(dmg * 0.65));
  const nextArmor = Math.max(0, armor - armorAbsorbed);
  const hpDmg = Math.max(1, dmg - Math.round(armorAbsorbed * 0.8));
  const nextHp = Math.max(0, hp - hpDmg);
  return {
    hp: nextHp,
    armor: nextArmor,
    killed: nextHp <= 0,
  };
}
