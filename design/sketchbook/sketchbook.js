/* Tum veriler yerel ornektir. API, OAuth veya bildirim gonderimi yoktur. */
"use strict";
const navigation = [
  ["tasks", "Görevler", "☷"], ["profile", "Profilim", "○"], ["calendar", "Takvim", "▦"],
  ["finance", "Maliye", "₺"], ["availability", "Görev saatleri", "▥"],
  ["team", "Takım", "◇"], ["record", "Kayıt", "▤"], ["notifications", "Bildirimler", "◉"],
  ["components", "Bileşen defteri", "⊞"]
];
const state = {
  page: "tasks", view: "active", taskSearch: "", filters: {}, scope: "personal", calendarView: "week",
  layers: { record: true, event: true, meeting: true, entry: true, reminder: true, holiday: false, birthday: false },
  financeView: "review", capacity: 3, maxSlots: 3, proposal: null, published: false,
  profileEditing: false, profileDirty: false, profileDraft: null, allRead: false, quickKind: "meeting", weekOffset: 0,
  availabilityVersion: 1, simulatedUser: 0, claims: Array.from({length:8},()=>Array(6).fill(false)),
  profile: { nickname: "deniz", phone: "0532 000 00 00", birthday: "14 Ekim", visibility: "team" }
};
const tasks = [
  { id: 1, title: "Tanıtım standının görev planını tamamla", path: "İletişim / Tanıtım", status: "in_progress", kind: "Görev", priority: "Yüksek", owner: "Deniz", due: "Bugün", team: "İletişim", messages: 4 },
  { id: 2, title: "Yeni üyeler için karşılama rehberi", path: "Üyelik / Oryantasyon", status: "open", kind: "Görev", priority: "Orta", owner: "Ekin", due: "16 Eki", team: "Üyelik", messages: 2 },
  { id: 3, title: "Web kayıt formundaki alanları gözden geçir", path: "İletişim / Dijital", status: "pending", kind: "Hata", priority: "Yüksek", owner: "Mert", due: "1 gün gecikti", team: "İletişim", messages: 3 },
  { id: 4, title: "Atölye mekânı için son teklifleri al", path: "Etkinlik / Hazırlık", status: "open", kind: "Görev", priority: "Orta", owner: "Selin", due: "19 Eki", team: "Etkinlik", messages: 1 },
  { id: 5, title: "Haftalık duyuru görselini hazırla", path: "İletişim / Sosyal medya", status: "in_progress", kind: "Görev", priority: "Düşük", owner: "Deniz", due: "20 Eki", team: "İletişim", messages: 0 },
  { id: 6, title: "Geçen dönem toplantı notlarını arşivle", path: "Yönetim / Arşiv", status: "closed", kind: "Görev", priority: "Düşük", owner: "Ekin", due: "10 Eki", team: "Yönetim", messages: 5 },
  { id: 7, title: "Eski afiş baskısı talebi", path: "İletişim / Tanıtım", status: "cancelled", kind: "Görev", priority: "Orta", owner: "Mert", due: "9 Eki", team: "İletişim", messages: 1 }
];
const calendarItems = [
  { id: "c1", title: "Stand görev planı", type: "record", day: 13, time: "Tüm gün", scope: "club", mine: true, detail: "Kayıt son tarihi · İletişim takımı" },
  { id: "c2", title: "İletişim toplantısı", type: "meeting", day: 13, time: "19:00–20:00", scope: "club", mine: true, detail: "İletişim · 6 davetli · Her salı" },
  { id: "c3", title: "Deniz'in doğum günü", type: "birthday", day: 14, time: "Tüm gün", scope: "club", mine: true, detail: "Ekip görünürlüğü · doğum yılı paylaşılmaz" },
  { id: "c4", title: "Atölye malzemelerini kontrol et", type: "reminder", day: 15, time: "10:00", scope: "personal", detail: "Kişisel hatırlatma · Örnek, gönderim yok" },
  { id: "c5", title: "Yeni üye buluşması", type: "event", day: 16, time: "18:00–20:00", scope: "club", mine: true, detail: "Etkinlik · Hazırlık ve katılım" },
  { id: "c6", title: "Örnek tatil", type: "holiday", day: 17, time: "Tüm gün", scope: "club", detail: "Yalnız katman tasarımı · gerçek tatil değildir" },
  { id: "c7", title: "Yönetim toplantısı", type: "meeting", day: 14, time: "20:00–21:00", scope: "club", detail: "Yönetim · Kulüp gündemi" },
  { id: "c8", title: "Teknik ekip değerlendirmesi", type: "event", day: 18, time: "15:00–16:30", scope: "club", detail: "Kulüp · Teknik ekip" }
];
const materials = [
  { id: 1, name: "Afiş baskısı", qty: 20, event: "Yeni üye buluşması", provider: "Baskı Atölyesi", price: 1200, budget: 1000, state: 3, purchased: false, delivered: false, sponsored: false },
  { id: 2, name: "Atölye sarf malzemesi", qty: 10, event: "Üretim atölyesi", provider: "Malzeme Evi", price: 850, budget: 900, state: 3, purchased: false, delivered: false, sponsored: false },
  { id: 3, name: "İkram paketi", qty: 30, event: "Yeni üye buluşması", provider: "Ayni sponsor", price: null, budget: 600, state: 3, purchased: false, delivered: false, sponsored: true },
  { id: 4, name: "Taşıma hizmeti", qty: 1, event: null, provider: "Henüz seçilmedi", price: null, budget: 1500, state: 2, purchased: false, delivered: false, sponsored: false },
  { id: 5, name: "Yaka kartı", qty: 40, event: "Yeni üye buluşması", provider: "Baskı Atölyesi", price: 400, budget: 500, state: 3, purchased: true, delivered: true, sponsored: false }
];
const staffingUsers = ["Deniz", "Ekin", "Mert", "Selin", "Arda", "Ada", "Cem", "Duru"];
const availability = [
  [2, 1, 1, 0, 0, 3], [1, 2, 1, 1, 0, 3], [1, 1, 2, 1, 1, 3], [0, 1, 1, 2, 1, 3],
  [1, 0, 0, 1, 2, 1], [0, 1, 0, 0, 1, 2], [1, 1, 2, 1, 1, 3], [0, 0, 1, 1, 1, 3]
];
const names = { open: "Açık", in_progress: "Devam ediyor", pending: "Beklemede", closed: "Kapandı", cancelled: "İptal" };
const layerNames = { record: "Kayıtlar", event: "Etkinlikler", meeting: "Toplantılar", entry: "Takvim girdileri", reminder: "Hatırlatmalar", holiday: "Tatiller", birthday: "Doğum günleri" };
const money = amount => amount === null ? "—" : new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 }).format(amount);
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const button = (text, action, classes = "", extra = "") => `<button class="control ${classes}" data-action="${action}" ${extra}>${text}</button>`;
const statusTag = status => `<span class="status ${status === "in_progress" ? "progress" : ["closed", "cancelled"].includes(status) ? "done" : ""}"><i class="status-dot" aria-hidden="true"></i>${names[status]}</span>`;
const person = name => `<span class="person-inline"><span class="avatar">${escapeHtml(name[0])}</span>${escapeHtml(name)}</span>`;
const header = (eyebrow, title, subtitle, actions = "") => `<div class="eyebrow">${eyebrow}</div><div class="page-head"><div><h1>${title}</h1><p>${subtitle}</p></div><div class="actions">${actions}</div></div>`;
const segmented = (label, items, selected, action) => `<div class="segmented" role="group" aria-label="${label}">${items.map(([value, text]) => `<button data-action="${action}" data-value="${value}" aria-pressed="${selected === value}">${text}</button>`).join("")}</div>`;
const designNote = text => `<p class="prototype-note">${text}</p>`;

function taskRows() {
  return tasks.filter(task => state.view === "all" || (state.view === "done" ? ["closed", "cancelled"].includes(task.status) : !["closed", "cancelled"].includes(task.status)))
    .filter(task => task.title.toLocaleLowerCase("tr").includes(state.taskSearch.toLocaleLowerCase("tr")))
    .filter(task => !state.filters.owner || task.owner === state.filters.owner)
    .filter(task => !state.filters.priority || task.priority === state.filters.priority)
    .filter(task => !state.filters.team || task.team === state.filters.team)
    .filter(task => !state.filters.status || task.status === state.filters.status);
}

