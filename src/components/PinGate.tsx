"use client";

import { useState } from "react";
import { Lock, Sparkles, Delete } from "lucide-react";

interface PinGateProps {
  onSuccess: (actor: string) => void;
}

export function PinGate({ onSuccess }: PinGateProps) {
  const [pin, setPin] = useState("");
  const [actor, setActor] = useState<"Wili" | "Ebyy">(() => {
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem("ebyy_explorer_actor");
      if (saved === "Ebyy") return "Ebyy";
    }
    return "Wili";
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleDigit = (digit: string) => {
    if (loading || pin.length >= 6) return;
    setError(null);
    setPin((prev) => prev + digit);
  };

  const handleBackspace = () => {
    if (loading) return;
    setError(null);
    setPin((prev) => prev.slice(0, -1));
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!pin.trim() || loading) return;

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode: pin, actor }),
      });

      const data = (await res.json()) as { authenticated?: boolean; actor?: string; error?: string };
      if (!res.ok || !data.authenticated) {
        setError(data.error || "Passcode salah.");
        setPin("");
        return;
      }

      window.localStorage.setItem("ebyy_explorer_actor", actor);
      onSuccess(data.actor || actor);
    } catch {
      setError("Koneksi bermasalah, coba lagi ya.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm rounded-3xl border border-stoneborder bg-white p-7 shadow-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-wishlist">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-ink">
            Explorer List With Ebyy
          </h1>
          <p className="mt-1 text-sm text-mutedink">
            Masukkan PIN ruang berdua untuk akses Kalimantan Selatan
          </p>
        </div>

        <div className="mb-5 grid grid-cols-2 gap-2 rounded-2xl bg-ivory p-1.5 border border-stoneborder">
          {(["Wili", "Ebyy"] as const).map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setActor(name)}
              className={`rounded-xl py-2 text-sm font-semibold transition ${
                actor === name
                  ? "bg-white text-ink shadow-sm"
                  : "text-mutedink hover:text-ink"
              }`}
            >
              {name}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit}>
          <div className="mb-4 flex h-12 items-center justify-center gap-3 rounded-2xl border border-stoneborder bg-ivory px-4">
            {pin.length === 0 ? (
              <span className="text-xs font-medium text-mutedink">Ketuk angka PIN...</span>
            ) : (
              Array.from({ length: pin.length }).map((_, idx) => (
                <span
                  key={idx}
                  className="h-3 w-3 rounded-full bg-ink transition-transform"
                />
              ))
            )}
          </div>

          {error && (
            <p className="mb-4 text-center text-xs font-medium text-rose-600">{error}</p>
          )}

          <div className="grid grid-cols-3 gap-2.5">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => handleDigit(num)}
                className="h-12 rounded-2xl border border-stoneborder bg-ivory text-lg font-semibold text-ink transition active:scale-95 hover:bg-amber-50/60"
              >
                {num}
              </button>
            ))}
            <button
              type="button"
              onClick={handleBackspace}
              aria-label="Hapus digit"
              className="flex h-12 items-center justify-center rounded-2xl border border-stoneborder bg-ivory text-mutedink transition active:scale-95 hover:text-ink"
            >
              <Delete className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => handleDigit("0")}
              className="h-12 rounded-2xl border border-stoneborder bg-ivory text-lg font-semibold text-ink transition active:scale-95 hover:bg-amber-50/60"
            >
              0
            </button>
            <button
              type="submit"
              disabled={loading || pin.length === 0}
              className="flex h-12 items-center justify-center gap-1 rounded-2xl bg-ink text-sm font-semibold text-white transition active:scale-95 disabled:opacity-40"
            >
              {loading ? "..." : "Masuk"}
            </button>
          </div>
        </form>

        <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-mutedink">
          <Sparkles className="h-3.5 w-3.5 text-wishlist" />
          Tersimpan otomatis 30 hari di browser HP ini
        </p>
      </div>
    </main>
  );
}
