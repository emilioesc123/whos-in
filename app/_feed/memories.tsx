"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  deleteMemory,
  fetchMyMemories,
  fetchPlanMemories,
  memoryErrorMessage,
  signMemory,
  uploadMemory,
  type Memory,
} from "@/lib/memories";
import { CATEGORY_GRADIENT, hkDate, splitTitle, type Plan } from "@/lib/plans";
import { createClient } from "@/lib/supabase/client";
import { IconArrowLeft, IconChevronRight, IconPlus, IconX } from "./icons";
import { Mascot } from "./mascot";
import { Avatar } from "./plan-card";
import { play } from "./sounds";
import type { Toast } from "./use-plan-actions";

// A small stable tilt per photo, like polaroids on a fridge.
const tilt = (id: number | string) => {
  const s = String(id);
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return ((Math.abs(h) % 9) - 4) * 0.9;
};

// "Test test3" fits; long names show the first word.
const shortName = (n?: string) => (!n ? "Someone" : n.length <= 12 ? n : n.split(" ")[0]);

type PlanProps = {
  plan: Plan;
  userId: string;
  member: boolean; // host or joined
  started: boolean;
  names: Map<string, string>;
  onToast: (t: Toast) => void;
  offline?: boolean;
  initial?: Memory[]; // local preview only
};

