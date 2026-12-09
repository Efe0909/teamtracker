// Gorev Yoneticisi. Filtre = gezinme DEGIL (KNOW-234): URL'e replaceState
// ile yazilir, geri tusu sismez ama yenilemede ve paylasilan baglantida kalir.
// Filtreler tek satir cip: bos cip kesikli ("Durum"), etkin cip dolu
// ("Durum: Açık"). Suzme SUNUCUDA.

import { useEffect, useRef, useState } from "react";
import { useRecords, type RecordQuery } from "../../api/hooks";
import type { RecordSummary } from "../../api/types";
import { resolveWidths, clampWidth } from "../../lib/columns";
import { useSort } from "../../lib/sort";
import { useStored } from "../../lib/stored";
import { ago, formatDay, isDone, KIND, PRIORITY, PRIORITY_ORDER, STATUS, STATUS_ORDER } from "../../lib/labels";
import { useLookup } from "../../lib/lookup";
import { navigate } from "../../lib/router";
import { DateField } from "../../ui/DateField";
import { Icon } from "../../ui/icons";
import { SortTh } from "../../ui/SortTh";
import {
  Avatar, Button, cx, Dialog, Due, Empty, KindTag, Link, Loading, MultiPicker, Popover, PriorityTag, Segmented, Status, TeamName, ui, Who,
  type Option,
} from "../../ui/ui";
import { NodeTreePicker } from "../../features/nodes/NodePicker";
import { NewRecordForm } from "../../features/record/NewRecordForm";
import s from "./dashboard.module.css";
import { href } from "./routes";
import { activePreset, isUnfiltered, PRESETS, presetQuery, SIMPLE_PRESETS, type PresetKey } from "./taskPresets";
import { useAdvanced } from "../../lib/uiMode";

type Key = keyof RecordQuery;

const list = (v: string | undefined) => (v ?? "").split(",").filter(Boolean);

