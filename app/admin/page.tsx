"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { upload } from "@vercel/blob/client";
import type { Manifest, MediaItem } from "@/lib/types";

const MAX_PHOTO_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_VIDEO_BYTES = 20 * 1024 * 1024; // 20 MB

type Kind = "video" | "carrosselTop" | "carrosselBottom" | "leque";

const KIND_LABEL: Record<Exclude<Kind, "video">, string> = {
  carrosselTop: "Carrossel de cima",
  carrosselBottom: "Carrossel de baixo",
  leque: "Leque",
};
const KIND_MAX: Record<Exclude<Kind, "video">, number> = {
  carrosselTop: 5,
  carrosselBottom: 5,
  leque: 7,
};

/**
 * Browser-side photo compression before upload (same rule as Galvão):
 * canvas resize to max 1600 px, JPEG quality 0.82. Videos go as-is.
 */
async function compressImage(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.82),
    );
    if (!blob) return file;
    const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
    return new File([blob], name, { type: "image/jpeg" });
  } catch {
    return file;
  }
}

const box: React.CSSProperties = {
  maxWidth: 720,
  margin: "0 auto",
  padding: "32px 16px 64px",
};
const card: React.CSSProperties = {
  border: "1px solid #333",
  borderRadius: 12,
  padding: 16,
  marginTop: 16,
  background: "#1b1b1b",
};
const input: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "12px 14px",
  borderRadius: 10,
  border: "1px solid #444",
  background: "#111",
  color: "#eee",
  fontSize: 16,
};
const button: React.CSSProperties = {
  padding: "12px 20px",
  borderRadius: 10,
  border: "1px solid #B99469",
  background: "#B99469",
  color: "#141414",
  fontWeight: 700,
  fontSize: 15,
  cursor: "pointer",
};
const smallButton: React.CSSProperties = {
  ...button,
  padding: "8px 12px",
  fontSize: 13,
};
const dangerButton: React.CSSProperties = {
  ...smallButton,
  background: "transparent",
  borderColor: "#a33",
  color: "#e88",
};
const slotStyle: React.CSSProperties = {
  width: 96,
  height: 128,
  borderRadius: 10,
  border: "1px solid #444",
  overflow: "hidden",
  position: "relative",
  background: "#111",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: 6,
  fontSize: 12,
  textAlign: "center",
};

function Slot({
  item,
  index,
  kind,
  full,
  busy,
  onUpload,
  onRemove,
}: {
  item: MediaItem | null;
  index: number;
  kind: Exclude<Kind, "video">;
  full: boolean;
  busy: boolean;
  onUpload: (kind: Kind, file: File, slot?: number) => Promise<boolean>;
  onRemove: (kind: Exclude<Kind, "video">, index: number) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ file: File; preview: string } | null>(null);
  const id = `file-${kind}-${index}`;

  function pickFile(f: File) {
    if (pending) URL.revokeObjectURL(pending.preview);
    setPending({ file: f, preview: URL.createObjectURL(f) });
  }

  function cancelPending() {
    if (pending) URL.revokeObjectURL(pending.preview);
    setPending(null);
  }

  async function savePending() {
    if (!pending) return;
    const ok = await onUpload(kind, pending.file, item ? index : undefined);
    if (ok) cancelPending();
  }

  const inputEl = (
    <input
      id={id}
      ref={inputRef}
      type="file"
      accept="image/*"
      style={{ display: "none" }}
      onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) pickFile(f);
        e.target.value = "";
      }}
    />
  );

  if (pending) {
    return (
      <div style={slotStyle}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={pending.preview}
          alt=""
          style={{ width: "100%", height: "100%", objectFit: "cover", position: "absolute", inset: 0 }}
        />
        <div
          style={{
            position: "absolute",
            inset: "auto 0 0 0",
            display: "flex",
            gap: 4,
            justifyContent: "center",
            padding: 4,
            background: "rgba(0,0,0,.65)",
          }}
        >
          <button
            type="button"
            disabled={busy}
            onClick={savePending}
            style={{ ...smallButton, padding: "4px 8px", fontSize: 12 }}
          >
            {busy ? "Salvando…" : "Salvar"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={cancelPending}
            style={{ ...dangerButton, padding: "4px 8px", fontSize: 12 }}
          >
            Cancelar
          </button>
        </div>
        {inputEl}
      </div>
    );
  }

  return (
    <div style={slotStyle}>
      {item ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={item.url}
            alt={item.alt ?? ""}
            style={{ width: "100%", height: "100%", objectFit: "cover", position: "absolute", inset: 0 }}
          />
          <div
            style={{
              position: "absolute",
              inset: "auto 0 0 0",
              display: "flex",
              gap: 4,
              justifyContent: "center",
              padding: 4,
              background: "rgba(0,0,0,.65)",
            }}
          >
            <button
              type="button"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
              style={{ ...smallButton, padding: "4px 8px", fontSize: 12 }}
            >
              Trocar
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onRemove(kind, index)}
              style={{ ...dangerButton, padding: "4px 8px", fontSize: 12 }}
            >
              Remover
            </button>
          </div>
          {inputEl}
        </>
      ) : (
        <>
          <span style={{ color: "#888", padding: "0 6px" }}>
            Slot {index + 1} vazio
          </span>
          <button
            type="button"
            disabled={busy || full}
            onClick={() => inputRef.current?.click()}
            style={{ ...smallButton, padding: "6px 10px", fontSize: 12 }}
          >
            Adicionar foto
          </button>
          {inputEl}
        </>
      )}
    </div>
  );
}