function renderTasks() {
  const rows = taskRows();
  return header("Çalışma alanı / Görevler", `Görevler <span class="title-count">${rows.length}</span>`, "Önce devam eden işler. Tamamlananlar bir tık uzağında.", button("+ Yeni kayıt", "new-record", "primary")) +
    `<div class="toolbar">${segmented("Kayıt görünümü", [["active", "Aktif"], ["all", "Hepsi"], ["done", "Tamamlanan"]], state.view, "task-view")}<input id="task-search" class="input search-input" type="search" placeholder="Kayıtlarda ara…" aria-label="Kayıtlarda ara" value="${escapeHtml(state.taskSearch)}"></div>
    <div class="filter-row">${Object.entries(state.filters).map(([key, value]) => `<span class="filter-chip"><span>${({owner:"Sorumlu",priority:"Öncelik",team:"Takım",status:"Durum"})[key]}: ${escapeHtml(names[value] ?? value)}</span><button data-action="remove-filter" data-key="${key}" aria-label="${key} filtresini kaldır">×</button></span>`).join("")}${button("+ Filtre ekle", "add-filter", "small")}${Object.keys(state.filters).length || state.taskSearch ? button("Temizle", "clear-filters", "small ghost") : ""}<span class="filter-summary">${state.view === "active" ? "Kapalı ve iptal edilen kayıtlar gizli" : state.view === "done" ? "Kapalı ve iptal edilen kayıtlar" : "Tüm durumlar"}</span></div>
    <section class="surface" aria-label="Kayıt listesi">${rows.length ? `<div class="table-scroll desktop-records"><table><thead><tr><th>Kayıt</th><th>Durum</th><th>Öncelik</th><th>Sorumlu</th><th>Son tarih</th></tr></thead><tbody>${rows.map(task => `<tr><td><a class="row-title" href="#record" data-record-id="${task.id}">${escapeHtml(task.title)}</a><span class="row-sub">${escapeHtml(task.path)} · ${task.kind} · ${task.messages} mesaj</span></td><td>${statusTag(task.status)}</td><td><span class="pill ${task.priority === "Yüksek" ? "warn" : ""}">${task.priority}</span></td><td>${person(task.owner)}</td><td class="${task.due.includes("gecikti") ? "late" : "mono"}">${task.due}</td></tr>`).join("")}</tbody></table></div><div class="mobile-records">${rows.map(task => `<a href="#record" data-record-id="${task.id}" class="list-row"><span class="list-main"><strong>${escapeHtml(task.title)}</strong><small>${statusTag(task.status)} · ${task.owner} · ${task.due}</small></span><span aria-hidden="true">›</span></a>`).join("")}</div>` : `<div class="empty"><h3>Bu görünümde kayıt yok</h3><p>Filtreleri temizle veya tüm durumları göster.</p>${button("Aktif görünüme dön", "clear-filters")}</div>`}</section>
    <p class="note">${rows.length} sonuç · Liste ve filtreler aynı bağlamda kalır. Ayrıntıdan döndüğünde seçimin korunur.</p>` + designNote("Görüntündeki kesikli boş filtre yığını yerine yalnız etkin filtreler. “Aktif” açık, devam eden ve beklemede durumlarını içerir. Bu değişiklik çalışan uygulamaya uygulanmadı.");
}

function renderProfile() {
  const profile = state.profile;
  return header("Hesap / Profilim", "Profilim", "Kimliğin, iletişimin ve kişisel tercihlerinin tek yeri.") + `<div class="profile-column">
    <div class="profile-hero"><span class="avatar large">D</span><div><h2>Deniz Yılmaz</h2><p>@${escapeHtml(profile.nickname)} · İletişim takımı</p><div class="actions" style="margin-top:12px">${button("Fotoğrafı değiştir", "sample-photo", "small")}<span class="pill">Üye</span></div></div></div>
    <section class="surface"><div class="surface-head"><h2>İletişim bilgileri</h2>${state.profileEditing ? "" : button("Düzenle", "edit-profile", "small")}</div>
    ${state.profileEditing ? `<form id="profile-form"><div class="section-body"><label class="field">Takma ad<input class="input" name="nickname" value="${escapeHtml(state.profileDraft?.nickname ?? profile.nickname)}" maxlength="40"></label><label class="field">Telefon <span class="muted">Ekip arkadaşlarının sana ulaşması için</span><input class="input" name="phone" type="tel" value="${escapeHtml(state.profileDraft?.phone ?? profile.phone)}" required pattern="0[0-9]{3} [0-9]{3} [0-9]{2} [0-9]{2}" title="0532 000 00 00 biçiminde" autocomplete="tel"></label></div><div class="save-bar"><span id="dirty-label">Henüz değişiklik yok</span><div class="actions"><button type="button" class="control" data-action="cancel-profile">Vazgeç</button><button type="submit" class="control primary">Değişiklikleri kaydet</button></div></div></form>` : `<div class="property-list"><div class="property"><span class="muted">Takma ad</span><strong>@${escapeHtml(profile.nickname)}</strong></div><div class="property"><span class="muted">Telefon</span><span>${escapeHtml(profile.phone)}</span></div><div class="property"><span class="muted">Görünürlük</span><span>Ekip arkadaşların</span></div></div>`}</section>
    <section class="surface section-gap"><div class="surface-head"><h2>Doğum günü</h2><span class="pill">İsteğe bağlı</span></div><div class="property-list"><div class="property"><span class="muted">Gün ve ay</span><span>${profile.birthday}</span></div><div class="property"><label for="birthday-visibility">Paylaşım</label><select id="birthday-visibility" class="input" aria-label="Doğum günü paylaşımı"><option value="team" ${profile.visibility === "team" ? "selected" : ""}>Ekip arkadaşlarım</option><option value="hidden" ${profile.visibility === "hidden" ? "selected" : ""}>Yalnız ben</option></select></div></div><div class="section-body"><p class="muted" style="font-size:12px">Doğum yılın ve yaşın takvimde gösterilmez. Paylaşım tercihi yeni veri modeli önerisidir.</p></div></section>
    <section class="surface section-gap"><div class="surface-head"><h2>Tercihler ve bağlantılar</h2></div><a href="#notifications" class="list-row"><span class="list-main"><strong>Bildirimler</strong><small>Takip ettiğin işler ve kanal tercihleri</small></span>›</a><button class="option-row" style="width:100%;padding:16px 20px" data-action="google"><span><strong>Google Calendar</strong><small class="row-sub">Bağlı değil · ayrı izinle bağlanır</small></span>›</button><a href="#calendar" class="list-row"><span class="list-main"><strong>Kişisel takvim</strong><small>Europe/Istanbul · Ajanda ve katman tercihleri</small></span>›</a></section></div>` + designNote("Kalıcı profil sayfası, modalın dar ve geçici hissini kaldırır. Zorunlu profil tamamlama ayrı sayfadır; çalışmayan Kapat düğmesi gösterilmez. Ad değiştirme mevcut yetkiyi korur.");
}

