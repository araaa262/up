import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useRef, useState } from "react";
import { upscaleImage } from "@/lib/upscale.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  Sparkles,
  Upload,
  Download,
  Loader2,
  ImageIcon,
  Wand2,
  Zap,
  ShieldCheck,
  X,
  History as HistoryIcon,
  Trash2,
} from "lucide-react";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title: "Linda Upscaler — HD Photo" },
      {
        name: "description",
        content:
          "Upscale fotomu ke kualitas 4K, 6K, dan 8K dengan AI. Cepat, elegan, dan gratis.",
      },
    ],
  }),
});

const RESOLUTIONS = [
  { id: "4k", label: "4K", sub: "2× scale" },
  { id: "6k", label: "6K", sub: "3× scale" },
  { id: "8k", label: "8K", sub: "4× scale" },
];

const FORMATS = [
  { id: "jpeg", label: "JPG", mime: "image/jpeg", ext: "jpg" },
  { id: "png", label: "PNG", mime: "image/png", ext: "png" },
  { id: "webp", label: "WEBP", mime: "image/webp", ext: "webp" },
] as const;

const LOGO =
  "https://cdnn.ikyyxd.my.id/storage/1e7f949014849d8f66c08599c6b6837a.jpg?preview=true";
const BG_VIDEO =
  "https://cdnn.ikyyxd.my.id/storage/a1762ce3c9fc533010ecc31b40752434.mp4?preview=true";
const HISTORY_KEY = "linda-upscaler-history-v1";

type HistoryItem = {
  id: string;
  resultUrl: string;
  name: string;
  resolution: string;
  faceEnhance: boolean;
  createdAt: number;
};

function loadHistory(): HistoryItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveHistory(items: HistoryItem[]) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, 60)));
  } catch {}
}