export function Tasks({ query }: { query: RecordQuery }) {
  const L = useLookup();
  const [creating, setCreating] = useState(false);
  // Adres bos acilirsa varsayilan gorunum ("Hepsi") cipleriyle DOLDURULUR; sorgu
  // gizli degil, cipler gorunur ve duzenlenebilir.
  const unfiltered = isUnfiltered(query);
  const q: RecordQuery = unfiltered ? presetQuery("all") : query;
  // Arama kutusu yerel; yazmayi 300ms bekleyip URL'e yazar.
  const [search, setSearch] = useState(q.search ?? "");
  const rows = useRecords(q);

  useEffect(() => {
    document.title = "Görevler — EkipTakip";
  }, []);
  useEffect(() => {
    if (unfiltered) navigate(href({ name: "tasks", query: presetQuery("all") }), { replace: true });
  }, [unfiltered]);
  useEffect(() => {
    if ((q.search ?? "") === search) return;
    const t = window.setTimeout(() => set({ search }), 300);
    return () => window.clearTimeout(t);
    // `set` her cizimde yeni; bagimlilik bilerek yalniz arama metni.
  }, [search]);

  function set(p: { [K in Key]?: string | undefined }) {
    const next: RecordQuery = { ...q };
    for (const [k, v] of Object.entries(p) as [Key, string | undefined][]) {
      if (v === undefined || v === "") delete next[k];
      else (next as Record<string, string>)[k] = v;
    }
    // Tum ciplerin bosalmasi "adres bos" sayilmasin (varsayilan gorunume donerdi):
    // zararsiz `sort` anahtari adreste kalir.
    navigate(href({ name: "tasks", query: Object.keys(next).length === 0 ? { sort: "activity" } : next }), { replace: true });
  }

  const data = rows.data ?? [];
  const open = data.filter((r) => !isDone(r.status)).length;
  const preset = activePreset(q);
  const dirty = preset !== "all" || (q.search ?? "") !== "";

  // Filtre cipi: cok secenekli (VEYA); bos = hepsi; secim varsa cip dolu.
  const chip = (k: Key, label: string, options: Option<string>[]) => {
    const vals = list(q[k]);
    const names = vals.map((v) => options.find((o) => o.value === v)?.label ?? "?");
    return (
      <MultiPicker label={label} active={vals.length > 0} options={options} value={vals}
        onChange={(v) => set({ [k]: v.join(",") })}>
        {names.length === 0 ? (
          <><Icon name="plus" size={13} /> {label}</>
        ) : (
          <>{label}: <b>{names[0]}{names.length > 1 && ` +${names.length - 1}`}</b></>
        )}
      </MultiPicker>
    );
  };

  const nodes = list(q.node);
  // Basit kip (spec/18): ayrinti filtreleri gizli, ama deger tasiyan cip gorunur kalir
  // (paylasilan baglantidaki `team=` listeyi sessizce daraltmasin).
  const adv = useAdvanced();
  const shows = (k: Key) => adv || list(q[k]).length > 0;
  const presets = adv ? PRESETS : PRESETS.filter((p) => SIMPLE_PRESETS.includes(p.value));

  return (
    <div className={s.page}>
      <div className={s.pageHead}>
        <div className={s.pageTitle}>
          <h1>
            Görevler<span className={s.count}>{data.length}</span>
          </h1>
        </div>
        <Button variant="primary" onClick={() => setCreating(true)}>
          <Icon name="plus" size={15} /> Yeni kayıt
        </Button>
      </div>

      <div className={s.toolbar}>
        {/* Hazir gorunum: cipleri doldurur (adrese yazilir); cipler elle degisince hicbiri secili kalmaz. */}
        <Segmented<PresetKey | ""> label="Hazır görünüm" options={[...presets]} value={preset ?? ""}
          onChange={(v) => {
            if (v === "") return;
            setSearch("");
            navigate(href({ name: "tasks", query: presetQuery(v) }), { replace: true });
          }} />
        <label className={s.search}>
          <Icon name="search" size={15} />
          <span className="visually-hidden">Ara</span>
          <input className={ui.input} type="search" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Başlık veya açıklamada ara…" />
        </label>
      </div>

      <div className={s.filters}>
        <Icon name="filter" size={15} />
        {chip("status", "Durum", STATUS_ORDER.map((v) => ({ value: v, label: STATUS[v], render: <Status status={v} /> })))}
        {chip("person", "Sorumlu", [
          { value: "me", label: "Ben" },
          { value: "none", label: "Sorumlusuz" },
          ...L.meta.users.map((u) => ({ value: u.id, label: u.name, render: <Who user={u} /> })),
        ])}
        {shows("priority") &&
          chip("priority", "Öncelik", PRIORITY_ORDER.map((v) => ({ value: v, label: PRIORITY[v], render: <PriorityTag priority={v} bare /> })))}
        <DueChip from={q.due_from ?? null} to={q.due_to ?? null} onChange={(due_from, due_to) => set({ due_from, due_to })} />
        {shows("node") && <NodeTreePicker rootKey="units" look="chip" label="Konu" value={null}
          multi={{ values: nodes, onChange: (ids) => set({ node: ids.join(",") }) }}>
          {nodes.length === 0 ? <><Icon name="plus" size={13} /> Konu</> : (
            <>Konu: <b>{L.node(nodes[0])?.name ?? "?"}{nodes.length > 1 && ` +${nodes.length - 1}`}</b></>
          )}
        </NodeTreePicker>}
        {shows("team") && chip("team", "Takım", L.plainTeams.map((t) => ({ value: t.id, label: t.name, render: <TeamName team={t} /> })))}
        {shows("kind") && chip("kind", "Tür", [{ value: "issue", label: KIND.issue }, { value: "task", label: KIND.task }])}
        {L.pillars.length > 0 && shows("pillar") &&
          chip("pillar", "Pillar", [{ value: "none", label: "Pillar yok" }, ...L.pillars.map((n) => ({ value: n.id, label: n.name }))])}
        {dirty && (
          <Button variant="ghost" size="sm" title="Varsayılan görünüme dön (Hepsi)"
            onClick={() => { setSearch(""); navigate(href({ name: "tasks", query: presetQuery("all") }), { replace: true }); }}>
            Temizle
          </Button>
        )}
        <span className={s.summary} aria-live="polite">
          {rows.isFetching ? "yükleniyor · " : ""}
          {open} açık · {data.length - open} kapalı
        </span>
      </div>

      {rows.data === undefined ? <Loading /> : <RecordTable rows={data} />}

      <Dialog open={creating} onClose={() => setCreating(false)} title="Yeni kayıt" wide>
        <NewRecordForm
          onCancel={() => setCreating(false)}
          onCreated={(id) => {
            setCreating(false);
            navigate(href({ name: "record", id }));
          }}
        />
      </Dialog>
    </div>
  );
}