function visibleCalendarItems() {
  return calendarItems.filter(item => !(item.type === "birthday" && item.id === "c3" && state.scope === "club" && state.profile.visibility === "hidden") && state.layers[item.type] && (state.scope === "club" ? item.scope === "club" || item.scope === "team" && item.mine : item.scope === "personal" || item.mine || item.type === "holiday"));
}
function calendarItemButton(item) {
  return `<button class="calendar-item ${item.type}" data-action="calendar-detail" data-id="${item.id}"><span>${escapeHtml(item.time)}</span><strong>${escapeHtml(item.title)}</strong></button>`;
}
function renderCalendar() {
  const items = visibleCalendarItems();
  const days = [12, 13, 14, 15, 16, 17, 18].map(day => day + state.weekOffset * 7);
  const weekdays = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
  let content;
  if (state.calendarView === "week") {
    const timed = item => {
      const startMinutes = Number(item.time.slice(0,2))*60+Number(item.time.slice(3,5));
      const endText = item.time.includes("–") ? item.time.split("–")[1] : null;
      const endMinutes = endText ? Number(endText.slice(0,2))*60+Number(endText.slice(3,5)) : startMinutes+45;
      const top = Math.max(0,(startMinutes-540)/60*50);
      const height = Math.max(40,(endMinutes-startMinutes)/60*50);
      return `<button class="calendar-item timed-event ${height < 55 ? "compact" : ""} ${item.type}" style="top:${top}px;height:${height}px" data-action="calendar-detail" data-id="${item.id}" aria-label="${escapeHtml(item.title)}, ${item.time}"><span>${item.time}</span><strong>${escapeHtml(item.title)}</strong></button>`;
    };
    content = `<div class="calendar-grid-scroll"><div class="week-board"><div class="week-corner"></div>${days.map((day,index)=>`<div class="day-head ${day===13?"today":""}">${weekdays[index]}<span class="day-number">${day}</span></div>`).join("")}<div class="all-day-label">Tüm gün</div>${days.map(day=>`<div class="all-day-cell">${items.filter(item=>item.day===day&&item.time==="Tüm gün").map(calendarItemButton).join("")}</div>`).join("")}<div class="hour-axis">${Array.from({length:12},(_,hour)=>`<span style="top:${hour*50}px">${String(hour+9).padStart(2,"0")}:00</span>`).join("")}</div>${days.map(day=>`<div class="time-day">${items.filter(item=>item.day===day&&item.time!=="Tüm gün").map(timed).join("")}<button class="time-create" data-action="quick-create" data-day="${day}" aria-label="${day} Ekim için oluştur">+</button></div>`).join("")}</div></div>`;
  } else if (state.calendarView === "month") {
    content = `<div class="calendar-grid-scroll"><div class="month-grid">${weekdays.map(day => `<div class="day-head" style="padding:12px;margin:0">${day}</div>`).join("")}${Array.from({length:35},(_,index) => { const day = index - 2; return `<div class="month-cell ${day < 1 || day > 31 ? "other" : ""}">${day > 0 && day < 32 ? `<button class="day-add" style="text-align:left;font-size:12px" data-action="quick-create" data-day="${day}" aria-label="${day} Ekim için oluştur">${day}</button>${items.filter(item=>item.day === day).map(calendarItemButton).join("")}` : ""}</div>`; }).join("")}</div></div>`;
  } else {
    content = days.map(day => { const dayItems = items.filter(item => item.day === day); return dayItems.length ? `<div class="agenda-date">${day} Ekim 2026</div>${dayItems.map(item=>`<div class="agenda-event"><span class="agenda-time">${item.time}</span><button data-action="calendar-detail" data-id="${item.id}"><strong>${escapeHtml(item.title)}</strong><small>${layerNames[item.type]} · ${escapeHtml(item.detail)}</small></button></div>`).join("")}` : ""; }).join("") || `<div class="empty"><h3>Bu aralıkta görünür girdi yok</h3><p>Katmanları aç veya yeni bir girdi oluştur.</p>${button("+ Yeni girdi", "quick-create", "primary")}</div>`;
  }
  return header("Çalışma alanı / Takvim", "Takvim", "İşler, buluşmalar ve sana ayrılan zaman; aynı yerde.", button("Dışa aktar", "export-calendar") + button("+ Oluştur", "quick-create", "primary")) +
    `<div class="toolbar">${segmented("Takvim kapsamı", [["personal", "Kişisel"], ["club", "Kulüp"]], state.scope, "calendar-scope")}${segmented("Takvim görünümü", [["month","Ay"],["week","Hafta"],["agenda","Ajanda"]],state.calendarView,"calendar-view")}</div>
    <div class="calendar-layout"><aside class="surface layer-panel"><h3>GÖSTER / GİZLE</h3>${Object.entries(layerNames).map(([type,label])=>`<label class="layer-control"><input type="checkbox" data-layer="${type}" ${state.layers[type] ? "checked" : ""}><span class="layer-marker ${type}" aria-hidden="true"></span>${label}</label>`).join("")}<hr><a href="#availability" style="font-size:12px">Görev saatlerini planla →</a><p class="note">Kapsam erişim yetkisini değiştirmez.</p></aside>
    <div class="calendar-content"><div class="toolbar"><div class="actions">${button("‹","week-prev","small",'aria-label="Önceki hafta"')}<strong>${state.calendarView === "month" ? "Ekim 2026" : `${days[0]}–${days[6]} Ekim 2026`}</strong>${button("›","week-next","small",'aria-label="Sonraki hafta"')}</div>${button("Bugün","calendar-today","small")}</div><section class="surface" aria-label="Takvim girdileri">${content}</section><p class="note">Europe/Istanbul · ${items.filter(item=>state.calendarView === "month" || days.includes(item.day)).length} görünür girdi · Tarihsiz işler takvime yerleştirilmez.</p></div></div>` + designNote("Kayıt son tarihi ve etkinlik tarihi farklı kaynaklardır. Toplantı hafif bir takvim girdisi olabilir; her buluşmaya etkinlik şablonu kurulmaz. Tatil ve doğum günü katmanlarını açarak yerleşimi inceleyebilirsin.");
}

function financeRows() {
  return materials.filter(material => state.financeView === "all" || (state.financeView === "review" ? material.state === 3 && !material.purchased : state.financeView === "purchased" ? material.purchased : material.event === null));
}
function renderFinance() {
  const rows = financeRows();
  const priced = rows.filter(material => material.price !== null && !material.sponsored);
  const total = priced.reduce((sum, material) => sum + material.price, 0);
  return header("Çalışma alanı / Maliye", "Maliye", "Teklifleri, bütçeyi ve satın alma incelemesini birlikte takip et.", button("Rapor al", "export-finance")) +
    `<div class="toolbar">${segmented("Maliye görünümü",[["review","İnceleme bekleyen"],["all","Tüm kalemler"],["purchased","Satın alınanlar"],["unlinked","Bağsız"]],state.financeView,"finance-view")}</div>
    <div class="stats"><div class="stat"><label>Seçilen nakit teklif toplamı</label><strong>${money(total)}</strong><small>${priced.length} fiyatı bilinen kalem</small></div><div class="stat"><label>İnceleme bekleyen</label><strong>${rows.filter(material=>material.state === 3 && !material.purchased).length}</strong><small>Bu görünümde</small></div><div class="stat"><label>Ayni sponsor / fiyat eksik</label><strong>${rows.filter(material=>material.sponsored).length} / ${rows.filter(material=>material.price === null && !material.sponsored).length}</strong><small>Nakit toplamına eklenmedi</small></div></div>
    <section class="surface"><div class="table-scroll desktop-records"><table><thead><tr><th>Kalem</th><th>Seçilen teklif</th><th>Bütçe</th><th>İnceleme</th><th></th></tr></thead><tbody>${rows.map(material=>`<tr><td><a href="#finance-detail-${material.id}" class="row-title">${material.name}</a><span class="row-sub">${material.qty} adet · ${material.event ?? "Etkinliğe bağlı değil"}</span></td><td><strong class="mono">${material.sponsored ? "Ayni sponsor" : money(material.price)}</strong><span class="row-sub">${material.provider}</span></td><td><span class="mono">${money(material.budget)}</span>${material.price > material.budget ? `<span class="row-sub" style="color:var(--warn)">%${Math.round((material.price/material.budget-1)*100)} bütçe aşımı</span>` : ""}</td><td><span class="pill ${material.purchased ? "ok" : material.state === 3 ? "warn" : ""}">${material.purchased ? "İncelendi" : material.state === 3 ? "İnceleme bekliyor" : "Tedarik sürüyor"}</span></td><td><a href="#finance-detail-${material.id}" aria-label="${material.name} ayrıntısı">›</a></td></tr>`).join("")}</tbody></table></div><div class="mobile-records">${rows.map(material=>`<a class="list-row" href="#finance-detail-${material.id}"><span class="list-main"><strong>${material.name}</strong><small>${material.event ?? "Bağsız kalem"} · ${material.qty} adet</small><small>${material.purchased ? "İncelendi" : material.state === 3 ? "İnceleme bekliyor" : "Tedarik sürüyor"}</small></span><strong class="mono">${material.sponsored ? "Sponsor" : money(material.price)}</strong></a>`).join("")}</div></section>
    <div class="callout neutral section-gap">Bu görünüm ödeme defteri değildir. “Satın alındı” incelemesi ve gerçek ödeme farklıdır.</div>` + designNote("Maliye materials tablosundan başlar; etkinlik bağını LEFT JOIN ile okur. Bağsız kalemler kaybolmaz. Örnek tutarlar toplam teklif tutarıdır; adetle tekrar çarpılmaz.");
}

