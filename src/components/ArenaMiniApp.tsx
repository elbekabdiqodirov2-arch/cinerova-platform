import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  Bot,
  Check,
  Copy,
  Crown,
  Download,
  Film,
  Flag,
  Image as ImageIcon,
  Lock,
  MessageCircle,
  RefreshCw,
  Reply,
  RotateCw,
  Search,
  Send,
  Smile,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  ARENA_STICKERS,
  STICKER_CATEGORIES,
  findArenaSticker,
  type StickerCategory,
} from "../data/arenaStickers";
import { getDailyWebPalette } from "../utils/dailyTheme";
import { resolveDailyAtmosphere } from "../utils/atmosphere";
import { AtmosphereBackdrop } from "./AtmosphereBackdrop";
import { SeasonalStage } from "./SeasonalStage";
import { playArenaSound } from "../utils/arenaAudio";
import {
  ArenaCheckersBoard,
  ArenaChessBoard,
  type CheckersStateClient,
} from "./ArenaBoards";

type MainTab = "games" | "quiz" | "chat" | "members" | "leaderboard";
type GameType = "chess" | "checkers";
type LeaderTabMode = "chess" | "checkers" | "quiz";
const ARENA_HOST_BOT_ID = 999_999_999;

interface QuizQuestionPublic {
  id: string;
  emojis: string;
  clueUz: string;
  categoryUz: string;
  options: [string, string, string, string];
  holidayTag?: "new_year" | "navruz" | "independence_day";
}

interface QuizResultItem {
  questionId: string;
  correct: boolean;
  correctIndex: number;
  explanationUz: string;
}

interface QuizSummary {
  correctCount: number;
  totalQuestions: number;
  earnedPoints: number;
  streak: number;
  totalScore: number;
  results: QuizResultItem[];
}

interface QuizLeaderRow {
  userId: number;
  displayName: string;
  score: number;
  gamesPlayed: number;
  correctTotal: number;
  bestStreak: number;
}

interface DiscussionMovieSummary {
  code: string;
  title: string;
  year: number;
  categoryId: string;
  genre: string;
  quality: string;
  roomId: string;
}

interface ArenaChatMsg {
  id: string;
  roomId: string;
  senderId: number;
  senderName: string;
  senderUsername: string | null;
  msgType: "text" | "sticker" | "image" | "system";
  textContent: string;
  stickerId: string | null;
  imageUrl: string | null;
  replyToId: string | null;
  replyPreview: string | null;
  createdAt: number;
  expiresAt: number;
}

interface DmConversation {
  roomId: string;
  peerId: number;
  peerName: string;
  peerUsername: string | null;
  lastText: string;
  lastAt: number;
}

interface ArenaMember {
  id: number;
  name: string;
  username: string | null;
  joinedAt: number;
  lastActiveAt: number;
  online: boolean;
}

interface ArenaGame {
  id: string;
  roomCode: string;
  gameType: GameType;
  mode: "friend" | "random" | "bot";
  status: "waiting" | "playing" | "finished";
  whiteId: number | null;
  whiteName: string | null;
  blackId: number | null;
  blackName: string | null;
  turn: "w" | "b";
  state: Record<string, unknown>;
  moves: string[];
  winnerColor: "w" | "b" | "draw" | null;
  winReason: string | null;
  createdAt: number;
  updatedAt: number;
}

interface LeaderRow {
  userId: number;
  displayName: string;
  wins: number;
  losses: number;
  draws: number;
  rating: number;
}

const IDENTITY_KEY = "cinerova_arena_identity_v1";

function buildDmRoom(a: number, b: number): string {
  const [low, high] = [Math.floor(a), Math.floor(b)].sort((x, y) => x - y);
  return `dm:${low}:${high}`;
}

function formatTimeHHMM(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function formatRemainingHours(expiresAt: number): string {
  const leftMs = Math.max(0, expiresAt - Date.now());
  const hrs = Math.ceil(leftMs / 3_600_000);
  if (hrs >= 24) return `${Math.ceil(hrs / 24)} kun`;
  return `${Math.max(1, hrs)} soat`;
}

function initials(name: string): string {
  const parts = (name || "A").trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() || "").join("") || "A";
}

function loadIdentity(): { userId: number; name: string; username: string | null } {
  if (typeof window === "undefined") {
    return { userId: 0, name: "Mehmon", username: null };
  }
  const tgUser = window.Telegram?.WebApp?.initDataUnsafe?.user;
  const params = new URLSearchParams(window.location.search);
  const urlUid = Number(params.get("uid") || params.get("userId") || 0);
  const urlName = (params.get("name") || "").trim();
  const urlUsername = (params.get("username") || "").replace(/^@/, "").trim();

  if (tgUser && typeof tgUser.id === "number" && tgUser.id > 0) {
    const maybeLast = (tgUser as { last_name?: string }).last_name;
    const fullName = [tgUser.first_name, maybeLast].filter(Boolean).join(" ").trim();
    return {
      userId: tgUser.id,
      name: fullName || tgUser.username || `A’zo ${tgUser.id}`,
      username: tgUser.username || null,
    };
  }
  if (urlUid > 0) {
    return {
      userId: urlUid,
      name: urlName || `A’zo ${urlUid}`,
      username: urlUsername || null,
    };
  }
  try {
    const raw = localStorage.getItem(IDENTITY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { userId?: number; name?: string; username?: string | null };
      if (parsed.userId && parsed.userId > 0) {
        return {
          userId: parsed.userId,
          name: parsed.name || `Mehmon ${parsed.userId}`,
          username: parsed.username || null,
        };
      }
    }
  } catch {
    // Ignore storage errors
  }
  const guestId = 900_000_000 + Math.floor(Math.random() * 89_000_000);
  const guest = { userId: guestId, name: `Mehmon ${String(guestId).slice(-4)}`, username: null };
  try {
    localStorage.setItem(IDENTITY_KEY, JSON.stringify(guest));
  } catch {
    // Ignore
  }
  return guest;
}

