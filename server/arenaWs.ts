import type { Server as HttpServer } from "node:http";
import crypto from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import { Chess } from "chess.js";
import {
  applyCheckersMove,
  createInitialCheckersState,
  formatCheckersCoord,
  pickBotCheckersMove,
  type CheckersState,
} from "./checkers.ts";
import {
  buildDmRoomId,
  cleanupExpiredArenaChat,
  ensureArenaSchema,
  generateRoomCode,
  getArenaGameByCode,
  insertArenaChatMessage,
  isValidArenaRoomId,
  listOpenArenaGames,
  recordArenaMatchResult,
  saveArenaGame,
  userCanAccessArenaRoom,
  type ArenaChatMessage,
  type ArenaGameRecord,
} from "./arenaDb.ts";
import {
  ARENA_HOST_BOT_ID,
  ARENA_HOST_BOT_NAME,
  ARENA_HOST_BOT_USERNAME,
  generateDiscussionBotReply,
} from "./arenaFeatures.ts";
import { listArenaChatMessages } from "./arenaDb.ts";

interface ConnectedClient {
  ws: WebSocket;
  userId: number;
  name: string;
  username: string | null;
  rooms: Set<string>;
}

interface QueueEntry {
  userId: number;
  name: string;
  username: string | null;
  gameType: "chess" | "checkers";
  joinedAt: number;
}

const clients = new Set<ConnectedClient>();
const randomQueues: Record<"chess" | "checkers", QueueEntry[]> = {
  chess: [],
  checkers: [],
};
const botMoveTimers = new Map<string, NodeJS.Timeout>();

export function getOnlineArenaUserIds(): Set<number> {
  const out = new Set<number>();
  for (const c of clients) {
    if (c.userId > 0 && c.ws.readyState === WebSocket.OPEN) {
      out.add(c.userId);
    }
  }
  return out;
}

function safeSend(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // Ignore closed socket writes
    }
  }
}

export function broadcastArenaToRoom(roomId: string, payload: Record<string, unknown>): void {
  const json = JSON.stringify(payload);
  for (const c of clients) {
    if (c.ws.readyState === WebSocket.OPEN && c.rooms.has(roomId)) {
      try {
        c.ws.send(json);
      } catch {
        // Ignore closed socket
      }
    }
  }
}

export function broadcastArenaToUser(userId: number, payload: Record<string, unknown>): void {
  const json = JSON.stringify(payload);
  for (const c of clients) {
    if (c.ws.readyState === WebSocket.OPEN && c.userId === userId) {
      try {
        c.ws.send(json);
      } catch {
        // Ignore closed socket
      }
    }
  }
}

function broadcastPresence(): void {
  const onlineIds = Array.from(getOnlineArenaUserIds());
  const json = JSON.stringify({
    type: "presence:update",
    onlineUserIds: onlineIds,
    onlineCount: onlineIds.length,
  });
  for (const c of clients) {
    if (c.ws.readyState === WebSocket.OPEN) {
      try {
        c.ws.send(json);
      } catch {
        // Ignore
      }
    }
  }
}

function broadcastLobbyUpdate(): void {
  const games = listOpenArenaGames().map(serializeGameForClient);
  const json = JSON.stringify({
    type: "lobby:update",
    games,
    queues: {
      chess: randomQueues.chess.length,
      checkers: randomQueues.checkers.length,
    },
  });
  for (const c of clients) {
    if (c.ws.readyState === WebSocket.OPEN) {
      try {
        c.ws.send(json);
      } catch {
        // Ignore
      }
    }
  }
}

export function broadcastNewChatMessage(msg: ArenaChatMessage): void {
  broadcastArenaToRoom(msg.roomId, {
    type: "chat:message",
    message: msg,
  });
  // Notify DM recipient directly even if they aren't subscribed to that DM room yet
  const dmMatch = msg.roomId.match(/^dm:(\d+):(\d+)$/);
  if (dmMatch) {
    const a = Number(dmMatch[1]);
    const b = Number(dmMatch[2]);
    const target = msg.senderId === a ? b : a;
    broadcastArenaToUser(target, {
      type: "dm:notify",
      roomId: msg.roomId,
      message: msg,
    });
  }
}