function renderFinanceDetail(id) {
  const material = materials.find(item=>item.id === id) ?? materials[0];
  return `<div class="breadcrumb"><a href="#finance">Maliye</a><span>›</span><span>${material.name}</span></div>` + header("Kalem / Ayrıntı",material.name,`${material.qty} adet · ${material.event ?? "Etkinliğe bağlı değil"}`,material.purchased ? `<span class="pill ok">✓ Satın alındı olarak incelendi</span>` : button("Satın alındı olarak işaretle","review-material","primary",`data-id="${material.id}" ${material.state !== 3 ? "disabled" : ""}`)) +
    `${material.purchased ? `<div class="callout neutral">Tedarik alanları kilitli. Not, öncelik ve teslim durumu mevcut kurallarla değişebilir.</div>` : ""}
    <div class="split"><div><section class="surface"><div class="surface-head"><h2>Teklif karşılaştırması</h2><span class="pill">Toplam tutarlar</span></div><div class="section-body">${material.sponsored ? `<h3>Ayni sponsor seçildi</h3><p class="note">Bu kalemin nakit fiyatı yok. Sponsor desteği ödeme gibi toplanmaz.</p>` : `<div class="property"><span class="muted">Seçilen teklif</span><strong>${material.provider} · ${money(material.price)}</strong></div><div class="property"><span class="muted">Birim fiyat</span><span>${material.price !== null ? money(material.price/material.qty) : "Fiyat girilmedi"}</span></div><div class="property"><span class="muted">Bütçe</span><span>${money(material.budget)} ${material.price > material.budget ? `<span class="pill warn">%${Math.round((material.price/material.budget-1)*100)} aşım</span>` : ""}</span></div>`}<p class="note">Alternatifler ve teklif düzenleme bu sayfada kalır; iç içe modal açılmaz.</p></div></section><section class="surface section-gap"><div class="surface-head"><h2>Notlar ve belgeler</h2></div><div class="section-body"><p class="muted">Ölçü ve teslim bilgileri burada. Fatura eklemek ayrı veri modeli önerisidir.</p></div></section></div><aside><section class="surface side-summary"><h3>Birbirinden ayrı durumlar</h3><div class="property"><span>Tedarik</span><span>${material.state === 3 ? "Onaylandı" : "Teklif aşaması"}</span></div><div class="property"><span>İnceleme</span><span>${material.purchased ? "Tamamlandı" : "Bekliyor"}</span></div><div class="property"><span>Teslim</span><span>${material.delivered ? "Teslim edildi" : "Bekliyor"}</span></div><p>Onaylı olması satın alındığı anlamına gelmez. Ödeme verisi bu modelde yok.</p></section></aside></div>`;
}

function renderAvailability() {
  const result = state.proposal;
  const shortfall = result ? result.shortfalls.reduce((sum,value)=>sum+value,0) : null;
  const labels = ["Yanıt yok", "Uygun", "Tercih ederim", "Uygun değil"];
  return header("Takvim / Görev saatleri", "Tanıtım standı", "16 Ekim · 10:00–16:00 · 60 dakika aralık · İletişim takımı",button("Öneri üret","allocate","primary")) +
    `<div class="toolbar"><div class="actions"><label for="capacity" class="muted">Her aralıkta en az</label><select id="capacity" class="input" style="width:75px">${[1,2,3,4].map(value=>`<option value="${value}" ${state.capacity === value ? "selected" : ""}>${value}</option>`).join("")}</select><span class="muted">kişi</span><span class="pill">Kişi başına en çok ${state.maxSlots} saat</span></div></div>
    <div class="callout neutral"><span>Örnek kişi olarak <strong>${staffingUsers[state.simulatedUser]}</strong> uygunluğunu işaretle. Diğer satırlar salt okunur.</span><select id="simulated-user" class="input" style="width:120px" aria-label="Örnek kişi seç">${staffingUsers.map((name,index)=>`<option value="${index}" ${state.simulatedUser===index?"selected":""}>${name}</option>`).join("")}</select></div>
    <section class="surface"><div class="table-scroll"><table class="staffing-table"><thead><tr><th>Kişi</th>${Array.from({length:6},(_,slot)=>`<th>${10+slot}:00<small class="row-sub">${11+slot}:00</small></th>`).join("")}</tr></thead><tbody>${staffingUsers.map((name,user)=>`<tr><td>${person(name)}${user===state.simulatedUser?'<small class="row-sub">Örnek sen</small>':""}</td>${availability[user].map((value,slot)=>`<td><button class="slot-cell ${["unknown","available","preferred","unavailable"][value]} ${result?.assignments[user][slot]?"assigned":""}" data-action="availability-cell" data-user="${user}" data-slot="${slot}" ${user===state.simulatedUser ? "" : "disabled"} aria-label="${name}, ${10+slot}:00–${11+slot}:00, ${labels[value]}${result?.assignments[user][slot] ? ", öneride atandı" : ""}">${result?.assignments[user][slot] ? "✓" : ["·","✓","★","—"][value]}</button></td>`).join("")}</tr>`).join("")}<tr><th>Kapsama</th>${Array.from({length:6},(_,slot)=>`<td class="${result ? result.shortfalls[slot] ? "coverage-bad":"coverage-good" : "muted"}">${result ? `${result.coverage[slot]}/${state.capacity}` : "—"}</td>`).join("")}</tr></tbody></table></div></section>
    <section class="surface section-gap"><div class="surface-head"><h3>Bir saati üstlen</h3><span class="pill">${staffingUsers[state.simulatedUser]} · Örnek talep</span></div><div class="section-body"><div class="claim-controls">${Array.from({length:6},(_,slot)=>{const eligible=[1,2].includes(availability[state.simulatedUser][slot]);const claimed=state.claims[state.simulatedUser][slot];const count=state.claims.filter(row=>row[slot]).length;return `<button class="control small" data-action="claim-slot" data-slot="${slot}" aria-pressed="${claimed}" ${!eligible?"disabled":""}>${10+slot}:00–${11+slot}:00<small>${claimed?"Talebi geri al":`Üstlen · ${count}/${state.capacity} talep`}</small></button>`;}).join("")}</div><p class="note">Talep, planlayıcının onayına kadar kesin görev değildir. Bu örnekte öneriye otomatik kilitlenmez.</p></div></section><div class="capacity-summary"><div class="legend"><span><i></i>Uygun</span><span><i class="preferred"></i>Tercih ederim</span><span>— Uygun değil</span><span>· Yanıt yok</span></div><small>Hücre: Yanıt yok → Uygun → Tercih → Uygun değil</small></div>
    ${result ? `<div class="callout ${shortfall ? "warning" : ""}" role="status"><span>${shortfall ? `<strong>${shortfall} kişi-saat açık.</strong> Uygun olmayan kişi atanmadı.` : `<strong>Tüm aralıklar karşılandı.</strong> Yayınlamadan önce öneriyi incele.`}</span>${button(state.published ? "Yayımlandı (örnek)" : "Planı yayımla","publish-plan","primary",shortfall || state.published ? "disabled" : "")}</div><section class="surface"><div class="surface-head"><h2>Önerilen görev dağılımı</h2><span class="pill">${state.published ? "Örnek yayımlama" : "Henüz taslak"}</span></div><div class="section-body">${result.loads.map((load,user)=>`<div class="allocation-row"><span>${staffingUsers[user]}</span><div class="allocation-track"><div class="allocation-fill" style="width:${load/state.maxSlots*100}%"></div></div><span>${load} saat</span></div>`).join("")}</div></section>` : `<div class="callout neutral">Uygunluklar görev ataması değildir. Öneri üret, açığı gör, sonra yayımla.</div>`}` + designNote("Başlangıç örneğinde son saatte yalnız iki kişi uygun: kapasite 3 için açık görünür. Deniz'in 15:00 hücresini Uygun yapıp yeniden öneri üretebilirsin. Algoritma scarcity + yük dengesi kullanan greedy örnektir; optimum garantisi yoktur. Yayım yerel demodur, bildirim göndermez.");
}

function renderTeam() {
  return header("Çalışma alanı / Takımlar", "İletişim", "8 üye · Tanıtım, duyurular ve yeni üyelerle ilk temas.",`<a class="control" href="#calendar">Takımı takvimde gör</a>${button("+ Toplantı planla","quick-create","primary")}`) +
    `<div class="split"><div><section class="surface"><div class="surface-head"><h2>Açık işler</h2><a href="#tasks">Tümünü gör →</a></div>${tasks.filter(task=>task.team==="İletişim" && !["closed","cancelled"].includes(task.status)).map(task=>`<a class="list-row" href="#record" data-record-id="${task.id}"><span class="list-main"><strong>${task.title}</strong><small>${names[task.status]} · ${task.owner} · ${task.due}</small></span>›</a>`).join("")}</section><section class="surface section-gap"><div class="surface-head"><h2>Sıradaki buluşma</h2><span class="pill info">Toplantı</span></div><div class="section-body"><h3>Haftalık iletişim toplantısı</h3><p class="note">Salı · 19:00–20:00 · 6 davetli · Her hafta</p><div class="actions" style="margin-top:16px">${button("Katılacağım","rsvp","small primary")}${button("Ayrıntı","team-meeting","small")}</div></div></section><section class="surface section-gap"><div class="surface-head"><h2>Takım sohbeti</h2><a href="#record">Konuşmayı aç →</a></div><div class="section-body"><p class="muted">Ekin: Yeni görseller hazır, birlikte bakalım.</p><small>Bugün 14:20 · Örnek son mesaj</small></div></section></div><aside><section class="surface"><div class="surface-head"><h2>Takım bilgileri</h2></div><details class="disclosure"><summary>Üyeler · 8</summary><div class="member-list" style="margin-top:16px">${staffingUsers.slice(0,4).map(person).join("")}<small>ve 4 kişi daha</small></div></details><details class="disclosure"><summary>Bağlı konular · 3</summary><p>Tanıtım · Sosyal medya · Dijital</p></details><div class="section-body"><a href="#availability">Stand görev saatleri →</a></div></section></aside></div>` + designNote("Takım sayfasında önce açık işler ve sıradaki buluşma; üyeler ve konu bağlantıları ikincil. Masaüstü widget düzenleme mobil günlük akışa taşınmaz.");
}

