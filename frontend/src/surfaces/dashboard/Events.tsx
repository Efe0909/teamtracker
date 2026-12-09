// Etkinlik Planlama. Gorevler sayfasinin dili: Segmented sekme, filtre cipi,
// tablo; filtreler URL'de (KNOW-234). Sagda daraltilir ray: ay takvimi +
// aylara gore yaklasan etkinlikler.
//
// Veri /api/events'ten; suzme istemcide, liste kucuk.

import { useEffect, useState, type ReactNode } from "react";
import { ApiError, errorText } from "../../api/client";
import { useCreateEvent, useEvents, useRecords } from "../../api/hooks";
import type { EventSummary, IsoDate, RecordSummary, Uuid } from "../../api/types";
import { NodeListPicker, useNodesOf } from "../../features/nodes/NodePicker";
import { CharCount, QualityNote } from "../../features/record/QualityNote";
import { MarkdownField } from "../../ui/MarkdownField";
import { parseDay, PRIORITY, PRIORITY_ORDER, toIsoDay } from "../../lib/labels";
import { useLookup } from "../../lib/lookup";
import { navigate } from "../../lib/router";
import { useSort } from "../../lib/sort";
import { DateField } from "../../ui/DateField";
import { Icon } from "../../ui/icons";
import { SortTh } from "../../ui/SortTh";
import {
  Button, cx, Dialog, Empty, IconButton, KindTag, Link, Loading, MultiPicker, PriorityTag, Segmented, Status, Tag, ui, Who, type Option,
} from "../../ui/ui";
import { SideEdge, SideToggle, useSidePanel } from "../../ui/SidePanel";
import s from "./dashboard.module.css";
import { EVENT_STATUS, kindTemplate, nodeName, placeLabel, WIDGET } from "./eventModel";
import { href, type EventQuery } from "./routes";
import { useAdvanced } from "../../lib/uiMode";
import { activeEventPreset, EVENT_PRESETS, eventPresetQuery, SIMPLE_EVENT_PRESETS, isEventUnfiltered, matchesEventQuery, type EventPresetKey } from "./eventPresets";
import { DueChip } from "./Tasks";
import { ErrorScreen } from "../errors/ErrorScreen";

const NO_RECORDS: RecordSummary[] = [];

const list = (v: string | undefined) => (v ?? "").split(",").filter(Boolean);