export function serializeGameForClient(game: ArenaGameRecord) {
  let parsedState: unknown = null;
  try {
    parsedState = JSON.parse(game.stateJson);
  } catch {
    parsedState = game.stateJson;
  }
  return {
    id: game.id,
    roomCode: game.roomCode,
    gameType: game.gameType,
    mode: game.mode,
    status: game.status,
    whiteId: game.whiteId,
    whiteName: game.whiteName,
    blackId: game.blackId,
    blackName: game.blackName,
    turn: game.turn,
    state: parsedState,
    moves: game.moves,
    winnerColor: game.winnerColor,
    winReason: game.winReason,
    createdAt: game.createdAt,
    updatedAt: game.updatedAt,
  };
}

function initialGameStateJson(gameType: "chess" | "checkers"): string {
  if (gameType === "chess") {
    const chess = new Chess();
    return JSON.stringify({
      fen: chess.fen(),
      inCheck: false,
      lastMove: null,
      status: "playing",
      reason: null,
    });
  }
  return JSON.stringify(createInitialCheckersState());
}

export function createArenaGameRoom(params: {
  gameType: "chess" | "checkers";
  mode: "friend" | "random" | "bot";
  creatorId: number;
  creatorName: string;
  opponentId?: number | null;
  opponentName?: string | null;
  preferredColor?: "w" | "b" | "random";
}): ArenaGameRecord {
  ensureArenaSchema();
  let roomCode = generateRoomCode();
  while (getArenaGameByCode(roomCode)) {
    roomCode = generateRoomCode();
  }
  const now = Date.now();
  const isBot = params.mode === "bot";
  const hasOpponent = isBot || (params.opponentId && params.opponentId > 0);
  const assignCreatorWhite =
    params.preferredColor === "w"
      ? true
      : params.preferredColor === "b"
        ? false
        : Math.random() < 0.5;

  let whiteId: number | null = null;
  let whiteName: string | null = null;
  let blackId: number | null = null;
  let blackName: string | null = null;

  if (assignCreatorWhite) {
    whiteId = params.creatorId;
    whiteName = params.creatorName;
    if (isBot) {
      blackId = -1;
      blackName = "CINEROVA Bot (Maşq)";
    } else if (params.opponentId) {
      blackId = params.opponentId;
      blackName = params.opponentName || `Öyinçi ${params.opponentId}`;
    }
  } else {
    blackId = params.creatorId;
    blackName = params.creatorName;
    if (isBot) {
      whiteId = -1;
      whiteName = "CINEROVA Bot (Maşq)";
    } else if (params.opponentId) {
      whiteId = params.opponentId;
      whiteName = params.opponentName || `Öyinçi ${params.opponentId}`;
    }
  }

  const game: ArenaGameRecord = {
    id: `gm_${crypto.randomBytes(6).toString("hex")}`,
    roomCode,
    gameType: params.gameType,
    mode: params.mode,
    status: hasOpponent ? "playing" : "waiting",
    whiteId,
    whiteName,
    blackId,
    blackName,
    turn: "w",
    stateJson: initialGameStateJson(params.gameType),
    moves: [],
    winnerColor: null,
    winReason: null,
    createdAt: now,
    updatedAt: now,
  };

  saveArenaGame(game);

  if (isBot && game.turn === "w" && game.whiteId === -1) {
    schedulePracticeBotMove(game.roomCode);
  }
  return game;
}

