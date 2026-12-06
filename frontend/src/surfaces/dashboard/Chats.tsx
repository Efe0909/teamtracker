// Sohbetlerim: iliskili oldugun TUM sohbetler tek yerde (etkinlik, takim, gorev).
// Liste sunucudaki gelen kutusundan (`/api/chats/inbox`) gelir; acik konusma
// kucuk kartlarla ayni `Chat` bilesenidir — ek uc yok.

import { useEffect, useState } from "react";
import { useInbox } from "../../api/hooks";
import type { InboxChat, Uuid } from "../../api/types";
import { Chat } from "../../features/chat/Chat";
import { ChatBell } from "../../features/chat/ChatBell";
import { ago } from "../../lib/labels";
import { useLookup } from "../../lib/lookup";
import { navigate } from "../../lib/router";
import { Icon, type IconName } from "../../ui/icons";
import { Empty, IconButton, Loading, Segmented, ui } from "../../ui/ui";
import s from "./chats.module.css";
import { href, type Route } from "./routes";

type Category = "all" | InboxChat["kind"];

const KIND: Record<InboxChat["kind"], { label: string; icon: IconName }> = {
  event: { label: "Etkinlik", icon: "calendar" },
  team: { label: "Takım", icon: "teams" },
  record: { label: "Görev", icon: "tasks" },
};

export function Chats({ active }: { active: Uuid | null }) {
  const L = useLookup();
  const q = useInbox();
  const [cat, setCat] = useState<Category>("all");
  const [search, setSearch] = useState("");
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
  const source = (c: InboxChat): Route | null =>
    c.record_id !== null ? { name: "record", id: c.record_id }
    : c.event_id !== null ? { name: "event", id: c.event_id }
    : c.team_id !== null ? (L.team(c.team_id)?.pillar_id != null
      ? { name: "pillar", id: L.team(c.team_id)?.pillar_id ?? c.team_id }
      : { name: "team", id: c.team_id })
    : null;
  const kindLabel = (c: InboxChat) =>
    c.kind === "team" && c.team_id !== null && L.team(c.team_id)?.pillar_id != null ? "Pillar" : KIND[c.kind].label;

  return (
    <div className={s.page} data-open={open !== undefined}>
      <section className={s.list} aria-label="Sohbet listesi">
        <div className={s.listHead}>
          <h1>Sohbetlerim</h1>
          <Segmented<Category> label="Sohbet türü" value={cat} onChange={setCat} options={[
            { value: "all", label: "Hepsi", count: count("all") },
            { value: "event", label: "Etkinlik", count: count("event") },
            { value: "team", label: "Takım", count: count("team") },
            { value: "record", label: "Görev", count: count("record") },
          ]} />
          <input className={ui.input} type="search" placeholder="Sohbet ara…" aria-label="Sohbet ara"
            value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {shown.length === 0 ? (
          <Empty title="Sohbet yok" icon="chat">Ara ya da süzgeci değiştir.</Empty>
        ) : (
          <ul className={s.rows}>
            {shown.map((c) => (
              <li key={c.chat_id}>
                <button type="button" className={s.row} aria-current={c.chat_id === active}
                  onClick={() => navigate(href({ name: "chats", id: c.chat_id }))}>
                  <span className={s.mark}><Icon name={KIND[c.kind].icon} size={18} /></span>
                  <span className={s.rowText}>
                    <span className={s.rowTop}>
                      <span className={s.rowTitle}>{c.title}</span>
                      {c.updated_at !== null && <time className={s.when} dateTime={c.updated_at}>{ago(c.updated_at)}</time>}
                    </span>
                    <span className={s.preview}>
                      <span className={s.kind}>{kindLabel(c)} · </span>
                      {c.updated_at === null ? "Henüz mesaj yok"
                        : `${c.last_actor_id === null ? "" : `${L.user(c.last_actor_id)?.name.split(" ")[0] ?? ""}: `}${c.last_message ?? "Görsel"}`}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className={s.pane} aria-label="Konuşma">
        {open === undefined ? (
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
              <Icon name={KIND[open.kind].icon} size={16} />
              <span className={s.paneTitle}>{open.title}</span>
              <span className={s.kind}>{kindLabel(open)}</span>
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
