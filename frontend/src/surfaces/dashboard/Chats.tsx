// Sohbetlerim: iliskili oldugun TUM sohbetler tek yerde (etkinlik, takim, gorev).
// Liste sunucudaki gelen kutusundan (`/api/chats/inbox`) gelir; acik konusma
// kucuk kartlarla ayni `Chat` bilesenidir. Renk: etkinlik yesil, takim kendi
// rengi, gorev mavi, hata kirmizi. Liste genisligi surukle ayarlanir (cihazda saklanir).

import { type CSSProperties, type PointerEvent, useEffect, useRef, useState } from "react";
import { useInbox } from "../../api/hooks";
import type { InboxChat, Uuid } from "../../api/types";
import { Chat } from "../../features/chat/Chat";
import { ChatBell } from "../../features/chat/ChatBell";
import { useWall } from "../../features/chat/wall";
import { ago } from "../../lib/labels";
import { useLookup, type Lookup } from "../../lib/lookup";
import { navigate } from "../../lib/router";
import { useStored } from "../../lib/stored";
import { Icon, type IconName } from "../../ui/icons";
import { Empty, IconButton, Loading } from "../../ui/ui";
import s from "./chats.module.css";
import { href, type Route } from "./routes";

type Category = "all" | InboxChat["kind"];

const CATEGORIES: { value: Category; label: string }[] = [
  { value: "all", label: "Hepsi" },
  { value: "event", label: "Etkinlik" },
  { value: "team", label: "Takım" },
  { value: "record", label: "Görev" },
];

const MIN_W = 240;
const MAX_W = 520;

function look(c: InboxChat, L: Lookup): { label: string; icon: IconName; color: string } {
  if (c.kind === "event") return { label: "Etkinlik", icon: "calendar", color: "var(--ok)" };
  if (c.kind === "record") {
    return c.record_kind === "issue"
      ? { label: "Hata", icon: "alert", color: "var(--err)" }
      : { label: "Görev", icon: "tasks", color: "var(--chart-5)" };
  }
  const t = c.team_id === null ? undefined : L.team(c.team_id);
  return { label: t?.pillar_id != null ? "Pillar" : "Takım", icon: "teams", color: t?.color ?? "var(--acc)" };
}