export function joinArenaGameRoom(
  roomCode: string,
  userId: number,
  name: string
): { ok: true; game: ArenaGameRecord } | { ok: false; error: string } {
  const game = getArenaGameByCode(roomCode);
  if (!game) {
    return { ok: false, error: "Öyin xonasi topilmadi." };
  }
  if (game.whiteId === userId || game.blackId === userId) {
    return { ok: true, game };
  }
  if (game.status !== "waiting") {
    return { ok: false, error: "Bu xonada allaqaçon 2 ta öyinçi bor." };
  }
  if (!game.whiteId) {
    game.whiteId = userId;
    game.whiteName = name;
  } else if (!game.blackId) {
    game.blackId = userId;
    game.blackName = name;
  } else {
    return { ok: false, error: "Xona töliq." };
  }
  game.status = "playing";
  game.updatedAt = Date.now();
  saveArenaGame(game);
  broadcastArenaToRoom(`game:${game.roomCode}`, {
    type: "game:state",
    game: serializeGameForClient(game),
  });
  broadcastLobbyUpdate();
  return { ok: true, game };
}

function finalizeGameResult(game: ArenaGameRecord, winnerColor: "w" | "b" | "draw", reason: string): void {
  game.status = "finished";
  game.winnerColor = winnerColor;
  game.winReason = reason;
  game.updatedAt = Date.now();
  saveArenaGame(game);
  const existingTimer = botMoveTimers.get(game.roomCode);
  if (existingTimer) {
    clearTimeout(existingTimer);
    botMoveTimers.delete(game.roomCode);
  }
  if (game.mode !== "bot") {
    recordArenaMatchResult({
      gameType: game.gameType,
      whiteId: game.whiteId,
      whiteName: game.whiteName,
      blackId: game.blackId,
      blackName: game.blackName,
      winnerColor,
    });
  }
}