/** Son tarih araligi cipi: kaydin ya da acik eyleminin tarihi bu aralikta (iki uc da bos olabilir). */
export function DueChip({ from, to, onChange, label = "Son tarih" }: {
  label?: string; from: string | null; to: string | null; onChange: (from: string | undefined, to: string | undefined) => void;
}) {
  const [open, setOpen] = useState(false);
  const on = from !== null || to !== null;
  const text = from !== null && to !== null ? `${formatDay(from)} – ${formatDay(to)}`
    : from !== null ? `${formatDay(from)} ve sonrası` : to !== null ? `${formatDay(to)} ve öncesi` : "";
  return (
    <Popover open={open} onOpenChange={setOpen}
      trigger={
        <button type="button" className={cx(ui.trigger, ui["look-chip"], on && ui.triggerOn)}
          aria-label={`${label}: ${on ? text : "hepsi"}`}>
          <span className={ui.triggerVal}>{on ? <>{label}: <b>{text}</b></> : <><Icon name="plus" size={13} /> {label}</>}</span>
          <Icon name="updown" size={14} />
        </button>
      }>
      <div className={ui.formStack}>
        <div className={ui.field}>
          <span>Başlangıç</span>
          {/* Ters aralik olmaz: baslangic bitisi geciyorsa bitis baslangica cekilir (ve tersi). */}
          <DateField aria-label="Son tarih başlangıcı" value={from} clearable
            onChange={(v) => onChange(v ?? undefined, v !== null && to !== null && v > to ? v : (to ?? undefined))} />
        </div>
        <div className={ui.field}>
          <span>Bitiş</span>
          <DateField aria-label="Son tarih bitişi" value={to} clearable
            onChange={(v) => onChange(v !== null && from !== null && v < from ? v : (from ?? undefined), v ?? undefined)} />
        </div>
        {on && <Button variant="ghost" size="sm" onClick={() => { onChange(undefined, undefined); setOpen(false); }}>Tarihi temizle</Button>}
      </div>
    </Popover>
  );
}

/** Tablo: gorev listesi ve takim sayfasi AYNI satiri cizer. */
type ColKey = "title" | "status" | "priority" | "owner" | "due" | "unit" | "team" | "updated";
const COLS: { key: ColKey; label: string; width: number }[] = [
  { key: "title", label: "Kayıt", width: 340 },
  { key: "status", label: "Durum", width: 130 },
  { key: "priority", label: "Öncelik", width: 110 },
  { key: "owner", label: "Sorumlu", width: 150 },
  { key: "due", label: "Son tarih", width: 140 },
  { key: "unit", label: "Konu", width: 170 },
  { key: "team", label: "Takım", width: 130 },
  { key: "updated", label: "Hareket", width: 100 },
];
const DEFAULTS = Object.fromEntries(COLS.map((c) => [c.key, c.width])) as Record<ColKey, number>;
/** Basit kipte dusen sutunlar (spec/18). */
const ADVANCED_COLS: readonly ColKey[] = ["priority", "unit", "team"];