let selectedRecordId = 1;
function renderRecord() {
  const task = tasks.find(item=>item.id===selectedRecordId) ?? tasks[0];
  return `<div class="breadcrumb"><a href="#tasks">← Görevler · ${state.view === "active" ? "Aktif" : "Seçili görünüm"}</a><span>/</span><a href="#team">${task.team}</a></div>` + header("Kayıt / Ayrıntı",escapeHtml(task.title),`${task.path} · Örnek kayıt #${task.id}`,button("Bağlantıyı paylaş","share-record")) +
    `<div class="split"><div><section class="surface"><div class="surface-head"><h2>İşin özeti</h2>${statusTag(task.status)}</div><div class="section-body"><p>Takımın bir sonraki adımı netleştirmesi için sorumluluğu ve son tarihi birlikte takip ediyoruz.</p></div><details class="disclosure"><summary>Özellikler · ${task.owner} · ${task.due}</summary><div class="property"><span>Sorumlu</span>${person(task.owner)}</div><div class="property"><span>Öncelik</span><span>${task.priority}</span></div><div class="property"><span>Son tarih</span><span>${task.due}</span></div></details></section><section class="surface section-gap"><div class="surface-head"><h2>Eylemler</h2>${button("+ Eylem","sample-action","small")}</div><label class="list-row"><input type="checkbox" data-action="sample-complete"><span class="list-main"><strong>Uygunluk yanıtlarını topla</strong><small>Deniz · Bugün</small></span></label><label class="list-row"><input type="checkbox" data-action="sample-complete"><span class="list-main"><strong>Son planı takımla paylaş</strong><small>Ekin · 16 Ekim</small></span></label></section><section class="surface section-gap"><div class="surface-head"><h2>Bağlı içerik</h2></div><a href="#availability" class="list-row"><span class="list-main"><strong>Tanıtım standı görev saatleri</strong><small>Uygunluk, öneri ve kapasite</small></span>›</a><a href="#calendar" class="list-row"><span class="list-main"><strong>Hatırlatma ve toplantı</strong><small>Takvimden planla</small></span>›</a></section></div><aside class="surface"><div class="surface-head"><h2>Sohbet</h2>${button("Takip açık","chat-follow","small",'aria-pressed="true"')}</div><div id="chat-messages" class="chat-thread"><div class="message"><span class="avatar">E</span><div><strong>Ekin</strong><small> · 14:20</small><p>Son saat için bir kişi daha gerekiyor.</p></div></div><div class="message"><span class="avatar">D</span><div><strong>Deniz</strong><small> · 14:25</small><p>Uygunluğumu işaretledim. Öneriyi yeniden deneyelim.</p></div></div></div><form id="chat-form" class="composer"><label for="chat-input" class="muted" style="font-size:12px">Mesaj</label><textarea id="chat-input" class="input" placeholder="Takımla konuş…" required maxlength="2000"></textarea><div class="actions"><button type="submit" class="control primary small">Gönder (örnek)</button></div></form></aside></div>` + designNote("Aynı RecordContent iki yüzün iş sırasını korur. ChatPanel desktop'ta yan sütun, mobilde ayrı tam ekran yüzey olabilir. Prototip dar ekranda sohbeti içerik altında gösterir.");
}

function renderNotifications() {
  const notices = [
    ["E", "Ekin seni andı", "Stand görev planı · Son saat için bir kişi daha gerekiyor.", "5 dk", "record"],
    ["S", "Selin teklif seçimini tamamladı", "Afiş baskısı · Maliye incelemesi bekliyor.", "1 sa", "finance-detail-1"],
    ["D", "Toplantın yaklaşıyor", "İletişim toplantısı · Bugün 19:00", "2 sa", "calendar"]
  ];
  return header("Çalışma alanı / Bildirimler","Bildirimler","Takip ettiğin işlerde dikkatini bekleyen gelişmeler.",button("Bildirim tercihleri","notification-settings")) + `<div class="toolbar"><span class="muted">${state.allRead ? "Tümü okundu" : "3 yeni bildirim"}</span>${button("Tümünü okundu say","mark-read","small",state.allRead ? "disabled" : "")}</div><section class="surface">${notices.map(([initial,title,body,time,page])=>`<a class="list-row ${state.allRead ? "" : "notification-unread"}" href="#${page}"><span class="notification-dot ${state.allRead?"read":""}" aria-hidden="true"></span><span class="avatar">${initial}</span><span class="list-main"><strong>${title}</strong><small>${body}</small></span><small>${time}</small></a>`).join("")}</section><div class="callout neutral section-gap">Mesaj sayısı, okunmamış sayısı ve görev sayısı farklı anlamlar taşır.</div>` + designNote("Ortak NotificationList ve query-state davranışı: ilk yükleme hatası spinner'a dönüşmez; tekrar dene sunulur. Üretimde mevcut görüldü damgası ve ilk yüklemedeki vurgular korunur; demo ayrıca açık “okundu say” denemesini gösterir.");
}

function renderComponents() {
  return header("Tasarım sistemi / Bileşenler","Bir dil, farklı bağlamlar","Mevcut export'ları koruyan görsel ve davranış sözleşmesi.",`<a class="control" href="02-components.md">Sözleşmeleri oku ↗</a>`) +
    `<div class="gallery-grid"><section class="surface gallery-example"><h3>Düğmeler</h3><div class="actions">${button("Kaydet","demo-save","primary")}${button("Vazgeç","demo-cancel")}${button("İkincil işlem","demo-cancel","ghost")}${button("Sil","demo-confirm","danger")}<button class="control primary" disabled><span class="pending-spinner" aria-hidden="true"></span>Kaydediliyor</button></div><p>Tek ana eylem. Bekleme durumunda etiket ve genişlik sabit. Tehlike yalnız renkle anlatılmaz.</p></section>
    <section class="surface gallery-example"><h3>Etiket ve filtre</h3><div class="actions"><span class="pill warn">Yüksek öncelik</span>${statusTag("in_progress")}<span class="filter-chip"><span>Takım: İletişim</span><button data-action="demo-cancel" aria-label="Takım filtresini kaldır">×</button></span>${button("+ Filtre ekle","add-filter","small")}</div><p>Etiket bilgi verir; filtre değiştirilebilir. Aynı hap görünümüyle farklı anlamlar gizlenmez.</p></section>
    <section class="surface gallery-example"><h3>Seçici ve popup</h3><label class="field">Sorumlu${button("Deniz Yılmaz ▾","demo-picker")}</label><div class="actions">${button("İşlemler ▾","demo-menu")}${button("Kısa onay","demo-confirm")}</div><p>Üretimde aynı Radix/cmdk davranışı; masaüstünde anchored popover, mobilde gerektiğinde sheet. Eskiz desktop'ta anchored popup, mobilde native dialog gösterir.</p></section>
    <section class="surface gallery-example"><h3>Yüzey seçimi</h3><div class="actions"><a href="#profile" class="control">Profil sayfası</a><a href="#finance-detail-1" class="control">Kalem sayfası</a>${button("Hızlı oluştur","quick-create")}</div><p>Uzun iş kalıcı sayfa, kısa seçim bağlam içinde, pahalı işlem kısa onay. İç içe dialog yok.</p></section>
    <section class="surface gallery-example"><h3>Hata, boşluk ve bekleme</h3><div class="callout error" role="alert">Kayıtlar güncellenemedi. ${button("Tekrar dene","demo-retry","small")}</div><div class="skeleton"></div><div class="skeleton"></div><p>Eski veri korunur; hata açıklanır. “Hiç kayıt yok” ile “Filtreye uyan kayıt yok” ayrı durumdur.</p></section>
    <section class="surface gallery-example"><h3>Satır içinde düzenleme</h3><label class="field">Kısa başlık<input class="input" value="Haftalık duyuru" aria-label="Örnek başlık"></label><div class="actions">${button("Kaydet","demo-save","small primary")}${button("Vazgeç","demo-cancel","small")}</div><p>Tek değer için küçük düzenleyici. Birden çok alanda explicit Save ve kaydedilmemiş değişiklik koruması.</p></section></div>` + designNote("Bunlar uygulamaya takılmış React bileşenleri değildir. Drop-in plan mevcut Button, Picker, Dialog, Menu ve diğer export sözleşmelerini korur; bu eskiz görünüm ve etkileşim yönünü karşılaştırır.");
}

