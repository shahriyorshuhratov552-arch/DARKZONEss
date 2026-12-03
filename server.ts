import express from 'express';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import {
  applyLanServerDamage,
  computeLanWeaponDamage,
  getLanSpawnTransform,
  LAN_ROUNDS_TO_WIN,
  LAN_WEAPON_SPECS,
  sanitizeCallsignInput,
  sanitizeRoomCode,
  type DevicePlatform,
  type LanClientMessage,
  type LanPlayerInfo,
  type LanPlayerLoadout,
  type LanRoomSummary,
  type LanServerMessage,
} from './src/game/lanProtocol.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ConnectedClient {
  id: string;
  ws: WebSocket;
  roomCode: string | null;
  slot: 0 | 1 | null;
  browsing: boolean;
}

interface RoomSlotState {
  clientId: string;
  ws: WebSocket;
  info: LanPlayerInfo;
  hp: number;
  armor: number;
  lastFireAt: number;
}

interface LanRoom {
  code: string;
  status: 'waiting' | 'active';
  slots: [RoomSlotState | null, RoomSlotState | null];
  rounds: [number, number];
  currentRound: number;
  roundState: 'waiting' | 'fighting' | 'round_over' | 'match_over';
  roundTimer: ReturnType<typeof setTimeout> | null;
  createdAt: number;
}

const DEFAULT_LOADOUT: LanPlayerLoadout = {
  weapon: 'ak47',
  knifeModel: 'butterfly',
  knifeSkin: 'galaxy',
  gloveSkin: 'stealth',
  akSkin: 'default',
  awpSkin: 'default',
};

function sanitizeLoadout(raw: unknown): LanPlayerLoadout {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_LOADOUT };
  const l = raw as Partial<LanPlayerLoadout>;
  return {
    weapon:
      l.weapon === 'ak47' ||
      l.weapon === 'm4a1' ||
      l.weapon === 'pistol' ||
      l.weapon === 'sniper' ||
      l.weapon === 'shotgun' ||
      l.weapon === 'karambit'
        ? l.weapon
        : 'ak47',
    knifeModel: l.knifeModel === 'karambit' ? 'karambit' : 'butterfly',
    knifeSkin:
      l.knifeSkin === 'fade' ||
      l.knifeSkin === 'gold' ||
      l.knifeSkin === 'crimson' ||
      l.knifeSkin === 'gamma_doppler'
        ? l.knifeSkin
        : 'galaxy',
    gloveSkin:
      l.gloveSkin === 'crimson_weave' ||
      l.gloveSkin === 'cobalt_skulls' ||
      l.gloveSkin === 'omega_gold' ||
      l.gloveSkin === 'hedge_maze' ||
      l.gloveSkin === 'vice'
        ? l.gloveSkin
        : 'stealth',
    akSkin: l.akSkin === 'wild_lotus' ? 'wild_lotus' : 'default',
    awpSkin: l.awpSkin === 'dragon_lore' || l.awpSkin === 'asiimov' ? l.awpSkin : 'default',
  };
}

function sanitizePlatform(raw: unknown): DevicePlatform {
  return raw === 'phone' ? 'phone' : 'pc';
}