/** `sortKey`: siralama tablo basina saklanir; Gorevler ile takim sayfasi ayri hatirlar. */
export function RecordTable({ rows, showTeam = true, sortKey = "records" }: {
  rows: RecordSummary[]; showTeam?: boolean; sortKey?: string;
}) {
  const L = useLookup();
  const [saved, setSaved] = useStored<Record<string, number>>("table.cols", {});
  const widths = resolveWidths(DEFAULTS, saved);
  const drag = useRef<{ key: ColKey; x: number; w: number } | null>(null);
  const adv = useAdvanced();
  const cols = COLS.filter((c) => (showTeam || c.key !== "team") && (adv || !ADVANCED_COLS.includes(c.key)));
  const has = (k: ColKey) => cols.some((c) => c.key === k);
  const sorter = useSort(sortKey, rows, {
    title: (r) => r.title,
    status: (r) => STATUS_ORDER.indexOf(r.status),
    priority: (r) => PRIORITY_ORDER.indexOf(r.priority),
    owner: (r) => L.user(r.owner_id)?.name,
    due: (r) => r.due_date,
    unit: (r) => L.path(r.unit_id).at(-1),
    team: (r) => L.team(r.team_id)?.name,
    updated: (r) => r.updated_at,
  });
  // Surukleme: imlec yakalanir, birakinca genislik cihaza yazilir.
  const start = (key: ColKey) => (e: React.PointerEvent<HTMLSpanElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { key, x: e.clientX, w: widths[key] };
  };
  const move = (e: React.PointerEvent<HTMLSpanElement>) => {
    const d = drag.current;
    if (d !== null) setSaved({ ...saved, [d.key]: clampWidth(d.w + e.clientX - d.x) });
  };
  const end = () => { drag.current = null; };
  if (rows.length === 0) {
    return (
      <div className={s.tableWrap}>
        <Empty title="Kayıt yok" icon="search">Bu filtrelere uyan kayıt bulunamadı.</Empty>
      </div>
    );
  }
  return (
    <div className={s.tableWrap}>
      <table className={s.table} style={{ tableLayout: "fixed", width: cols.reduce((n, c) => n + widths[c.key], 0) }}>
        <colgroup>
          {cols.map((c) => <col key={c.key} style={{ width: widths[c.key] }} />)}
        </colgroup>
        <thead>
          <tr>
            {cols.map((c) => (
              <SortTh key={c.key} sorter={sorter} k={c.key} label={c.label}>
                <span className={s.colGrip} role="separator" aria-label={`${c.label} sütun genişliği`}
                  onPointerDown={start(c.key)} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
                  onDoubleClick={() => setSaved(Object.fromEntries(Object.entries(saved).filter(([k]) => k !== c.key)))} />
              </SortTh>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorter.rows.map((r) => {
            const to = href({ name: "record", id: r.id });
            const path = L.path(r.unit_id);
            const owner = L.user(r.owner_id);
            return (
              // Satirin tamami tiklanir; klavye/ekran okuyucu icin baslik bir baglanti.
              <tr key={r.id} onClick={(e) => { if (!(e.target as HTMLElement).closest("a")) navigate(to); }}>
                <td>
                  <span className={s.rowTitle}>
                    <Link href={to}>{r.title}</Link>
                    <KindTag kind={r.kind} />
                    {r.messages > 0 && (
                      <span className={s.msgs} title={`${r.messages} mesaj`}>
                        <Icon name="chat" size={13} /> {r.messages}
                      </span>
                    )}
                  </span>
                </td>
                <td><Status status={r.status} /></td>
                {has("priority") && <td><PriorityTag priority={r.priority} bare /></td>}
                <td>
                  {owner === undefined ? <span className={s.dim}>—</span> : (
                    <span title={owner.name} style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
                      <Avatar user={owner} size={20} /> {owner.name}
                    </span>
                  )}
                </td>
                <td><Due date={r.due_date} done={isDone(r.status)} actionLate={r.action_overdue} /></td>
                {has("unit") && <td className={s.unit} title={path.join(" › ")}>{path[path.length - 1] ?? "?"}</td>}
                {has("team") && <td><TeamName team={L.team(r.team_id)} /></td>}
                <td className={s.nowrap}>{ago(r.updated_at)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