export function applyArenaGameMove(params: {
  roomCode: string;
  userId: number;
  move: Record<string, unknown>;
  isBotTurn?: boolean;
}): { ok: true; game: ArenaGameRecord } | { ok: false; error: string } {
  const game = getArenaGameByCode(params.roomCode);
  if (!game) return { ok: false, error: "Öyin topilmadi." };
  if (game.status !== "playing") {
    return { ok: false, error: "Öyin hozir faol emas." };
  }
  const activeColor: "w" | "b" = game.turn;
  const expectedUid = activeColor === "w" ? game.whiteId : game.blackId;
  if (!params.isBotTurn && expectedUid !== params.userId) {
    return { ok: false, error: "Hozir sizning navbatingiz emas." };
  }

  if (game.gameType === "chess") {
    let parsed: { fen: string } = { fen: new Chess().fen() };
    try {
      parsed = JSON.parse(game.stateJson);
    } catch {
      return { ok: false, error: "Şaxmat holati buzilgan." };
    }
    const chess = new Chess(parsed.fen);
    const from = String(params.move.from || "");
    const to = String(params.move.to || "");
    const promotionRaw = params.move.promotion ? String(params.move.promotion).toLowerCase() : undefined;
    const promotion =
      promotionRaw && ["q", "r", "b", "n"].includes(promotionRaw)
        ? promotionRaw
        : "q";

    let applied;
    try {
      applied = chess.move({ from, to, promotion });
    } catch {
      return { ok: false, error: "Bu şaxmat yurişi qoidalarga zid." };
    }
    if (!applied) {
      return { ok: false, error: "Noto‘ğri yuriş." };
    }

    const nextTurn: "w" | "b" = chess.turn();
    let statusLabel = "playing";
    let reason: string | null = null;
    if (chess.isCheckmate()) {
      statusLabel = activeColor === "w" ? "white_won" : "black_won";
      reason = "Şoh va Mot!";
      finalizeGameResult(game, activeColor, reason);
    } else if (chess.isStalemate()) {
      statusLabel = "draw";
      reason = "Pat — durang.";
      finalizeGameResult(game, "draw", reason);
    } else if (chess.isThreefoldRepetition()) {
      statusLabel = "draw";
      reason = "Uç marta takrorlaniş — durang.";
      finalizeGameResult(game, "draw", reason);
    } else if (chess.isInsufficientMaterial()) {
      statusLabel = "draw";
      reason = "Mot qiliş uçun donalar yetarli emas — durang.";
      finalizeGameResult(game, "draw", reason);
    } else if (chess.isDraw()) {
      statusLabel = "draw";
      reason = "Durang.";
      finalizeGameResult(game, "draw", reason);
    }

    game.turn = nextTurn;
    game.moves = [...game.moves, applied.san];
    game.stateJson = JSON.stringify({
      fen: chess.fen(),
      inCheck: chess.isCheck(),
      lastMove: { from: applied.from, to: applied.to, san: applied.san },
      status: statusLabel,
      reason,
    });
    game.updatedAt = Date.now();
    saveArenaGame(game);
  } else {
    let state: CheckersState;
    try {
      state = JSON.parse(game.stateJson) as CheckersState;
    } catch {
      return { ok: false, error: "Şaşka holati buzilgan." };
    }
    const fromObj = params.move.from as { r?: number; c?: number } | undefined;
    const toObj = params.move.to as { r?: number; c?: number } | undefined;
    if (
      !fromObj ||
      !toObj ||
      typeof fromObj.r !== "number" ||
      typeof fromObj.c !== "number" ||
      typeof toObj.r !== "number" ||
      typeof toObj.c !== "number"
    ) {
      return { ok: false, error: "Noto‘ğri koordinatalar." };
    }
    const res = applyCheckersMove(
      state,
      { r: fromObj.r, c: fromObj.c },
      { r: toObj.r, c: toObj.c }
    );
    if (!res.ok) {
      return { ok: false, error: res.error };
    }
    const nextState = res.state;
    const sep = res.move.captured ? "×" : "-";
    const notation = `${formatCheckersCoord(res.move.from)}${sep}${formatCheckersCoord(res.move.to)}`;
    game.turn = nextState.turn;
    game.moves = [...game.moves, notation];
    game.stateJson = JSON.stringify(nextState);
    if (nextState.status === "white_won") {
      finalizeGameResult(game, "w", nextState.reason || "Oqlar ğalaba qozondi!");
    } else if (nextState.status === "black_won") {
      finalizeGameResult(game, "b", nextState.reason || "Qoralar ğalaba qozondi!");
    } else if (nextState.status === "draw") {
      finalizeGameResult(game, "draw", nextState.reason || "Durang.");
    } else {
      game.updatedAt = Date.now();
      saveArenaGame(game);
    }
  }

  broadcastArenaToRoom(`game:${game.roomCode}`, {
    type: "game:state",
    game: serializeGameForClient(game),
  });
  const updatedGame = getArenaGameByCode(game.roomCode) || game;
  if (updatedGame.status === "finished") {
    broadcastLobbyUpdate();
  } else if (
    updatedGame.mode === "bot" &&
    ((updatedGame.turn === "w" && updatedGame.whiteId === -1) ||
      (updatedGame.turn === "b" && updatedGame.blackId === -1))
  ) {
    schedulePracticeBotMove(updatedGame.roomCode);
  }
  return { ok: true, game: updatedGame };
}

