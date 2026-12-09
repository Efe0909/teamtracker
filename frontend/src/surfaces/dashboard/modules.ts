// Modul katalogu: kenar cubugu, Panolar'daki modul listesi ve Ayarlar > Kenar
// cubugu AYNI listeden beslenir — yeni modul buraya bir satir. Gorunurluk ve
// widget secimi cihaza ozel (useStored), sunucuya gitmez.

import { useStored } from "../../lib/stored";
import { useAdvanced } from "../../lib/uiMode";
import type { Lookup } from "../../lib/lookup";
import type { IconName } from "../../ui/icons";
import type { Route } from "./routes";

/** Kenar cubugunda modulun altina eklenebilen kucuk pano. */
export type WidgetKey = "events" | "teams" | "pillars";

export interface AppModule {
  route: Route;
  icon: IconName;
  /** Kenar cubugundaki kisa ad. */
  label: string;
  match: Route["name"][];
  /** Panolar'daki modul satiri. */
  title: string;
  desc: string;
  /** Kenar cubugunda varsayilan gorunur mu (kisi Ayarlar'dan degistirir). */
  defaultOn: boolean;
  /** Yoksa herkes gorur; uc yine kendisi kontrol eder. */
  allowed?: (L: Lookup) => boolean;
  /** Basit kipte kenar cubugundan cikar (spec/18). Rota acik kalir: ⌘K ve baglanti calisir.
   *  `allowed` (rol) ile ayri eksen: biri yetki, oteki yogunluk. */
  advanced?: true;
  widget?: { key: WidgetKey; label: string };
}

export const MODULES: readonly AppModule[] = [
  {
    route: { name: "home" }, icon: "home", label: "Panolar", match: ["home"],
    title: "Panolar", desc: "Sayaçlar, son hareket ve modüller.", defaultOn: true,
  },
  {
    route: { name: "tasks", query: {} }, icon: "tasks", label: "Görevler", match: ["tasks", "record"],
    title: "Görev Yöneticisi", desc: "Bütün kayıtlar tek tabloda: filtre, arama, özet.", defaultOn: true,
  },
  {
    route: { name: "events", query: {} }, icon: "calendar", label: "Etkinlikler", match: ["events", "event"],
    title: "Etkinlikler", desc: "Toplantı, çalıştay, ziyaret: tarih, yer ve katılımcılar.", defaultOn: true,
    widget: { key: "events", label: "Etkinlik takvimi" },
  },
  {
    route: { name: "finance", section: "home", id: null }, icon: "wallet", label: "Maliye", match: ["finance"],
    title: "Maliye", desc: "Faturalar, SEB iadeleri, kasa defteri, bütçe ve satın alımlar.", defaultOn: true,
  },
  {
    route: { name: "teams" }, icon: "teams", label: "Takımlar", match: ["teams"],
    title: "Takımlar", desc: "Üyeler, roller, açık kayıtlar ve takım duvarı.", defaultOn: false,
    widget: { key: "teams", label: "Takım listesi" },
  },
  {
    route: { name: "chats", id: null }, icon: "chat", label: "Sohbetlerim", match: ["chats"],
    title: "Sohbetlerim", desc: "Etkinlik, takım ve görev sohbetlerin tek yerde.", defaultOn: true,
  },
  {
    route: { name: "notifications" }, icon: "bell", label: "Bildirimler", match: ["notifications"],
    title: "Bildirimler", desc: "Anıldığın, atandığın ve takip ettiğin kayıtlardan haberler.", defaultOn: false,
  },
  {
    route: { name: "people" }, icon: "user", label: "Ekip", match: ["people"],
    title: "Ekip", desc: "Kişiler, iletişim bilgileri ve doğum günleri.", defaultOn: false,
  },
  {
    route: { name: "pillars" }, icon: "pin", label: "Pillar'lar", match: ["pillars"],
    title: "Pillar'lar", desc: "Kesişen sorumluluk alanları: kendi takımı, sohbeti ve kayıtları.", defaultOn: false,
    widget: { key: "pillars", label: "Pillar listesi" }, advanced: true,
  },
  {
    route: { name: "tree" }, icon: "tree", label: "Veri yönetimi", match: ["tree"],
    title: "Veri Yönetimi", desc: "Yapı: düğüm ekle, adlandır, taşı, pasifleştir.", defaultOn: false, advanced: true,
  },
  {
    route: { name: "admin" }, icon: "lock", label: "Yönetim", match: ["admin", "llmProfile", "llmTask"],
    title: "Yönetim Paneli", desc: "Kullanıcılar, kapsamlar, roller, dal izinleri.", defaultOn: false,
    allowed: (L) => L.can("manage_users") || L.can("manage_llm"),
  },
];

/** Bu kisinin erisebildigi moduller. */
export const available = (L: Lookup): AppModule[] => MODULES.filter((m) => m.allowed?.(L) ?? true);

export function useNavPrefs() {
  const [shown, setShown] = useStored<Record<string, boolean>>("nav.shown", {});
  const [widgets, setWidgets] = useStored<Record<string, boolean>>("nav.widgets", {});
  // Basit kip: gelismis moduller ve widget'lar cikar; kisinin secimi silinmez, geri donunce gelir.
  const adv = useAdvanced();
  return {
    /** Panolar her zaman gorunur: kapatinca kisi ana sayfaya donemez. */
    isShown: (m: AppModule) => m.route.name === "home" || ((adv || m.advanced === undefined) && (shown[m.route.name] ?? m.defaultOn)),
    setShown: (m: AppModule, v: boolean) => setShown({ ...shown, [m.route.name]: v }),
    hasWidget: (k: WidgetKey) => adv && (widgets[k] ?? false),
    setWidget: (k: WidgetKey, v: boolean) => setWidgets({ ...widgets, [k]: v }),
  };
}