function getLocalLanAddresses(): string[] {
  const nets = os.networkInterfaces();
  const out: string[] = [];
  for (const name of Object.keys(nets)) {
    const entries = nets[name];
    if (!entries) continue;
    for (const net of entries) {
      if (net.family === 'IPv4' && !net.internal) {
        out.push(net.address);
      }
    }
  }
  return out;
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/lan-info', (_req, res) => {
    res.json({
      port,
      ips: getLocalLanAddresses(),
    });
  });

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (req, socket, head) => {
    const pathname = new URL(req.url || '/', 'http://localhost').pathname;
    if (pathname === '/ws/lan') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    }
  });

  const distDir = path.resolve(__dirname, 'dist');
  const isProduction = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (isProduction) {
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        allowedHosts: true,
        ws: {
          server: httpServer,
          path: '/__vite_ws',
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const clients = new Map<WebSocket, ConnectedClient>();
  const rooms = new Map<string, LanRoom>();
  let nextClientSeq = 1;

  const sendMsg = (ws: WebSocket, msg: LanServerMessage) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  };

  const getOpenRoomsList = (): LanRoomSummary[] => {
    const list: LanRoomSummary[] = [];
    for (const room of rooms.values()) {
      const host = room.slots[0];
      if (!host) continue;
      list.push({
        code: room.code,
        hostName: host.info.callsign,
        hostPlatform: host.info.platform,
        playerCount: (room.slots[0] ? 1 : 0) + (room.slots[1] ? 1 : 0),
        status: room.status,
      });
    }
    return list;
  };

  const broadcastRoomsList = () => {
    const payload: LanServerMessage = {
      type: 'rooms_list',
      rooms: getOpenRoomsList(),
    };
    for (const client of clients.values()) {
      if (client.browsing) {
        sendMsg(client.ws, payload);
      }
    }
  };

  const generateUniqueRoomCode = (): string => {
    for (let i = 0; i < 40; i++) {
      const code = String(1000 + Math.floor(Math.random() * 9000));
      if (!rooms.has(code)) return code;
    }
    return String(Date.now()).slice(-5);
  };

  const leaveRoomForClient = (client: ConnectedClient, reason: 'left' | 'disconnected') => {
    const code = client.roomCode;
    if (!code) return;
    const room = rooms.get(code);
    const prevSlot = client.slot;
    client.roomCode = null;
    client.slot = null;

    if (!room) return;
    if (room.roundTimer) {
      clearTimeout(room.roundTimer);
      room.roundTimer = null;
    }

    const otherSlot: 0 | 1 = prevSlot === 0 ? 1 : 0;
    const other = room.slots[otherSlot];
    if (prevSlot !== null) {
      room.slots[prevSlot] = null;
    }

    if (other) {
      const otherClient = clients.get(other.ws);
      if (otherClient) {
        otherClient.roomCode = null;
        otherClient.slot = null;
      }
      sendMsg(other.ws, { type: 'opponent_left', reason });
    }

    rooms.delete(code);
    broadcastRoomsList();
  };

  wss.on('connection', (ws) => {
    const client: ConnectedClient = {
      id: `c_${nextClientSeq++}`,
      ws,
      roomCode: null,
      slot: null,
      browsing: true,
    };
    clients.set(ws, client);
    sendMsg(ws, { type: 'rooms_list', rooms: getOpenRoomsList() });

    ws.on('message', (rawBuf) => {
      let msg: LanClientMessage;
      try {
        msg = JSON.parse(String(rawBuf)) as LanClientMessage;
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object') return;

      switch (msg.type) {
        case 'ping': {
          sendMsg(ws, { type: 'pong', t: msg.t });
          break;
        }
        case 'list_rooms': {
          client.browsing = true;
          sendMsg(ws, { type: 'rooms_list', rooms: getOpenRoomsList() });
          break;
        }
        case 'leave_room': {
          leaveRoomForClient(client, 'left');
          client.browsing = true;
          sendMsg(ws, { type: 'rooms_list', rooms: getOpenRoomsList() });
          break;
        }
        case 'create_room': {
          leaveRoomForClient(client, 'left');
          const code = generateUniqueRoomCode();
          const info: LanPlayerInfo = {
            slot: 0,
            callsign: sanitizeCallsignInput(msg.callsign),
            platform: sanitizePlatform(msg.platform),
            loadout: sanitizeLoadout(msg.loadout),
          };
          const room: LanRoom = {
            code,
            status: 'waiting',
            slots: [
              {
                clientId: client.id,
                ws,
                info,
                hp: 100,
                armor: 100,
                lastFireAt: 0,
              },
              null,
            ],
            rounds: [0, 0],
            currentRound: 1,
            roundState: 'waiting',
            roundTimer: null,
            createdAt: Date.now(),
          };
          rooms.set(code, room);
          client.roomCode = code;
          client.slot = 0;
          client.browsing = true;
          sendMsg(ws, { type: 'room_created', code, slot: 0 });
          broadcastRoomsList();
          break;
        }
        case 'join_room': {
          const code = sanitizeRoomCode(msg.code ?? '');
          const room = rooms.get(code);
          if (!room) {
            sendMsg(ws, { type: 'error', message: 'Комната не найдена / Room not found' });
            break;
          }
          if (room.status !== 'waiting' || room.slots[1] !== null || room.slots[0] === null) {
            sendMsg(ws, { type: 'error', message: 'Комната уже заполнена / Room is full' });
            break;
          }
          if (client.roomCode === code) {
            sendMsg(ws, { type: 'error', message: 'Вы уже в этой комнате / Already in room' });
            break;
          }

          leaveRoomForClient(client, 'left');
          const guestInfo: LanPlayerInfo = {
            slot: 1,
            callsign: sanitizeCallsignInput(msg.callsign),
            platform: sanitizePlatform(msg.platform),
            loadout: sanitizeLoadout(msg.loadout),
          };
          room.slots[1] = {
            clientId: client.id,
            ws,
            info: guestInfo,
            hp: 100,
            armor: 100,
            lastFireAt: 0,
          };
          room.status = 'active';
          room.roundState = 'fighting';
          room.currentRound = 1;
          room.rounds = [0, 0];
          room.slots[0].hp = 100;
          room.slots[0].armor = 100;

          client.roomCode = code;
          client.slot = 1;

          const players: [LanPlayerInfo, LanPlayerInfo] = [
            room.slots[0].info,
            room.slots[1].info,
          ];
          const spawns: [ReturnType<typeof getLanSpawnTransform>, ReturnType<typeof getLanSpawnTransform>] = [
            getLanSpawnTransform(0),
            getLanSpawnTransform(1),
          ];

          sendMsg(room.slots[0].ws, {
            type: 'match_start',
            code,
            yourSlot: 0,
            roundsToWin: LAN_ROUNDS_TO_WIN,
            players,
            spawns,
          });
          sendMsg(room.slots[1].ws, {
            type: 'match_start',
            code,
            yourSlot: 1,
            roundsToWin: LAN_ROUNDS_TO_WIN,
            players,
            spawns,
          });
          broadcastRoomsList();
          break;
        }
        case 'state': {
          if (!client.roomCode || client.slot === null) break;
          const room = rooms.get(client.roomCode);
          if (!room || room.status !== 'active') break;
          const oppSlot: 0 | 1 = client.slot === 0 ? 1 : 0;
          const opp = room.slots[oppSlot];
          if (!opp) break;
          sendMsg(opp.ws, {
            type: 'opponent_state',
            x: Number(msg.x) || 0,
            y: Number(msg.y) || 0,
            z: Number(msg.z) || 0,
            yaw: Number(msg.yaw) || 0,
            pitch: Number(msg.pitch) || 0,
            weapon: msg.weapon,
            firing: Boolean(msg.firing),
            serverTime: Date.now(),
          });
          break;
        }
        case 'loadout': {
          if (!client.roomCode || client.slot === null) break;
          const room = rooms.get(client.roomCode);
          if (!room) break;
          const self = room.slots[client.slot];
          if (self) {
            self.info.loadout = sanitizeLoadout(msg.loadout);
          }
          const oppSlot: 0 | 1 = client.slot === 0 ? 1 : 0;
          const opp = room.slots[oppSlot];
          if (opp) {
            sendMsg(opp.ws, {
              type: 'opponent_loadout',
              loadout: sanitizeLoadout(msg.loadout),
            });
          }
          break;
        }
        case 'shoot':
        case 'melee': {
          if (!client.roomCode || client.slot === null) break;
          const room = rooms.get(client.roomCode);
          if (!room || room.status !== 'active' || room.roundState !== 'fighting') break;
          const attackerSlot = client.slot;
          const targetSlot: 0 | 1 = attackerSlot === 0 ? 1 : 0;
          const attacker = room.slots[attackerSlot];
          const target = room.slots[targetSlot];
          if (!attacker || !target || attacker.hp <= 0 || target.hp <= 0) break;

          const weapon = msg.type === 'melee' ? 'karambit' : msg.weapon;
          const spec = LAN_WEAPON_SPECS[weapon] ?? LAN_WEAPON_SPECS.ak47;
          const now = Date.now();
          if (now - attacker.lastFireAt < spec.minIntervalMs * 0.7) {
            break;
          }
          attacker.lastFireAt = now;

          if (msg.type === 'shoot') {
            sendMsg(target.ws, {
              type: 'remote_shot',
              weapon,
              origin: msg.origin,
              endPoint: msg.endPoint,
            });
          }

          if (!msg.hit) break;

          const dmg = computeLanWeaponDamage(
            weapon,
            Boolean(msg.headshot),
            msg.type === 'melee' ? Boolean(msg.heavy) : false,
          );
          const dmgRes = applyLanServerDamage(target.hp, target.armor, dmg);
          target.hp = dmgRes.hp;
          target.armor = dmgRes.armor;

          const damageMsg: LanServerMessage = {
            type: 'damage_applied',
            targetSlot,
            attackerSlot,
            newHp: target.hp,
            newArmor: target.armor,
            damage: dmg,
            headshot: Boolean(msg.headshot),
            killed: dmgRes.killed,
          };
          sendMsg(attacker.ws, damageMsg);
          sendMsg(target.ws, damageMsg);

          if (dmgRes.killed) {
            room.rounds[attackerSlot] += 1;
            const wonMatch = room.rounds[attackerSlot] >= LAN_ROUNDS_TO_WIN;
            if (wonMatch) {
              room.roundState = 'match_over';
              const overMsg: LanServerMessage = {
                type: 'match_over',
                winnerSlot: attackerSlot,
                rounds: [room.rounds[0], room.rounds[1]],
              };
              sendMsg(attacker.ws, overMsg);
              sendMsg(target.ws, overMsg);
            } else {
              room.roundState = 'round_over';
              const nextRound = room.currentRound + 1;
              const rOverMsg: LanServerMessage = {
                type: 'round_over',
                winnerSlot: attackerSlot,
                rounds: [room.rounds[0], room.rounds[1]],
                nextRound,
              };
              sendMsg(attacker.ws, rOverMsg);
              sendMsg(target.ws, rOverMsg);

              room.roundTimer = setTimeout(() => {
                room.roundTimer = null;
                if (!rooms.has(room.code) || !room.slots[0] || !room.slots[1]) return;
                room.currentRound = nextRound;
                room.roundState = 'fighting';
                room.slots[0].hp = 100;
                room.slots[0].armor = 100;
                room.slots[1].hp = 100;
                room.slots[1].armor = 100;
                const rStartMsg: LanServerMessage = {
                  type: 'round_start',
                  round: room.currentRound,
                  rounds: [room.rounds[0], room.rounds[1]],
                  spawns: [getLanSpawnTransform(0), getLanSpawnTransform(1)],
                };
                sendMsg(room.slots[0].ws, rStartMsg);
                sendMsg(room.slots[1].ws, rStartMsg);
              }, 1600);
            }
          }
          break;
        }
      }
    });

    ws.on('close', () => {
      leaveRoomForClient(client, 'disconnected');
      clients.delete(ws);
    });
  });

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`DARKZONE server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
