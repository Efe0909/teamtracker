import { HOSTS, recordId } from "../lib.mjs";
import { TITLE } from "./03-kayit-sayfasi.mjs";

export default {
  id: "markdown", title: "Açıklamalar: yerinde Markdown düzenleme",
  persona: "Kaan Demir", role: "Etkinlik koordinatörü",
  intro: "Kaan işin açıklamasını başlık, liste ve bağlantıyla okunabilir hale getiriyor.",
  async run({ R, open }) {
    const { page } = await open("Kaan Demir");
    await page.goto(`${HOSTS.dashboard}/tasks/${recordId(TITLE)}`, { waitUntil: "networkidle" });
    const edit = page.getByRole("button", { name: "Açıklamayı düzenle", exact: true });
    await R.step(page, { id: "markdown-open", title: "Açıklamayı yerinde düzenle",
      text: "**Açıklamayı düzenle** okunan bloğu yerinde editöre çevirir. Kayıt ve etkinlik açıklamaları aynı biçimlendirmeyi kullanır.", target: edit, act: () => edit.click() });
    const box = page.getByRole("textbox", { name: "Açıklama", exact: true });
    await box.fill("## Atölye hazırlığı\n\n**Altı çalışma adası** için güvenli elektrik dağıtımı.\n\n- Topraklı prizleri say\n- Kabloları geçiş yollarından uzak tut\n\n[Kontrol listesi](https://demo.example/atolye)");
    await R.step(page, { id: "markdown-edit", title: "Metni biçimlendir",
      text: "Araç çubuğundan **Kalın**, başlık, liste, alıntı ve bağlantı ekle. Markdown işaretleri imlecin yanında açılır; kayıt kaynak metni saklar.", target: [page.getByRole("toolbar", { name: "Metin biçimlendirme" }), box], click: false });
    const save = box.locator("xpath=ancestor::form").getByRole("button", { name: "Kaydet", exact: true });
    await R.step(page, { id: "markdown-save", title: "Kaydet veya vazgeç",
      text: "**Kaydet** açıklamayı günceller; **Vazgeç** taslağı atar. `bypass_text_quality` kapsamı metin kalitesi ve uzunluk kapısını atlar; normal kullanıcı için açıklama en az 30 karakterdir. Kalite uyarısı varsa metni düzenleyebilir veya **Yine de gönder** seçebilirsin.", target: save, act: () => save.click() });
    await edit.waitFor();
    await R.step(page, { id: "markdown-read", title: "Biçimlendirilmiş açıklama",
      text: "Başlık, kalın metin, liste ve bağlantı okuma görünümünde korunur. Takım ve pillar açıklamaları da Markdown gösterir.", target: edit.locator(".."), click: false });
  },
};