export function PlanMemories({ plan, userId, member, started, names, onToast, offline, initial }: PlanProps) {
  const [items, setItems] = useState<Memory[]>(initial ?? []);
  const [available, setAvailable] = useState(true);
  const [uploading, setUploading] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!member || offline) return;
    let alive = true;
    const supabase = createClient();
    fetchPlanMemories(supabase, plan.id).then((r) => {
      if (!alive) return;
      setAvailable(r.available);
      setItems(r.memories);
    });
    const channel = supabase
      .channel(`memories-${plan.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "plan_memories", filter: `plan_id=eq.${plan.id}` },
        async (payload) => {
          const m = await signMemory(supabase, payload.new as Memory);
          setItems((list) => (list.some((x) => x.id === m.id) ? list : [...list, m]));
        },
      )
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "plan_memories" }, (payload) => {
        const id = (payload.old as { id: number }).id;
        setItems((list) => list.filter((x) => x.id !== id));
      })
      .subscribe();
    return () => {
      alive = false;
      supabase.removeChannel(channel);
    };
  }, [member, offline, plan.id]);

  if (!member || !available) return null;

  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = Array.from(files).filter((f) => f.type.startsWith("image/")).slice(0, 10);
    setUploading(list.length);
    let ok = 0;
    for (const f of list) {
      try {
        const m = offline
          ? ({ id: `local-${f.name}-${f.lastModified}`, plan_id: plan.id, user_id: userId, path: f.name, caption: null, created_at: new Date().toISOString(), url: URL.createObjectURL(f) } as Memory)
          : await uploadMemory(createClient(), plan.id, userId, f);
        setItems((cur) => (cur.some((x) => x.id === m.id) ? cur : [...cur, m]));
        ok++;
      } catch (e) {
        const err = e as { message?: string; code?: string };
        onToast({ text: memoryErrorMessage(err), tone: "bad" });
        if (/one-time database update/.test(memoryErrorMessage(err))) setAvailable(false);
        break;
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (ok) {
      play("chime");
      onToast({ text: ok === 1 ? "Memory saved 📸" : `${ok} memories saved 📸`, tone: "good" });
    }
    if (input.current) input.current.value = "";
  };

  const remove = async (m: Memory) => {
    if (!window.confirm("Delete this photo from the plan's memories?")) return;
    try {
      if (!offline) await deleteMemory(createClient(), m);
      setItems((list) => list.filter((x) => x.id !== m.id));
      setOpen(null);
    } catch (e) {
      onToast({ text: memoryErrorMessage(e as { message?: string }), tone: "bad" });
    }
  };

  const shown = open !== null ? items[open] : null;

  return (
    <section className="group memories" id="memories">
      <h2 className="section-title">
        📸 Memories <span className="count">{items.length}</span>
      </h2>
      {!started ? (
        <div className="inset memories-locked">
          <Mascot pose="think" size={78} />
          <span className="inset-main">
            <strong>Unlocks when the plan starts</strong>
            <span className="muted small">Take photos together, then add them here so everyone keeps them.</span>
          </span>
        </div>
      ) : (
        <div className="inset memories-card">
          <div className="polaroids">
            <button className="polaroid add" onClick={() => input.current?.click()} disabled={uploading > 0}>
              <span className="add-inner">
                {uploading > 0 ? <span className="spinner" /> : <IconPlus size={26} />}
                <span className="small">{uploading > 0 ? `Saving ${uploading}…` : "Add photos"}</span>
              </span>
            </button>
            {items.map((m, i) => (
              <button
                key={m.id}
                className="polaroid"
                style={{ "--tilt": `${tilt(m.id)}deg` } as React.CSSProperties}
                onClick={() => setOpen(i)}
                aria-label={`Photo by ${names.get(m.user_id) ?? "someone"}`}
              >
                {m.url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- signed URL from Supabase Storage
                  <img src={m.url} alt="" loading="lazy" />
                ) : (
                  <span className="sk" style={{ width: "100%", aspectRatio: "1", borderRadius: 2 }} />
                )}
                <span className="polaroid-cap">{shortName(names.get(m.user_id))}</span>
              </button>
            ))}
          </div>
          {items.length === 0 && (
            <p className="muted small">Be the first to add a photo from {splitTitle(plan.activity).title}.</p>
          )}
          <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => add(e.target.files)} />
        </div>
      )}

      {shown && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label="Photo" onClick={() => setOpen(null)}>
          <div className="lightbox-top" onClick={(e) => e.stopPropagation()}>
            <span className="lightbox-who">
              <Avatar userId={shown.user_id} name={names.get(shown.user_id)} size={32} />
              <span>
                <strong>{names.get(shown.user_id) ?? "Someone"}</strong>
                <span className="small">{hkDate(shown.created_at)}</span>
              </span>
            </span>
            {shown.user_id === userId && (
              <button className="text-button danger-text" onClick={() => remove(shown)}>
                Delete
              </button>
            )}
            <button className="circle-btn glass" onClick={() => setOpen(null)} aria-label="Close">
              <IconX size={18} />
            </button>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- signed URL from Supabase Storage */}
          <img className="lightbox-img" src={shown.url} alt="" onClick={(e) => e.stopPropagation()} />
          {items.length > 1 && (
            <div className="lightbox-nav" onClick={(e) => e.stopPropagation()}>
              <button className="circle-btn glass" onClick={() => setOpen((open! - 1 + items.length) % items.length)} aria-label="Previous">
                <IconArrowLeft size={18} />
              </button>
              <span className="small">
                {open! + 1} / {items.length}
              </span>
              <button className="circle-btn glass" onClick={() => setOpen((open! + 1) % items.length)} aria-label="Next">
                <IconChevronRight size={18} />
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

// Me > Memories: one album per plan, newest first.
export function MemoryAlbums({ offline, initial }: { offline?: boolean; initial?: Memory[] }) {
  const [items, setItems] = useState<Memory[] | null>(initial ?? (offline ? [] : null));
  const [available, setAvailable] = useState(true);

  useEffect(() => {
    if (offline) return;
    let alive = true;
    fetchMyMemories(createClient()).then((r) => {
      if (!alive) return;
      setAvailable(r.available);
      setItems(r.memories);
    });
    return () => {
      alive = false;
    };
  }, [offline]);

  if (!available) return null;

  const albums = new Map<string, Memory[]>();
  for (const m of items ?? []) albums.set(m.plan_id, [...(albums.get(m.plan_id) ?? []), m]);

  return (
    <section className="group">
      <h2 className="section-title">
        📸 Memories <span className="count">{albums.size}</span>
      </h2>
      {items === null ? (
        <div className="albums">
          {[0, 1].map((i) => (
            <span key={i} className="sk" style={{ width: 150, height: 190, borderRadius: 16 }} />
          ))}
        </div>
      ) : albums.size === 0 ? (
        <div className="inset memories-locked">
          <Mascot pose="wave" size={78} />
          <span className="inset-main">
            <strong>Your plan memories live here</strong>
            <span className="muted small">After a plan, add photos on its page. Everyone who went keeps them.</span>
          </span>
        </div>
      ) : (
        <div className="albums">
          {[...albums].map(([planId, list]) => {
            const p = list[0].plan;
            const [c1, c2] = p ? CATEGORY_GRADIENT[p.category] : ["#7b5cff", "#ff4f81"];
            return (
              <Link key={planId} href={`/plans/${planId}#memories`} className="album" style={{ "--c1": c1, "--c2": c2 } as React.CSSProperties}>
                <span className="album-stack">
                  {list.slice(0, 3).map((m, i) => (
                    <span key={m.id} className="album-photo" style={{ "--i": i, "--tilt": `${tilt(m.id)}deg` } as React.CSSProperties}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- signed URL from Supabase Storage */}
                      {m.url && <img src={m.url} alt="" loading="lazy" />}
                    </span>
                  ))}
                </span>
                <strong className="album-title">{p ? splitTitle(p.activity).title : "Plan"}</strong>
                <span className="muted small">
                  {p ? `${hkDate(p.starts_at)} · ` : ""}
                  {list.length} photo{list.length === 1 ? "" : "s"}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