function render() {
  document.getElementById("navigation").innerHTML = navigation.map(([page,label,symbol])=>`<a href="#${page}" class="nav-item ${state.page.startsWith(page) ? "active" : ""}" ${state.page.startsWith(page) ? 'aria-current="page"' : ""}><span class="nav-symbol" aria-hidden="true">${symbol}</span><span>${label}</span>${page === "notifications" && !state.allRead ? '<span class="nav-badge">3</span>' : ""}</a>`).join("");
  const renderers = { tasks:renderTasks, profile:renderProfile, calendar:renderCalendar, finance:renderFinance, availability:renderAvailability, team:renderTeam, record:renderRecord, notifications:renderNotifications, components:renderComponents };
  document.getElementById("main").innerHTML = state.page.startsWith("finance-detail-") ? renderFinanceDetail(Number(state.page.split("-").at(-1))) : (renderers[state.page] ?? renderTasks)();
  document.title = `${navigation.find(([page])=>state.page.startsWith(page))?.[1] ?? "Maliye"} · EkipTakip eskiz`;
}

let toastTimer;
function toast(text) {
  const element = document.getElementById("toast"); element.textContent = text; element.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(()=>{element.hidden=true;},4500);
}
const overlay = document.getElementById("overlay");
let returnFocus;
function openDialog(title, body, footer = "") {
  const popup=document.getElementById("floating-picker");if(popup.matches(":popover-open"))popup.hidePopover();
  returnFocus = document.activeElement;
  document.getElementById("overlay-content").innerHTML = `<div class="dialog-head"><h2 id="overlay-title">${title}</h2><button class="control ghost small" data-action="close-dialog" aria-label="Kapat">×</button></div><div class="dialog-body">${body}</div>${footer ? `<div class="dialog-foot">${footer}</div>` : ""}`;
  if (!overlay.open) overlay.showModal();
}
function closeDialog() { const popup=document.getElementById("floating-picker");if(popup.matches(":popover-open"))popup.hidePopover();overlay.close(); if (returnFocus?.isConnected) returnFocus.focus(); }
function openPopup(title, body, trigger) {
  if(window.innerWidth<760 || document.getElementById("product").classList.contains("mobile-preview"))return openDialog(title,body);
  returnFocus=trigger;
  const popup=document.getElementById("floating-picker"),rect=trigger.getBoundingClientRect();
  popup.innerHTML=`<div class="popup-heading"><span id="popup-title">${title}</span><button class="control ghost small" data-action="close-dialog" aria-label="Kapat">×</button></div>${body}`;
  popup.style.left=`${Math.max(16,Math.min(rect.left,innerWidth-316))}px`;
  popup.style.top=`${Math.max(16,Math.min(rect.bottom+8,innerHeight-440))}px`;
  popup.showPopover();popup.querySelector("input,button")?.focus();
}

function confirmDialog(title, detail, action, extra="") {
  openDialog(title,`<p>${detail}</p>`,button("Vazgeç","close-dialog")+button("Onayla",action,"primary",extra));
}

function quickCreate(day=13) {
  openDialog("Yeni girdi",`<form id="quick-form"><label class="field">Tür<select class="input" name="kind" id="quick-kind"><option value="meeting">Takım toplantısı</option><option value="event">Etkinlik</option><option value="record">Kayıt</option><option value="reminder">Hatırlatma</option><option value="block">Takvim girdisi</option></select></label><label class="field">Başlık<input name="title" class="input" placeholder="Ne planlıyoruz?" required maxlength="200"></label><div class="field-pair"><label class="field">Tarih<input name="date" class="input" type="date" value="2026-10-${String(day).padStart(2,"0")}" required min="2026-10-01" max="2026-10-31"></label><label class="field" id="quick-time-field">Başlangıç<input name="time" class="input" type="time" value="19:00" required></label></div><div class="field-pair"><label class="field" id="quick-duration-field">Süre<select name="duration" class="input"><option value="60">1 saat</option><option value="30">30 dakika</option><option value="120">2 saat</option></select></label><label class="field">Görünürlük<select name="scope" class="input"><option value="personal">Kişisel</option><option value="team" selected>Takım</option><option value="club">Kulüp</option></select></label></div><label class="field" id="quick-team-field">Takım<select name="team" class="input"><option>İletişim</option><option>Etkinlik</option><option>Üyelik</option></select></label><label class="field" id="quick-repeat-field">Tekrar<select name="repeat" class="input"><option value="none">Tek sefer</option><option value="weekly">Her hafta · 8 tekrar</option><option value="monthly">Her ay · 6 tekrar</option></select></label><label class="field" id="quick-reminder-field">Hatırlatma<select name="reminder" class="input"><option value="none">Yok</option><option value="15">15 dakika önce</option><option value="1440">1 gün önce</option></select></label><p class="note">Eskiz yalnız Ekim 2026'da tek görünür örnek ekler. Tekrar ve hatırlatma seçimi özeti saklanır; seri/scheduler uygulanmadı. Kayıt oluşturma gerçek uygulamada konu ve kalite kuralları ister.</p><div class="actions" style="justify-content:flex-end;margin-top:20px"><button type="button" class="control" data-action="close-dialog">Vazgeç</button><button class="control primary" type="submit">Örneği ekle</button></div></form>`);
}

function exportCalendarItems() {
  return visibleCalendarItems().filter(item => state.calendarView === "month" || item.day >= 12+state.weekOffset*7 && item.day <= 18+state.weekOffset*7);
}

function exportDialog(kind) {
  const items = kind === "calendar" ? exportCalendarItems() : financeRows();
  const scope = kind === "calendar" ? `${state.scope === "personal" ? "Kişisel" : "Kulüp"} · ${Object.entries(state.layers).filter(([,on])=>on).map(([key])=>layerNames[key]).join(", ")}` : `${({review:"İnceleme bekleyen",all:"Tüm kalemler",purchased:"Satın alınanlar",unlinked:"Bağsız"})[state.financeView]}`;
  openDialog("Dışa aktarım önizlemesi",`<div class="property"><span class="muted">Kapsam</span><strong>${scope}</strong></div><div class="property"><span class="muted">Aralık</span><span>${kind === "calendar" ? state.calendarView === "month" ? "Ekim 2026" : `${12+state.weekOffset*7}–${18+state.weekOffset*7} Ekim 2026` : "Tüm örnek dönem; tarih filtresi yok"} · Europe/Istanbul</span></div><div class="property"><span class="muted">Kayıt sayısı</span><span>${items.length}</span></div><label class="field" style="margin-top:20px">Biçim<select id="export-format" class="input"><option>Excel (.xlsx) — taslak</option><option>PNG — taslak</option>${kind === "calendar" ? "<option>ICS — taslak</option>" : ""}</select></label><div class="callout neutral">Gerçek PNG/Excel üretimi burada bağlı değil. Aynı kapsamın örnek CSV'sini indirebilirsin.</div>`,button("Kapat","close-dialog")+button("Örnek CSV indir","download-csv","primary",`data-kind="${kind}"`));
}