export function Events({ query }: { query: EventQuery }) {
  const L = useLookup();
  const records = useRecords({}).data ?? NO_RECORDS;
  const q = useEvents();
  const [creating, setCreating] = useState(false);
  // Adres bos acilirsa varsayilan gorunum ("Yaklasan") cipleriyle DOLDURULUR (gorevlerdeki gibi).
  const unfiltered = isEventUnfiltered(query);
  const [search, setSearch] = useState(query.search ?? "");
  const rail = useSidePanel("events", 280);
  const adv = useAdvanced();
  const kinds = useNodesOf("event_types").filter((n) => n.node_type === "option");
  // `kind` tur dugumu id'lerinin listesi; pasif tur gecerli (eski etkinligin kirintisi onu suzer).
  const kindNodes = L.meta.nodes.filter((n) => list(query.kind).includes(n.id) && n.root_key === "event_types" && n.node_type === "option");

  useEffect(() => {
    document.title = "Etkinlik Planlama — EkipTakip";
  }, []);
  useEffect(() => {
    if (unfiltered) navigate(href({ name: "events", query: eventPresetQuery("upcoming") }), { replace: true });
  }, [unfiltered]);
  useEffect(() => {
    if ((query.search ?? "") === search) return;
    const t = window.setTimeout(() => set({ search }), 300);
    return () => window.clearTimeout(t);
  }, [search]);

  function set(p: { [K in keyof EventQuery]?: string | undefined }) {
    const next: typeof p = { ...query, ...p };
    for (const k of Object.keys(next) as (keyof EventQuery)[]) if (next[k] === undefined || next[k] === "") delete next[k];
    // Tum cipler bosalirsa adres bos kalmaz (varsayilana donerdi): "Hepsi" cipleri yazilir.
    const empty = Object.keys(next).length === 0;
    navigate(href({ name: "events", query: empty ? eventPresetQuery("all") : (next as EventQuery) }), { replace: true });
  }

  if (q.data === undefined) return q.error !== null ? <ErrorScreen code="network" /> : <Loading />;
  const events = q.data;
  const counts = Object.fromEntries(EVENT_PRESETS.map(({ value }) => [
    value, events.filter((e) => matchesEventQuery(e, eventPresetQuery(value), L.me.id)).length,
  ]));
  const preset = activeEventPreset(query);
  const pastView = query.date_to !== undefined && query.date_from === undefined;

  const needle = (query.search ?? "").toLocaleLowerCase("tr");
  const rows = events
    .filter((e) => matchesEventQuery(e, query, L.me.id))
    .filter((e) => needle === "" || `${e.title} ${placeLabel(L.meta.nodes, e) ?? ""}`.toLocaleLowerCase("tr").includes(needle))
    .sort((a, b) => {
      // Varsayilan (baslik siralamasi kapaliyken): gecmis yeniden eskiye, planlanan yakindan uzaga.
      const d = (a.date ?? "").localeCompare(b.date ?? "");
      return pastView ? -d : d;
    });
  const any = preset !== "upcoming" || needle !== "";
  // Basit kip (spec/18): Durum + tarih + arama; dolu gelen gizli cip yine gorunur.
  const shows = (k: "kind" | "priority" | "person") => adv || list(query[k]).length > 0;
  const presets = adv ? EVENT_PRESETS : EVENT_PRESETS.filter((p) => SIMPLE_EVENT_PRESETS.includes(p.value));

  // Filtre cipi: cok secenekli (VEYA); bos = hepsi; secim varsa cip dolu (gorevlerdeki gibi).
  const chip = (k: "kind" | "status" | "priority" | "person", label: string, options: Option<string>[]) => {
    const vals = list(query[k]);
    const names = vals.map((v) => options.find((o) => o.value === v)?.label ?? kindNodes.find((n) => n.id === v)?.name ?? "?");
    return (
      <MultiPicker label={label} active={vals.length > 0} options={options} value={vals}
        onChange={(v) => set({ [k]: v.join(",") })}>
        {names.length === 0 ? <><Icon name="plus" size={13} /> {label}</> : <>{label}: <b>{names[0]}{names.length > 1 && ` +${names.length - 1}`}</b></>}
      </MultiPicker>
    );
  };

  return (
    <div className={s.page}>
      <div className={s.pageHead}>
        <div className={s.pageTitle}>
          <h1>
            Etkinlik Planlama<span className={s.count}>{events.length}</span>
          </h1>
        </div>
        <SideToggle panel={rail} label="Takvim" />
      </div>
      <Dialog open={creating} onClose={() => setCreating(false)} title="Yeni etkinlik">
        <NewEventForm onCancel={() => setCreating(false)} />
      </Dialog>

      <div className={s.evLayout} {...rail.props}>
        <SideEdge panel={rail} label="Takvim" offset={12} />
        <div className={s.evMain}>
          <div className={s.toolbar}>
            {/* Hazir gorunum: cipleri doldurur; cipler elle degisince hicbiri secili kalmaz. */}
            <Segmented<EventPresetKey | ""> label="Hazır görünüm" options={presets.map((t) => ({ ...t, count: counts[t.value] ?? 0 }))} value={preset ?? ""}
              onChange={(v) => {
                if (v === "") return;
                setSearch("");
                navigate(href({ name: "events", query: eventPresetQuery(v) }), { replace: true });
              }} />
            {/* Ana sutunda, rayin solunda — rayin ustune binmesin. */}
            <Button variant="primary" onClick={() => setCreating(true)} style={{ marginLeft: "auto" }}>
              <Icon name="plus" size={15} /> Yeni etkinlik
            </Button>
          </div>

          <div className={s.filters}>
            <Icon name="filter" size={15} />
            {chip("status", "Durum", Object.entries(EVENT_STATUS).map(([v, o]) => ({ value: v, label: o.label })))}
            {shows("kind") && chip("kind", "Tür", [...kinds, ...kindNodes.filter((n) => !kinds.includes(n))].map((k) => ({ value: k.id, label: k.name })))}
            {shows("priority") && chip("priority", "Önem", PRIORITY_ORDER.map((v) => ({ value: v, label: PRIORITY[v], render: <PriorityTag priority={v} bare /> })))}
            {shows("person") && chip("person", "Sorumlu", [
              { value: "me", label: "Ben" },
              ...L.meta.users.map((u) => ({ value: u.id, label: u.name, render: <Who user={u} /> })),
            ])}
            <EventDateChip query={query} onChange={(p) => set(p)} />
            {any && (
              <button type="button" className={s.evClear} title="Varsayılan görünüme dön (Yaklaşan)"
                onClick={() => { setSearch(""); navigate(href({ name: "events", query: eventPresetQuery("upcoming") }), { replace: true }); }}>
                Temizle
              </button>
            )}
            <span className={s.grow} />
            <label className={s.search}>
              <Icon name="search" size={15} />
              <span className="visually-hidden">Ara</span>
              <input className={ui.input} type="search" value={search} onChange={(e) => setSearch(e.target.value)}
                placeholder="Etkinlik veya yer ara…" />
            </label>
          </div>

          <EventTable rows={rows} />
          <TopLinked events={events} records={records} />
        </div>

        {rail.open && <CalendarRail events={events} />}
      </div>
    </div>
  );
}

