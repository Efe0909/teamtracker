import { HOSTS, recordId } from "../lib.mjs";
import { TITLE } from "./03-kayit-sayfasi.mjs";

export default {
  id: "realtime", title: "Birlikte çalış: canlı güncelleme ve çakışma",
  persona: "Kaan Demir", role: "Etkinlik koordinatörü",
  intro: "Kaan ve Elif aynı kaydı açıyor. Birinin değişikliği diğerine gelir; eski taslak sessizce üzerine yazılmaz.",
  async run({ R, open }) {
    const { page } = await open("Kaan Demir");
    const other = await open("Elif Şahin");
    const url = `${HOSTS.dashboard}/tasks/${recordId(TITLE)}`;
    await Promise.all([page.goto(url, { waitUntil: "networkidle" }), other.page.goto(url, { waitUntil: "networkidle" })]);
    const edit = page.getByRole("button", { name: "Açıklamayı düzenle", exact: true });
    await edit.click();
    const box = page.getByRole("textbox", { name: "Açıklama", exact: true });
    await box.fill("Kaan'ın taslağı: bütün çalışma adalarının priz ve kablo ihtiyaçları kontrol edilecek.");
    await other.page.getByRole("button", { name: "Açıklamayı düzenle", exact: true }).click();
    const second = other.page.getByRole("textbox", { name: "Açıklama", exact: true });
    const live = "Elif'in güncel notu: fiyat teklifleri geldi, bütçe değerlendirmesi satın alım panosunda yapılacak.";
    await second.fill(live);
    await second.locator("xpath=ancestor::form").getByRole("button", { name: "Kaydet", exact: true }).click();
    await other.page.getByRole("button", { name: "Açıklamayı düzenle", exact: true }).waitFor();
    await R.step(page, { id: "realtime-taslak", title: "Taslağın korunur", text: "Başka biri aynı alanı değiştirirken açık taslağın korunur. Kayıt, sohbet ve listeler canlı tazelenir; bağlantı kesilirse sorgulama devam eder.", target: box, click: false });
    await box.locator("xpath=ancestor::form").getByRole("button", { name: "Kaydet", exact: true }).click();
    const override = page.getByRole("button", { name: "Yine de kaydet", exact: true });
    await override.waitFor();
    await page.getByText(live, { exact: true }).waitFor();
    await R.step(page, { id: "realtime-cakisma", title: "Güncel metni gör, karar ver", text: "Alan sen yazarken değiştiyse kayıt durur ve **Güncel hâli** gösterilir. **Yine de kaydet** bilinçli olarak üzerine yazar; **Vazgeç** güncel metne döner. Farklı alanlar birbirini engellemez.", target: box.locator("xpath=ancestor::form"), click: false });
    await box.locator("xpath=ancestor::form").getByRole("button", { name: "Vazgeç", exact: true }).click();
    await R.step(page, { id: "realtime-sonuc", title: "Diğer kişinin değişikliği görünür", text: "Elif'in açıklaması Kaan'ın sayfasında da görünür. Sayfayı yenilemek gerekmez.", target: edit.locator(".."), click: false });
    await other.ctx.close();
  },
};
