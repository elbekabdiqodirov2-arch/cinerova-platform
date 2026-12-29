import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  Film,
  Heart,
  Home,
  MessageCircle,
  PlusSquare,
  Search,
  Send,
  Trash2,
  User,
  X,
} from "lucide-react";

interface ReelPost {
  id: string;
  authorId: number;
  authorName: string;
  authorHandle: string;
  kind: "photo" | "video";
  mediaUrl: string;
  caption: string;
  likesCount: number;
  commentsCount: number;
  likedByMe: boolean;
  followingAuthor: boolean;
  createdAt: number;
}

interface ReelComment {
  id: string;
  postId: string;
  authorId: number;
  authorName: string;
  text: string;
  createdAt: number;
}

interface ReelStory {
  id: string;
  authorId: number;
  authorName: string;
  authorHandle: string;
  kind: "photo" | "video" | "text";
  mediaUrl: string;
  caption: string;
  bgTone: string;
  createdAt: number;
  expiresAt: number;
}

interface ProfileStats {
  postsCount: number;
  followersCount: number;
  followingCount: number;
}

function getIdentity(): { id: number; name: string; handle: string } {
  if (typeof window === "undefined") return { id: 1001, name: "Mehmon", handle: "mehmon" };
  const tg = (window as unknown as {
    Telegram?: {
      WebApp?: {
        initDataUnsafe?: {
          user?: { id?: number; first_name?: string; last_name?: string; username?: string };
        };
      };
    };
  }).Telegram?.WebApp;
  const u = tg?.initDataUnsafe?.user;
  if (u?.id) {
    return {
      id: u.id,
      name: [u.first_name, u.last_name].filter(Boolean).join(" ") || "Foydalanuvçi",
      handle: u.username || `id${u.id}`,
    };
  }
  const key = "cinerova_lenta_guest_id";
  let guestId = 0;
  try {
    guestId = Number(localStorage.getItem(key) || 0);
    if (!guestId || !Number.isFinite(guestId)) {
      guestId = Math.floor(100_000 + Math.random() * 899_999);
      localStorage.setItem(key, String(guestId));
    }
  } catch {
    guestId = 100_001;
  }
  return { id: guestId, name: "CINEROVA Foydalanuvçi", handle: `user_${guestId}` };
}