/** Tarih cipi: aralik (gorevlerdeki Son tarih cipi) ya da "Tarihsiz" (havuz). */
function EventDateChip({ query, onChange }: { query: EventQuery; onChange: (p: { [K in keyof EventQuery]?: string | undefined }) => void }) {
  if (query.undated === "1") {
    return (
      <button type="button" className={cx(ui.trigger, ui["look-chip"], ui.triggerOn)} aria-label="Tarih: tarihsiz, temizle"
        onClick={() => onChange({ undated: undefined })}>
        <span className={ui.triggerVal}>Tarih: <b>Tarihsiz</b></span>
        <Icon name="x" size={14} />
      </button>
    );
  }
  return (
    <DueChip label="Tarih" from={query.date_from ?? null} to={query.date_to ?? null}
      onChange={(date_from, date_to) => onChange({ date_from, date_to })} />
  );
}

// --- tablo -------------------------------------------------------------------

const weekdayFmt = new Intl.DateTimeFormat("tr", { day: "numeric", month: "short", weekday: "short" });

function EventTable({ rows }: { rows: EventSummary[] }) {
  const L = useLookup();
  // Basit kip (spec/18): Onem ve Katilim sutunlari yok.
  const adv = useAdvanced();
  const sorter = useSort("events", rows, {
    title: (e) => e.title,
    date: (e) => e.date,
    status: (e) => Object.keys(EVENT_STATUS).indexOf(e.status),
    priority: (e) => PRIORITY_ORDER.indexOf(e.priority),
    owner: (e) => L.user(e.owner_id)?.name,
    attendees: (e) => e.attendees,
  });
  if (rows.length === 0) {
    return (
      <div className={s.tableWrap}>
        <Empty title="Etkinlik yok" icon="calendar">Bu sekmede ve filtrelerde etkinlik bulunamadı.</Empty>
      </div>
    );
  }
  return (
    <div className={s.tableWrap}>
      <table className={s.table} style={{ tableLayout: "fixed" }}>
        <colgroup>
          <col />
          <col style={{ width: 112 }} />
          <col style={{ width: 112 }} />
          {adv && <col style={{ width: 92 }} />}
          <col style={{ width: 116 }} />
          {adv && <col style={{ width: 64 }} />}
        </colgroup>
        <thead>
          <tr>
            <SortTh sorter={sorter} k="title" label="Etkinlik" />
            <SortTh sorter={sorter} k="date" label="Tarih" />
            <SortTh sorter={sorter} k="status" label="Durum" />
            {adv && <SortTh sorter={sorter} k="priority" label="Önem" />}
            <SortTh sorter={sorter} k="owner" label="Sorumlu" />
            {adv && <SortTh sorter={sorter} k="attendees" label="Katılım" />}
          </tr>
        </thead>
        <tbody>
          {sorter.rows.map((e) => { const place = placeLabel(L.meta.nodes, e); return (
            // Satirin tamami tiklanir; klavye/ekran okuyucu icin baslik bir baglanti.
            <tr key={e.id} onClick={(x) => { if (!(x.target as HTMLElement).closest("a")) navigate(href({ name: "event", id: e.id })); }}>
              <td className={s.evCell}>
                <span className={s.evTitleRow}>
                  <Link href={href({ name: "event", id: e.id })} className={s.evTitle}>{e.title}</Link>
                  {/* Tur ve bagli kayit sayisi sabit sutunlarda: satirlar arasi hizali. */}
                  <span className={s.evKindCol}><Tag tone="neutral">{nodeName(L.meta.nodes, e.kind_id)}</Tag></span>
                  <span className={s.evLinksCol}>
                    {e.record_ids.length > 0 && (
                      <span className={s.msgs} title={`${e.record_ids.length} bağlı kayıt`}>
                        <Icon name="tasks" size={13} /> {e.record_ids.length}
                      </span>
                    )}
                  </span>
                </span>
                {place !== null && <span className={s.evPlace}><Icon name="venue" size={12} /> {place}</span>}
              </td>
              {/* Saat yalniz detayda; tabloda yer baslikta kalsin. */}
              <td className={s.nowrap}>
                {e.date === null ? <span className={s.dim}>Tarih yok</span> : (
                  <span className={s.evWhen}>{weekdayFmt.format(parseDay(e.date))}</span>
                )}
              </td>
              <td><Tag tone={EVENT_STATUS[e.status].tone}>{EVENT_STATUS[e.status].label}</Tag></td>
              {adv && <td><PriorityTag priority={e.priority} bare /></td>}
              <td><Who user={L.user(e.owner_id)} /></td>
              {adv && <td className={s.evNum}>{(e.attendees ?? 0) > 0 ? e.attendees : <span className={s.dim}>—</span>}</td>}
            </tr>
          ); })}
        </tbody>
      </table>
    </div>
  );
}