function schedulePracticeBotMove(roomCode: string): void {
  const prev = botMoveTimers.get(roomCode);
  if (prev) clearTimeout(prev);
  const timer = setTimeout(() => {
    botMoveTimers.delete(roomCode);
    const game = getArenaGameByCode(roomCode);
    if (!game || game.status !== "playing" || game.mode !== "bot") return;
    const isBotTurn =
      (game.turn === "w" && game.whiteId === -1) ||
      (game.turn === "b" && game.blackId === -1);
    if (!isBotTurn) return;

    if (game.gameType === "chess") {
      try {
        const parsed = JSON.parse(game.stateJson) as { fen: string };
        const chess = new Chess(parsed.fen);
        const moves = chess.moves({ verbose: true });
        if (moves.length === 0) return;
        // Favor captures & checks for enjoyable practice
        const scored = moves.map((m) => {
          let score = Math.random() * 0.5;
          if (m.captured) {
            const val: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };
            score += (val[m.captured] || 1) * 2;
          }
          if (m.san.includes("#")) score += 100;
          else if (m.san.includes("+")) score += 1.5;
          if (["d4", "d5", "e4", "e5", "c4", "c5"].includes(m.to)) score += 0.35;
          return { m, score };
        });
        scored.sort((a, b) => b.score - a.score);
        const pick = scored[0].m;
        applyArenaGameMove({
          roomCode,
          userId: -1,
          isBotTurn: true,
          move: { from: pick.from, to: pick.to, promotion: pick.promotion || "q" },
        });
      } catch {
        // Ignore practice bot error
      }
    } else {
      try {
        const state = JSON.parse(game.stateJson) as CheckersState;
        const pick = pickBotCheckersMove(state);
        if (!pick) return;
        applyArenaGameMove({
          roomCode,
          userId: -1,
          isBotTurn: true,
          move: { from: pick.from, to: pick.to },
        });
      } catch {
        // Ignore practice bot error
      }
    }
  }, 600);
  botMoveTimers.set(roomCode, timer);
}

function removeFromQueues(userId: number): void {
  randomQueues.chess = randomQueues.chess.filter((q) => q.userId !== userId);
  randomQueues.checkers = randomQueues.checkers.filter((q) => q.userId !== userId);
}

function tryMatchQueue(gameType: "chess" | "checkers"): void {
  const queue = randomQueues[gameType];
  while (queue.length >= 2) {
    const p1 = queue.shift()!;
    const p2Idx = queue.findIndex((q) => q.userId !== p1.userId);
    if (p2Idx === -1) {
      queue.unshift(p1);
      break;
    }
    const [p2] = queue.splice(p2Idx, 1);
    const game = createArenaGameRoom({
      gameType,
      mode: "random",
      creatorId: p1.userId,
      creatorName: p1.name,
      opponentId: p2.userId,
      opponentName: p2.name,
      preferredColor: "random",
    });
    const payload = {
      type: "match:found",
      game: serializeGameForClient(game),
    };
    broadcastArenaToUser(p1.userId, payload);
    broadcastArenaToUser(p2.userId, payload);
    broadcastLobbyUpdate();
  }
}

let cleanupInterval: NodeJS.Timeout | null = null;
let wssInstance: WebSocketServer | null = null;