export function ArenaMiniApp() {
  const atmosphere = useMemo(() => resolveDailyAtmosphere(), []);
  const palette = useMemo(() => getDailyWebPalette(), []);
  useEffect(() => {
    document.documentElement.dataset.season = atmosphere.season;
    if (atmosphere.holiday) {
      document.documentElement.dataset.holiday = atmosphere.holiday.id;
    } else {
      delete document.documentElement.dataset.holiday;
    }
  }, [atmosphere.season, atmosphere.holiday]);
  const urlParams = useMemo(
    () => new URLSearchParams(typeof window !== "undefined" ? window.location.search : ""),
    []
  );

  const [identity, setIdentity] = useState(() => loadIdentity());
  const [nameInput, setNameInput] = useState(() => loadIdentity().name);
  const [editingName, setEditingName] = useState(false);

  const initialTabParam = urlParams.get("tab");
  const initialGameParam = urlParams.get("game") === "checkers" ? "checkers" : "chess";
  const initialRoomParam = (urlParams.get("room") || "").trim().toUpperCase();
  const initialDmParam = Number(urlParams.get("dm") || 0);
  const initialMovieParam = (urlParams.get("movie") || "").trim().replace(/[^A-Za-z0-9_-]/g, "");

  const [isStaff, setIsStaff] = useState(false);

  const [activeTab, setActiveTab] = useState<MainTab>(() =>
    initialMovieParam
      ? "chat"
      : initialTabParam === "quiz"
        ? "quiz"
        : initialTabParam === "chat"
          ? "chat"
          : initialTabParam === "members"
            ? "members"
            : initialTabParam === "leaderboard"
              ? "leaderboard"
              : "games"
  );
  const [soundOn, setSoundOn] = useState(true);
  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;

  const [wsConnected, setWsConnected] = useState(false);
  const [onlineIds, setOnlineIds] = useState<Set<number>>(new Set());
  const [queues, setQueues] = useState<{ chess: number; checkers: number }>({
    chess: 0,
    checkers: 0,
  });
  const [queuedGameType, setQueuedGameType] = useState<GameType | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: "ok" | "err" } | null>(null);

  // Games state
  const [selectedGameType, setSelectedGameType] = useState<GameType>(initialGameParam);
  const [lobbyGames, setLobbyGames] = useState<ArenaGame[]>([]);
  const [activeGame, setActiveGame] = useState<ArenaGame | null>(null);
  const [joinCodeInput, setJoinCodeInput] = useState(initialRoomParam);
  const [flipped, setFlipped] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [gameChatMessages, setGameChatMessages] = useState<ArenaChatMsg[]>([]);
  const [gameChatInput, setGameChatInput] = useState("");

  // Chat state
  const [activeRoomId, setActiveRoomId] = useState<string>(() =>
    initialMovieParam
      ? `movie:${initialMovieParam.toLowerCase()}`
      : initialDmParam > 0 && initialDmParam !== loadIdentity().userId
        ? buildDmRoom(loadIdentity().userId, initialDmParam)
        : "public"
  );
  const [chatPeerTitle, setChatPeerTitle] = useState<string>(() =>
    initialMovieParam ? `#${initialMovieParam} film muhokamasi` : "Ommaviy çat"
  );
  const [chatMessages, setChatMessages] = useState<ArenaChatMsg[]>([]);
  const [dmConversations, setDmConversations] = useState<DmConversation[]>([]);
  const [discussionMovies, setDiscussionMovies] = useState<DiscussionMovieSummary[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [replyTarget, setReplyTarget] = useState<ArenaChatMsg | null>(null);
  const [stickerOpen, setStickerOpen] = useState(false);
  const [stickerCat, setStickerCat] = useState<StickerCategory>("greetings");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<ArenaChatMsg | null>(null);
  const [mobileChatView, setMobileChatView] = useState<"list" | "room">(
    initialDmParam > 0 || initialMovieParam ? "room" : "room"
  );
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Members & Invites state
  const [members, setMembers] = useState<ArenaMember[]>([]);
  const [membersSearch, setMembersSearch] = useState("");
  const [inviteModalMember, setInviteModalMember] = useState<ArenaMember | null>(null);
  const [inviteBusy, setInviteBusy] = useState(false);

  // Quiz (Kino viktorinasi) state
  const [quizRound, setQuizRound] = useState(0);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestionPublic[]>([]);
  const [quizHolidayTitle, setQuizHolidayTitle] = useState<string | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizSummary, setQuizSummary] = useState<QuizSummary | null>(null);
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizSubmitting, setQuizSubmitting] = useState(false);
  const [quizLeaders, setQuizLeaders] = useState<QuizLeaderRow[]>([]);

  // Leaderboard state
  const [leaderGame, setLeaderGame] = useState<LeaderTabMode>("chess");
  const [leaders, setLeaders] = useState<LeaderRow[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const activeRoomRef = useRef(activeRoomId);
  activeRoomRef.current = activeRoomId;
  const activeGameRef = useRef<ArenaGame | null>(activeGame);
  activeGameRef.current = activeGame;

  const showToast = useCallback((text: string, tone: "ok" | "err" = "ok") => {
    setToast({ text, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3400);
  }, []);

  const sendWs = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  const loadRoomMessages = useCallback(
    async (roomId: string) => {
      try {
        const resp = await fetch(
          `/api/arena/chat/messages?roomId=${encodeURIComponent(roomId)}&uid=${identity.userId}`
        );
        if (!resp.ok) return;
        const data = await resp.json();
        if (Array.isArray(data.messages)) {
          if (roomId.startsWith("game:")) {
            setGameChatMessages(data.messages);
          } else {
            setChatMessages(data.messages);
          }
        }
      } catch {
        // Ignore transient network issue
      }
    },
    [identity.userId]
  );

  const loadConversations = useCallback(async () => {
    try {
      const resp = await fetch(`/api/arena/chat/conversations?uid=${identity.userId}`);
      if (!resp.ok) return;
      const data = await resp.json();
      if (Array.isArray(data.conversations)) setDmConversations(data.conversations);
    } catch {
      // Ignore
    }
  }, [identity.userId]);

  const loadMembers = useCallback(async (search: string) => {
    try {
      const resp = await fetch(`/api/arena/members?search=${encodeURIComponent(search)}`);
      if (!resp.ok) return;
      const data = await resp.json();
      if (Array.isArray(data.members)) setMembers(data.members);
    } catch {
      // Ignore
    }
  }, []);

  const loadLeaderboard = useCallback(async (gt: LeaderTabMode) => {
    try {
      if (gt === "quiz") {
        const resp = await fetch("/api/arena/quiz/leaderboard");
        if (!resp.ok) return;
        const data = await resp.json();
        if (Array.isArray(data.leaders)) setQuizLeaders(data.leaders);
        return;
      }
      const resp = await fetch(`/api/arena/leaderboard?gameType=${gt}`);
      if (!resp.ok) return;
      const data = await resp.json();
      if (Array.isArray(data.leaders)) setLeaders(data.leaders);
    } catch {
      // Ignore
    }
  }, []);

  const loadQuiz = useCallback(async (round: number) => {
    setQuizLoading(true);
    setQuizSummary(null);
    setQuizAnswers({});
    try {
      const resp = await fetch(`/api/arena/quiz?round=${round}`);
      if (!resp.ok) return;
      const data = await resp.json();
      if (Array.isArray(data.questions)) setQuizQuestions(data.questions);
      setQuizHolidayTitle(typeof data.holidayNameUz === "string" ? data.holidayNameUz : null);
    } catch {
      // Ignore
    } finally {
      setQuizLoading(false);
    }
  }, []);

  const loadQuizLeaders = useCallback(async () => {
    try {
      const resp = await fetch("/api/arena/quiz/leaderboard");
      if (!resp.ok) return;
      const data = await resp.json();
      if (Array.isArray(data.leaders)) setQuizLeaders(data.leaders);
    } catch {
      // Ignore
    }
  }, []);

  const loadDiscussionMovies = useCallback(async () => {
    try {
      const resp = await fetch("/api/arena/discussions");
      if (!resp.ok) return;
      const data = await resp.json();
      if (Array.isArray(data.movies)) setDiscussionMovies(data.movies);
    } catch {
      // Ignore
    }
  }, []);

  const handleSubmitQuiz = async () => {
    if (quizQuestions.length === 0 || quizSubmitting) return;
    const answers = quizQuestions.map((q) => ({
      questionId: q.id,
      selectedIndex: quizAnswers[q.id] ?? -1,
    }));
    setQuizSubmitting(true);
    try {
      const resp = await fetch("/api/arena/quiz/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: identity.userId,
          displayName: identity.name,
          answers,
        }),
      });
      const data = await resp.json().catch(() => null);
      if (resp.ok && data?.ok) {
        setQuizSummary({
          correctCount: Number(data.correctCount || 0),
          totalQuestions: Number(data.totalQuestions || quizQuestions.length),
          earnedPoints: Number(data.earnedPoints || 0),
          streak: Number(data.streak || 0),
          totalScore: Number(data.totalScore || 0),
          results: Array.isArray(data.results) ? data.results : [],
        });
        if (Array.isArray(data.leaders)) setQuizLeaders(data.leaders);
        showToast(`Viktorina yakunlandi: +${Number(data.earnedPoints || 0)} ball!`);
      }
    } catch {
      showToast("Viktorina natijasini saqlab bölmadi", "err");
    } finally {
      setQuizSubmitting(false);
    }
  };

  // Init Telegram WebApp + staff access check + initial data fetch
  useEffect(() => {
    try {
      window.Telegram?.WebApp?.ready?.();
      window.Telegram?.WebApp?.expand?.();
    } catch {
      // Ignore outside Telegram
    }
    if (identity.userId > 0) {
      fetch(`/api/arena/access?uid=${identity.userId}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d && d.ok) setIsStaff(Boolean(d.isStaff));
        })
        .catch(() => undefined);
    }
    void loadRoomMessages(activeRoomId);
    void loadConversations();
    void loadDiscussionMovies();
    void loadMembers("");
    void loadLeaderboard(leaderGame);
    void loadQuiz(0);
    void loadQuizLeaders();
  }, [
    identity.userId,
    loadRoomMessages,
    loadConversations,
    loadDiscussionMovies,
    loadMembers,
    loadLeaderboard,
    loadQuiz,
    loadQuizLeaders,
    activeRoomId,
    leaderGame,
  ]);

  // WebSocket lifecycle with auto-reconnect
  useEffect(() => {
    if (!identity.userId) return;
    let closedByUs = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const qs = new URLSearchParams({
        uid: String(identity.userId),
        name: identity.name,
        ...(identity.username ? { username: identity.username } : {}),
      });
      const ws = new WebSocket(`${proto}//${window.location.host}/ws/arena?${qs.toString()}`);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        if (activeRoomRef.current !== "public") {
          ws.send(JSON.stringify({ type: "room:join", roomId: activeRoomRef.current }));
        }
        if (activeGameRef.current) {
          ws.send(JSON.stringify({ type: "room:join", roomId: `game:${activeGameRef.current.roomCode}` }));
        } else if (initialRoomParam) {
          ws.send(JSON.stringify({ type: "game:join", roomCode: initialRoomParam }));
        }
      };

      ws.onmessage = (evt) => {
        let data: Record<string, unknown>;
        try {
          data = JSON.parse(String(evt.data));
        } catch {
          return;
        }
        const type = String(data.type || "");
        if (type === "init") {
          setOnlineIds(new Set((data.onlineUserIds as number[]) || []));
          if (Array.isArray(data.games)) setLobbyGames(data.games as ArenaGame[]);
          if (data.queues && typeof data.queues === "object") {
            setQueues(data.queues as { chess: number; checkers: number });
          }
        } else if (type === "presence:update") {
          setOnlineIds(new Set((data.onlineUserIds as number[]) || []));
        } else if (type === "lobby:update") {
          if (Array.isArray(data.games)) setLobbyGames(data.games as ArenaGame[]);
          if (data.queues && typeof data.queues === "object") {
            setQueues(data.queues as { chess: number; checkers: number });
          }
        } else if (type === "chat:message") {
          const msg = data.message as ArenaChatMsg;
          if (!msg) return;
          if (msg.roomId === activeRoomRef.current) {
            setChatMessages((prev) =>
              prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
            );
            if (msg.senderId !== identity.userId) {
              playArenaSound("notify", soundRef.current);
            }
          }
          if (activeGameRef.current && msg.roomId === `game:${activeGameRef.current.roomCode}`) {
            setGameChatMessages((prev) =>
              prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
            );
          }
          if (msg.roomId.startsWith("dm:")) {
            void loadConversations();
          }
        } else if (type === "dm:notify") {
          const msg = data.message as ArenaChatMsg;
          if (msg && msg.roomId !== activeRoomRef.current) {
            showToast(`Yangi liçka xabari: ${msg.senderName}`);
            playArenaSound("notify", soundRef.current);
            void loadConversations();
          }
        } else if (type === "match:queued") {
          setQueuedGameType(data.gameType === "checkers" ? "checkers" : "chess");
        } else if (type === "match:cancelled") {
          setQueuedGameType(null);
        } else if (type === "match:found" || type === "game:created" || type === "game:rematch_ready") {
          const game = data.game as ArenaGame;
          if (!game) return;
          setQueuedGameType(null);
          setActiveGame(game);
          setActiveTab("games");
          setFlipped(game.blackId === identity.userId);
          ws.send(JSON.stringify({ type: "room:join", roomId: `game:${game.roomCode}` }));
          void loadRoomMessages(`game:${game.roomCode}`);
          if (type === "match:found") {
            showToast(`Raqib topildi! Xona: ${game.roomCode}`);
            playArenaSound("check", soundRef.current);
          }
        } else if (type === "game:state") {
          const game = data.game as ArenaGame;
          if (!game) return;
          const prev = activeGameRef.current;
          setActiveGame(game);
          if (game.status === "finished" && prev?.status !== "finished") {
            playArenaSound("win", soundRef.current);
            void loadLeaderboard(game.gameType);
          } else if (game.moves.length > (prev?.moves.length || 0)) {
            const lastNote = game.moves[game.moves.length - 1] || "";
            if (lastNote.includes("+") || lastNote.includes("#")) {
              playArenaSound("check", soundRef.current);
            } else if (lastNote.includes("x") || lastNote.includes("×")) {
              playArenaSound("capture", soundRef.current);
            } else {
              playArenaSound("move", soundRef.current);
            }
          }
        } else if (type === "error") {
          showToast(String(data.message || "Xatolik yuz berdi."), "err");
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!closedByUs) {
          reconnectTimer = window.setTimeout(connect, 2000);
        }
      };
    };

    connect();
    return () => {
      closedByUs = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [identity.userId, identity.name, identity.username, initialRoomParam, loadConversations, loadLeaderboard, loadRoomMessages, showToast]);

  // Auto-scroll chat on new messages
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages.length]);

  // Debounced member search
  useEffect(() => {
    const t = setTimeout(() => void loadMembers(membersSearch), 220);
    return () => clearTimeout(t);
  }, [membersSearch, loadMembers]);

  // Reload leaderboard when tab changes
  useEffect(() => {
    if (activeTab === "leaderboard") {
      void loadLeaderboard(leaderGame);
    }
  }, [activeTab, leaderGame, loadLeaderboard]);

  const openChatRoom = (roomId: string, title: string) => {
    if (activeRoomId !== "public" && activeRoomId !== roomId) {
      sendWs({ type: "room:leave", roomId: activeRoomId });
    }
    setActiveRoomId(roomId);
    setChatPeerTitle(title);
    setReplyTarget(null);
    setMobileChatView("room");
    sendWs({ type: "room:join", roomId });
    void loadRoomMessages(roomId);
    setActiveTab("chat");
  };

  const openDmWithMember = (member: ArenaMember) => {
    if (member.id === identity.userId) return;
    const roomId = buildDmRoom(identity.userId, member.id);
    openChatRoom(roomId, member.name);
  };

  const handleSaveName = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = nameInput.trim().slice(0, 60);
    if (!cleaned) return;
    const next = { ...identity, name: cleaned };
    setIdentity(next);
    setEditingName(false);
    try {
      localStorage.setItem(IDENTITY_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
    sendWs({ type: "profile:update", name: cleaned, username: next.username });
    showToast("Ismingiz yangilandi.");
  };

  const handleSendChatText = (e: FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    const ok = sendWs({
      type: "chat:send",
      roomId: activeRoomId,
      msgType: "text",
      textContent: text,
      replyToId: replyTarget?.id || null,
      replyPreview: replyTarget
        ? replyTarget.msgType === "sticker"
          ? "Stiker"
          : replyTarget.msgType === "image"
            ? "Rasm"
            : replyTarget.textContent.slice(0, 80)
        : null,
    });
    if (!ok) {
      showToast("Aloqa qayta tiklanmoqda...", "err");
      return;
    }
    setChatInput("");
    setReplyTarget(null);
  };

  const handleSendSticker = (stickerId: string) => {
    const ok = sendWs({
      type: "chat:send",
      roomId: activeRoomId,
      msgType: "sticker",
      stickerId,
      replyToId: replyTarget?.id || null,
      replyPreview: replyTarget ? replyTarget.textContent.slice(0, 60) : null,
    });
    if (ok) {
      setStickerOpen(false);
      setReplyTarget(null);
    }
  };

  const handleUploadChatImage = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      showToast("Faqat rasm faylini tanlang.", "err");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast("Rasm hajmi 5 MB dan oshmasligi kerak.", "err");
      return;
    }
    setUploadingImage(true);
    try {
      const resp = await fetch("/api/arena/chat/upload-image", {
        method: "POST",
        headers: {
          "Content-Type": file.type || "image/jpeg",
          "X-Room-Id": activeRoomId,
          "X-User-Id": String(identity.userId),
          "X-User-Name": encodeURIComponent(identity.name),
          ...(identity.username ? { "X-User-Username": encodeURIComponent(identity.username) } : {}),
          ...(chatInput.trim() ? { "X-Caption": encodeURIComponent(chatInput.trim()) } : {}),
        },
        body: file,
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data?.ok) {
        showToast(data?.error || "Rasm yuborilmadi.", "err");
        return;
      }
      setChatInput("");
      if (data.message) {
        setChatMessages((prev) =>
          prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message]
        );
      }
    } catch {
      showToast("Rasm yuklaşda tarmoq xatoligi.", "err");
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSendInvite = async (
    target: ArenaMember,
    inviteType: "public_chat" | "dm" | "chess" | "checkers",
    roomCode?: string
  ) => {
    setInviteBusy(true);
    try {
      const resp = await fetch("/api/arena/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          senderId: identity.userId,
          senderName: identity.name,
          senderUsername: identity.username,
          targetId: target.id,
          inviteType,
          roomCode: roomCode || activeGame?.roomCode || null,
        }),
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok) {
        showToast(data?.error || "Taklif yuborilmadi.", "err");
        return;
      }
      showToast(data?.message || "Taklif yuborildi!", data?.deliveredViaBot ? "ok" : "ok");
      setInviteModalMember(null);
    } catch {
      showToast("Taklif yuborişda xatolik.", "err");
    } finally {
      setInviteBusy(false);
    }
  };

  const handleSendGameChat = (e: FormEvent) => {
    e.preventDefault();
    if (!activeGame || !gameChatInput.trim()) return;
    const ok = sendWs({
      type: "chat:send",
      roomId: `game:${activeGame.roomCode}`,
      msgType: "text",
      textContent: gameChatInput.trim(),
    });
    if (ok) setGameChatInput("");
  };

  const copyRoomCode = (code: string) => {
    void navigator.clipboard?.writeText(code).catch(() => undefined);
    setCopiedCode(true);
    showToast(`Xona kodi nusxalandi: ${code}`);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const baseBtnStyle = {
    backgroundColor: palette.baseBg,
    borderColor: palette.baseBorder,
    color: palette.baseText,
  };
  const selectedBtnStyle = {
    backgroundColor: palette.selectedBg,
    borderColor: palette.selectedBorder,
    color: palette.selectedText,
  };

  const myColor: "w" | "b" | null = activeGame
    ? activeGame.whiteId === identity.userId
      ? "w"
      : activeGame.blackId === identity.userId
        ? "b"
        : null
    : null;

  const isMyTurn = Boolean(activeGame && activeGame.status === "playing" && myColor === activeGame.turn);

  const enrichedMembers = useMemo(
    () =>
      members
        .map((m) => ({ ...m, online: onlineIds.has(m.id) }))
        .sort((a, b) => {
          if (a.online !== b.online) return a.online ? -1 : 1;
          return b.lastActiveAt - a.lastActiveAt;
        }),
    [members, onlineIds]
  );

  return (
    <div className="relative min-h-screen bg-[#0B1120] text-slate-100 flex flex-col">
      <AtmosphereBackdrop atmosphere={atmosphere} intensity="full" />
      <SeasonalStage atmosphere={atmosphere} variant="compact" />
      {/* Top Bar Contract: Brand | Nav Tabs | Single Primary Action */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#0B1120]/78 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4 sm:gap-8">
          <a
            href="/arena"
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            CINEROVA Arena
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {(
              [
                { id: "games", label: "Öyin" },
                { id: "quiz", label: "Viktorina" },
                { id: "chat", label: "Çat" },
                { id: "members", label: "A’zolar" },
                { id: "leaderboard", label: "Reyting" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  activeTab === t.id
                    ? "text-white border-sky-400"
                    : "text-slate-400 border-transparent hover:text-slate-200"
                }`}
              >
                {t.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {isStaff && (
              <a
                href={`/maxfiy${identity.userId ? `?uid=${identity.userId}` : ""}`}
                className="seasonal-btn inline-flex h-10 items-center gap-1.5 px-3.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition"
                style={baseBtnStyle}
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Maxfiy kino</span>
              </a>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom-Friendly Sub-Nav (single line, 5 crisp tabs) */}
      <div className="md:hidden sticky top-16 z-20 border-b border-slate-800/80 bg-[#0F172A]/95 backdrop-blur-md px-2 py-1.5">
        <div className="grid grid-cols-5 gap-1">
          {(
            [
              { id: "games", label: "Öyin" },
              { id: "quiz", label: "Viktorina" },
              { id: "chat", label: "Çat" },
              { id: "members", label: "A’zolar" },
              { id: "leaderboard", label: "Reyting" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className="h-10 rounded-lg text-[11px] font-semibold whitespace-nowrap transition border px-1"
              style={
                activeTab === t.id
                  ? selectedBtnStyle
                  : {
                      backgroundColor: "transparent",
                      borderColor: "transparent",
                      color: "#cbd5e1",
                    }
              }
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live status & Profile strip (clean unboxed metadata) */}
      <div className="relative z-10 max-w-7xl w-full mx-auto px-4 pt-3 pb-1 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span
            className={`inline-block h-2 w-2 rounded-full shrink-0 ${
              wsConnected ? "bg-emerald-400" : "bg-amber-400"
            }`}
            title={wsConnected ? "Jonli aloqa faol" : "Qayta ulanmoqda"}
          />
          <span className="text-slate-300 tabular-nums">
            {onlineIds.size} onlayn
          </span>
          <span aria-hidden="true">·</span>
          <span>48 soatda çat tozalanadi</span>
          <span aria-hidden="true">·</span>
          <span className="text-slate-300">
            {atmosphere.holiday ? `${atmosphere.holiday.emoji} ${atmosphere.holiday.nameUz}` : `${atmosphere.seasonEmoji} ${atmosphere.sceneNameUz}`}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {editingName ? (
            <form onSubmit={handleSaveName} className="flex items-center gap-1.5">
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="h-7 w-32 rounded border border-slate-700 bg-slate-900 px-2 text-xs text-white focus:outline-none focus:border-sky-400"
              />
              <button
                type="submit"
                className="h-7 px-2 rounded bg-sky-600 text-white text-xs font-semibold"
              >
                Saqlaş
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setNameInput(identity.name);
                setEditingName(true);
              }}
              className="text-slate-200 hover:text-white transition truncate max-w-[200px]"
            >
              {identity.name} · ID {identity.userId}
            </button>
          )}
          <button
            type="button"
            onClick={() => setSoundOn((v) => !v)}
            aria-label={soundOn ? "Ovozni öçiriş" : "Ovozni yoqiş"}
            className="h-8 w-8 rounded-lg hover:bg-slate-800 flex items-center justify-center text-slate-300"
          >
            {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Main Content */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 py-4">
        {/* ================= GAMES TAB ================= */}
        {activeTab === "games" && !activeGame && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Game setup & matchmaking */}
            <section className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0F172A]/85 p-6 space-y-6">
              <div className="space-y-1">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight text-balance">
                  Şaxmat va Şaşka onlayn
                </h1>
                <p className="text-sm text-slate-400">
                  Döstlar bilan maxsus xona orqali yoki tasodifiy raqib bilan jonli bellashing.
                </p>
              </div>

              {/* Game selector */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedGameType("chess")}
                  className="p-4 rounded-xl border text-left transition space-y-1"
                  style={
                    selectedGameType === "chess"
                      ? selectedBtnStyle
                      : {
                          backgroundColor: "rgba(15,23,42,0.7)",
                          borderColor: "rgba(51,65,85,0.8)",
                          color: "#e2e8f0",
                        }
                  }
                >
                  <div className="text-3xl leading-none">♔</div>
                  <div className="text-base font-bold">Şaxmat</div>
                  <div className="text-xs opacity-80 tabular-nums">
                    Navbatda: {queues.chess}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedGameType("checkers")}
                  className="p-4 rounded-xl border text-left transition space-y-1"
                  style={
                    selectedGameType === "checkers"
                      ? selectedBtnStyle
                      : {
                          backgroundColor: "rgba(15,23,42,0.7)",
                          borderColor: "rgba(51,65,85,0.8)",
                          color: "#e2e8f0",
                        }
                  }
                >
                  <div className="text-3xl leading-none">⛀</div>
                  <div className="text-base font-bold">Şaşka</div>
                  <div className="text-xs opacity-80 tabular-nums">
                    Navbatda: {queues.checkers}
                  </div>
                </button>
              </div>

              {/* Play modes */}
              {queuedGameType ? (
                <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-amber-200">
                      {queuedGameType === "chess" ? "Şaxmat" : "Şaşka"} uçun tasodifiy raqib qidirilmoqda...
                    </p>
                    <p className="text-xs text-slate-300">
                      Yana bir öyinçi qöşilganda öyin avtomatik boşlanadi.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => sendWs({ type: "match:cancel" })}
                    className="h-11 px-4 rounded-lg border border-slate-600 text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap"
                  >
                    Bekor qiliş
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      sendWs({ type: "match:join", gameType: selectedGameType })
                    }
                    className="h-12 px-4 rounded-xl border text-sm font-semibold whitespace-nowrap transition"
                    style={selectedBtnStyle}
                  >
                    Tasodifiy raqib
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      sendWs({
                        type: "game:create",
                        gameType: selectedGameType,
                        mode: "friend",
                      })
                    }
                    className="h-12 px-4 rounded-xl border text-sm font-semibold whitespace-nowrap transition"
                    style={baseBtnStyle}
                  >
                    Döst bilan xona
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      sendWs({
                        type: "game:create",
                        gameType: selectedGameType,
                        mode: "bot",
                      })
                    }
                    className="h-12 px-4 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-sm font-semibold text-slate-200 whitespace-nowrap transition"
                  >
                    Bot bilan maşq
                  </button>
                </div>
              )}

              {/* Join by code */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const code = joinCodeInput.trim().toUpperCase();
                  if (!code) return;
                  sendWs({ type: "game:join", roomCode: code });
                }}
                className="flex items-center gap-2 pt-2 border-t border-slate-800"
              >
                <input
                  type="text"
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                  placeholder="Xona kodi (masalan: AB12CD)"
                  maxLength={8}
                  className="flex-1 h-11 rounded-lg border border-slate-700 bg-slate-950 px-3 font-mono text-sm text-white placeholder:text-slate-500 uppercase focus:outline-none focus:border-sky-400"
                />
                <button
                  type="submit"
                  className="h-11 px-5 rounded-lg border text-xs font-semibold whitespace-nowrap transition"
                  style={baseBtnStyle}
                >
                  Qoşiliş
                </button>
              </form>
            </section>

            {/* Right: Live open lobby */}
            <aside className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0F172A]/85 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white">Faol xonalar</h2>
                <span className="text-xs text-slate-400 tabular-nums">
                  {lobbyGames.length} ta
                </span>
              </div>

              {lobbyGames.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-400 space-y-2">
                  <p>Hozirça oçiq xonalar yöq.</p>
                  <p className="text-xs text-slate-500">
                    «Döst bilan xona» tugmasini bosib birinçi böling yoki tasodifiy raqib qidiring.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-800">
                  {lobbyGames.map((g) => (
                    <div
                      key={g.id}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          {g.gameType === "chess" ? "♔ Şaxmat" : "⛀ Şaşka"} ·{" "}
                          <span className="font-mono text-sky-300">{g.roomCode}</span>
                        </p>
                        <p className="text-xs text-slate-400 truncate">
                          {g.whiteName || "Kutilmoqda"} — {g.blackName || "Raqib kutilmoqda"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => sendWs({ type: "game:join", roomCode: g.roomCode })}
                        className="h-9 px-3.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0"
                        style={g.status === "waiting" ? selectedBtnStyle : baseBtnStyle}
                      >
                        {g.status === "waiting" ? "Qoşiliş" : "Kuzatiş"}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                <span>Döstni Telegramdan çaqiriş:</span>
                <button
                  type="button"
                  onClick={() => setActiveTab("members")}
                  className="text-sky-400 hover:text-sky-300 font-semibold"
                >
                  A’zolar röyxati
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Active Game Screen */}
        {activeTab === "games" && activeGame && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-8 space-y-3">
              {/* Top player bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0F172A]/85 px-4 py-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => setActiveGame(null)}
                    className="h-9 w-9 rounded-lg hover:bg-slate-800 flex items-center justify-center text-slate-300"
                    aria-label="Orqaga"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">
                      {activeGame.gameType === "chess" ? "Şaxmat" : "Şaşka"} ·{" "}
                      <span className="font-mono text-sky-300">{activeGame.roomCode}</span>
                    </p>
                    <p className="text-xs text-slate-400">
                      {activeGame.status === "waiting"
                        ? "Raqib qoşilişi kutilmoqda..."
                        : activeGame.status === "finished"
                          ? activeGame.winReason || "Öyin yakunlandi"
                          : isMyTurn
                            ? "Sizning navbatingiz!"
                            : `${activeGame.turn === "w" ? "Oqlar" : "Qoralar"} navbati`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => copyRoomCode(activeGame.roomCode)}
                    className="h-9 px-3 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5"
                  >
                    {copiedCode ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>Kod</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFlipped((v) => !v)}
                    className="h-9 w-9 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 flex items-center justify-center text-slate-200"
                    aria-label="Taxtani aylantiriş"
                  >
                    <RotateCw className="h-4 w-4" />
                  </button>
                  {activeGame.status === "playing" && myColor && (
                    <button
                      type="button"
                      onClick={() => sendWs({ type: "game:resign", roomCode: activeGame.roomCode })}
                      className="h-9 px-3 rounded-lg border border-red-500/40 bg-red-950/40 hover:bg-red-900/50 text-xs font-semibold text-red-200 inline-flex items-center gap-1.5"
                    >
                      <Flag className="h-3.5 w-3.5" />
                      <span>Taslim</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Players indicator */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div
                  className={`rounded-lg border px-3 py-2 flex items-center justify-between ${
                    activeGame.turn === "w" && activeGame.status === "playing"
                      ? "border-sky-400 bg-sky-950/40 text-white"
                      : "border-slate-800 bg-slate-900/60 text-slate-300"
                  }`}
                >
                  <span className="truncate font-semibold">
                    Oqlar: {activeGame.whiteName || "Kutilmoqda"}
                  </span>
                  {myColor === "w" && <span className="text-sky-300 shrink-0 ml-1">Siz</span>}
                </div>
                <div
                  className={`rounded-lg border px-3 py-2 flex items-center justify-between ${
                    activeGame.turn === "b" && activeGame.status === "playing"
                      ? "border-sky-400 bg-sky-950/40 text-white"
                      : "border-slate-800 bg-slate-900/60 text-slate-300"
                  }`}
                >
                  <span className="truncate font-semibold">
                    Qoralar: {activeGame.blackName || "Kutilmoqda"}
                  </span>
                  {myColor === "b" && <span className="text-sky-300 shrink-0 ml-1">Siz</span>}
                </div>
              </div>

              {/* Board */}
              <div className="rounded-2xl border border-slate-800 bg-[#0F172A]/85 p-3 sm:p-5">
                {activeGame.gameType === "chess" ? (
                  <ArenaChessBoard
                    fen={String((activeGame.state as { fen?: string }).fen || "")}
                    myColor={myColor}
                    flipped={flipped}
                    canMove={isMyTurn}
                    inCheck={Boolean((activeGame.state as { inCheck?: boolean }).inCheck)}
                    lastMove={
                      (activeGame.state as { lastMove?: { from: string; to: string } | null }).lastMove || null
                    }
                    onMove={(from, to, promotion) =>
                      sendWs({
                        type: "game:move",
                        roomCode: activeGame.roomCode,
                        move: { from, to, promotion },
                      })
                    }
                  />
                ) : (
                  <ArenaCheckersBoard
                    state={activeGame.state as unknown as CheckersStateClient}
                    myColor={myColor}
                    flipped={flipped}
                    canMove={isMyTurn}
                    onMove={(from, to) =>
                      sendWs({
                        type: "game:move",
                        roomCode: activeGame.roomCode,
                        move: { from, to },
                      })
                    }
                  />
                )}

                {activeGame.status === "finished" && (
                  <div className="mt-4 rounded-xl border border-slate-700 bg-slate-900/90 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-white">
                        {activeGame.winnerColor === "draw"
                          ? "Durang!"
                          : activeGame.winnerColor === myColor
                            ? "Tabriklaymiz, siz yutdingiz!"
                            : activeGame.winnerColor === "w"
                              ? "Oqlar ğalaba qozondi!"
                              : "Qoralar ğalaba qozondi!"}
                      </p>
                      <p className="text-xs text-slate-400">{activeGame.winReason}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          sendWs({ type: "game:rematch", roomCode: activeGame.roomCode })
                        }
                        className="h-10 px-4 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5"
                        style={selectedBtnStyle}
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Qayta öynaş</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveGame(null)}
                        className="h-10 px-4 rounded-lg border border-slate-700 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                      >
                        Lobbi
                      </button>
                    </div>
                  </div>
                )}

                {activeGame.status === "waiting" && (
                  <div className="mt-4 rounded-xl border border-sky-500/30 bg-sky-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <p className="text-slate-200">
                      Xona kodi: <span className="font-mono text-sky-300 font-bold">{activeGame.roomCode}</span> — döstingizni bot orqali taklif qiling.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab("members")}
                      className="h-9 px-3.5 rounded-lg border text-xs font-semibold whitespace-nowrap"
                      style={selectedBtnStyle}
                    >
                      A’zoni taklif qiliş
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Right: Move list + In-game chat */}
            <aside className="lg:col-span-4 space-y-4">
              <div className="rounded-2xl border border-slate-800 bg-[#0F172A]/85 p-4 space-y-2">
                <h3 className="text-sm font-bold text-white">Yurişlar tarixi</h3>
                <div className="max-h-40 overflow-y-auto font-mono text-xs text-slate-300 grid grid-cols-2 gap-x-4 gap-y-1 tabular-nums">
                  {activeGame.moves.length === 0 ? (
                    <span className="col-span-2 text-slate-500 font-sans">
                      Hali yuriş qilinmagan.
                    </span>
                  ) : (
                    activeGame.moves.map((mv, i) => (
                      <div key={i} className="truncate">
                        <span className="text-slate-500 mr-1">{i + 1}.</span>
                        {mv}
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-[#0F172A]/85 flex flex-col h-72 overflow-hidden">
                <div className="px-4 py-2.5 border-b border-slate-800 text-xs font-bold text-white">
                  Öyin içidagi suhbat
                </div>
                <div className="flex-1 overflow-y-auto p-3 space-y-2 text-xs">
                  {gameChatMessages.map((m) => (
                    <div
                      key={m.id}
                      className={`max-w-[85%] rounded-xl px-3 py-1.5 ${
                        m.senderId === identity.userId
                          ? "ml-auto text-white"
                          : "mr-auto bg-slate-800 text-slate-100"
                      }`}
                      style={m.senderId === identity.userId ? { backgroundColor: palette.baseBg } : undefined}
                    >
                      {m.senderId !== identity.userId && (
                        <div className="text-[10px] font-semibold text-sky-300 mb-0.5">
                          {m.senderName}
                        </div>
                      )}
                      {m.textContent}
                    </div>
                  ))}
                </div>
                <form
                  onSubmit={handleSendGameChat}
                  className="p-2 border-t border-slate-800 flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    value={gameChatInput}
                    onChange={(e) => setGameChatInput(e.target.value)}
                    placeholder="Raqibga yoziş..."
                    className="flex-1 h-9 rounded-lg border border-slate-700 bg-slate-950 px-3 text-xs text-white focus:outline-none focus:border-sky-400"
                  />
                  <button
                    type="submit"
                    className="h-9 w-9 rounded-lg border flex items-center justify-center shrink-0"
                    style={selectedBtnStyle}
                    aria-label="Yuboriş"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </div>
            </aside>
          </div>
        )}

        {/* ================= VIKTORINA TAB ================= */}
        {activeTab === "quiz" && (
          <section className="max-w-3xl mx-auto space-y-5">
            <div className="rounded-2xl border border-slate-800 bg-[#0F172A]/85 p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-sky-400" />
                  <h1 className="font-display text-xl font-bold text-white">Kino viktorinasi</h1>
                </div>
                <p className="text-xs text-slate-400">
                  Emoji va ishoralarga qarab filmni toping · Har töğri javob +10 ball, 5/5 bonus +15 ball
                  {quizHolidayTitle ? ` · ${quizHolidayTitle}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const nextRound = quizRound + 1;
                    setQuizRound(nextRound);
                    void loadQuiz(nextRound);
                  }}
                  className="seasonal-btn h-10 px-4 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                  style={baseBtnStyle}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Yangi tur</span>
                </button>
              </div>
            </div>

            {quizSummary && (
              <div className="rounded-2xl border border-emerald-500/35 bg-emerald-950/35 p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="text-base font-bold text-emerald-100">
                    Natija: {quizSummary.correctCount} / {quizSummary.totalQuestions} töğri!
                  </h2>
                  <p className="text-xs text-emerald-200/80">
                    Uşbu turda +{quizSummary.earnedPoints} ball · Eng yaxşi ketma-ketlik: {quizSummary.streak} · Jami reyting: {quizSummary.totalScore} ball
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setLeaderGame("quiz");
                    setActiveTab("leaderboard");
                  }}
                  className="h-9 px-3.5 rounded-lg border border-emerald-400/40 bg-emerald-500/20 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/30"
                >
                  Reytingni köriş
                </button>
              </div>
            )}

            {quizLoading ? (
              <div className="rounded-2xl border border-slate-800 bg-[#0F172A]/85 p-10 text-center text-sm text-slate-400">
                Savollar tayyorlanmoqda...
              </div>
            ) : (
              <div className="space-y-4">
                {quizQuestions.map((q, idx) => {
                  const chosen = quizAnswers[q.id];
                  const graded = quizSummary?.results.find((r) => r.questionId === q.id);
                  return (
                    <article
                      key={q.id}
                      className="rounded-2xl border border-slate-800 bg-[#0F172A]/85 p-5 space-y-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2 text-xs text-slate-400">
                            <span className="font-mono font-semibold text-sky-300">
                              #{idx + 1}
                            </span>
                            <span>{q.categoryUz}</span>
                          </div>
                          <div className="text-3xl leading-snug tracking-wide">{q.emojis}</div>
                          <p className="text-sm text-slate-200 leading-relaxed">{q.clueUz}</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {q.options.map((opt, optIdx) => {
                          const isSelected = chosen === optIdx;
                          const isRight = graded && graded.correctIndex === optIdx;
                          const isWrongChosen = graded && isSelected && !graded.correct;
                          return (
                            <button
                              key={opt}
                              type="button"
                              disabled={Boolean(quizSummary)}
                              onClick={() =>
                                setQuizAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                              }
                              className={`h-11 px-4 rounded-xl border text-left text-sm font-medium transition flex items-center justify-between gap-2 ${
                                isRight
                                  ? "border-emerald-400 bg-emerald-500/20 text-emerald-100"
                                  : isWrongChosen
                                    ? "border-rose-400 bg-rose-500/20 text-rose-100"
                                    : isSelected
                                      ? "border-sky-400 bg-sky-500/20 text-white"
                                      : "border-slate-700/80 bg-slate-900/70 text-slate-200 hover:bg-slate-800"
                              }`}
                            >
                              <span className="truncate">{opt}</span>
                              {isRight && <Check className="h-4 w-4 text-emerald-300 shrink-0" />}
                              {isWrongChosen && <X className="h-4 w-4 text-rose-300 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>

                      {graded && (
                        <p
                          className={`text-xs rounded-lg px-3 py-2 border ${
                            graded.correct
                              ? "border-emerald-500/30 bg-emerald-950/30 text-emerald-200"
                              : "border-rose-500/30 bg-rose-950/30 text-rose-200"
                          }`}
                        >
                          {graded.explanationUz}
                        </p>
                      )}
                    </article>
                  );
                })}

                {!quizSummary && quizQuestions.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <span className="text-xs text-slate-400 tabular-nums">
                      Tanlandi: {Object.keys(quizAnswers).length} / {quizQuestions.length}
                    </span>
                    <button
                      type="button"
                      disabled={quizSubmitting || Object.keys(quizAnswers).length < quizQuestions.length}
                      onClick={() => void handleSubmitQuiz()}
                      className="seasonal-btn h-11 px-6 rounded-xl border text-sm font-semibold disabled:opacity-45"
                      style={baseBtnStyle}
                    >
                      {quizSubmitting ? "Tekşirilmoqda..." : "Natijani tekşiriş"}
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* ================= CHAT TAB ================= */}
        {activeTab === "chat" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-[calc(100vh-14.5rem)] md:h-[calc(100vh-10.5rem)] min-h-[500px]">
            {/* Left sidebar: Public + Private DMs + Online members */}
            <aside
              className={`lg:col-span-4 rounded-2xl border border-slate-800 bg-[#0F172A]/85 flex flex-col overflow-hidden ${
                mobileChatView === "room" ? "hidden lg:flex" : "flex"
              }`}
            >
              <div className="p-3.5 border-b border-slate-800 flex items-center justify-between">
                <h2 className="text-sm font-bold text-white">Suhbatlar</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab("members")}
                  className="text-xs text-sky-400 hover:text-sky-300 font-semibold"
                >
                  + Yangi liçka
                </button>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-slate-800/70">
                <button
                  type="button"
                  onClick={() => openChatRoom("public", "Ommaviy çat")}
                  className={`w-full px-3.5 py-3 flex items-center gap-3 text-left transition ${
                    activeRoomId === "public" ? "bg-slate-800/90" : "hover:bg-slate-800/40"
                  }`}
                >
                  <div
                    className="h-10 w-10 rounded-full flex items-center justify-center shrink-0 text-white"
                    style={{ backgroundColor: palette.baseBg }}
                  >
                    <MessageCircle className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white truncate">Ommaviy çat</p>
                    <p className="text-xs text-slate-400 truncate">
                      Barça a’zolar · 48 soatda tozalanadi
                    </p>
                  </div>
                </button>

                {dmConversations.map((c) => (
                  <button
                    key={c.roomId}
                    type="button"
                    onClick={() => openChatRoom(c.roomId, c.peerName)}
                    className={`w-full px-3.5 py-3 flex items-center gap-3 text-left transition ${
                      activeRoomId === c.roomId ? "bg-slate-800/90" : "hover:bg-slate-800/40"
                    }`}
                  >
                    <div className="h-10 w-10 rounded-full bg-slate-700 flex items-center justify-center text-xs font-bold text-white shrink-0">
                      {initials(c.peerName)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-white truncate">{c.peerName}</p>
                        <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                          {formatTimeHHMM(c.lastAt)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 truncate">{c.lastText}</p>
                    </div>
                  </button>
                ))}

                {discussionMovies.length > 0 && (
                  <div className="p-3 bg-slate-900/40">
                    <p className="text-[11px] font-semibold text-sky-300 mb-2 flex items-center gap-1.5">
                      <Film className="h-3.5 w-3.5" />
                      <span>Kino muhokamasi · Bot bilan</span>
                    </p>
                    <div className="space-y-1 max-h-44 overflow-y-auto pr-1">
                      {discussionMovies.slice(0, 12).map((mv) => (
                        <button
                          key={mv.roomId}
                          type="button"
                          onClick={() => openChatRoom(mv.roomId, `🎬 ${mv.title}`)}
                          className={`w-full px-2.5 py-2 rounded-lg text-left flex items-center justify-between gap-2 transition ${
                            activeRoomId === mv.roomId
                              ? "bg-sky-500/20 border border-sky-400/40 text-white"
                              : "hover:bg-slate-800/70 text-slate-200 border border-transparent"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">{mv.title}</p>
                            <p className="text-[10px] text-slate-400 truncate">
                              #{mv.code} · {mv.year}
                              {mv.genre ? ` · ${mv.genre}` : ""}
                            </p>
                          </div>
                          <Bot className="h-3.5 w-3.5 text-violet-300 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {enrichedMembers.length > 0 && (
                  <div className="p-3">
                    <p className="text-[11px] font-semibold text-slate-500 mb-2">
                      Bot a’zolari ({enrichedMembers.length})
                    </p>
                    <div className="space-y-1">
                      {enrichedMembers.slice(0, 12).map((m) => (
                        <div
                          key={m.id}
                          className="flex items-center justify-between gap-2 py-1.5 px-2 rounded-lg hover:bg-slate-800/50"
                        >
                          <button
                            type="button"
                            onClick={() => openDmWithMember(m)}
                            className="flex items-center gap-2 min-w-0 text-left flex-1"
                          >
                            <span
                              className={`h-2 w-2 rounded-full shrink-0 ${
                                m.online ? "bg-emerald-400" : "bg-slate-600"
                              }`}
                            />
                            <span className="text-xs text-slate-200 truncate">{m.name}</span>
                          </button>
                          {m.id !== identity.userId && (
                            <button
                              type="button"
                              onClick={() => setInviteModalMember(m)}
                              className="text-[11px] text-sky-400 hover:text-sky-300 font-semibold shrink-0"
                            >
                              Taklif
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </aside>

            {/* Right: DM-style Chat Room */}
            <section
              className={`lg:col-span-8 rounded-2xl border border-slate-800 bg-[#0F172A]/85 flex flex-col overflow-hidden ${
                mobileChatView === "list" ? "hidden lg:flex" : "flex"
              }`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) void handleUploadChatImage(file);
              }}
            >
              {/* Room header */}
              <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-3 bg-slate-900/70">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileChatView("list")}
                    className="lg:hidden h-9 w-9 rounded-lg hover:bg-slate-800 flex items-center justify-center text-slate-300"
                    aria-label="Suhbatlar röyxati"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-white truncate">{chatPeerTitle}</h2>
                    <p className="text-[11px] text-slate-400 truncate">
                      {activeRoomId.startsWith("movie:")
                        ? "Film muhokama xonasi · CINEROVA Bot savol berib suhbatni qizdiradi"
                        : activeRoomId === "public"
                          ? "Ommaviy suhbat · @bot yoki «savol» deb yozsangiz bot ham qöşiladi"
                          : "Şaxsiy suhbat (liçka) · Xabarlar 48 soatda tozalanadi"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("members")}
                  className="h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  style={baseBtnStyle}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Taklif qiliş</span>
                </button>
              </div>

              {/* Messages stream */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {chatMessages.length === 0 && (
                  <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 gap-2 py-10">
                    <MessageCircle className="h-8 w-8 text-slate-600" />
                    <p className="text-sm">Hali xabarlar yöq — birinçi bölib salom yoziş yoki stiker yuborişingiz mumkin.</p>
                  </div>
                )}

                {chatMessages.map((msg) => {
                  const mine = msg.senderId === identity.userId;
                  const isBot = msg.senderId === ARENA_HOST_BOT_ID;
                  const sticker = msg.msgType === "sticker" ? findArenaSticker(msg.stickerId) : null;

                  return (
                    <div
                      key={msg.id}
                      className={`flex items-end gap-2 ${mine ? "justify-end" : "justify-start"}`}
                    >
                      {!mine && (
                        isBot ? (
                          <div
                            title="CINEROVA Bot — muhokama başlovçisi"
                            className="h-8 w-8 rounded-full bg-violet-600 border border-violet-300/40 flex items-center justify-center text-white shrink-0"
                          >
                            <Bot className="h-4 w-4" />
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              openChatRoom(
                                buildDmRoom(identity.userId, msg.senderId),
                                msg.senderName
                              )
                            }
                            title={`${msg.senderName} bilan liçka oçiş`}
                            className="h-8 w-8 rounded-full bg-slate-700 hover:bg-slate-600 flex items-center justify-center text-[11px] font-bold text-white shrink-0"
                          >
                            {initials(msg.senderName)}
                          </button>
                        )
                      )}

                      <div className={`max-w-[78%] sm:max-w-[68%] flex flex-col ${mine ? "items-end" : "items-start"}`}>
                        {!mine && (isBot || activeRoomId === "public" || activeRoomId.startsWith("movie:")) && (
                          isBot ? (
                            <span className="text-[11px] font-semibold text-violet-300 mb-0.5 ml-1 inline-flex items-center gap-1">
                              <Sparkles className="h-3 w-3" />
                              <span>{msg.senderName} · Başlovçi</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                openChatRoom(
                                  buildDmRoom(identity.userId, msg.senderId),
                                  msg.senderName
                                )
                              }
                              className="text-[11px] font-semibold text-sky-300 hover:underline mb-0.5 ml-1"
                            >
                              {msg.senderName}
                              {msg.senderUsername ? ` @${msg.senderUsername}` : ""}
                            </button>
                          )
                        )}

                        {msg.msgType === "sticker" && sticker ? (
                          <div
                            className="rounded-2xl px-5 py-3 flex flex-col items-center justify-center gap-1 border border-white/10 shadow-lg"
                            style={{ backgroundColor: sticker.bg }}
                          >
                            <span className="text-5xl leading-none">{sticker.emoji}</span>
                            <span className="text-xs font-semibold" style={{ color: sticker.accent }}>
                              {sticker.label}
                            </span>
                          </div>
                        ) : (
                          <div
                            className={`rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow ${
                              mine
                                ? "rounded-br-sm text-white"
                                : isBot
                                  ? "rounded-bl-sm bg-violet-950/75 text-violet-50 border border-violet-400/35"
                                  : "rounded-bl-sm bg-slate-800 text-slate-100 border border-slate-700/70"
                            }`}
                            style={mine ? { backgroundColor: palette.baseBg } : undefined}
                          >
                            {msg.replyPreview && (
                              <div className="mb-1.5 px-2.5 py-1 rounded-md bg-black/25 text-xs text-slate-200/90 truncate">
                                {msg.replyPreview}
                              </div>
                            )}
                            {msg.msgType === "image" && msg.imageUrl && (
                              <button
                                type="button"
                                onClick={() => setLightboxImage(msg)}
                                className="block mb-1.5 overflow-hidden rounded-xl border border-white/10"
                              >
                                <img
                                  src={msg.imageUrl}
                                  alt={msg.textContent || "Çat rasmi"}
                                  className="max-h-64 w-auto object-cover"
                                  referrerPolicy="no-referrer"
                                />
                              </button>
                            )}
                            {msg.textContent && (
                              <p className="whitespace-pre-wrap break-words">{msg.textContent}</p>
                            )}
                          </div>
                        )}

                        <div className="mt-1 flex items-center gap-2 text-[10px] text-slate-500 tabular-nums px-1">
                          <span>{formatTimeHHMM(msg.createdAt)}</span>
                          <span>·</span>
                          <span>{formatRemainingHours(msg.expiresAt)}</span>
                          <button
                            type="button"
                            onClick={() => setReplyTarget(msg)}
                            className="hover:text-slate-300 inline-flex items-center gap-0.5"
                            title="Javob beriş"
                          >
                            <Reply className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={chatEndRef} />
              </div>

              {/* Sticker popover */}
              {stickerOpen && (
                <div className="border-t border-slate-800 bg-slate-900/95 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1 overflow-x-auto">
                      {STICKER_CATEGORIES.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setStickerCat(c.id)}
                          className="h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap border"
                          style={
                            stickerCat === c.id
                              ? selectedBtnStyle
                              : {
                                  backgroundColor: "transparent",
                                  borderColor: "rgba(51,65,85,0.6)",
                                  color: "#cbd5e1",
                                }
                          }
                        >
                          {c.label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setStickerOpen(false)}
                      className="h-8 w-8 rounded-lg hover:bg-slate-800 flex items-center justify-center text-slate-400"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 max-h-40 overflow-y-auto">
                    {ARENA_STICKERS.filter((s) => s.category === stickerCat).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => handleSendSticker(s.id)}
                        className="p-2 rounded-xl border border-white/10 hover:scale-105 transition flex flex-col items-center gap-1"
                        style={{ backgroundColor: s.bg }}
                        title={s.label}
                      >
                        <span className="text-2xl leading-none">{s.emoji}</span>
                        <span className="text-[10px] font-medium truncate w-full text-center" style={{ color: s.accent }}>
                          {s.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Reply preview bar */}
              {replyTarget && (
                <div className="px-3.5 py-2 border-t border-slate-800 bg-slate-900/90 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="text-sky-300 font-semibold mr-1.5">
                      {replyTarget.senderName}:
                    </span>
                    <span className="text-slate-300 truncate">
                      {replyTarget.msgType === "sticker"
                        ? "Stiker"
                        : replyTarget.msgType === "image"
                          ? "Rasm"
                          : replyTarget.textContent}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyTarget(null)}
                    className="h-7 w-7 rounded hover:bg-slate-800 flex items-center justify-center text-slate-400"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* Input bar */}
              <form
                onSubmit={handleSendChatText}
                className="p-2.5 border-t border-slate-800 bg-slate-900/80 flex items-center gap-2"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadChatImage(f);
                  }}
                />
                <button
                  type="button"
                  onClick={() => setStickerOpen((v) => !v)}
                  className="h-11 w-11 rounded-xl border border-slate-700 bg-slate-950 hover:bg-slate-800 flex items-center justify-center text-slate-200 shrink-0"
                  aria-label="Stikerlar"
                >
                  <Smile className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  disabled={uploadingImage}
                  onClick={() => fileInputRef.current?.click()}
                  className="h-11 w-11 rounded-xl border border-slate-700 bg-slate-950 hover:bg-slate-800 flex items-center justify-center text-slate-200 shrink-0 disabled:opacity-50"
                  aria-label="Rasm yuboriş"
                >
                  <ImageIcon className="h-5 w-5" />
                </button>
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onPaste={(e) => {
                    const file = Array.from(e.clipboardData.files).find((f) =>
                      f.type.startsWith("image/")
                    );
                    if (file) {
                      e.preventDefault();
                      void handleUploadChatImage(file);
                    }
                  }}
                  placeholder={uploadingImage ? "Rasm yuklanmoqda..." : "Xabar yozing..."}
                  className="flex-1 h-11 rounded-xl border border-slate-700 bg-slate-950 px-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
                <button
                  type="submit"
                  disabled={!chatInput.trim()}
                  className="h-11 w-11 rounded-xl border flex items-center justify-center shrink-0 disabled:opacity-40 transition"
                  style={selectedBtnStyle}
                  aria-label="Yuboriş"
                >
                  <Send className="h-5 w-5" />
                </button>
              </form>
            </section>
          </div>
        )}

        {/* ================= MEMBERS TAB ================= */}
        {activeTab === "members" && (
          <section className="rounded-2xl border border-slate-800 bg-[#0F172A]/85 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="font-display text-xl font-bold text-white flex items-center gap-2">
                  <Users className="h-5 w-5 text-sky-400" />
                  <span>Bot a’zolari röyxati</span>
                </h1>
                <p className="text-xs text-slate-400 tabular-nums">
                  Jami: {enrichedMembers.length} a’zo · {onlineIds.size} hozir onlayn
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={membersSearch}
                  onChange={(e) => setMembersSearch(e.target.value)}
                  placeholder="Ism, @username yoki ID..."
                  className="w-full h-10 rounded-lg border border-slate-700 bg-slate-950 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
              </div>
            </div>

            {enrichedMembers.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-400">
                Mos a’zolar topilmadi.
              </div>
            ) : (
              <div className="divide-y divide-slate-800">
                {enrichedMembers.map((m) => (
                  <div
                    key={m.id}
                    className="py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-10 w-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-bold text-white shrink-0">
                        {initials(m.name)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          {m.name}
                          {m.id === identity.userId && (
                            <span className="text-xs text-sky-300 font-normal ml-1.5">(Siz)</span>
                          )}
                        </p>
                        <p className="text-xs text-slate-400 truncate tabular-nums">
                          {m.online ? "Onlayn" : "Oflayn"} · ID {m.id}
                          {m.username ? ` · @${m.username}` : ""}
                        </p>
                      </div>
                    </div>

                    {m.id !== identity.userId && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openDmWithMember(m)}
                          className="h-10 px-3.5 rounded-lg border text-xs font-semibold whitespace-nowrap"
                          style={baseBtnStyle}
                        >
                          Liçka
                        </button>
                        <button
                          type="button"
                          onClick={() => setInviteModalMember(m)}
                          className="h-10 px-3.5 rounded-lg border text-xs font-semibold whitespace-nowrap"
                          style={selectedBtnStyle}
                        >
                          Taklif qiliş
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ================= LEADERBOARD TAB ================= */}
        {activeTab === "leaderboard" && (
          <section className="rounded-2xl border border-slate-800 bg-[#0F172A]/85 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="font-display text-xl font-bold text-white flex items-center gap-2">
                <Trophy className="h-5 w-5 text-amber-400" />
                <span>Eng yaxşi öyinçilar</span>
              </h1>
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900 rounded-lg border border-slate-800">
                <button
                  type="button"
                  onClick={() => setLeaderGame("chess")}
                  className="h-9 px-3 rounded-md text-xs font-semibold"
                  style={leaderGame === "chess" ? selectedBtnStyle : { color: "#cbd5e1" }}
                >
                  ♔ Şaxmat
                </button>
                <button
                  type="button"
                  onClick={() => setLeaderGame("checkers")}
                  className="h-9 px-3 rounded-md text-xs font-semibold"
                  style={leaderGame === "checkers" ? selectedBtnStyle : { color: "#cbd5e1" }}
                >
                  ⛀ Şaşka
                </button>
                <button
                  type="button"
                  onClick={() => setLeaderGame("quiz")}
                  className="h-9 px-3 rounded-md text-xs font-semibold"
                  style={leaderGame === "quiz" ? selectedBtnStyle : { color: "#cbd5e1" }}
                >
                  🏆 Viktorina
                </button>
              </div>
            </div>

            {leaderGame === "quiz" ? (
              quizLeaders.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-400">
                  Hali Kino viktorinasi natijalari yöq. Birinçi bölib öynab köring!
                </div>
              ) : (
                <div className="divide-y divide-slate-800">
                  {quizLeaders.map((row, idx) => (
                    <div
                      key={row.userId}
                      className="py-3 flex items-center justify-between gap-3 text-sm tabular-nums"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-6 text-center font-mono text-slate-400">
                          {idx === 0 ? <Crown className="h-4 w-4 text-amber-400 mx-auto" /> : idx + 1}
                        </span>
                        <span className="font-semibold text-white truncate">
                          {row.displayName}
                        </span>
                      </div>
                      <div className="flex items-center gap-4 text-xs text-slate-300 shrink-0">
                        <span>{row.correctTotal} töğri</span>
                        <span className="text-slate-500">{row.gamesPlayed} tur</span>
                        <span className="font-mono font-bold text-sky-300">{row.score} ball</span>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : leaders.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-400">
                Hali yakunlangan onlayn öyinlar yöq. Birinçi bölib ğalaba qozoning!
              </div>
            ) : (
              <div className="divide-y divide-slate-800">
                {leaders.map((row, idx) => (
                  <div
                    key={row.userId}
                    className="py-3 flex items-center justify-between gap-3 text-sm tabular-nums"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-6 text-center font-mono text-slate-400">
                        {idx === 0 ? <Crown className="h-4 w-4 text-amber-400 mx-auto" /> : idx + 1}
                      </span>
                      <span className="font-semibold text-white truncate">
                        {row.displayName}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 text-xs text-slate-300 shrink-0">
                      <span>{row.wins} ğalaba</span>
                      <span className="text-slate-500">{row.draws} durang</span>
                      <span className="text-slate-500">{row.losses} mağl.</span>
                      <span className="font-mono font-bold text-amber-300">{row.rating}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Invite Member Modal (sends REAL Telegram bot notification!) */}
      {inviteModalMember && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !inviteBusy && setInviteModalMember(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[#0F172A] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-white">
                  {inviteModalMember.name} ni taklif qiliş
                </h3>
                <p className="text-xs text-slate-400">
                  Taklif qilingan a’zoga bot orqali xabar yuboriladi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInviteModalMember(null)}
                className="h-8 w-8 rounded-lg hover:bg-slate-800 flex items-center justify-center text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                disabled={inviteBusy}
                onClick={() => void handleSendInvite(inviteModalMember, "public_chat")}
                className="w-full h-11 rounded-xl border text-sm font-semibold transition"
                style={baseBtnStyle}
              >
                💬 Ommaviy çatga taklif qiliş
              </button>
              <button
                type="button"
                disabled={inviteBusy}
                onClick={() => void handleSendInvite(inviteModalMember, "dm")}
                className="w-full h-11 rounded-xl border text-sm font-semibold transition"
                style={baseBtnStyle}
              >
                💌 Liçkaga (şaxsiy suhbat) taklif
              </button>
              <button
                type="button"
                disabled={inviteBusy}
                onClick={() => void handleSendInvite(inviteModalMember, "chess")}
                className="w-full h-11 rounded-xl border text-sm font-semibold transition"
                style={selectedBtnStyle}
              >
                ♔ Şaxmatga taklif {activeGame?.gameType === "chess" ? `(${activeGame.roomCode})` : ""}
              </button>
              <button
                type="button"
                disabled={inviteBusy}
                onClick={() => void handleSendInvite(inviteModalMember, "checkers")}
                className="w-full h-11 rounded-xl border text-sm font-semibold transition"
                style={selectedBtnStyle}
              >
                ⛀ Şaşkaga taklif {activeGame?.gameType === "checkers" ? `(${activeGame.roomCode})` : ""}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Image Lightbox */}
      {lightboxImage && lightboxImage.imageUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-3xl w-full rounded-2xl border border-slate-700 bg-[#0F172A] overflow-hidden shadow-2xl"
          >
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <span className="text-sm font-semibold text-white truncate">
                {lightboxImage.senderName}
              </span>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="h-8 w-8 rounded-lg hover:bg-slate-800 flex items-center justify-center text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center max-h-[70vh] overflow-hidden">
              <img
                src={lightboxImage.imageUrl}
                alt={lightboxImage.textContent || "Rasm"}
                className="max-h-[70vh] w-auto object-contain"
              />
            </div>
            <div className="px-4 py-3 border-t border-slate-800 flex items-center justify-between gap-3">
              <p className="text-xs text-slate-300 truncate">{lightboxImage.textContent || ""}</p>
              <a
                href={`${lightboxImage.imageUrl}?download=1`}
                download
                className="h-9 px-4 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                style={selectedBtnStyle}
              >
                <Download className="h-4 w-4" />
                <span>Yuklab oliş</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl border text-xs font-semibold shadow-2xl max-w-[90vw] ${
            toast.tone === "err"
              ? "bg-red-950/95 border-red-500/50 text-red-100"
              : "bg-slate-900/95 border-slate-600 text-white"
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
