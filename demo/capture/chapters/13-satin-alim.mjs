import { HOSTS } from "../lib.mjs";
import { btn, dlg } from "../ui.mjs";

export default {
  id: "satin-alim", title: "Satın alımlar: pano, teklif ve sponsor",
  persona: "Elif Şahin", role: "Maliye",
  intro: "Elif atölyenin ihtiyaçlarını, bütçesini ve tekliflerini tek panoda karşılaştırıyor.",
  async run({ R, open }) {
    const { page } = await open("Elif Şahin");
    await page.goto(`${HOSTS.dashboard}/events`, { waitUntil: "networkidle" });
    await page.getByRole("link", { name: "Arduino ile Akıllı Ev Atölyesi", exact: true }).first().click();
    const card = page.locator('[class*="card"]').filter({ has: page.getByText("Satın alımlar", { exact: true }) }).first();
    await R.step(page, { id: "purchase-pano", title: "Üç sütunlu pano",
      text: "**Planlanan**, **Tedarikçi aranıyor** ve **Onaylandı** sütunları işin durumunu gösterir. Kartı sürükleyebilir veya ayrıntıda adım seçebilirsin. **Sponsor** ayrı bir istek şerididir.",
      target: card, click: false });
    const item = page.getByRole("button", { name: /Arduino.*ayrıntıyı aç/ }).first();
    await R.step(page, { id: "purchase-detay-ac", title: "Kalemin ayrıntısını aç", text: "Kartı aç: adet, bütçe, süreç, teslim ve teklifler aynı pencerededir.", target: item, act: () => item.click() });
    const d = dlg(page, "Malzeme");
    await R.step(page, { id: "purchase-butce", title: "Adet ve bütçe",
      text: "Adet girilince teklifin **birim fiyatı** hesaplanır. **Bütçe** yazmak `manage_budgets` ister; teklifler bütçe aşımını ve etkinlikten önce varışını gösterir.",
      target: [d.getByLabel("Adet", { exact: true }), d.getByLabel("Bütçe ₺", { exact: true })], click: false });
    const approved = d.getByRole("button", { name: /^Onaylandı/ });
    if (await approved.getAttribute("aria-pressed") === "true") await approved.click();
    await R.step(page, { id: "purchase-onay", title: "Onayla ve teslimi işaretle",
      text: "**Onaylandı** tedarik onayıdır. **Teslim edildi** ayrı işarettir. Maliye incelemesindeki satın alındı işareti tedarik alanlarını kilitler.",
      target: d.getByRole("button", { name: /^Onaylandı/ }), act: () => d.getByRole("button", { name: /^Onaylandı/ }).click() });
    await R.step(page, { id: "purchase-teslim", title: "Teslim edildi",
      text: "Onaylanan ve elde olmayan kalemin teslimini işaretle. Panoda kamyon simgesi görünür.",
      target: d.getByRole("button", { name: /^Teslim edildi/ }), act: () => d.getByRole("button", { name: /^Teslim edildi/ }).click() });
    await R.step(page, { id: "purchase-teklifler", title: "Teklifleri karşılaştır",
      text: "Bağlantı veya telefon teklifi eklenir. Toplam fiyat, birim fiyat ve varış günü karşılaştırılır; en ucuz teklif otomatik seçilmez, **Bunu seç** son kararı verir.",
      target: d.locator("form").last(), click: false });
    await d.getByRole("button", { name: "Telefon", exact: true }).click();
    await d.getByLabel("Telefon", { exact: true }).fill("0555 000 09 09");
    await d.getByLabel("İsim", { exact: true }).fill("Demo Elektronik");
    await d.getByLabel("Toplam fiyat ₺", { exact: true }).fill("3900");
    await R.step(page, { id: "purchase-telefon", title: "Telefon teklifi ekle", text: "Firma adı ve telefonla alınan teklif de bağlantı teklifiyle aynı listede tutulur.", target: d.locator("form").last(), act: () => btn(d, "Teklif ekle").click() });
    await d.getByRole("button", { name: "Kapat", exact: true }).click();
    await page.getByRole("button", { name: /DHT22.*ayrıntıyı aç/ }).first().click();
    const sponsor = dlg(page, "Malzeme");
    await R.step(page, { id: "purchase-sponsor", title: "Sponsor ayrı bir seçenek",
      text: "**Sponsordan istendi** kalemi sütunundan taşımaz. Sponsorun karşılayacağı adet ve varış tarihi tekliflerle karşılaştırılır. Sponsor bir süreç adımı değildir.",
      target: sponsor, click: false });
    await sponsor.getByRole("button", { name: "Kapat", exact: true }).click();
    await R.step(page, { id: "purchase-liste", title: "Liste görünümüne geç", text: "**Liste** aynı kalemleri satırlarla gösterir; satır da aynı ayrıntıyı açar.", target: page.getByRole("tab", { name: "Liste", exact: true }), act: () => page.getByRole("tab", { name: "Liste", exact: true }).click() });
    const excel = page.getByRole("link", { name: "Excel", exact: true });
    await R.step(page, { id: "purchase-excel", title: "Excel dökümü indir", text: "Onaylı ve teslim edilen kalemleri **Excel** olarak indir.", target: excel, act: async () => { const [download] = await Promise.all([page.waitForEvent("download"), excel.click()]); if (await download.failure()) throw new Error("Excel indirilemedi"); } });
    await page.getByRole("tab", { name: "Pano", exact: true }).click();
    await R.step(page, { id: "purchase-oneri", title: "Yapay zekâdan öneri al", text: "Satın alım ve üretken yapay zekâ yetkileri varsa etkinliğe uygun öneriler istenir. Her parti bir model çağrısıdır.", target: btn(page, "Yapay zekâdan öneri al"), act: () => btn(page, "Yapay zekâdan öneri al").click() });
    const ghost = page.getByRole("group", { name: "Öneri: Servo motor", exact: true });
    await ghost.waitFor();
    await R.step(page, { id: "purchase-oneri-kabul", title: "Öneriyi kaleme dönüştür", text: "Silik kart **✓** ile gerçek kalem olur. Öneri ve karar kaydedilir; kabul edilen kalemin kaynağı öneridir.", target: ghost, act: () => btn(page, "Kabul et: Servo motor").click() });
    await R.step(page, { id: "purchase-oneri-ret", title: "Gereksiz öneriyi reddet", text: "**✕** öneriyi kaldırır. Üçlü karara bağlanınca sıradakiler görünür; yeni parti yalnız sen istediğinde çağrılır.", target: page.getByRole("group", { name: "Öneri: Havya istasyonu", exact: true }), act: () => btn(page, "Reddet: Havya istasyonu").click() });
  },
};