export function attachArenaWebSocket(server: HttpServer): WebSocketServer {
  if (wssInstance) return wssInstance;
  ensureArenaSchema();
  cleanupExpiredArenaChat();

  if (!cleanupInterval) {
    // Auto-clean expired (>48h) chat messages & uploaded images every 15 minutes
    cleanupInterval = setInterval(() => {
      try {
        const res = cleanupExpiredArenaChat();
        if (res.deletedMessages > 0 || res.deletedFiles > 0) {
          console.log(
            `[Arena] Auto-cleaned ${res.deletedMessages} expired chat msgs, ${res.deletedFiles} files.`
          );
        }
      } catch {
        // Ignore transient cleanup error
      }
    }, 15 * 60 * 1000);
    cleanupInterval.unref?.();
  }

  const wss = new WebSocketServer({ server, path: "/ws/arena" });
  wssInstance = wss;

  wss.on("connection", (ws, req) => {
    const reqUrl = new URL(req.url || "/ws/arena", "http://127.0.0.1");
    const rawUid = Number(reqUrl.searchParams.get("uid") || 0);
    const rawName = (reqUrl.searchParams.get("name") || "").trim().slice(0, 60);
    const rawUsername = (reqUrl.searchParams.get("username") || "").replace(/^@/, "").trim().slice(0, 64);

    if (!Number.isInteger(rawUid) || rawUid <= 0) {
      safeSend(ws, { type: "error", message: "Foydalanuvçi ID aniqlanmadi." });
      ws.close(1008, "Missing uid");
      return;
    }

    const client: ConnectedClient = {
      ws,
      userId: rawUid,
      name: rawName || `Öyinçi ${rawUid}`,
      username: rawUsername || null,
      rooms: new Set(["public"]),
    };
    clients.add(client);

    safeSend(ws, {
      type: "init",
      userId: client.userId,
      onlineUserIds: Array.from(getOnlineArenaUserIds()),
      games: listOpenArenaGames().map(serializeGameForClient),
      queues: {
        chess: randomQueues.chess.length,
        checkers: randomQueues.checkers.length,
      },
    });
    broadcastPresence();

    ws.on("message", (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      const type = String(msg.type || "");

      if (type === "ping") {
        safeSend(ws, { type: "pong" });
        return;
      }

      if (type === "profile:update") {
        const nextName = String(msg.name || "").trim().slice(0, 60);
        if (nextName) client.name = nextName;
        if (typeof msg.username === "string") {
          client.username = msg.username.replace(/^@/, "").trim().slice(0, 64) || null;
        }
        return;
      }

      if (type === "room:join") {
        const roomId = String(msg.roomId || "");
        if (!isValidArenaRoomId(roomId)) return;
        if (!userCanAccessArenaRoom(roomId, client.userId)) {
          safeSend(ws, { type: "error", message: "Bu xonaga kiriş ruxsati yöq." });
          return;
        }
        client.rooms.add(roomId);
        return;
      }

      if (type === "room:leave") {
        const roomId = String(msg.roomId || "");
        if (roomId && roomId !== "public") {
          client.rooms.delete(roomId);
        }
        return;
      }

      if (type === "chat:send") {
        const roomId = String(msg.roomId || "public");
        if (!isValidArenaRoomId(roomId) || !userCanAccessArenaRoom(roomId, client.userId)) {
          safeSend(ws, { type: "error", message: "Bu çatga yozib bölmaydi." });
          return;
        }
        const msgTypeRaw = String(msg.msgType || "text");
        const msgType = msgTypeRaw === "sticker" ? "sticker" : "text";
        const textContent = String(msg.textContent || "").trim();
        const stickerId = msg.stickerId ? String(msg.stickerId) : null;
        if (msgType === "text" && !textContent) return;
        if (msgType === "sticker" && !stickerId) return;

        const saved = insertArenaChatMessage({
          id: typeof msg.clientMsgId === "string" ? msg.clientMsgId.slice(0, 48) : undefined,
          roomId,
          senderId: client.userId,
          senderName: client.name,
          senderUsername: client.username,
          msgType,
          textContent,
          stickerId,
          replyToId: msg.replyToId ? String(msg.replyToId) : null,
          replyPreview: msg.replyPreview ? String(msg.replyPreview) : null,
        });
        broadcastNewChatMessage(saved);
        if (msgType === "text" && client.userId !== ARENA_HOST_BOT_ID) {
          const recent = listArenaChatMessages(roomId, 6).map((m) => `${m.senderName}: ${m.textContent}`);
          void generateDiscussionBotReply({
            roomId,
            userText: textContent,
            userName: client.name,
            recentTexts: recent,
          })
            .then((reply) => {
              if (!reply) return;
              const botMsg = insertArenaChatMessage({
                roomId,
                senderId: ARENA_HOST_BOT_ID,
                senderName: ARENA_HOST_BOT_NAME,
                senderUsername: ARENA_HOST_BOT_USERNAME,
                msgType: "text",
                textContent: reply,
                replyToId: saved.id,
                replyPreview: textContent.slice(0, 72),
              });
              broadcastNewChatMessage(botMsg);
            })
            .catch(() => undefined);
        }
        return;
      }

      if (type === "match:join") {
        const gameType = msg.gameType === "checkers" ? "checkers" : "chess";
        removeFromQueues(client.userId);
        randomQueues[gameType].push({
          userId: client.userId,
          name: client.name,
          username: client.username,
          gameType,
          joinedAt: Date.now(),
        });
        safeSend(ws, {
          type: "match:queued",
          gameType,
          position: randomQueues[gameType].length,
        });
        tryMatchQueue(gameType);
        broadcastLobbyUpdate();
        return;
      }

      if (type === "match:cancel") {
        removeFromQueues(client.userId);
        safeSend(ws, { type: "match:cancelled" });
        broadcastLobbyUpdate();
        return;
      }

      if (type === "game:create") {
        const gameType = msg.gameType === "checkers" ? "checkers" : "chess";
        const mode = msg.mode === "bot" ? "bot" : "friend";
        const preferredColor =
          msg.preferredColor === "w" || msg.preferredColor === "b"
            ? msg.preferredColor
            : "random";
        const game = createArenaGameRoom({
          gameType,
          mode,
          creatorId: client.userId,
          creatorName: client.name,
          preferredColor,
        });
        client.rooms.add(`game:${game.roomCode}`);
        safeSend(ws, {
          type: "game:created",
          game: serializeGameForClient(game),
        });
        if (mode !== "bot") {
          broadcastLobbyUpdate();
        }
        return;
      }

      if (type === "game:join") {
        const roomCode = String(msg.roomCode || "").trim().toUpperCase();
        const res = joinArenaGameRoom(roomCode, client.userId, client.name);
        if (!res.ok) {
          safeSend(ws, { type: "error", message: res.error });
          return;
        }
        client.rooms.add(`game:${res.game.roomCode}`);
        safeSend(ws, {
          type: "game:state",
          game: serializeGameForClient(res.game),
        });
        return;
      }

      if (type === "game:move") {
        const roomCode = String(msg.roomCode || "").trim().toUpperCase();
        const move = (msg.move && typeof msg.move === "object"
          ? msg.move
          : {}) as Record<string, unknown>;
        const res = applyArenaGameMove({
          roomCode,
          userId: client.userId,
          move,
        });
        if (!res.ok) {
          safeSend(ws, { type: "error", message: res.error });
        }
        return;
      }

      if (type === "game:resign") {
        const roomCode = String(msg.roomCode || "").trim().toUpperCase();
        const game = getArenaGameByCode(roomCode);
        if (!game || game.status !== "playing") return;
        const isWhite = game.whiteId === client.userId;
        const isBlack = game.blackId === client.userId;
        if (!isWhite && !isBlack) return;
        const winnerColor: "w" | "b" = isWhite ? "b" : "w";
        finalizeGameResult(
          game,
          winnerColor,
          `${client.name} taslim böldi.`
        );
        broadcastArenaToRoom(`game:${game.roomCode}`, {
          type: "game:state",
          game: serializeGameForClient(game),
        });
        broadcastLobbyUpdate();
        return;
      }

      if (type === "game:rematch") {
        const roomCode = String(msg.roomCode || "").trim().toUpperCase();
        const prev = getArenaGameByCode(roomCode);
        if (!prev) return;
        const isPlayer = prev.whiteId === client.userId || prev.blackId === client.userId;
        if (!isPlayer) return;
        const nextGame = createArenaGameRoom({
          gameType: prev.gameType,
          mode: prev.mode,
          creatorId: prev.blackId && prev.blackId > 0 ? prev.blackId : client.userId,
          creatorName: prev.blackId && prev.blackId > 0 ? prev.blackName || "Oqlar" : client.name,
          opponentId:
            prev.mode === "bot"
              ? undefined
              : prev.whiteId && prev.whiteId > 0 && prev.whiteId !== prev.blackId
                ? prev.whiteId
                : undefined,
          opponentName: prev.whiteName || "Qoralar",
          preferredColor: "w",
        });
        client.rooms.add(`game:${nextGame.roomCode}`);
        broadcastArenaToRoom(`game:${prev.roomCode}`, {
          type: "game:rematch_ready",
          game: serializeGameForClient(nextGame),
        });
        if (prev.mode !== "bot") {
          broadcastLobbyUpdate();
        }
        return;
      }
    });

    ws.on("close", () => {
      clients.delete(client);
      removeFromQueues(client.userId);
      broadcastPresence();
    });
  });

  return wss;
}
