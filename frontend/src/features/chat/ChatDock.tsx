// Yuzen sohbet: sag altta hap, tiklaninca kart; kartin "buyut" dugmesi
// Sohbetlerim'de ayni konusmayi tam ekran acar. Etkinlik, kayit, takim ve
// pillar sayfasi ayni bileseni kullanir; yalniz sohbet ve yazma izni degisir.

import type { ComponentProps, ReactNode } from "react";
import type { Uuid } from "../../api/types";
import { useStored } from "../../lib/stored";
import { Icon } from "../../ui/icons";
import { IconButton } from "../../ui/ui";
import { Chat } from "./Chat";
import { ChatBell } from "./ChatBell";
import s from "./ChatDock.module.css";

/** Acik/kapali cihazda saklanir; `key` sayfa turune ozel ("event", "record"...). */
export function useDockOpen(key: string) {
  return useStored(`${key}.chat.open`, false);
}

export function ChatDock(props: {
  chatId: Uuid;
  open: boolean;
  setOpen: (v: boolean) => void;
  /** Kart basligi ("Sohbet", "Takim duvari"...). */
  title?: string;
  /** Verilirse karta "buyut" dugmesi gelir (Sohbetlerim'e gider). */
  onExpand?: () => void;
  /** Hapin icinde ek icerik (ornek katilimci avatarlari). */
  pillExtra?: ReactNode;
} & Pick<ComponentProps<typeof Chat>, "canPost" | "lockedText" | "empty" | "tools" | "prefill">) {
  const { open, setOpen, title = "Sohbet", onExpand, pillExtra, chatId, ...chat } = props;
  if (!open) {
    return (
      <button type="button" className={s.pill} onClick={() => setOpen(true)} aria-label={`${title} aç`}>
        <Icon name="chat" size={16} /> {title}
        {pillExtra}
      </button>
    );
  }
  return (
    <section className={s.card} aria-label={title}>
      <div className={s.head}>
        <Icon name="chat" size={16} /> <b className={s.title}>{title}</b>
        <span className={s.grow} />
        <ChatBell chatId={chatId} />
        {onExpand !== undefined && <IconButton icon="expand" label="Sohbetlerim'de aç" onClick={onExpand} />}
        <IconButton icon="down" label="Sohbeti küçült" onClick={() => setOpen(false)} />
      </div>
      <div className={s.body}>
        <Chat chatId={chatId} {...chat} />
      </div>
    </section>
  );
}
