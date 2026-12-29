import Database from 'better-sqlite3';
import path from 'path';
import type {
  ChestStorage,
  ClaimZone,
  EnemyEntity,
  FurnaceState,
  WeatherKind,
} from '../src/game/types';
import type {
  SavedPlayerRecord,
  TileMutationPayload,
} from '../src/game/multiplayerTypes';

export interface PersistedWorldMeta {
  seed: number;
  worldGenVersion: number;
  day: number;
  timeOfDay: number;
  weather: WeatherKind;
  nextEnemyId: number;
  nextClaimId: number;
  registeredChunks: number[];
}

export interface LoadedWorldBundle {
  meta: PersistedWorldMeta | null;
  tileMutations: TileMutationPayload[];
  chests: ChestStorage[];
  furnaces: FurnaceState[];
  claims: ClaimZone[];
  enemies: EnemyEntity[];
}

const DB_PATH = path.resolve(process.cwd(), 'world.db');

let dbInstance: Database.Database | null = null;

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function getWorldDb(): Database.Database {
  if (dbInstance) return dbInstance;
  const db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');

  db.exec(`
    CREATE TABLE IF NOT EXISTS world_state (
      id TEXT PRIMARY KEY,
      seed INTEGER NOT NULL,
      world_gen_version INTEGER NOT NULL,
      day INTEGER NOT NULL,
      time_of_day REAL NOT NULL,
      weather TEXT NOT NULL,
      next_enemy_id INTEGER NOT NULL DEFAULT 1,
      next_claim_id INTEGER NOT NULL DEFAULT 2,
      registered_chunks_json TEXT NOT NULL DEFAULT '[]',
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tile_mutations (
      tx INTEGER NOT NULL,
      ty INTEGER NOT NULL,
      tile INTEGER NOT NULL,
      bg_wall INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (tx, ty)
    );

    CREATE TABLE IF NOT EXISTS chests (
      key TEXT PRIMARY KEY,
      label TEXT NOT NULL DEFAULT '',
      slots_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS furnaces (
      key TEXT PRIMARY KEY,
      state_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS claims (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      tx INTEGER NOT NULL,
      ty INTEGER NOT NULL,
      radius_tiles INTEGER NOT NULL,
      owner TEXT NOT NULL,
      level INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS enemies (
      id INTEGER PRIMARY KEY,
      data_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS players (
      player_id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      x REAL NOT NULL,
      y REAL NOT NULL,
      hp REAL NOT NULL,
      hunger REAL NOT NULL,
      thirst REAL NOT NULL,
      level INTEGER NOT NULL,
      xp INTEGER NOT NULL,
      kills INTEGER NOT NULL,
      hotbar_index INTEGER NOT NULL,
      equipment_json TEXT NOT NULL,
      inventory_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);

  dbInstance = db;
  return db;
}

export function loadWorldFromDb(): LoadedWorldBundle {
  const db = getWorldDb();

  const metaRow = db
    .prepare(
      `SELECT seed, world_gen_version, day, time_of_day, weather, next_enemy_id, next_claim_id, registered_chunks_json
       FROM world_state WHERE id = ?`
    )
    .get('main') as
    | {
        seed: number;
        world_gen_version: number;
        day: number;
        time_of_day: number;
        weather: string;
        next_enemy_id: number;
        next_claim_id: number;
        registered_chunks_json: string;
      }
    | undefined;

  const meta: PersistedWorldMeta | null = metaRow
    ? {
        seed: Number(metaRow.seed),
        worldGenVersion: Number(metaRow.world_gen_version) || 2,
        day: Math.max(1, Number(metaRow.day) || 1),
        timeOfDay: Number(metaRow.time_of_day) || 0.36,
        weather: (metaRow.weather as WeatherKind) || 'clear',
        nextEnemyId: Math.max(1, Number(metaRow.next_enemy_id) || 1),
        nextClaimId: Math.max(2, Number(metaRow.next_claim_id) || 2),
        registeredChunks: safeJsonParse<number[]>(metaRow.registered_chunks_json, []),
      }
    : null;

  const tileRows = db
    .prepare(`SELECT tx, ty, tile, bg_wall FROM tile_mutations`)
    .all() as Array<{ tx: number; ty: number; tile: number; bg_wall: number }>;
  const tileMutations: TileMutationPayload[] = tileRows.map((r) => ({
    tx: r.tx,
    ty: r.ty,
    tile: r.tile,
    bgWall: r.bg_wall,
  }));

  const chestRows = db
    .prepare(`SELECT key, label, slots_json FROM chests`)
    .all() as Array<{ key: string; label: string; slots_json: string }>;
  const chests: ChestStorage[] = chestRows.map((r) => ({
    key: r.key,
    label: r.label || undefined,
    slots: safeJsonParse(r.slots_json, []),
  }));

  const furnaceRows = db
    .prepare(`SELECT state_json FROM furnaces`)
    .all() as Array<{ state_json: string }>;
  const furnaces: FurnaceState[] = [];
  for (const r of furnaceRows) {
    const parsed = safeJsonParse<FurnaceState | null>(r.state_json, null);
    if (parsed && parsed.key) furnaces.push(parsed);
  }

  const claimRows = db
    .prepare(`SELECT id, name, tx, ty, radius_tiles, owner, level FROM claims`)
    .all() as Array<{
      id: number;
      name: string;
      tx: number;
      ty: number;
      radius_tiles: number;
      owner: string;
      level: number;
    }>;
  const claims: ClaimZone[] = claimRows.map((r) => ({
    id: r.id,
    name: r.name,
    tx: r.tx,
    ty: r.ty,
    radiusTiles: r.radius_tiles,
    owner: r.owner,
    level: r.level,
  }));

  const enemyRows = db
    .prepare(`SELECT data_json FROM enemies`)
    .all() as Array<{ data_json: string }>;
  const enemies: EnemyEntity[] = [];
  for (const r of enemyRows) {
    const parsed = safeJsonParse<EnemyEntity | null>(r.data_json, null);
    if (parsed && typeof parsed.id === 'number' && parsed.hp > 0) {
      enemies.push(parsed);
    }
  }

  return {
    meta,
    tileMutations,
    chests,
    furnaces,
    claims,
    enemies,
  };
}

export function saveWorldMeta(meta: PersistedWorldMeta): void {
  const db = getWorldDb();
  const now = Date.now();
  db.prepare(
    `INSERT INTO world_state (id, seed, world_gen_version, day, time_of_day, weather, next_enemy_id, next_claim_id, registered_chunks_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       seed = excluded.seed,
       world_gen_version = excluded.world_gen_version,
       day = excluded.day,
       time_of_day = excluded.time_of_day,
       weather = excluded.weather,
       next_enemy_id = excluded.next_enemy_id,
       next_claim_id = excluded.next_claim_id,
       registered_chunks_json = excluded.registered_chunks_json,
       updated_at = excluded.updated_at`
  ).run(
    'main',
    meta.seed,
    meta.worldGenVersion,
    meta.day,
    meta.timeOfDay,
    meta.weather,
    meta.nextEnemyId,
    meta.nextClaimId,
    JSON.stringify(meta.registeredChunks),
    now
  );
}

export function upsertTileMutation(mut: TileMutationPayload): void {
  const db = getWorldDb();
  db.prepare(
    `INSERT INTO tile_mutations (tx, ty, tile, bg_wall, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(tx, ty) DO UPDATE SET
       tile = excluded.tile,
       bg_wall = excluded.bg_wall,
       updated_at = excluded.updated_at`
  ).run(mut.tx, mut.ty, mut.tile, mut.bgWall, Date.now());
}

export function upsertChest(chest: ChestStorage): void {
  const db = getWorldDb();
  db.prepare(
    `INSERT INTO chests (key, label, slots_json, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       label = excluded.label,
       slots_json = excluded.slots_json,
       updated_at = excluded.updated_at`
  ).run(chest.key, chest.label || '', JSON.stringify(chest.slots || []), Date.now());
}

export function deleteChest(key: string): void {
  const db = getWorldDb();
  db.prepare(`DELETE FROM chests WHERE key = ?`).run(key);
}

export function upsertFurnace(furnace: FurnaceState): void {
  const db = getWorldDb();
  db.prepare(
    `INSERT INTO furnaces (key, state_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       state_json = excluded.state_json,
       updated_at = excluded.updated_at`
  ).run(furnace.key, JSON.stringify(furnace), Date.now());
}

export function deleteFurnace(key: string): void {
  const db = getWorldDb();
  db.prepare(`DELETE FROM furnaces WHERE key = ?`).run(key);
}

export function upsertClaim(claim: ClaimZone): void {
  const db = getWorldDb();
  db.prepare(
    `INSERT INTO claims (id, name, tx, ty, radius_tiles, owner, level, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       tx = excluded.tx,
       ty = excluded.ty,
       radius_tiles = excluded.radius_tiles,
       owner = excluded.owner,
       level = excluded.level,
       updated_at = excluded.updated_at`
  ).run(
    claim.id,
    claim.name,
    claim.tx,
    claim.ty,
    claim.radiusTiles,
    claim.owner,
    claim.level,
    Date.now()
  );
}

export function deleteClaim(id: number): void {
  const db = getWorldDb();
  db.prepare(`DELETE FROM claims WHERE id = ?`).run(id);
}

export function upsertEnemy(enemy: EnemyEntity): void {
  const db = getWorldDb();
  db.prepare(
    `INSERT INTO enemies (id, data_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       data_json = excluded.data_json,
       updated_at = excluded.updated_at`
  ).run(enemy.id, JSON.stringify(enemy), Date.now());
}

export function deleteEnemy(id: number): void {
  const db = getWorldDb();
  db.prepare(`DELETE FROM enemies WHERE id = ?`).run(id);
}

export function loadPlayerFromDb(playerId: string): SavedPlayerRecord | null {
  const db = getWorldDb();
  const row = db
    .prepare(
      `SELECT player_id, name, x, y, hp, hunger, thirst, level, xp, kills, hotbar_index, equipment_json, inventory_json
       FROM players WHERE player_id = ?`
    )
    .get(playerId) as
    | {
        player_id: string;
        name: string;
        x: number;
        y: number;
        hp: number;
        hunger: number;
        thirst: number;
        level: number;
        xp: number;
        kills: number;
        hotbar_index: number;
        equipment_json: string;
        inventory_json: string;
      }
    | undefined;

  if (!row) return null;
  return {
    playerId: row.player_id,
    name: row.name,
    x: Number(row.x),
    y: Number(row.y),
    hp: Number(row.hp),
    hunger: Number(row.hunger),
    thirst: Number(row.thirst),
    level: Number(row.level),
    xp: Number(row.xp),
    kills: Number(row.kills),
    hotbarIndex: Number(row.hotbar_index),
    equipment: safeJsonParse(row.equipment_json, { head: null, chest: null, legs: null }),
    inventory: safeJsonParse(row.inventory_json, []),
  };
}

export function upsertPlayer(record: SavedPlayerRecord): void {
  const db = getWorldDb();
  db.prepare(
    `INSERT INTO players (player_id, name, x, y, hp, hunger, thirst, level, xp, kills, hotbar_index, equipment_json, inventory_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(player_id) DO UPDATE SET
       name = excluded.name,
       x = excluded.x,
       y = excluded.y,
       hp = excluded.hp,
       hunger = excluded.hunger,
       thirst = excluded.thirst,
       level = excluded.level,
       xp = excluded.xp,
       kills = excluded.kills,
       hotbar_index = excluded.hotbar_index,
       equipment_json = excluded.equipment_json,
       inventory_json = excluded.inventory_json,
       updated_at = excluded.updated_at`
  ).run(
    record.playerId,
    record.name,
    record.x,
    record.y,
    record.hp,
    record.hunger,
    record.thirst,
    record.level,
    record.xp,
    record.kills,
    record.hotbarIndex,
    JSON.stringify(record.equipment),
    JSON.stringify(record.inventory),
    Date.now()
  );
}

export function saveWorldSnapshot(params: {
  meta: PersistedWorldMeta;
  tileMutations: Iterable<TileMutationPayload>;
  chests: Iterable<ChestStorage>;
  furnaces: Iterable<FurnaceState>;
  claims: Iterable<ClaimZone>;
  enemies: Iterable<EnemyEntity>;
  players: Iterable<SavedPlayerRecord>;
}): void {
  const db = getWorldDb();
  const now = Date.now();

  const txFn = db.transaction(() => {
    saveWorldMeta(params.meta);

    const tileStmt = db.prepare(
      `INSERT INTO tile_mutations (tx, ty, tile, bg_wall, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(tx, ty) DO UPDATE SET
         tile = excluded.tile,
         bg_wall = excluded.bg_wall,
         updated_at = excluded.updated_at`
    );
    for (const m of params.tileMutations) {
      tileStmt.run(m.tx, m.ty, m.tile, m.bgWall, now);
    }

    const chestStmt = db.prepare(
      `INSERT INTO chests (key, label, slots_json, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET
         label = excluded.label,
         slots_json = excluded.slots_json,
         updated_at = excluded.updated_at`
    );
    for (const ch of params.chests) {
      chestStmt.run(ch.key, ch.label || '', JSON.stringify(ch.slots || []), now);
    }

    const furnaceStmt = db.prepare(
      `INSERT INTO furnaces (key, state_json, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET
         state_json = excluded.state_json,
         updated_at = excluded.updated_at`
    );
    for (const f of params.furnaces) {
      furnaceStmt.run(f.key, JSON.stringify(f), now);
    }

    const claimStmt = db.prepare(
      `INSERT INTO claims (id, name, tx, ty, radius_tiles, owner, level, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         tx = excluded.tx,
         ty = excluded.ty,
         radius_tiles = excluded.radius_tiles,
         owner = excluded.owner,
         level = excluded.level,
         updated_at = excluded.updated_at`
    );
    for (const c of params.claims) {
      claimStmt.run(c.id, c.name, c.tx, c.ty, c.radiusTiles, c.owner, c.level, now);
    }

    db.prepare(`DELETE FROM enemies`).run();
    const enemyStmt = db.prepare(
      `INSERT INTO enemies (id, data_json, updated_at) VALUES (?, ?, ?)`
    );
    for (const e of params.enemies) {
      if (e.hp > 0 && e.deadTimer <= 0) {
        enemyStmt.run(e.id, JSON.stringify(e), now);
      }
    }

    const playerStmt = db.prepare(
      `INSERT INTO players (player_id, name, x, y, hp, hunger, thirst, level, xp, kills, hotbar_index, equipment_json, inventory_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(player_id) DO UPDATE SET
         name = excluded.name,
         x = excluded.x,
         y = excluded.y,
         hp = excluded.hp,
         hunger = excluded.hunger,
         thirst = excluded.thirst,
         level = excluded.level,
         xp = excluded.xp,
         kills = excluded.kills,
         hotbar_index = excluded.hotbar_index,
         equipment_json = excluded.equipment_json,
         inventory_json = excluded.inventory_json,
         updated_at = excluded.updated_at`
    );
    for (const p of params.players) {
      playerStmt.run(
        p.playerId,
        p.name,
        p.x,
        p.y,
        p.hp,
        p.hunger,
        p.thirst,
        p.level,
        p.xp,
        p.kills,
        p.hotbarIndex,
        JSON.stringify(p.equipment),
        JSON.stringify(p.inventory),
        now
      );
    }
  });

  txFn();
}

export function closeWorldDb(): void {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {
      // ignore close errors
    }
    dbInstance = null;
  }
}
