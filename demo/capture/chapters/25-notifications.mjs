import { HOSTS } from "../lib.mjs";

export default {
  id: "notifications", title: "Masaüstü bildirimleri",
  persona: "Kaan Demir", role: "Etkinlik koordinatörü",
  intro: "Kaan kendisine gelen anmaları ve görev hareketlerini masaüstünden takip ediyor.",
  async run({ R, open }) {
    const { page } = await open("Kaan Demir");
    await page.goto(`${HOSTS.dashboard}/`, { waitUntil: "networkidle" });
    const link = page.getByRole("navigation", { name: "Ana gezinme" }).getByRole("link", { name: /^Bildirimler/ });
    await R.step(page, { id: "notification-ac", title: "Bildirimler'i aç", text: "Kenar çubuğundaki **Bildirimler** masaüstü gelen kutusunu açar. Rozet okunmamış sayıdır; ⌘K paletinden de erişilir.", target: link, act: () => link.click() });
    await R.step(page, { id: "notification-liste", title: "Anmalar ve hareketler", text: "Okunmamış satırlar vurgulanır. Bildirime basınca ilgili kayda gidersin; sayfa mobildeki bildirimlerle aynı veriyi kullanır.", target: page.getByRole("region", { name: "Bildirim listesi" }), click: false });
    const settings = page.getByRole("button", { name: "Bildirim ayarları", exact: true });
    await R.step(page, { id: "notification-ayar-ac", title: "Bildirim tercihleri", text: "Başlıktaki **Bildirim ayarları** anlık bildirim ve posta tercihlerini açar.", target: settings, act: () => settings.click() });
    await R.step(page, { id: "notification-ayar", title: "Tercihlerini gözden geçir", text: "Tercihler hesabına aittir. Telefon ve masaüstü aynı hesabın bildirimlerini paylaşır.", target: page.getByRole("dialog"), click: false });
  },
};