export default function AdminPage() {
  const [checking, setChecking] = useState(true);
  const [loggedIn, setLoggedIn] = useState(false);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const [pendingVideo, setPendingVideo] = useState<{ file: File; preview: string } | null>(null);

  const refreshManifest = useCallback(async () => {
    const res = await fetch(`/api/manifest?t=${Date.now()}`, { cache: "no-store" });
    if (res.ok) setManifest((await res.json()) as Manifest);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/auth/session", { cache: "no-store" });
        const data = (await res.json()) as { authenticated?: boolean };
        if (data.authenticated) {
          setLoggedIn(true);
          await refreshManifest();
        }
      } catch {
        // Offline / server down — stay on the login form.
      } finally {
        setChecking(false);
      }
    })();
  }, [refreshManifest]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.status === 401) {
        setLoginError("Senha incorreta");
        return;
      }
      if (!res.ok) {
        setLoginError("Erro ao entrar. Tente de novo.");
        return;
      }
      setPassword("");
      setLoggedIn(true);
      await refreshManifest();
    } catch {
      setLoginError("Erro ao entrar. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setLoggedIn(false);
    setManifest(null);
  }

  async function handleUpload(kind: Kind, file: File, slot?: number): Promise<boolean> {
    setError("");
    setSuccess("");
    if (kind === "video") {
      if (!file.type.startsWith("video/")) {
        setError("Escolha um arquivo de vídeo.");
        return false;
      }
      if (file.size > MAX_VIDEO_BYTES) {
        setError("Vídeo maior que 20 MB.");
        return false;
      }
    } else {
      if (!file.type.startsWith("image/")) {
        setError("Escolha uma imagem.");
        return false;
      }
      if (file.size > MAX_PHOTO_BYTES) {
        setError("Foto maior que 10 MB.");
        return false;
      }
    }
    setBusy(true);
    try {
      const toSend = kind === "video" ? file : await compressImage(file);
      const fd = new FormData();
      fd.append("kind", kind);
      if (slot !== undefined) fd.append("slot", String(slot));
      fd.append("file", toSend);
      const res = await fetch("/api/media/upload", { method: "POST", body: fd });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(
          data?.error ??
            (res.status === 413 ? "Arquivo muito grande." : "Falha no upload. Tente de novo."),
        );
        return false;
      }
      await refreshManifest();
      setSuccess("Salvo! O link já está atualizado.");
      return true;
    } catch {
      setError("Falha no upload. Tente de novo.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  /**
   * Video upload — direct from the browser to Blob storage.
   * A video sent through /api/media/upload fails: Vercel rejects
   * function request bodies over ~4.5 MB (FUNCTION_PAYLOAD_TOO_LARGE),
   * and the video is 5.4 MB. Client upload skips the function entirely,
   * so videos up to 20 MB go through. The manifest is updated by the
   * server when the upload completes (see upload-token route).
   */
  async function handleVideoUpload(file: File): Promise<boolean> {
    setError("");
    setSuccess("");
    if (!file.type.startsWith("video/")) {
      setError("Escolha um arquivo de vídeo.");
      return false;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      setError("Vídeo maior que 20 MB.");
      return false;
    }
    setBusy(true);
    try {
      const safe = file.name
        .split(/[\\/]/)
        .pop()
        ?.replace(/[^a-zA-Z0-9._-]/g, "-")
        .toLowerCase();
      const blob = await upload(`mbg/${crypto.randomUUID()}-${safe || "video.mp4"}`, file, {
        access: "public",
        handleUploadUrl: "/api/media/upload-token",
        multipart: true,
      });
      // Update the manifest directly with the uploaded blob URL.
      // Do NOT rely on the Blob "upload completed" server callback:
      // it silently failed on 2026-12-03 (panel said "Salvo!" while the
      // manifest kept the old video). If this call fails, the user sees
      // an error instead of a false success.
      const res = await fetch("/api/media/set-video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: blob.url }),
      });
      if (!res.ok) throw new Error("set-video failed");
      await refreshManifest();
      setSuccess("Salvo! O link já está atualizado.");
      return true;
    } catch {
      setError("Falha no upload. Tente de novo.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(kind: Exclude<Kind, "video">, index: number) {
    if (!window.confirm("Remover esta foto?")) return;
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/media/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, index }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(data?.error ?? "Falha ao remover. Tente de novo.");
        return;
      }
      await refreshManifest();
    } catch {
      setError("Falha ao remover. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  if (checking) {
    return (
      <main style={box}>
        <p>Carregando…</p>
      </main>
    );
  }

  if (!loggedIn) {
    return (
      <main style={box}>
        <h1 style={{ fontSize: 22, margin: "0 0 4px" }}>MBG — Admin</h1>
        <p style={{ color: "#aaa", marginTop: 0 }}>Área restrita. Digite a senha para entrar.</p>
        <form onSubmit={handleLogin} style={{ marginTop: 24 }}>
          <label htmlFor="password" style={{ display: "block", marginBottom: 8 }}>
            Senha
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={input}
            placeholder="Senha do painel"
          />
          {loginError && (
            <p role="alert" style={{ color: "#f08888", margin: "10px 0 0" }}>
              {loginError}
            </p>
          )}
          <button type="submit" disabled={busy || !password} style={{ ...button, marginTop: 16 }}>
            {busy ? "Entrando…" : "Entrar"}
          </button>
        </form>
      </main>
    );
  }

  const lists: Exclude<Kind, "video">[] = ["carrosselTop", "carrosselBottom", "leque"];

  return (
    <main style={box}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1 style={{ fontSize: 22, margin: 0 }}>MBG — Admin</h1>
        <button type="button" onClick={handleLogout} style={smallButton}>
          Sair
        </button>
      </div>
      <p style={{ color: "#aaa" }}>
        Escolha a foto ou o vídeo e toque em Salvar — o link público atualiza sozinho, sem
        republicar.
      </p>
      {error && (
        <p role="alert" style={{ color: "#f08888", background: "#2a1515", padding: 12, borderRadius: 10 }}>
          {error}
        </p>
      )}
      {success && (
        <p role="status" style={{ color: "#8fce8f", background: "#12261a", padding: 12, borderRadius: 10 }}>
          {success}
        </p>
      )}

      {/* (a) Vídeo */}
      <section style={card}>
        <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>Vídeo</h2>
        <p style={{ color: "#aaa", marginTop: 0, fontSize: 14 }}>
          Um único vídeo — serve para o carregamento e para a moldura (arco). Máx. 20 MB.
        </p>
        {pendingVideo ? (
          <video
            src={pendingVideo.preview}
            controls
            playsInline
            muted
            loop
            style={{ width: "100%", maxWidth: 360, borderRadius: 10, display: "block" }}
          />
        ) : manifest?.video ? (
          <video
            src={manifest.video}
            controls
            playsInline
            muted
            loop
            style={{ width: "100%", maxWidth: 360, borderRadius: 10, display: "block" }}
          />
        ) : (
          <p style={{ color: "#888" }}>Nenhum vídeo configurado.</p>
        )}
        <input
          ref={videoInputRef}
          type="file"
          accept="video/*"
          style={{ display: "none" }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) {
              if (pendingVideo) URL.revokeObjectURL(pendingVideo.preview);
              setPendingVideo({ file: f, preview: URL.createObjectURL(f) });
            }
            e.target.value = "";
          }}
        />
        {pendingVideo ? (
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                const ok = await handleVideoUpload(pendingVideo.file);
                if (ok) {
                  URL.revokeObjectURL(pendingVideo.preview);
                  setPendingVideo(null);
                }
              }}
              style={button}
            >
              {busy ? "Salvando…" : "Salvar vídeo"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                URL.revokeObjectURL(pendingVideo.preview);
                setPendingVideo(null);
              }}
              style={dangerButton}
            >
              Cancelar
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => videoInputRef.current?.click()}
            style={{ ...button, marginTop: 12 }}
          >
            Substituir vídeo
          </button>
        )}
      </section>

      {/* (b) Carrosséis + (c) Leque */}
      {lists.map((kind) => {
        const items = manifest ? manifest[kind] : [];
        const max = KIND_MAX[kind];
        const full = items.length >= max;
        return (
          <section key={kind} style={card}>
            <h2 style={{ margin: "0 0 4px", fontSize: 18 }}>
              {KIND_LABEL[kind]} (máx. {max})
            </h2>
            <p style={{ color: "#aaa", marginTop: 0, fontSize: 14 }}>
              {items.length} de {max} fotos.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              {Array.from({ length: max }, (_, i) => (
                <Slot
                  key={i}
                  item={items[i] ?? null}
                  index={i}
                  kind={kind}
                  full={full}
                  busy={busy}
                  onUpload={handleUpload}
                  onRemove={handleRemove}
                />
              ))}
            </div>
          </section>
        );
      })}

      <p style={{ color: "#666", fontSize: 13, marginTop: 24 }}>
        Fotos: máx. 10 MB cada (comprimidas no navegador para 1600 px / JPEG 82 antes do envio).
      </p>
    </main>
  );
}
