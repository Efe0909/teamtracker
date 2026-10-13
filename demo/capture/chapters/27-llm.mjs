import { HOSTS } from "../lib.mjs";

export default {
  id: "llm", title: "Yönetim: veri işleme ve LLM",
  persona: "Defne Aksoy", role: "Kulüp başkanı (yönetici)",
  intro: "Defne modelleri, maliyeti, görevleri ve veri temizlemeyi dağıtım yapmadan yönetiyor.",
  async run({ R, open }) {
    const { page } = await open("Defne Aksoy", { height: 1100 });
    const home = async () => { await page.goto(`${HOSTS.dashboard}/admin`, { waitUntil: "networkidle" }); await page.getByRole("tab", { name: "Veri işleme ve LLM", exact: true }).click(); };
    await home();
    await R.step(page, { id: "llm-genel", title: "Maliyet ve servis durumu", text: "**Genel** çağrı, jeton, maliyet, başarı ve limitleri özetler. Bu bölüm yönetici veya `manage_llm` ister.", target: page.locator("main"), click: false });
    for (const [name, id, text] of [
      ["Analiz", "llm-analiz", "Model, özellik ve kullanıcıya göre tüketimi karşılaştır. Küçük dolar tutarları da görünür."],
      ["Çağrılar", "llm-cagrilar", "Çağrıları zaman, özellik, model, kullanıcı ve sonuçla süz. Satır maliyet ve süreyi, ayrıntı çağrı sonucunu gösterir."],
      ["Modeller ve görevler", "llm-modeller", "**Profil** model, parametre ve dolar limitidir. **Görev** sözleşme, istem ve bağlı profildir. Profil değişikliği onu kullanan bütün görevleri etkiler."],
    ]) {
      await page.getByRole("tab", { name, exact: true }).click();
      await R.step(page, { id, title: name, text, target: page.locator("main"), click: false });
    }
    await page.getByRole("link", { name: /Genel amaçlı/ }).first().click();
    await R.step(page, { id: "llm-profil", title: "Profil: model ve gelişmiş ayarlar", text: "Model, sağlayıcı seçimi ve örnekleme parametreleri profilde tutulur. Model değişikliğini **Dene** ile sınayıp kaydet. Limitler profil başına dolar ve kayan zaman penceresidir.", target: page.getByRole("region", { name: "Ayarlar", exact: true }), click: false });
    const advanced = page.locator("details").filter({ has: page.locator("summary", { hasText: "Gelişmiş ayarlar" }) });
    await advanced.locator("summary").click();
    await R.step(page, { id: "llm-advanced", title: "Sağlayıcı ve örnekleme seçenekleri", text: "Sağlayıcı sırası, geri dönüş, Top P ve diğer gelişmiş parametreleri profilde ayarla. Boş değerler modelin varsayılanını kullanır; değişiklikleri denedikten sonra kaydet.", target: advanced, click: false });
    await R.step(page, { id: "llm-limit", title: "Harcama limitleri", text: "Bir profile birden çok limit konabilir. Öneri limiti dolunca yeni çağrı durur; kalite kapısı kullanıcıyı engellemeden atlanır.", target: page.getByRole("region", { name: "Limitler", exact: true }), click: false });
    await page.goto(`${HOSTS.dashboard}/admin/llm/tasks/material_suggestions`, { waitUntil: "networkidle" });
    await R.step(page, { id: "llm-gorev", title: "Görev: profil, parti ve saklama", text: "Malzeme önerisinin profilini, parti büyüklüğünü ve açık/kapalı durumunu seç. Gövde saklama varsayılan kapalıdır; açılırsa yedi gün tutulur.", target: page.getByRole("region", { name: "Profil ve ayarlar" }), click: false });
    const test = page.getByRole("region", { name: "Dene", exact: true });
    await R.step(page, { id: "llm-dene", title: "Görevi dene",
      text: "Örnek girdiyi seçili profille **Dene**. Sonuç, süre, jeton ve maliyet görünür; tam iz burada incelenir. Demo yerel sahte model kullanır.",
      target: test, act: () => test.getByRole("button", { name: "Dene", exact: true }).click() });
    await test.getByText("Tam iz: istek ve ham cevap", { exact: true }).waitFor();
    await R.step(page, { id: "llm-dene-sonuc", title: "Deneme sonucu ve tam iz",
      text: "Deneme ayarları kaydetmez; sonucu ve ham isteği inceleyerek modeli değiştirme kararını ver.", target: test, click: false });
    await R.step(page, { id: "llm-istem", title: "İstem sürümleri", text: "İstem yeni sürüm olarak saklanır. Etkinleştirme ve başka profile geçiş önce başarılı **Dene** ister; eski sürüme geri dönülebilir.", target: page.getByRole("region", { name: "İstem", exact: true }), click: false });
    await home();
    await page.getByRole("tab", { name: "Temizleme", exact: true }).click();
    const input = page.getByRole("textbox", { name: "Temizlenecek metin", exact: true });
    await input.fill("Defne Aksoy: defne.aksoy@demo.example, 0555 000 01 01. Arduino atölyesi için malzeme gerekiyor.");
    await R.step(page, { id: "llm-temizleme", title: "Kişisel veriyi temizle", text: "Serbest metin modele varsayılan gönderilmez. Temizleyici kişi, e-posta ve telefon gibi bilgileri yer tutucularla değiştirir; **Temizle** sonucu burada gösterir.", target: input, act: () => page.getByRole("button", { name: "Temizle", exact: true }).click() });
    await R.step(page, { id: "llm-temiz-sonuc", title: "Temizlenmiş metni incele", text: "Temizleme kurallarını kaydetmeden önce sonucu incele. Yapısal etkinlik yükü kişi ve kurum alanlarını ayrıca dışarıda bırakır.", target: page.getByRole("region", { name: "Temizleme kuralları" }), click: false });
    await page.getByRole("tab", { name: "Veri", exact: true }).click();
    await R.step(page, { id: "llm-veri", title: "Veri saklama", text: "Çağrı satırları 180 gün, isteğe bağlı gövdeler yedi gün tutulur. Günlük kişisiz tüketim özetleri kalır.", target: page.getByRole("region", { name: "Gövde saklama" }), click: false });
  },
};
