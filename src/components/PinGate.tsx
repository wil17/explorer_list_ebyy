"use client";

import { useState } from "react";
import { Compass, Delete, Lock, Sparkles, Star } from "lucide-react";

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
      <div className="game-card w-full max-w-sm rounded-[2rem] p-6 sm:p-7">
        {/* Emblem Game */}
        <div className="mb-5 text-center">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-3xl border-2 border-amber-200 bg-gradient-to-br from-amber-100 via-yellow-50 to-sky-100 shadow-game-btn-soft">
            <Compass className="h-8 w-8 text-amber-500" />
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-3 py-0.5 text-[11px] font-bold text-skyaccent">
            <Sparkles className="h-3 w-3" /> Gerbang Petualangan Kalsel
          </span>
          <h1 className="font-game mt-2 text-2xl font-bold tracking-tight text-ink">
            Explorer List With Ebyy
          </h1>
          <p className="mt-1 text-xs font-medium text-mutedink">
            Pilih karakter & masukkan PIN rahasia berdua
          </p>
        </div>

        {/* Pilih Karakter Player */}
        <div className="mb-5 grid grid-cols-2 gap-2.5">
          {(
            [
              { name: "Wili", badge: "P1", color: "from-sky-400 to-blue-500" },
              { name: "Ebyy", badge: "P2", color: "from-amber-400 to-orange-500" },
            ] as const
          ).map((player) => {
            const active = actor === player.name;
            return (
              <button
                key={player.name}
                type="button"
                onClick={() => setActor(player.name)}
                className={`game-btn flex items-center justify-center gap-2 rounded-2xl border-2 py-2.5 text-sm font-bold transition ${
                  active
                    ? "border-skyaccent bg-sky-50/80 text-ink shadow-game-btn-soft"
                    : "border-stoneborder bg-ivory text-mutedink hover:text-ink"
                }`}
              >
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br ${player.color} text-[10px] font-extrabold text-white shadow-sm`}
                >
                  {player.badge}
                </span>
                {player.name}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit}>
          {/* Slot PIN Bintang */}
          <div className="mb-4 flex h-14 items-center justify-center gap-3 rounded-2xl border-2 border-stoneborder bg-ivory px-4 shadow-inner">
            {pin.length === 0 ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-mutedink">
                <Lock className="h-3.5 w-3.5" /> Ketuk PIN petualangan...
              </span>
            ) : (
              Array.from({ length: pin.length }).map((_, idx) => (
                <Star
                  key={idx}
                  className="h-5 w-5 fill-wishlist text-wishlist transition-transform"
                />
              ))
            )}
          </div>

          {error && (
            <p className="mb-4 rounded-xl bg-rose-50 py-1.5 text-center text-xs font-bold text-rose-600">
              {error}
            </p>
          )}

          {/* Keypad Tactile 3D */}
          <div className="grid grid-cols-3 gap-2.5">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => handleDigit(num)}
                className="game-btn font-game h-12 rounded-2xl border-2 border-stoneborder bg-white text-xl font-bold text-ink shadow-game-btn-soft hover:bg-amber-50/60"
              >
                {num}
              </button>
            ))}
            <button
              type="button"
              onClick={handleBackspace}
              aria-label="Hapus digit"
              className="game-btn flex h-12 items-center justify-center rounded-2xl border-2 border-stoneborder bg-cream text-mutedink shadow-game-btn-soft hover:text-ink"
            >
              <Delete className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => handleDigit("0")}
              className="game-btn font-game h-12 rounded-2xl border-2 border-stoneborder bg-white text-xl font-bold text-ink shadow-game-btn-soft hover:bg-amber-50/60"
            >
              0
            </button>
            <button
              type="submit"
              disabled={loading || pin.length === 0}
              className="game-btn font-game flex h-12 items-center justify-center rounded-2xl border-2 border-emerald-600 bg-visited text-base font-bold text-white shadow-game-btn-emerald disabled:opacity-45"
            >
              {loading ? "..." : "Masuk"}
            </button>
          </div>
        </form>

        <p className="mt-5 text-center text-[11px] font-semibold text-mutedink">
          Sesi otomatis tersimpan 30 hari di HP & browser ini
        </p>
      </div>
    </main>
  );
}