function downloadCsv(kind) {
  const rows = kind === "calendar" ? [["Başlık","Tür","Gün","Saat","Kapsam"],...exportCalendarItems().map(item=>[item.title,layerNames[item.type],item.day,item.time,item.scope])] : [["Kalem","Adet","Bağlam","Toplam teklif","Bütçe","İncelendi"],...financeRows().map(item=>[item.name,item.qty,item.event ?? "Bağsız",item.sponsored ? "Ayni sponsor" : item.price ?? "Bilinmiyor",item.budget,item.purchased ? "Evet":"Hayır"])];
  const quoted = value => `"${String(value).replace(/^[=+@-]/,"'$&").replace(/"/g,'""')}"`;
  const csv = "\ufeff" + rows.map(row=>row.map(quoted).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  const anchor = document.createElement("a");anchor.href=url;anchor.download=`ekiptakip-${kind}-ornek.csv`;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast("Örnek CSV indirildi; gerçek Excel değildir.");
}

function openFilterPicker(key) {
  const options = { owner:["Deniz","Ekin","Mert","Selin"], priority:["Yüksek","Orta","Düşük"], team:["İletişim","Üyelik","Etkinlik","Yönetim"], status:Object.keys(names) }[key];
  openDialog(({owner:"Sorumlu",priority:"Öncelik",team:"Takım",status:"Durum"})[key],`<div class="option-list">${options.map(value=>`<button class="option-row" data-action="choose-filter" data-key="${key}" data-value="${value}"><span>${names[value] ?? value}</span>${state.filters[key]===value ? "✓" : ""}</button>`).join("")}</div>`);
}

document.addEventListener("click",event=>{
  const link = event.target.closest("a[data-record-id]"); if (link) selectedRecordId=Number(link.dataset.recordId);
  const navigationLink=event.target.closest('a[href^="#"]');
  if(state.profileDirty && navigationLink && navigationLink.getAttribute("href")!=="#profile"){event.preventDefault();toast("Kaydedilmemiş değişiklikler var. Kaydet veya Vazgeç ile devam et.");return;}
  const element = event.target.closest("[data-action]"); if (!element || element.disabled) return;
  const action = element.dataset.action;
  if (action === "close-dialog") return closeDialog();
  if (action === "task-view") {state.view=element.dataset.value;delete state.filters.status;render();}
  else if(action === "clear-filters"){state.filters={};state.taskSearch="";state.view="active";render();}
  else if(action === "add-filter") openDialog("Filtre ekle",`<div class="option-list">${[["status","Durum"],["owner","Sorumlu"],["priority","Öncelik"],["team","Takım"]].map(([key,label])=>`<button class="option-row" data-action="filter-type" data-key="${key}">${label}<span>›</span></button>`).join("")}</div>`);
  else if(action === "filter-type") openFilterPicker(element.dataset.key);
  else if(action === "choose-filter"){state.filters[element.dataset.key]=element.dataset.value;if(element.dataset.key==="status")state.view="all";closeDialog();if(state.page!=="tasks")location.hash="tasks";else render();}
  else if(action === "remove-filter"){delete state.filters[element.dataset.key];render();}
  else if(action === "new-record"){quickCreate();document.getElementById("quick-kind").value="record";document.getElementById("quick-kind").dispatchEvent(new Event("change",{bubbles:true}));}
  else if(action === "quick-create")quickCreate(Number(element.dataset.day??13));
  else if(action === "calendar-view"){state.calendarView=element.dataset.value;render();}
  else if(action === "calendar-scope"){state.scope=element.dataset.value;render();}
  else if(action === "week-prev" || action === "week-next"){if(state.calendarView==="month")return toast("Ay gezinmesi bu eskizde yalnız Ekim örneğiyle sınırlı.");state.weekOffset=Math.max(-1,Math.min(1,state.weekOffset+(action==="week-next"?1:-1)));render();}
  else if(action === "calendar-today"){state.weekOffset=0;render();}
  else if(action === "calendar-detail"){const item=calendarItems.find(item=>item.id===element.dataset.id);openDialog(escapeHtml(item.title),`<span class="pill">${layerNames[item.type]}</span><div class="property"><span class="muted">Zaman</span><span>${item.day} Ekim · ${item.time}</span></div><div class="property"><span class="muted">Bağlam</span><span>${escapeHtml(item.detail)}</span></div><p class="note">${item.scope==="personal" ? "Kişisel / üye olduğun takımdan" : "Kulüp görünümü"}</p>`,button("Kapat","close-dialog")+(item.type==="record"?`<a href="#record" class="control primary" data-action="close-dialog">Kayda git</a>`:button("Düzenleme kapsamı","recurrence-edit")));}
  else if(action === "recurrence-edit")openDialog("Hangi tekrarı düzenle?",`<div class="option-list">${["Yalnız bu tekrar","Bu ve sonraki tekrarlar","Tüm seri"].map(label=>`<button class="option-row" data-action="sample-recurrence" data-value="${label}">${label}<span>›</span></button>`).join("")}</div><p class="note">Bu seçenekler davranış taslağıdır; örnek seri değiştirilmez.</p>`);
  else if(action === "sample-recurrence"){closeDialog();toast(`${element.dataset.value}: düzenleme akışı taslağı.`);}
  else if(action === "export-calendar")exportDialog("calendar");
  else if(action === "export-finance")exportDialog("finance");
  else if(action === "download-csv")downloadCsv(element.dataset.kind);
  else if(action === "finance-view"){state.financeView=element.dataset.value;render();}
  else if(action === "review-material"){const material=materials.find(item=>item.id===Number(element.dataset.id));confirmDialog("Satın alındı olarak işaretle",`${material.name} için satın alma incelemesini tamamlayacaksın. Adet, bütçe ve teklifler kilitlenecek. Bu bir ödeme kaydı değildir.`,"confirm-review",`data-id="${material.id}"`);}
  else if(action === "confirm-review"){materials.find(item=>item.id===Number(element.dataset.id)).purchased=true;closeDialog();render();toast("Örnek inceleme kaydedildi. Tedarik alanları kilitli.");}
  else if(action === "availability-cell"){const user=Number(element.dataset.user),slot=Number(element.dataset.slot);if(user!==state.simulatedUser)return;availability[user][slot]=(availability[user][slot]+1)%4;if(![1,2].includes(availability[user][slot]))state.claims[user][slot]=false;state.availabilityVersion++;state.proposal=null;state.published=false;render();}
  else if(action === "claim-slot"){const slot=Number(element.dataset.slot),user=state.simulatedUser;const count=state.claims.filter(row=>row[slot]).length;if(!state.claims[user][slot]&&count>=state.capacity)return toast("Bu saatin talep kapasitesi dolu.");state.claims[user][slot]=!state.claims[user][slot];render();toast("Örnek üstlenme talebi değişti; kesin görev ataması değildir.");}
  else if(action === "allocate"){state.proposal=proposeStaffing(availability,state.capacity,state.maxSlots);state.proposal.inputVersion=state.availabilityVersion;state.published=false;render();toast("Uygunluklara göre taslak öneri üretildi.");}
  else if(action === "publish-plan"){if(!state.proposal?.complete)return;confirmDialog("Görev planını yayımla",`6 aralıkta ${state.proposal.loads.reduce((a,b)=>a+b,0)} kişi-saat. Bu eskizde bildirim gönderilmez.`,"confirm-publish");}
  else if(action === "confirm-publish"){if(state.proposal?.inputVersion!==state.availabilityVersion)return toast("Uygunluklar değişti. Yeni öneri üret.");state.published=true;closeDialog();render();toast("Plan örnekte yayımlandı; dışarıya bildirim gönderilmedi.");}
  else if(action === "edit-profile"){state.profileEditing=true;state.profileDraft={nickname:state.profile.nickname,phone:state.profile.phone};render();}
  else if(action === "cancel-profile"){if(state.profileDirty)confirmDialog("Değişikliklerden vazgeç?","Kaydedilmemiş iletişim bilgileri silinecek.","discard-profile");else{state.profileEditing=false;render();}}
  else if(action === "discard-profile"){state.profileEditing=false;state.profileDirty=false;closeDialog();render();}
  else if(action === "sample-photo")toast("Fotoğraf yükleme eskizde bağlı değil; yeni profil yerleşimi öneriliyor.");
  else if(action === "google")openDialog("Google Calendar bağlantısı",`<p>Google ile giriş yapmak takvim izni vermez. Bağlantı ayrı ve isteğe bağlıdır.</p><div class="property"><span class="muted">İlk faz</span><span>Ayrı EkipTakip takvimine tek yön gönderim</span></div><div class="property"><span class="muted">Sonraki faz</span><span>Kişisel meşguliyet ve çakışma çözümü</span></div><p class="note">Özel Google başlıkları kulüp görünümüne aktarılmaz. Bu taslak OAuth başlatmaz.</p>`,button("Kapat","close-dialog")+`<a class="control" href="04-calendar.md">Entegrasyon taslağı ↗</a>`);
  else if(action === "notification-settings")openDialog("Bildirim tercihleri",`<label class="layer-control"><input type="checkbox" checked>Uygulama içi bildirimler</label><label class="layer-control"><input type="checkbox" checked>Doğrudan anmalar</label><label class="layer-control"><input type="checkbox">Cihaz bildirimi</label><p class="note">Gösterim örneği; tarayıcı izin isteği veya server ayarı yok.</p>`,button("Kapat","close-dialog"));
  else if(action === "mark-read"){state.allRead=true;render();toast("Örnek bildirimler okundu olarak işaretlendi.");}
  else if(action === "search")openDialog("Ara veya git",`<input id="palette-search" class="input" type="search" aria-label="Sayfalarda ara" placeholder="Görevler, Takvim, Maliye…"><div id="palette-results" class="option-list" style="margin-top:16px">${navigation.map(([page,label])=>`<a class="option-row" href="#${page}" data-action="close-dialog">${label}<span>↵</span></a>`).join("")}</div>`);
  else if(action === "demo-confirm")confirmDialog("Örneği sil","Bu kısa onay, etkiyi açıklar ve odağı korur. Gerçek veri silinmez.","sample-delete");
  else if(action === "sample-delete"){closeDialog();toast("Silme etkileşimi gösterildi; gerçek veri yok.");}
  else if(action === "demo-picker")openPopup("Sorumlu seç",`<input class="input" id="picker-search" type="search" aria-label="Kişi ara" placeholder="Kişi ara…"><div id="picker-results" class="option-list" style="margin-top:12px">${staffingUsers.map(name=>`<button class="option-row" data-action="sample-pick" data-value="${name}">${person(name)}${name==="Deniz"?"✓":""}</button>`).join("")}</div>`,element);
  else if(action === "sample-pick"){closeDialog();toast(`${element.dataset.value} seçildi (örnek).`);}
  else if(action === "demo-menu")openPopup("İşlemler",`<div class="option-list">${button("Bağlantıyı paylaş","share-record","ghost")}${button("Takvimde göster","close-dialog","ghost")}${button("Silme etkisini gör","demo-confirm","danger")}</div>`,element);
  else if(action === "chat-follow"){const on=element.getAttribute("aria-pressed")==="true";element.setAttribute("aria-pressed",String(!on));element.textContent=on?"Takip kapalı":"Takip açık";toast("Örnek sohbet takip tercihi değişti.");}
  else if(action === "rsvp"){element.textContent="✓ Katılacağım";element.disabled=true;toast("Örnek katılım cevabı kaydedildi.");}
  else if(action === "team-meeting"){const item=calendarItems.find(item=>item.id==="c2");openDialog(item.title,`<p>Salı 19:00–20:00 · İletişim takımı · Her hafta</p><p class="note">Toplantı katılımı ve tekrar bilgisi tek ayrıntı yüzeyinde.</p>`,button("Kapat","close-dialog"));}
  else if(action === "share-record")toast("Paylaşım taslağı: host içindeki kayıt bağlantısı kopyalanır.");
  else if(action === "demo-save")toast("Örnek kaydedildi.");
  else if(action === "demo-retry")toast("Tekrar deneme görünümü örneği. Ağ isteği yapılmadı.");
  else if(action === "demo-cancel")toast("İkincil kontrol örneği.");
  else if(action === "sample-action")toast("Eylem oluşturma mevcut ortak forma bağlanacak.");
  else if(action === "sample-complete")toast(element.checked?"Örnek eylem tamamlandı.":"Örnek eylem yeniden açıldı.");
});

document.addEventListener("input",event=>{
  if(event.target.id==="task-search"){const position=event.target.selectionStart;state.taskSearch=event.target.value;render();const input=document.getElementById("task-search");input.focus();input.setSelectionRange(position,position);}
  if(event.target.closest("#profile-form")){state.profileDirty=true;state.profileDraft={nickname:document.querySelector('[name="nickname"]').value,phone:document.querySelector('[name="phone"]').value};document.getElementById("dirty-label").textContent="Kaydedilmemiş değişiklikler";}
  if(event.target.id==="palette-search"){const query=event.target.value.toLocaleLowerCase("tr");document.getElementById("palette-results").innerHTML=navigation.filter(([,label])=>label.toLocaleLowerCase("tr").includes(query)).map(([page,label])=>`<a class="option-row" href="#${page}" data-action="close-dialog">${label}<span>↵</span></a>`).join("")||'<p class="note">Sonuç yok</p>';}
  if(event.target.id==="picker-search"){const query=event.target.value.toLocaleLowerCase("tr");document.getElementById("picker-results").innerHTML=staffingUsers.filter(name=>name.toLocaleLowerCase("tr").includes(query)).map(name=>`<button class="option-row" data-action="sample-pick" data-value="${name}">${person(name)}</button>`).join("")||'<p class="note">Kişi bulunamadı</p>';}
});
document.addEventListener("change",event=>{
  if(event.target.dataset.layer){state.layers[event.target.dataset.layer]=event.target.checked;render();}
  if(event.target.id==="capacity"){state.capacity=Number(event.target.value);state.availabilityVersion++;state.proposal=null;state.published=false;render();}
  if(event.target.id==="simulated-user"){state.simulatedUser=Number(event.target.value);render();}
  if(event.target.id==="birthday-visibility"){state.profile.visibility=event.target.value;toast("Örnek paylaşım tercihi değişti; gerçek kullanıcı verisi değişmedi.");}
  if(event.target.name==="scope"&&document.getElementById("quick-team-field"))document.getElementById("quick-team-field").hidden=event.target.value!=="team";
  if(event.target.id==="quick-kind"){
    const record=event.target.value==="record";
    if(event.target.value==="reminder")document.querySelector('[name="scope"]').value="personal";
    document.getElementById("quick-team-field").hidden=record || document.querySelector('[name="scope"]').value!=="team";
    for(const id of ["quick-time-field","quick-duration-field","quick-repeat-field","quick-reminder-field"]){document.getElementById(id).hidden=record;}
    document.querySelector('[name="time"]').required=!record;
  }
});
document.addEventListener("submit",event=>{
  if(event.target.id==="profile-form"){event.preventDefault();const data=new FormData(event.target);state.profile.nickname=String(data.get("nickname")).trim();state.profile.phone=String(data.get("phone"));state.profileDirty=false;state.profileEditing=false;render();toast("Profil örneği kaydedildi.");}
  if(event.target.id==="quick-form"){
    event.preventDefault();const data=new FormData(event.target);const title=String(data.get("title")).trim();if(!title)return;
    const kind=String(data.get("kind")), day=Number(String(data.get("date")).slice(-2)),time=String(data.get("time"));
    if(kind==="record"){tasks.push({id:tasks.length+1,title,path:"Örnek konu",status:"open",kind:"Görev",priority:"Orta",owner:"Deniz",due:`${day} Eki`,team:"İletişim",messages:0});calendarItems.push({id:`new-record-${tasks.length}`,title,type:"record",day,time:"Tüm gün",scope:"club",mine:true,detail:"Örnek kayıt son tarihi"});}
    else {const duration=Number(data.get("duration")),[hour,minute]=time.split(":").map(Number),end=(hour*60+minute+duration)%(24*60);calendarItems.push({id:`new-${calendarItems.length}`,title,type:kind==="block"?"entry":kind,day,time:kind==="reminder"?time:`${time}–${String(Math.floor(end/60)).padStart(2,"0")}:${String(end%60).padStart(2,"0")}`,scope:String(data.get("scope")),mine:data.get("scope")==="team",detail:`Örnek girdi · ${data.get("scope")==="team" ? `${data.get("team")} takımı · ` : ""} ${data.get("repeat")==="none"?"Tek sefer":data.get("repeat")==="weekly"?"Her hafta · 8 tekrar (taslak)":"Her ay · 6 tekrar (taslak)"} · ${data.get("reminder")==="none"?"Hatırlatma yok":`${data.get("reminder")} dk önce (gönderim bağlı değil)`}`});state.layers[kind==="block"?"entry":kind]=true;}
    closeDialog();if(kind==="record"){state.view="active";state.filters={};state.taskSearch="";location.hash="tasks";}else location.hash="calendar";render();toast("Örnek girdi eklendi; yalnız bu tarayıcı oturumunda yaşar.");
  }
  if(event.target.id==="chat-form"){event.preventDefault();const input=document.getElementById("chat-input"),text=input.value.trim();if(!text)return;document.getElementById("chat-messages").insertAdjacentHTML("beforeend",`<div class="message"><span class="avatar">D</span><div><strong>Deniz</strong><small> · Şimdi (örnek)</small><p>${escapeHtml(text)}</p></div></div>`);input.value="";toast("Örnek mesaj eklendi; server'a gönderilmedi.");}
});
document.getElementById("theme-toggle").addEventListener("click",event=>{const dark=document.documentElement.dataset.theme!=="dark";document.documentElement.dataset.theme=dark?"dark":"light";event.currentTarget.setAttribute("aria-pressed",String(dark));event.currentTarget.textContent=dark?"Açık tema":"Koyu tema";});
document.getElementById("device-toggle").addEventListener("click",event=>{const on=document.getElementById("product").classList.toggle("mobile-preview");event.currentTarget.setAttribute("aria-pressed",String(on));event.currentTarget.textContent=on?"Masaüstü önizleme":"Mobil önizleme";if(on&&state.page==="calendar")state.calendarView="agenda";render();});
window.addEventListener("keydown",event=>{if(event.key==="Escape" && document.getElementById("floating-picker").matches(":popover-open")){event.preventDefault();closeDialog();return;}if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==="k"){event.preventDefault();document.querySelector('[data-action="search"]').click();}});
document.getElementById("floating-picker").addEventListener("toggle",event=>{if(event.newState==="closed"&&returnFocus?.isConnected)returnFocus.focus();});
window.addEventListener("beforeunload",event=>{if(state.profileDirty){event.preventDefault();event.returnValue="";}});
window.addEventListener("hashchange",()=>{const next=location.hash.slice(1)||"tasks";if(next==="profile"&&state.page==="profile"&&state.profileDirty)return;if(state.profileDirty && next!=="profile"){location.hash="profile";toast("Kaydedilmemiş değişiklikler var. Kaydet veya Vazgeç ile devam et.");return;}state.page=next;if(overlay.open)closeDialog();render();window.scrollTo(0,0);});
state.page=location.hash.slice(1)||"tasks";
if(window.matchMedia("(max-width: 760px)").matches)state.calendarView="agenda";
render();