function formatTimeAgo(ts: number): string {
  const diff = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diff < 60) return "hozir";
  if (diff < 3600) return `${Math.floor(diff / 60)} daq`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} soat`;
  return `${Math.floor(diff / 86400)} kun`;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Faylni öqib bölmadi."));
    reader.readAsDataURL(file);
  });
}

export function InstagramMiniApp() {
  const me = useMemo(() => getIdentity(), []);
  const [navTab, setNavTab] = useState<"feed" | "reels" | "create" | "search" | "profile">("feed");
  const [posts, setPosts] = useState<ReelPost[]>([]);
  const [stories, setStories] = useState<ReelStory[]>([]);
  const [profileStats, setProfileStats] = useState<ProfileStats>({
    postsCount: 0,
    followersCount: 0,
    followingCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  // Create Post / Story state
  const [createMode, setCreateMode] = useState<"post" | "story">("post");
  const [caption, setCaption] = useState("");
  const [storyTone, setStoryTone] = useState("#1E293B");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Story viewer & comments drawer
  const [activeStory, setActiveStory] = useState<ReelStory | null>(null);
  const [commentPost, setCommentPost] = useState<ReelPost | null>(null);
  const [comments, setComments] = useState<ReelComment[]>([]);
  const [commentText, setCommentText] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  }, []);

  useEffect(() => {
    const wa = (window as unknown as {
      Telegram?: { WebApp?: { ready?: () => void; expand?: () => void; setHeaderColor?: (c: string) => void } };
    }).Telegram?.WebApp;
    wa?.ready?.();
    wa?.expand?.();
    wa?.setHeaderColor?.("#0A0A0C");
  }, []);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    try {
      const apiTab =
        navTab === "reels" ? "reels" : navTab === "profile" ? "mine" : "all";
      const qs = new URLSearchParams({
        uid: String(me.id),
        tab: apiTab,
      });
      if (navTab === "search" && searchQuery) qs.set("q", searchQuery);
      const [feedRes, storyRes] = await Promise.all([
        fetch(`/api/reels/feed?${qs.toString()}`, { cache: "no-store" }),
        fetch("/api/reels/stories", { cache: "no-store" }),
      ]);
      const feedData = await feedRes.json();
      const storyData = await storyRes.json();
      if (feedRes.ok && Array.isArray(feedData.posts)) {
        setPosts(feedData.posts);
        if (feedData.profileStats) setProfileStats(feedData.profileStats);
      }
      if (storyRes.ok && Array.isArray(storyData.stories)) {
        setStories(storyData.stories);
      }
    } catch {
      // ignore transient error
    } finally {
      setLoading(false);
    }
  }, [me.id, navTab, searchQuery]);

  useEffect(() => {
    if (navTab !== "create") {
      void loadFeed();
    }
  }, [navTab, loadFeed]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileChange = (file: File | null) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setUploadError("");
    if (file) {
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPreviewUrl("");
    }
  };

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault();
    setUploadError("");
    if (createMode === "post" && !selectedFile) {
      setUploadError("Rasm yoki video fayl tanlang.");
      return;
    }
    if (createMode === "story" && !selectedFile && !caption.trim()) {
      setUploadError("Stori uçun matn yoki rasm/video kiriting.");
      return;
    }
    setUploading(true);
    try {
      let dataBase64 = "";
      let mimeType = "";
      if (selectedFile) {
        if (selectedFile.size > 20 * 1024 * 1024) {
          setUploadError("Fayl hajmi 20 MB dan oşmasligi kerak.");
          setUploading(false);
          return;
        }
        dataBase64 = await fileToBase64(selectedFile);
        mimeType = selectedFile.type || "image/jpeg";
      }
      const endpoint = createMode === "story" ? "/api/reels/stories" : "/api/reels/posts";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          authorId: me.id,
          authorName: me.name,
          authorHandle: me.handle,
          caption: caption.trim(),
          bgTone: storyTone,
          mimeType,
          dataBase64,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.error || "Joylaşda xatolik yuz berdi.");
        return;
      }
      setCaption("");
      handleFileChange(null);
      notify(createMode === "story" ? "Stori joylandi (24 soat)!" : "Post muvaffaqiyatli joylandi!");
      setNavTab("feed");
    } catch {
      setUploadError("Tarmoq xatoligi.");
    } finally {
      setUploading(false);
    }
  };

  const handleLike = async (postId: string) => {
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              likedByMe: !p.likedByMe,
              likesCount: Math.max(0, p.likesCount + (p.likedByMe ? -1 : 1)),
            }
          : p
      )
    );
    try {
      const res = await fetch(`/api/reels/posts/${encodeURIComponent(postId)}/like`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: me.id }),
      });
      const data = await res.json();
      if (res.ok && typeof data.likesCount === "number") {
        setPosts((prev) =>
          prev.map((p) =>
            p.id === postId ? { ...p, likedByMe: Boolean(data.liked), likesCount: data.likesCount } : p
          )
        );
      }
    } catch {
      // ignore
    }
  };

  const handleFollow = async (authorId: number) => {
    if (authorId === me.id) return;
    try {
      const res = await fetch("/api/reels/follow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ followerId: me.id, followingId: authorId }),
      });
      const data = await res.json();
      if (res.ok) {
        setPosts((prev) =>
          prev.map((p) =>
            p.authorId === authorId ? { ...p, followingAuthor: Boolean(data.following) } : p
          )
        );
        notify(data.following ? "Obuna böldingiz" : "Obuna bekor qilindi");
      }
    } catch {
      // ignore
    }
  };

  const openComments = async (post: ReelPost) => {
    setCommentPost(post);
    setComments([]);
    try {
      const res = await fetch(`/api/reels/posts/${encodeURIComponent(post.id)}/comments`);
      const data = await res.json();
      if (res.ok && Array.isArray(data.comments)) setComments(data.comments);
    } catch {
      // ignore
    }
  };

  const submitComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!commentPost || !commentText.trim()) return;
    const text = commentText.trim();
    setCommentText("");
    try {
      const res = await fetch(`/api/reels/posts/${encodeURIComponent(commentPost.id)}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ authorId: me.id, authorName: me.name, text }),
      });
      const data = await res.json();
      if (res.ok && data.comment) {
        setComments((prev) => [...prev, data.comment]);
        setPosts((prev) =>
          prev.map((p) =>
            p.id === commentPost.id ? { ...p, commentsCount: p.commentsCount + 1 } : p
          )
        );
      }
    } catch {
      // ignore
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      const res = await fetch(`/api/reels/posts/${encodeURIComponent(postId)}/delete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: me.id }),
      });
      if (res.ok) {
        setPosts((prev) => prev.filter((p) => p.id !== postId));
        notify("Post öçirildi");
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0A0C] text-neutral-100 pb-20">
      {/* Compact Header */}
      <header className="sticky top-0 z-30 bg-[#0A0A0C]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setNavTab("feed")}
            className="font-display font-bold text-lg tracking-tight text-white whitespace-nowrap shrink-0 min-h-[44px] flex items-center"
          >
            CINEROVA <span className="text-rose-500 ml-1.5 font-semibold">Lenta</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setCreateMode("story");
              setNavTab("create");
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <PlusSquare className="w-4 h-4" />
            Stori / Post
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto">
        {navTab === "feed" ? (
          <div className="divide-y divide-white/10">
            {/* Stories strip */}
            <section className="px-4 py-3 flex items-center gap-3.5 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => {
                  setCreateMode("story");
                  setNavTab("create");
                }}
                className="flex flex-col items-center gap-1.5 shrink-0 w-16"
              >
                <div className="w-16 h-16 rounded-full bg-white/10 border border-dashed border-white/30 flex items-center justify-center text-white">
                  <PlusSquare className="w-6 h-6 text-neutral-300" />
                </div>
                <span className="text-[11px] text-neutral-300 truncate w-full text-center">Storim</span>
              </button>

              {stories.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setActiveStory(st)}
                  className="flex flex-col items-center gap-1.5 shrink-0 w-16"
                >
                  <div className="w-16 h-16 rounded-full p-[2.5px] bg-gradient-to-tr from-amber-500 via-rose-500 to-fuchsia-600">
                    <div className="w-full h-full rounded-full overflow-hidden bg-neutral-900 flex items-center justify-center border-2 border-[#0A0A0C]">
                      {st.kind === "photo" && st.mediaUrl ? (
                        <img
                          src={st.mediaUrl}
                          alt={st.authorName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-base font-bold text-white">
                          {st.authorName.charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="text-[11px] text-neutral-200 truncate w-full text-center">
                    {st.authorName}
                  </span>
                </button>
              ))}
            </section>

            {/* Posts Feed */}
            {loading ? (
              <div className="p-8 text-center text-sm text-neutral-400">Yuklanmoqda...</div>
            ) : posts.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <p className="text-base font-semibold text-white">Hali postlar yöq</p>
                <p className="text-sm text-neutral-400 max-w-sm mx-auto">
                  Birinçi bölib rasm yoki qisqa Reel video joylang — hamma foydalanuvçilar layk bosib izoh qoldiradi.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCreateMode("post");
                    setNavTab("create");
                  }}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold min-h-[44px]"
                >
                  Birinçi postni joylaş
                </button>
              </div>
            ) : (
              posts.map((post) => (
                <article key={post.id} className="pb-5">
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center text-sm font-semibold text-white shrink-0">
                        {post.authorName.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">{post.authorName}</p>
                        <p className="text-xs text-neutral-400 truncate">
                          @{post.authorHandle || `id${post.authorId}`} · {formatTimeAgo(post.createdAt)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {post.authorId !== me.id ? (
                        <button
                          type="button"
                          onClick={() => void handleFollow(post.authorId)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold min-h-[36px] whitespace-nowrap shrink-0 transition-colors ${
                            post.followingAuthor
                              ? "bg-white/10 text-neutral-200"
                              : "bg-sky-600 hover:bg-sky-500 text-white"
                          }`}
                        >
                          {post.followingAuthor ? "Obuna" : "Kuzatiş"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleDeletePost(post.id)}
                          aria-label="O‘chirish"
                          className="p-2 text-neutral-400 hover:text-rose-400 min-h-[40px] min-w-[40px] flex items-center justify-center"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Media */}
                  <div
                    className="w-full bg-black flex items-center justify-center max-h-[540px] overflow-hidden"
                    onDoubleClick={() => {
                      if (!post.likedByMe) void handleLike(post.id);
                    }}
                  >
                    {post.kind === "video" ? (
                      <video
                        src={post.mediaUrl}
                        controls
                        playsInline
                        preload="metadata"
                        className="w-full max-h-[540px] object-contain bg-black"
                      />
                    ) : (
                      <img
                        src={post.mediaUrl}
                        alt={post.caption || post.authorName}
                        referrerPolicy="no-referrer"
                        className="w-full max-h-[540px] object-cover"
                        loading="lazy"
                      />
                    )}
                  </div>

                  {/* Actions */}
                  <div className="px-4 pt-3 space-y-2">
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => void handleLike(post.id)}
                        className="inline-flex items-center gap-1.5 min-h-[40px] text-sm font-medium text-white hover:text-rose-400 transition-colors"
                      >
                        <Heart
                          className={`w-6 h-6 ${post.likedByMe ? "fill-rose-500 text-rose-500" : ""}`}
                        />
                        <span className="tabular-nums">{post.likesCount}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void openComments(post)}
                        className="inline-flex items-center gap-1.5 min-h-[40px] text-sm font-medium text-white hover:text-sky-400 transition-colors"
                      >
                        <MessageCircle className="w-6 h-6" />
                        <span className="tabular-nums">{post.commentsCount}</span>
                      </button>
                    </div>

                    {post.caption ? (
                      <p className="text-sm text-neutral-200 leading-relaxed">
                        <span className="font-semibold text-white mr-1.5">{post.authorName}</span>
                        {post.caption}
                      </p>
                    ) : null}
                  </div>
                </article>
              ))
            )}
          </div>
        ) : null}

        {navTab === "reels" ? (
          <div className="h-[calc(100vh-120px)] overflow-y-auto snap-y snap-mandatory bg-black">
            {posts.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-6 text-center gap-3">
                <Film className="w-10 h-10 text-neutral-500" />
                <p className="text-base font-semibold text-white">Hali Reels videolari yöq</p>
                <button
                  type="button"
                  onClick={() => {
                    setCreateMode("post");
                    setNavTab("create");
                  }}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 text-white text-sm font-semibold min-h-[44px]"
                >
                  Video Reel joylaş
                </button>
              </div>
            ) : (
              posts.map((post) => (
                <div
                  key={post.id}
                  className="relative h-full w-full snap-start flex items-center justify-center bg-black"
                >
                  <video
                    src={post.mediaUrl}
                    controls
                    loop
                    playsInline
                    className="w-full h-full object-contain"
                  />
                  <div className="absolute right-3 bottom-24 flex flex-col items-center gap-4">
                    <button
                      type="button"
                      onClick={() => void handleLike(post.id)}
                      className="flex flex-col items-center gap-1 text-white"
                    >
                      <Heart
                        className={`w-7 h-7 ${post.likedByMe ? "fill-rose-500 text-rose-500" : ""}`}
                      />
                      <span className="text-xs tabular-nums">{post.likesCount}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void openComments(post)}
                      className="flex flex-col items-center gap-1 text-white"
                    >
                      <MessageCircle className="w-7 h-7" />
                      <span className="text-xs tabular-nums">{post.commentsCount}</span>
                    </button>
                  </div>
                  <div className="absolute left-4 right-16 bottom-6 pointer-events-none">
                    <p className="text-sm font-semibold text-white">{post.authorName}</p>
                    {post.caption ? (
                      <p className="text-xs text-neutral-200 line-clamp-2 mt-1">{post.caption}</p>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </div>
        ) : null}

        {navTab === "create" ? (
          <form onSubmit={(e) => void handlePublish(e)} className="p-4 sm:p-6 space-y-5 max-w-xl mx-auto">
            <div className="flex gap-2 p-1 rounded-xl bg-white/10">
              <button
                type="button"
                onClick={() => setCreateMode("post")}
                className={`flex-1 h-10 rounded-lg text-sm font-medium transition-colors ${
                  createMode === "post" ? "bg-white text-neutral-950" : "text-neutral-300"
                }`}
              >
                Post / Reel
              </button>
              <button
                type="button"
                onClick={() => setCreateMode("story")}
                className={`flex-1 h-10 rounded-lg text-sm font-medium transition-colors ${
                  createMode === "story" ? "bg-white text-neutral-950" : "text-neutral-300"
                }`}
              >
                Stori (24 soat)
              </button>
            </div>

            <div className="space-y-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full h-44 rounded-2xl border border-dashed border-white/25 bg-[#141418] hover:border-white/50 flex flex-col items-center justify-center gap-2 overflow-hidden transition-colors"
              >
                {previewUrl ? (
                  selectedFile?.type.startsWith("video/") ? (
                    <video src={previewUrl} className="w-full h-full object-contain bg-black" controls />
                  ) : (
                    <img src={previewUrl} alt="Tanlangan rasm" className="w-full h-full object-cover" />
                  )
                ) : (
                  <>
                    <PlusSquare className="w-8 h-8 text-neutral-400" />
                    <span className="text-sm font-medium text-neutral-200">
                      Rasm yoki video tanlang (20 MB gacha)
                    </span>
                    {createMode === "story" ? (
                      <span className="text-xs text-neutral-500">Yoki faqat matnli stori qoldiring</span>
                    ) : null}
                  </>
                )}
              </button>

              {createMode === "story" && !selectedFile ? (
                <div className="flex items-center gap-2">
                  {["#1E293B", "#4C1D95", "#831843", "#064E3B", "#7C2D12"].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setStoryTone(hex)}
                      style={{ backgroundColor: hex }}
                      aria-label={`Fon rangi ${hex}`}
                      className={`w-9 h-9 rounded-full border-2 ${
                        storyTone === hex ? "border-white scale-110" : "border-transparent"
                      }`}
                    />
                  ))}
                </div>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-neutral-400">Izoh / matn</label>
              <textarea
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                rows={3}
                maxLength={800}
                placeholder={
                  createMode === "story"
                    ? "Storida nima yozmoqçisiz?"
                    : "Post haqida qisqa izoh yozing..."
                }
                className="w-full rounded-xl bg-white/10 p-3 text-sm text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            {uploadError ? <p className="text-sm text-rose-400">{uploadError}</p> : null}

            <button
              type="submit"
              disabled={uploading}
              className="w-full h-12 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm transition-colors disabled:opacity-60"
            >
              {uploading ? "Yuklanmoqda..." : createMode === "story" ? "Stori joylaş" : "Postni joylaş"}
            </button>
          </form>
        ) : null}

        {navTab === "search" ? (
          <div className="p-4 space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSearchQuery(searchInput.trim());
              }}
              className="flex gap-2"
            >
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Muallif yoki izoh böyiça qidiring..."
                className="flex-1 h-11 px-4 rounded-xl bg-white/10 text-sm text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
              <button
                type="submit"
                className="px-4 h-11 rounded-xl bg-white text-neutral-950 font-semibold text-sm whitespace-nowrap shrink-0"
              >
                Qidirish
              </button>
            </form>
            <div className="grid grid-cols-3 gap-1">
              {posts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => void openComments(p)}
                  className="relative aspect-square bg-neutral-900 overflow-hidden"
                >
                  {p.kind === "video" ? (
                    <video src={p.mediaUrl} className="w-full h-full object-cover" muted />
                  ) : (
                    <img
                      src={p.mediaUrl}
                      alt={p.caption}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {navTab === "profile" ? (
          <div className="p-4 sm:p-6 space-y-6">
            <div className="flex items-center gap-5">
              <div className="w-20 h-20 rounded-full bg-white/10 flex items-center justify-center text-2xl font-bold text-white shrink-0">
                {me.name.charAt(0).toUpperCase()}
              </div>
              <div className="space-y-1 min-w-0">
                <h2 className="font-display text-lg font-bold text-white truncate">{me.name}</h2>
                <p className="text-xs text-neutral-400">@{me.handle}</p>
                <p className="text-xs text-neutral-300 tabular-nums pt-1">
                  <strong className="text-white">{profileStats.postsCount}</strong> post ·{" "}
                  <strong className="text-white">{profileStats.followersCount}</strong> obunaçi ·{" "}
                  <strong className="text-white">{profileStats.followingCount}</strong> kuzatilmoqda
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1 pt-2 border-t border-white/10">
              {posts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => void openComments(p)}
                  className="relative aspect-square bg-neutral-900 overflow-hidden"
                >
                  {p.kind === "video" ? (
                    <video src={p.mediaUrl} className="w-full h-full object-cover" muted />
                  ) : (
                    <img
                      src={p.mediaUrl}
                      alt={p.caption}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </main>

      {/* Bottom Thumb Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#0A0A0C]/95 backdrop-blur-md border-t border-white/10">
        <div className="max-w-3xl mx-auto h-full grid grid-cols-5 items-center">
          {(
            [
              { id: "feed", label: "Lenta", icon: Home },
              { id: "reels", label: "Reels", icon: Film },
              { id: "create", label: "Joylaş", icon: PlusSquare },
              { id: "search", label: "Qidiruv", icon: Search },
              { id: "profile", label: "Profil", icon: User },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = navTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setNavTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] transition-colors ${
                  active ? "text-white" : "text-neutral-500 hover:text-neutral-300"
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? "stroke-[2.4]" : ""}`} />
                <span className="text-[10px] font-medium whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Story Viewer Modal */}
      {activeStory ? (
        <div
          className="fixed inset-0 z-50 bg-black flex items-center justify-center p-4"
          onClick={() => setActiveStory(null)}
        >
          <div
            style={{ backgroundColor: activeStory.bgTone || "#18181B" }}
            className="relative w-full max-w-sm h-[80vh] rounded-3xl overflow-hidden flex flex-col justify-between p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative z-10 flex items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-white">{activeStory.authorName}</p>
                <p className="text-xs text-white/75">{formatTimeAgo(activeStory.createdAt)}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveStory(null)}
                aria-label="Yopish"
                className="w-10 h-10 rounded-full bg-black/40 text-white flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {activeStory.mediaUrl ? (
              activeStory.kind === "video" ? (
                <video
                  src={activeStory.mediaUrl}
                  autoPlay
                  controls
                  playsInline
                  className="absolute inset-0 w-full h-full object-contain bg-black"
                />
              ) : (
                <img
                  src={activeStory.mediaUrl}
                  alt={activeStory.caption}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover"
                />
              )
            ) : null}

            {activeStory.caption ? (
              <div className="relative z-10 bg-black/45 backdrop-blur-sm rounded-2xl p-4 text-center">
                <p className="text-base font-medium text-white leading-relaxed">{activeStory.caption}</p>
              </div>
            ) : (
              <div />
            )}
          </div>
        </div>
      ) : null}

      {/* Comments Drawer */}
      {commentPost ? (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center"
          onClick={() => setCommentPost(null)}
        >
          <div
            className="w-full sm:max-w-md max-h-[78vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#141418] border border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Izohlar</h3>
              <button
                type="button"
                onClick={() => setCommentPost(null)}
                aria-label="Yopish"
                className="w-10 h-10 flex items-center justify-center text-neutral-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {comments.length === 0 ? (
                <p className="text-sm text-neutral-500 text-center py-6">Hali izoh yöq. Birinçi bölib yozing!</p>
              ) : (
                comments.map((c) => (
                  <div key={c.id} className="text-sm">
                    <span className="font-semibold text-white mr-1.5">{c.authorName}</span>
                    <span className="text-neutral-200">{c.text}</span>
                    <p className="text-[11px] text-neutral-500 mt-0.5">{formatTimeAgo(c.createdAt)}</p>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={(e) => void submitComment(e)} className="p-3 border-t border-white/10 flex gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Izoh yozing..."
                className="flex-1 h-10 px-3 rounded-xl bg-white/10 text-sm text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
              <button
                type="submit"
                aria-label="Yuborish"
                className="w-10 h-10 rounded-xl bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      ) : null}

      {toast ? (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-xl bg-neutral-900 border border-white/15 text-sm text-white shadow-lg">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