export function Chats({ active }: { active: Uuid | null }) {
  const L = useLookup();
  const q = useInbox();
  const wall = useWall();
  const [cat, setCat] = useState<Category>("all");
  const [search, setSearch] = useState("");
  const [width, setWidth] = useStored("chats.list.width", 340);
  const drag = useRef<{ x: number; w: number } | null>(null);
  useEffect(() => {
    document.title = "Sohbetlerim — EkipTakip";
  }, []);

  if (q.error !== null) return <p role="alert" style={{ padding: 32 }}>Sohbetler yüklenemedi.</p>;
  if (q.data === undefined) return <Loading />;

  const all = q.data;
  const count = (k: Category) => (k === "all" ? all : all.filter((c) => c.kind === k)).length;
  const needle = search.trim().toLocaleLowerCase("tr");
  const shown = all.filter((c) =>
    (cat === "all" || c.kind === cat) && (needle === "" || c.title.toLocaleLowerCase("tr").includes(needle)));
  const open = all.find((c) => c.chat_id === active);

  // Pillar'in ozel takimi kendi sayfasinda yasar.
  const source = (c: InboxChat): Route | null => {
    if (c.record_id !== null) return { name: "record", id: c.record_id };
    if (c.event_id !== null) return { name: "event", id: c.event_id };
    if (c.team_id === null) return null;
    const pillar = L.team(c.team_id)?.pillar_id;
    return pillar != null ? { name: "pillar", id: pillar } : { name: "team", id: c.team_id };
  };

  const clamp = (w: number) => Math.min(MAX_W, Math.max(MIN_W, Math.round(w)));
  const start = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.dataset["drag"] = "true";
    drag.current = { x: e.clientX, w: width };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (d !== null) setWidth(clamp(d.w + e.clientX - d.x));
  };
  const end = (e: PointerEvent<HTMLDivElement>) => {
    drag.current = null;
    delete e.currentTarget.dataset["drag"];
  };

  const o = open === undefined ? null : look(open, L);
  const mark = (c: { color: string }): CSSProperties => ({ "--c": c.color } as CSSProperties);

  return (
    <div className={s.page} data-open={open !== undefined} style={{ ...wall.style, "--list-w": `${clamp(width)}px` } as CSSProperties}>
      <section className={s.list} aria-label="Sohbet listesi">
        <div className={s.listHead}>
          <h1>Sohbetlerim</h1>
          <label className={s.searchBox}>
            <Icon name="search" size={15} />
            <input type="search" placeholder="Sohbet ara…" aria-label="Sohbet ara"
              value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          <div className={s.chips} role="tablist" aria-label="Sohbet türü">
            {CATEGORIES.map((c) => (
              <button key={c.value} type="button" role="tab" className={s.chip} aria-selected={cat === c.value}
                onClick={() => setCat(c.value)}>
                {c.label} <span className={s.chipCount}>{count(c.value)}</span>
              </button>
            ))}
          </div>
        </div>
        {shown.length === 0 ? (
          <Empty title="Sohbet yok" icon="chat">Ara ya da süzgeci değiştir.</Empty>
        ) : (
          <ul className={s.rows}>
            {shown.map((c) => {
              const l = look(c, L);
              return (
                <li key={c.chat_id}>
                  <button type="button" className={s.row} aria-current={c.chat_id === active}
                    onClick={() => navigate(href({ name: "chats", id: c.chat_id }))}>
                    <span className={s.mark} style={mark(l)}><Icon name={l.icon} size={18} /></span>
                    <span className={s.rowText}>
                      <span className={s.rowTop}>
                        <span className={s.rowTitle}>{c.title}</span>
                        {c.updated_at !== null && <time className={s.when} dateTime={c.updated_at}>{ago(c.updated_at)}</time>}
                      </span>
                      <span className={s.preview}>
                        {c.updated_at === null ? "Henüz mesaj yok"
                          : `${c.last_actor_id === null ? "" : `${L.user(c.last_actor_id)?.name.split(" ")[0] ?? ""}: `}${c.last_message ?? "Görsel"}`}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <div className={s.grip} role="separator" aria-orientation="vertical" aria-label="Liste genişliği"
          onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
          onDoubleClick={() => setWidth(340)} />
      </section>
      <section className={s.pane} aria-label="Konuşma">
        {open === undefined || o === null ? (
          <div className={s.none}>
            <Empty title={active === null ? "Bir sohbet seç" : "Bu sohbete erişimin yok"} icon="chat">
              Soldaki listeden bir konuşma aç.
            </Empty>
          </div>
        ) : (
          <>
            <div className={s.paneHead}>
              <span className={s.back}>
                <IconButton icon="back" label="Listeye dön" onClick={() => navigate(href({ name: "chats", id: null }))} />
              </span>
              <span className={`${s.mark} ${s.paneMark}`} style={mark(o)}><Icon name={o.icon} size={16} /></span>
              <span className={s.paneTitle}>
                <b>{open.title}</b>
                <span className={s.kind}>{o.label}</span>
              </span>
              <span className={s.grow} />
              <ChatBell chatId={open.chat_id} />
              {source(open) !== null && (
                <IconButton icon="external" label="Sayfasını aç" onClick={() => {
                  const r = source(open);
                  if (r !== null) navigate(href(r));
                }} />
              )}
            </div>
            <div className={s.paneBody}>
              <Chat key={open.chat_id} chatId={open.chat_id} canPost={open.can_post}
                lockedText="Bu sohbete yazma yetkin yok." empty="Henüz mesaj yok. İlk mesajı sen yaz." />
            </div>
          </>
        )}
      </section>
    </div>
  );
}