// --- en cok baglanan kayitlar ---------------------------------------------------

function TopLinked({ events, records }: { events: EventSummary[]; records: RecordSummary[] }) {
  const n = new Map<Uuid, number>();
  for (const e of events) for (const id of e.record_ids) n.set(id, (n.get(id) ?? 0) + 1);
  const top = records
    .filter((r) => n.has(r.id))
    .sort((a, b) => (n.get(b.id) ?? 0) - (n.get(a.id) ?? 0))
    .slice(0, 5);
  // Bos panel cizilmez (spec/18): yer kaplayip "yok" demenin degeri yok.
  if (top.length === 0) return null;
  return (
    <section className={cx(s.surface, s.evLinked)}>
      <div className={s.surfaceHead}>
        <Icon name="tasks" size={15} /> En çok bağlanan kayıtlar
      </div>
        <ol className={s.evLinkedList}>
          {top.map((r) => (
            <li key={r.id}>
              <span className={s.rowTitle}>
                <Link href={href({ name: "record", id: r.id })}>{r.title}</Link>
                <KindTag kind={r.kind} />
              </span>
              <Status status={r.status} />
              <span className={s.evLinkedCount}>{n.get(r.id)} etkinlik</span>
            </li>
          ))}
        </ol>
    </section>
  );
}

// --- ray: ay takvimi + ajanda -----------------------------------------------------

const monthFmt = new Intl.DateTimeFormat("tr", { month: "long", year: "numeric" });
const monthOnlyFmt = new Intl.DateTimeFormat("tr", { month: "long" });
const WEEKDAYS = ["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pz"];

/** Ay takvimi: gunde nokta, tikla → etkinlik. Etkinlik sayfasinin rayi ve kenar cubugu widget'i paylasir.
 *  `lead` basligin soluna konur (ray'da kapatma dugmesi). */