function Index() {
  const upscale = useServerFn(upscaleImage);
  const inputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [resolution, setResolution] = useState("4k");
  const [faceEnhance, setFaceEnhance] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [downloadOpen, setDownloadOpen] = useState(false);

  useEffect(() => {
    setHistory(loadHistory());
  }, []);

  // Background video must always play with sound. Browsers block unmuted
  // autoplay until first user interaction, so try immediately and then
  // force-unmute on the very first click/tap/keypress.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = false;
    v.volume = 1;
    v.play().catch(() => {
      v.muted = true;
      v.play().catch(() => {});
      const unmute = () => {
        v.muted = false;
        v.volume = 1;
        v.play().catch(() => {});
        window.removeEventListener("pointerdown", unmute);
        window.removeEventListener("keydown", unmute);
        window.removeEventListener("touchstart", unmute);
      };
      window.addEventListener("pointerdown", unmute, { once: true });
      window.addEventListener("keydown", unmute, { once: true });
      window.addEventListener("touchstart", unmute, { once: true });
    });
  }, []);

  const handleFile = useCallback((f: File | null) => {
    setError(null);
    setResult(null);
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      setError("File harus berupa gambar.");
      return;
    }
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }, []);

  const clearFile = (e: React.MouseEvent) => {
    e.stopPropagation();
    setFile(null);
    setPreview(null);
    setResult(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    handleFile(e.dataTransfer.files?.[0] ?? null);
  };

  const submit = async () => {
    if (!file) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("resolution", resolution);
      fd.append("faceEnhance", String(faceEnhance));
      const res = await upscale({ data: fd });
      if (res.status && res.resultUrl) {
        setResult(res.resultUrl);
        const item: HistoryItem = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          resultUrl: res.resultUrl,
          name: file.name,
          resolution: res.resolution || resolution.toUpperCase(),
          faceEnhance,
          createdAt: Date.now(),
        };
        const next = [item, ...history];
        setHistory(next);
        saveHistory(next);
      } else {
        setError(("message" in res && res.message) || "Gagal upscale gambar.");
      }
    } catch (e: any) {
      setError(e?.message || "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  };

  const clearHistory = () => {
    setHistory([]);
    saveHistory([]);
  };

  const removeHistoryItem = (id: string) => {
    const next = history.filter((h) => h.id !== id);
    setHistory(next);
    saveHistory(next);
  };

  return (
    <div className="min-h-screen relative overflow-hidden text-foreground">
      {/* Background video */}
      <video
        ref={videoRef}
        src={BG_VIDEO}
        autoPlay
        loop
        playsInline
        preload="auto"
        className="fixed inset-0 -z-20 h-full w-full object-cover"
      />
      {/* Colorful veil — keeps video visible but not black */}
      <div aria-hidden className="fixed inset-0 -z-10 bg-veil" />
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 opacity-40 grid-bg"
      />


      {/* Nav */}
      <header className="relative z-40 border-b border-border/40 backdrop-blur-xl bg-background/30 sticky top-0">
        <div className="max-w-6xl mx-auto px-5 md:px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div
                className="absolute inset-0 rounded-full blur-md opacity-60"
                style={{ background: "var(--gradient-accent)" }}
              />
              <img
                src={LOGO}
                alt="Linda Upscaler"
                className="relative h-10 w-10 rounded-full object-cover ring-2 ring-foreground/20"
              />
            </div>
            <div>
              <h1 className="text-base md:text-lg font-semibold tracking-tight leading-none">
                Linda Upscaler
              </h1>
              <p className="text-[10px] md:text-xs text-muted-foreground mt-1 tracking-widest uppercase">
                HD Photo Enhancer
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Sheet>
              <SheetTrigger asChild>
                <button className="btn-smooth inline-flex items-center gap-2 h-9 px-3 rounded-full border border-border/60 bg-card/60 backdrop-blur text-xs hover:bg-card">
                  <HistoryIcon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">History</span>
                  {history.length > 0 && (
                    <span className="ml-0.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-semibold bg-foreground text-background">
                      {history.length}
                    </span>
                  )}
                </button>
              </SheetTrigger>
              <SheetContent className="w-full sm:max-w-md overflow-y-auto">
                <SheetHeader>
                  <SheetTitle className="flex items-center gap-2">
                    <HistoryIcon className="h-4 w-4" /> Riwayat HD
                  </SheetTitle>
                  <SheetDescription>
                    Semua hasil upscale tersimpan di perangkatmu.
                  </SheetDescription>
                </SheetHeader>
                <div className="mt-4 px-4">
                  {history.length === 0 ? (
                    <div className="text-sm text-muted-foreground text-center py-12">
                      Belum ada riwayat. Yuk, upscale foto pertamamu!
                    </div>
                  ) : (
                    <>
                      <div className="flex justify-end mb-3">
                        <button
                          onClick={clearHistory}
                          className="text-xs text-muted-foreground hover:text-destructive inline-flex items-center gap-1.5 transition"
                        >
                          <Trash2 className="h-3 w-3" /> Hapus semua
                        </button>
                      </div>
                      <ul className="space-y-3 pb-6">
                        {history.map((h) => (
                          <li
                            key={h.id}
                            className="group relative rounded-xl border border-border bg-card/60 p-3 flex gap-3 items-center"
                          >
                            <img
                              src={h.resultUrl}
                              alt=""
                              className="h-16 w-16 rounded-lg object-cover border border-border shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate">
                                {h.name}
                              </p>
                              <p className="text-[11px] text-muted-foreground mt-0.5">
                                {h.resolution}
                                {h.faceEnhance ? " · Face enhance" : ""} ·{" "}
                                {new Date(h.createdAt).toLocaleString()}
                              </p>
                              <div className="mt-2 flex gap-2">
                                <button
                                  onClick={() => {
                                    setResult(h.resultUrl);
                                    setDownloadOpen(true);
                                  }}
                                  className="btn-smooth text-[11px] px-2.5 py-1 rounded-md bg-foreground text-background hover:bg-foreground/90"
                                >
                                  <Download className="h-3 w-3 inline mr-1" />
                                  Download
                                </button>
                                <a
                                  href={h.resultUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="btn-smooth text-[11px] px-2.5 py-1 rounded-md border border-border hover:bg-accent"
                                >
                                  Lihat
                                </a>
                              </div>
                            </div>
                            <button
                              onClick={() => removeHistoryItem(h.id)}
                              className="opacity-0 group-hover:opacity-100 transition absolute top-2 right-2 h-7 w-7 rounded-full bg-background/80 border border-border flex items-center justify-center hover:bg-destructive hover:text-destructive-foreground"
                              aria-label="Hapus"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              </SheetContent>
            </Sheet>
            <a
              href="#upscale"
              className="hidden sm:inline-flex btn-smooth items-center gap-2 h-9 px-3 rounded-full text-xs uppercase tracking-widest text-foreground bg-foreground/10 border border-border/60 hover:bg-foreground/20"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Mulai
            </a>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative z-10 max-w-6xl mx-auto px-5 md:px-6 pt-16 md:pt-24 pb-10 md:pb-14 text-center">
        <div className="animate-fade-up inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-border/80 bg-card/60 backdrop-blur text-xs text-muted-foreground mb-6">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full rounded-full bg-foreground opacity-60 animate-ping" />
            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-foreground" />
          </span>
          AI upscaling · hingga 8K
        </div>
        <h2
          className="animate-fade-up text-[2.4rem] leading-[1.05] sm:text-6xl md:text-7xl font-bold tracking-tight"
          style={{ animationDelay: "0.05s" }}
        >
          Foto biasa,
          <br />
          <span
            className="bg-clip-text text-transparent inline-block"
            style={{
              backgroundImage: "var(--gradient-accent)",
              backgroundSize: "200% 100%",
            }}
          >
            hasil sinematik.
          </span>
        </h2>
        <p
          className="animate-fade-up mt-5 md:mt-7 text-muted-foreground max-w-xl mx-auto text-sm md:text-lg leading-relaxed"
          style={{ animationDelay: "0.12s" }}
        >
          Tingkatkan resolusi foto hingga 8K dengan AI. Detail tajam, wajah
          natural, tanpa ribet.
        </p>

        <div
          className="animate-fade-up mt-8 flex flex-wrap items-center justify-center gap-3 md:gap-5 text-[11px] uppercase tracking-widest text-muted-foreground"
          style={{ animationDelay: "0.2s" }}
        >
          <span className="inline-flex items-center gap-1.5">
            <Zap className="h-3.5 w-3.5" /> Instan
          </span>
          <span className="h-1 w-1 rounded-full bg-border" />
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" /> Aman
          </span>
          <span className="h-1 w-1 rounded-full bg-border" />
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" /> Gratis
          </span>
        </div>
      </section>

      {/* Upscale panel */}
      <section
        id="upscale"
        className="relative z-10 max-w-5xl mx-auto px-5 md:px-6 pb-20 md:pb-28"
      >
        <div
          className="relative rounded-3xl p-[1px]"
          style={{ background: "var(--gradient-border)" }}
        >
          <div
            className="rounded-3xl bg-card/80 backdrop-blur-xl p-5 md:p-10"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            <div className="grid md:grid-cols-2 gap-6 md:gap-10">
              {/* Upload area */}
              <div>
                <label className="text-[10px] md:text-xs uppercase tracking-[0.2em] text-muted-foreground mb-3 block">
                  <span className="text-foreground/70 mr-2">01</span>Pilih foto
                </label>
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={onDrop}
                  onClick={() => inputRef.current?.click()}
                  className="relative aspect-square rounded-2xl border-2 border-dashed border-border hover:border-foreground/50 transition cursor-pointer bg-muted/20 overflow-hidden group"
                >
                  {preview ? (
                    <>
                      <img
                        src={preview}
                        alt="preview"
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-background/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition" />
                      <button
                        onClick={clearFile}
                        className="btn-smooth absolute top-3 right-3 h-8 w-8 rounded-full bg-background/80 backdrop-blur border border-border flex items-center justify-center hover:bg-background"
                        aria-label="Hapus"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </>
                  ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground gap-3 p-6 text-center">
                      <div className="relative">
                        <div
                          className="absolute inset-0 rounded-full blur-xl opacity-50"
                          style={{ background: "var(--gradient-accent)" }}
                        />
                        <div className="relative h-14 w-14 rounded-full bg-accent flex items-center justify-center group-hover:scale-110 transition border border-border">
                          <Upload className="h-6 w-6 text-foreground" />
                        </div>
                      </div>
                      <div>
                        <p className="text-sm text-foreground font-medium">
                          Drop foto di sini
                        </p>
                        <p className="text-xs mt-1">
                          atau klik untuk pilih file
                        </p>
                      </div>
                      <p className="text-[10px] uppercase tracking-widest opacity-60">
                        JPG · PNG · WEBP
                      </p>
                    </div>
                  )}
                  <input
                    ref={inputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
                  />
                </div>
                {file && (
                  <p className="mt-3 text-xs text-muted-foreground truncate flex items-center gap-2">
                    <ImageIcon className="h-3 w-3 shrink-0" />
                    <span className="truncate">{file.name}</span>
                    <span className="opacity-60">
                      · {(file.size / 1024).toFixed(0)} KB
                    </span>
                  </p>
                )}
              </div>

              {/* Options */}
              <div className="flex flex-col">
                <label className="text-[10px] md:text-xs uppercase tracking-[0.2em] text-muted-foreground mb-3 block">
                  <span className="text-foreground/70 mr-2">02</span>Resolusi
                </label>
                <div className="grid grid-cols-3 gap-2 mb-6">
                  {RESOLUTIONS.map((r) => {
                    const active = resolution === r.id;
                    return (
                      <button
                        key={r.id}
                        onClick={() => setResolution(r.id)}
                        className={`btn-smooth relative rounded-xl border p-3 md:p-4 text-center ${
                          active
                            ? "border-foreground/80 bg-accent"
                            : "border-border bg-muted/30 hover:border-foreground/40 hover:bg-muted/50"
                        }`}
                      >
                        {active && (
                          <span
                            className="absolute inset-x-0 top-0 h-px"
                            style={{ background: "var(--gradient-accent)" }}
                          />
                        )}
                        <div className="text-lg md:text-xl font-bold">
                          {r.label}
                        </div>
                        <div className="text-[9px] md:text-[10px] text-muted-foreground uppercase tracking-widest mt-1">
                          {r.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <label className="text-[10px] md:text-xs uppercase tracking-[0.2em] text-muted-foreground mb-3 block">
                  <span className="text-foreground/70 mr-2">03</span>Face
                  enhance
                </label>
                <button
                  onClick={() => setFaceEnhance((v) => !v)}
                  className={`btn-smooth flex items-center justify-between rounded-xl border p-4 ${
                    faceEnhance
                      ? "border-foreground/80 bg-accent"
                      : "border-border bg-muted/30 hover:border-foreground/40"
                  }`}
                >
                  <div className="text-left">
                    <p className="text-sm font-medium">Perhalus wajah</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Detail kulit & mata lebih natural
                    </p>
                  </div>
                  <div
                    className={`h-6 w-11 rounded-full transition relative shrink-0 ${
                      faceEnhance ? "bg-foreground" : "bg-border"
                    }`}
                  >
                    <div
                      className={`absolute top-0.5 h-5 w-5 rounded-full bg-background transition-all ${
                        faceEnhance ? "left-[22px]" : "left-0.5"
                      }`}
                    />
                  </div>
                </button>

                <div className="flex-1 min-h-4" />

                <Button
                  size="lg"
                  disabled={!file || loading}
                  onClick={submit}
                  className="btn-smooth mt-6 h-14 text-base font-medium rounded-xl w-full"
                  style={{
                    boxShadow: file ? "var(--shadow-glow)" : undefined,
                  }}
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                      Meng-upscale...
                    </>
                  ) : (
                    <>
                      <Wand2 className="h-5 w-5 mr-2" />
                      Upscale sekarang
                    </>
                  )}
                </Button>
                {error && (
                  <p className="mt-3 text-xs text-destructive text-center">
                    {error}
                  </p>
                )}
              </div>
            </div>

            {/* Result */}
            {result && (
              <div className="mt-10 pt-10 border-t border-border animate-fade-up">
                <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
                  <div>
                    <p className="text-[10px] md:text-xs uppercase tracking-[0.2em] text-muted-foreground">
                      Hasil
                    </p>
                    <h3 className="text-lg md:text-xl font-semibold mt-1">
                      Foto HD siap ✨
                    </h3>
                  </div>
                  <Button
                    onClick={() => setDownloadOpen(true)}
                    variant="secondary"
                    className="btn-smooth rounded-xl"
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Download
                  </Button>
                </div>
                <div
                  className="rounded-2xl overflow-hidden border border-border bg-muted/30"
                  style={{ boxShadow: "var(--shadow-card)" }}
                >
                  <img
                    src={result}
                    alt="result"
                    className="w-full h-auto block"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Features */}
        <div className="grid sm:grid-cols-3 gap-3 md:gap-4 mt-6 md:mt-8">
          {[
            {
              icon: Sparkles,
              title: "AI canggih",
              desc: "Model terbaru untuk detail super tajam.",
            },
            {
              icon: ImageIcon,
              title: "Hingga 8K",
              desc: "Skala 2×, 3×, atau 4× sesuai kebutuhan.",
            },
            {
              icon: Wand2,
              title: "Face enhance",
              desc: "Wajah & kulit terlihat natural.",
            },
          ].map((f) => (
            <div
              key={f.title}
              className="group relative rounded-2xl border border-border bg-card/60 backdrop-blur p-5 hover:border-foreground/30 transition"
            >
              <div className="h-9 w-9 rounded-lg bg-accent border border-border flex items-center justify-center mb-3 group-hover:scale-105 transition">
                <f.icon className="h-4 w-4" />
              </div>
              <h4 className="font-medium">{f.title}</h4>
              <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
                {f.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      <footer className="relative z-10 border-t border-border/40 py-8 text-center text-xs text-muted-foreground">
        <div className="flex items-center justify-center gap-2">
          <img src={LOGO} alt="" className="h-5 w-5 rounded-full object-cover" />
          © {new Date().getFullYear()} Linda Upscaler · Crafted with care
        </div>
      </footer>

      <DownloadDialog
        open={downloadOpen}
        onOpenChange={setDownloadOpen}
        resultUrl={result}
        defaultName={file?.name}
      />
    </div>
  );
}

function DownloadDialog({
  open,
  onOpenChange,
  resultUrl,
  defaultName,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  resultUrl: string | null;
  defaultName?: string;
}) {
  const [filename, setFilename] = useState("");
  const [format, setFormat] = useState<(typeof FORMATS)[number]["id"]>("jpeg");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      const base = (defaultName || "linda-hd")
        .replace(/\.[a-z0-9]+$/i, "")
        .slice(0, 60);
      setFilename(`${base}-hd`);
      setErr(null);
    }
  }, [open, defaultName]);

  const handleDownload = async () => {
    if (!resultUrl) return;
    setBusy(true);
    setErr(null);
    try {
      const fmt = FORMATS.find((f) => f.id === format)!;
      const safeName =
        (filename.trim() || "linda-hd").replace(/[\\/:*?"<>|]+/g, "_") +
        "." +
        fmt.ext;

      // Load image, draw to canvas, export to chosen format
      const res = await fetch(resultUrl, { mode: "cors" });
      const blob = await res.blob();
      const bmp = await createImageBitmap(blob);
      const canvas = document.createElement("canvas");
      canvas.width = bmp.width;
      canvas.height = bmp.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(bmp, 0, 0);
      const outBlob: Blob = await new Promise((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("encode failed"))),
          fmt.mime,
          0.95,
        ),
      );
      const url = URL.createObjectURL(outBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = safeName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      onOpenChange(false);
    } catch (e: any) {
      // Fallback: direct link
      try {
        const fmt = FORMATS.find((f) => f.id === format)!;
        const safeName =
          (filename.trim() || "linda-hd").replace(/[\\/:*?"<>|]+/g, "_") +
          "." +
          fmt.ext;
        const a = document.createElement("a");
        a.href = resultUrl!;
        a.download = safeName;
        a.target = "_blank";
        a.rel = "noreferrer";
        document.body.appendChild(a);
        a.click();
        a.remove();
        onOpenChange(false);
      } catch {
        setErr(e?.message || "Gagal mengunduh.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Download className="h-4 w-4" /> Unduh hasil HD
          </DialogTitle>
          <DialogDescription>
            Atur nama file dan format yang kamu mau.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 mt-2">
          <div className="space-y-2">
            <Label htmlFor="dl-name" className="text-xs uppercase tracking-widest text-muted-foreground">
              Nama file
            </Label>
            <Input
              id="dl-name"
              value={filename}
              onChange={(e) => setFilename(e.target.value)}
              placeholder="linda-hd"
              className="h-11"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-xs uppercase tracking-widest text-muted-foreground">
              Format
            </Label>
            <div className="grid grid-cols-3 gap-2">
              {FORMATS.map((f) => {
                const active = format === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFormat(f.id)}
                    className={`btn-smooth rounded-xl border p-3 text-center text-sm font-semibold ${
                      active
                        ? "border-foreground/80 bg-accent"
                        : "border-border bg-muted/30 hover:border-foreground/40"
                    }`}
                  >
                    {f.label}
                    <div className="text-[10px] font-normal text-muted-foreground mt-0.5">
                      .{f.ext}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
          {err && <p className="text-xs text-destructive">{err}</p>}
        </div>
        <DialogFooter className="mt-4">
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={busy}
            className="btn-smooth"
          >
            Batal
          </Button>
          <Button
            onClick={handleDownload}
            disabled={busy || !resultUrl}
            className="btn-smooth"
          >
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Menyiapkan...
              </>
            ) : (
              <>
                <Download className="h-4 w-4 mr-2" /> Unduh
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