export function EventMonth({ events, lead }: { events: EventSummary[]; lead?: ReactNode }) {
  const now = new Date();
  const [month, setMonth] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const todayIso = toIsoDay(now);

  const byDay = new Map<IsoDate, EventSummary[]>();
  for (const e of events) if (e.date !== null) byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]);

  const y = month.getFullYear();
  const m = month.getMonth();
  const offset = (month.getDay() + 6) % 7; // Pazartesi basli
  const days = new Date(y, m + 1, 0).getDate();
  const cells: (IsoDate | null)[] = [
    ...Array<null>(offset).fill(null),
    ...Array.from({ length: days }, (_, i) => toIsoDay(new Date(y, m, i + 1))),
  ];

  return (
    <div className={s.evCal}>
      <div className={s.evCalHead}>
        {lead}
        <strong>{monthFmt.format(month)}</strong>
        <IconButton icon="back" label="Önceki ay" onClick={() => setMonth(new Date(y, m - 1, 1))} />
        <IconButton icon="chevron" label="Sonraki ay" onClick={() => setMonth(new Date(y, m + 1, 1))} />
      </div>
      <div className={s.evGrid}>
        {WEEKDAYS.map((d) => <span key={d} className={s.evWd}>{d}</span>)}
        {cells.map((d, i) => {
          if (d === null) return <span key={`x${i}`} />;
          // Gunun etkinlikleri onem sirasinda: gune basmak en onemlisini acar,
          // her nokta kendi etkinligini.
          const list = [...(byDay.get(d) ?? [])].sort((a, b) => PRIORITY_ORDER.indexOf(a.priority) - PRIORITY_ORDER.indexOf(b.priority));
          const day = parseDay(d).getDate();
          const top = list[0];
          if (top === undefined) {
            return <span key={d} className={s.evDay} data-today={d === todayIso}>{day}</span>;
          }
          return (
            <span key={d} className={s.evDay} data-today={d === todayIso} data-has="true">
              <Link href={href({ name: "event", id: top.id })} className={s.evDayLink}
                title={list.map((e) => `${e.title} (${PRIORITY[e.priority]})`).join("\n")}>
                {day}
                <span className="visually-hidden">: {top.title}</span>
              </Link>
              <span className={s.evDots}>
                {list.slice(0, 3).map((e) => (
                  <Link key={e.id} href={href({ name: "event", id: e.id })} className={s.evCalDot} title={`${e.title} (${PRIORITY[e.priority]})`}>
                    <span data-p={e.priority} />
                    <span className="visually-hidden">{e.title}</span>
                  </Link>
                ))}
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

function CalendarRail({ events }: { events: EventSummary[] }) {
  const L = useLookup();
  const todayIso = toIsoDay(new Date());

  // Ajanda: bugunden sonraki etkinlikler, ay basliklariyla.
  const upcoming = events
    .filter((e) => e.date !== null && e.date >= todayIso && e.status !== "cancelled")
    .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
  const groups = new Map<string, EventSummary[]>();
  for (const e of upcoming) {
    const key = monthOnlyFmt.format(parseDay(e.date ?? todayIso));
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }

  return (
    <aside className={s.evRail} aria-label="Takvim">
      <EventMonth events={events} />

      <div className={s.evAgenda}>
        {groups.size === 0 && <p className={s.dim}>Yaklaşan etkinlik yok.</p>}
        {[...groups].map(([name, list]) => (
          <section key={name}>
            <h3 className={s.evMonth}>{name}</h3>
            <ul>
              {list.map((e) => (
                <li key={e.id} className={s.evItem}>
                  <span className={s.evDate}>
                    <b>{parseDay(e.date ?? todayIso).getDate()}</b>
                    <span>{new Intl.DateTimeFormat("tr", { weekday: "short" }).format(parseDay(e.date ?? todayIso))}</span>
                  </span>
                  <span className={s.evItemText}>
                    <Link href={href({ name: "event", id: e.id })}>{e.title}</Link>
                    <span className={s.dim}>{[e.start_time, placeLabel(L.meta.nodes, e)].filter(Boolean).join(" · ")}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </aside>
  );
}

// --- yeni etkinlik ---------------------------------------------------------------

/** Tur secilince sablonun yukleyecegi widget ve checkpoint'ler onizlenir.
 *  Olusunca etkinligin detayina gidilir. */
function NewEventForm({ onCancel }: { onCancel: () => void }) {
  const L = useLookup();
  const create = useCreateEvent();
  const kinds = useNodesOf("event_types").filter((n) => n.node_type === "option");
  const [title, setTitle] = useState("");
  // Varsayilan: ilk tur (secilmeden once de sablon gorunsun).
  const [picked, setKind] = useState<Uuid | null>(null);
  const kind = picked ?? kinds[0]?.id ?? null;
  const [date, setDate] = useState("");
  const [description, setDescription] = useState("");
  const [qualityReasons, setQualityReasons] = useState<string[] | null>(null);
  const bypassQuality = L.can("bypass_text_quality");
  const tpl = kindTemplate(L.meta.nodes, kind);
  const ready = (bypassQuality ? title.trim() !== "" && description.trim() !== "" : Array.from(title.trim()).length >= 5 && Array.from(description.trim()).length >= 30) && kind !== null;
  const submit = (quality_override = false) => {
    if (kind === null) return;
    create.mutate(
      { title: title.trim(), kind_id: kind, description: description.trim(), quality_override, ...(date === "" ? {} : { date }) },
      {
        onSuccess: (r) => navigate(href({ name: "event", id: r.id })),
        onError: (e) => { if (e instanceof ApiError && e.code === "low_quality") setQualityReasons(e.reasons); },
      },
    );
  };
  return (
    <form className={ui.formStack} onSubmit={(e) => {
      e.preventDefault();
      if (!ready || kind === null || create.isPending) return;
      submit();
    }}>
      <label className={ui.field}>
        <span>Ad</span>
        <input className={ui.input} required maxLength={200} autoFocus placeholder="Örn. DC araba atölyesi"
          value={title} onChange={(e) => setTitle(e.target.value)} />
        <CharCount text={title} min={5} />
      </label>
      <div className={ui.field}>
        <span>Açıklama</span>
        <MarkdownField value={description} onChange={setDescription} label="Açıklama" rows={4}
          placeholder="Ne yapılacak, neden, kim için?" />
        <CharCount text={description} min={30} />
      </div>
      {!bypassQuality && <QualityNote />}
      <div className={ui.field}>
        <span>Tür</span>
        <NodeListPicker rootKey="event_types" label="Tür" value={kind} onChange={setKind} placeholder="Tür seç" />
      </div>
      <div className={ui.field}>
        <span>Tarih <span className={ui.fieldHint}>— boş bırakılırsa havuza düşer</span></span>
        <DateField aria-label="Tarih" value={date === "" ? null : date} onChange={(v) => setDate(v ?? "")} clearable />
      </div>
      <div className={s.evTemplate}>
        <span className={s.dim}>{nodeName(L.meta.nodes, kind)} şablonu otomatik yükler:</span>
        {tpl.widgets.length > 0 && (
          <div className={s.evTemplateRow}>
            {tpl.widgets.map((w) => (
              <span key={w} className={s.evChip}><Icon name={WIDGET[w].icon} size={13} /> {WIDGET[w].label}</span>
            ))}
          </div>
        )}
        <ol className={s.evTemplateSteps}>
          {tpl.checkpoints.map(([label, n]) => (
            <li key={label}>
              <span>{label}</span>
              <span className={s.dim}>{n === 0 ? "etkinlik günü" : n < 0 ? `${-n} gün önce` : `${n} gün sonra`}</span>
            </li>
          ))}
        </ol>
      </div>
      {create.isError && !(create.error instanceof ApiError && create.error.code === "low_quality") && <p className={ui.error} role="alert">{errorText(create.error)}</p>}
      <Dialog open={qualityReasons !== null} onClose={() => setQualityReasons(null)} title="Kalite kontrolü uyarısı">
        <p>Metin bazı ölçütlerde zayıf bulundu: {(qualityReasons ?? []).map((r) => ({ specific: "somut iş veya sonuç", context: "ekip için yeterli bağlam" }[r] ?? r)).join(", ")}.</p>
        <div className={ui.dact}>
          <Button onClick={() => setQualityReasons(null)}>Düzenle</Button>
          <Button variant="primary" disabled={create.isPending} onClick={() => { setQualityReasons(null); submit(true); }}>Yine de gönder</Button>
        </div>
      </Dialog>
      <div className={ui.dact}>
        <Button onClick={onCancel}>Vazgeç</Button>
        <Button type="submit" variant="primary" disabled={!ready || create.isPending}>Oluştur</Button>
      </div>
    </form>
  );
}
