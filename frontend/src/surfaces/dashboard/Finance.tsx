// Maliye (spec/81 §10): uc sayfa, satin alim surecinin sirasiyla (Efe, 2026-12-10):
//   Satin alimlar   — ihtiyac, tedarikci, satin alma, faturayi kaleme baglama (adim 1-4)
//   Faturalar ve SEB — onay, dosyada gruplama, mail, SEB, iade (adim 5-7)
//   Kasa ve Butce   — uyeye odeme, defter, tekrarlayan, butce, analiz (adim 7-8)
// Maliye disi: "Faturalarim" + yalniz toplamli Kasa ve Butce; basit kipte yalniz
// Faturalarim (sekme cubugu yok). Gormek "maliye" yetkisi ister (§4); uclar yine
// kendisi denetler.

import { useEffect, useRef, useState } from "react";
import { useClaimSlots, useFinanceSummary, useInvoices, usePeriods } from "../../api/hooks";
import type { ClaimStatus, InvoiceStatus } from "../../api/types";
import { InvoiceForm } from "../../features/finance/InvoiceForm";
import { profileHref } from "../../features/profile/tabs";
import type { Lookup } from "../../lib/lookup";
import { useLookup } from "../../lib/lookup";
import { money } from "../../lib/money";
import { navigate, useLocation } from "../../lib/router";
import { useAdvanced } from "../../lib/uiMode";
import { Icon } from "../../ui/icons";
import { cx, Link, Loading, Picker, Segmented, ui, useToast } from "../../ui/ui";
import d from "./dashboard.module.css";
import { FinanceClaims } from "./FinanceClaims";
import { FinanceInvoices, InvoiceDetail } from "./FinanceInvoices";
import { FinanceMoney, MoneyOverview } from "./FinanceMoney";
import { FinancePeriodContext } from "./FinancePeriod";
import p from "./financePages.module.css";
import { FinanceMaterials, FinanceVendors, FinanceWall } from "./FinancePurchasing";
import { FinanceTemplates } from "./FinanceTemplates";
import s from "./fin.module.css";
import { href, type FinanceSection } from "./routes";

const VIEW_SCOPES = ["review_purchases", "manage_budgets", "manage_ledger", "manage_purchases"];

/** Maliye sayfasini gorebilen (spec/81 §4); uclar yine kendisi denetler. */
export function isFinanceViewer(L: Lookup): boolean {
  return L.meta.me.is_admin || VIEW_SCOPES.some((x) => L.can(x));
}

export const fin = (section: FinanceSection, id: string | null = null) => href({ name: "finance", section, id });

export const INVOICE_STATUS: Record<InvoiceStatus, { label: string; tone: string }> = {
  pending: { label: "Bekliyor", tone: s.tWarn ?? "" },
  changes_requested: { label: "Düzeltme istendi", tone: s.tErr ?? "" },
  approved: { label: "Onaylandı", tone: s.tOk ?? "" },
  rejected: { label: "Reddedildi", tone: s.tErr ?? "" },
  withdrawn: { label: "Geri çekildi", tone: "" },
  cancelled: { label: "İptal", tone: "" },
};

export const CLAIM_STATUS: Record<ClaimStatus, { label: string; tone: string }> = {
  draft: { label: "Hazırlanıyor", tone: s.tAcc ?? "" },
  sent: { label: "SEB'e gitti", tone: s.tInfo ?? "" },
  office_approved: { label: "Ofis onayladı", tone: s.tInfo ?? "" },
  paid: { label: "İade geldi", tone: s.tOk ?? "" },
};

export function StatusTag({ label, tone }: { label: string; tone: string }) {
  return <span className={cx(s.tag, tone)}>{label}</span>;
}

export function formatDay(iso: string | null): string {
  if (iso === null) return "—";
  const [y, m, day] = iso.slice(0, 10).split("-").map(Number);
  if (y === undefined || m === undefined || day === undefined) return iso;
  return new Date(y, m - 1, day).toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
}

type Page = "purchases" | "flow" | "money";

const PAGE_OF: Record<FinanceSection, Page> = {
  materials: "purchases", wall: "purchases", vendors: "purchases",
  invoices: "flow", approved: "flow", claims: "flow", sent: "flow", paid: "flow",
  mine: "flow", templates: "flow", new: "flow", edit: "flow",
  money: "money",
};

const PAGE_TITLE: Record<Page, string> = { purchases: "Satın alımlar", flow: "Faturalar ve SEB", money: "Kasa ve Bütçe" };
const PAGE_HOME: Record<Page, FinanceSection> = { purchases: "materials", flow: "invoices", money: "money" };

const TITLES: Record<FinanceSection, string> = {
  materials: "Malzemeler", wall: "Satın alım panosu", vendors: "Tedarikçiler",
  invoices: "Onay bekleyen", approved: "Onaylandı", claims: "Dosyada", sent: "SEB'de / imzada", paid: "İade geldi",
  mine: "Faturalarım", templates: "Mail şablonları", new: "Fatura ekle", edit: "Faturayı düzelt",
  money: "Kasa ve Bütçe",
};

/** Kisinin gorebildigi bolumler: maliye hepsi; disi Faturalarim (+ gelismis kipte toplamlar). */
function allowed(viewer: boolean, advanced: boolean): (x: FinanceSection) => boolean {
  if (viewer) return () => true;
  return (x) => ["mine", "new", "edit"].includes(x) || (advanced && x === "money");
}

export function Finance({ section, id }: { section: FinanceSection; id: string | null }) {
  const L = useLookup();
  const viewer = isFinanceViewer(L);
  const advanced = useAdvanced();
  const loc = useLocation();
  const periods = usePeriods(viewer);
  const [periodId, setPeriodId] = useState<string | null>(null);
  const day = new Date().toLocaleDateString("en-CA");
  const currentPeriod = periods.data?.find((p) => p.from <= day && p.to >= day) ?? periods.data?.[0] ?? null;
  const period = periodId === "all" ? null : periods.data?.find((p) => p.id === periodId) ?? currentPeriod;
  const effective: FinanceSection = allowed(viewer, advanced)(section) ? section : "mine";
  const page = PAGE_OF[effective];
  // Eski adresler (/finance, /finance/ledger, /finance/budget…) ve yetkisiz bolum
  // kanonik adrese yazilir: geri tusu eski bolume donmesin.
  const canonical = fin(effective, effective === section ? id : null);
  useEffect(() => {
    if (loc.pathname !== canonical) navigate(canonical + loc.search + loc.hash, { replace: true });
  }, [canonical, loc.pathname, loc.search, loc.hash]);
  useEffect(() => {
    document.title = `${TITLES[effective]} · Maliye — EkipTakip`;
  }, [effective]);
  const periodPicker = viewer && (["claims", "sent", "paid", "templates", "money"] as FinanceSection[]).includes(effective);
  return (
    <FinancePeriodContext value={period}>
    <div className={d.page}>
      <div className={d.pageHead}>
        <div className={d.pageTitle}>
          <h1>{viewer ? PAGE_TITLE[page] : effective === "money" ? PAGE_TITLE.money : "Faturalarım"}</h1>
        </div>
        <div className={p.pageActions}>
        {periodPicker && (
          <Picker className={p.periodPicker} label="Dönem" value={period?.id ?? "all"} onChange={(value) => {
            setPeriodId(value);
            if (["claims", "sent", "paid"].includes(effective) && id !== null) navigate(fin(effective));
          }} options={[{ value: "all", label: "Tüm dönemler" }, ...(periods.data ?? []).map((p) => ({ value: p.id, label: p.name }))]} />
        )}
        {effective !== "new" && (
          <Link href={fin("new")} className={cx(ui.btn, ui["v-primary"], ui["z-sm"])}>
            <Icon name="plus" size={15} />Fatura ekle
          </Link>
        )}
        </div>
      </div>
      {viewer ? <PageNav page={page} /> : advanced && <MemberNav section={effective} />}
      {page === "purchases" && <PurchasesNav section={effective} />}
      {page === "flow" && viewer && <FlowNav section={effective} />}
      <div className={s.main}>
        {effective === "materials" && <FinanceMaterials />}
        {effective === "wall" && <FinanceWall />}
        {effective === "vendors" && <FinanceVendors id={id} />}
        {effective === "invoices" && <FinanceInvoices id={id} stage="pending" />}
        {effective === "approved" && <FinanceInvoices id={id} stage="approved" />}
        {effective === "claims" && <FinanceClaims id={id} stage="draft" />}
        {effective === "sent" && <FinanceClaims id={id} stage="sent" />}
        {effective === "paid" && <FinanceClaims id={id} stage="paid" />}
        {effective === "templates" && <FinanceTemplates id={id} />}
        {effective === "money" && (viewer ? <FinanceMoney /> : <MoneyOverview />)}
        {effective === "mine" && <Mine id={id} />}
        {effective === "new" && <NewInvoice />}
        {effective === "edit" && id !== null && <EditInvoice id={id} />}
      </div>
    </div>
    </FinancePeriodContext>
  );
}

function useScrollSelected(active: string) {
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    nav.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [active]);
  return nav;
}

function PageNav({ page }: { page: Page }) {
  const pages: Page[] = ["purchases", "flow", "money"];
  return (
    <nav className={s.subnav} aria-label="Maliye sayfaları">
      <Segmented label="Maliye sayfası" value={page} onChange={(next) => navigate(fin(PAGE_HOME[next]))}
        options={pages.map((value) => ({ value, label: PAGE_TITLE[value] }))} />
    </nav>
  );
}

function MemberNav({ section }: { section: FinanceSection }) {
  const value = section === "money" ? "money" : "mine";
  return (
    <nav className={s.subnav} aria-label="Maliye sayfaları">
      <Segmented label="Maliye sayfası" value={value} onChange={(next) => navigate(fin(next))}
        options={[{ value: "mine", label: "Faturalarım" }, { value: "money", label: PAGE_TITLE.money }]} />
    </nav>
  );
}

function PurchasesNav({ section }: { section: FinanceSection }) {
  const opts: FinanceSection[] = ["materials", "wall", "vendors"];
  const labels: Partial<Record<FinanceSection, string>> = { materials: "Liste", wall: "Pano", vendors: "Tedarikçiler" };
  return (
    <nav className={s.subnav} aria-label="Satın alım görünümü">
      <Segmented label="Satın alım görünümü" value={section} onChange={(next) => navigate(fin(next))}
        options={opts.map((value) => ({ value, label: labels[value] ?? TITLES[value] }))} />
    </nav>
  );
}

/** Asama seridi: faturanin onaydan iadeye yolu (adim 5-7). Sayilar ozet + dosya satirlarindan. */
const STAGES: FinanceSection[] = ["invoices", "approved", "claims", "sent", "paid"];

function FlowNav({ section }: { section: FinanceSection }) {
  const summary = useFinanceSummary();
  const slots = useClaimSlots();
  const active = section === "edit" || section === "new" ? "invoices" : section;
  const nav = useScrollSelected(active);
  const count = (st: (c: { claim_id: string | null; status: ClaimStatus | null }) => boolean) =>
    (slots.data ?? []).filter(st).length;
  const counts: Partial<Record<FinanceSection, number>> = {
    invoices: summary.data?.pending_invoices ?? 0,
    approved: summary.data?.unclaimed ?? 0,
    claims: count((c) => c.claim_id === null || c.status === "draft"),
    sent: count((c) => c.status === "sent" || c.status === "office_approved"),
  };
  return (
    <nav ref={nav} className={s.subnav} aria-label="Fatura ve iade aşamaları">
      <Segmented label="Aşama" value={active} onChange={(next) => navigate(fin(next))}
        options={[...STAGES, "mine" as const, "templates" as const].map((value) => ({ value, label: TITLES[value],
          ...((counts[value] ?? 0) > 0 ? { count: counts[value] } : {}),
        }))} />
      {summary.data !== undefined && <PendingWork v={summary.data} />}
    </nav>
  );
}

/** Eski Genel'in "Bekleyen isler"i: asama seridinin altinda tek satirlik uyarilar. */
function PendingWork({ v }: { v: { pending_invoices: number; oldest_pending: string | null; unclaimed: number; last_check: { diff: number; checked_on: string } | null } }) {
  const items: { href: string; text: string }[] = [];
  if (v.pending_invoices > 0) items.push({ href: fin("invoices"), text: `${v.pending_invoices} fatura onay bekliyor${v.oldest_pending === null ? "" : ` · en eskisi ${formatDay(v.oldest_pending)}`}` });
  if (v.unclaimed > 0) items.push({ href: fin("approved"), text: `${v.unclaimed} SEB faturası dosyasız: ayın dosyası gönderilmişti, bir dosyaya taşı` });
  if (v.last_check !== null && v.last_check.diff !== 0) items.push({ href: `${fin("money")}#ledger`, text: `Kasa banka ile tutmuyor · fark ${money(v.last_check.diff)}` });
  if (items.length === 0) return null;
  return (
    <ul className={p.pendingWork} aria-label="Bekleyen işler">
      {items.map((x) => <li key={x.href}><Link href={x.href}>{x.text}</Link></li>)}
    </ul>
  );
}

// --- Faturalarim ve form ----------------------------------------------------------

function Mine({ id }: { id: string | null }) {
  const q = useInvoices({ mine: true });
  return (
    <div className={s.split}>
      <div className={s.panel}>
        <div className={s.ph}>
          <h2>Faturalarım</h2>
          <span className={s.grow} />
          <Link href={fin("new")} className={cx(ui.btn, ui["z-sm"])}>Fatura ekle</Link>
        </div>
        {q.data === undefined ? <Loading /> : q.data.length === 0 ? (
          <div className={s.empty}>Henüz fatura göndermedin.</div>
        ) : (
          <div className={s.list}>
            {q.data.map((r) => (
              <Link key={r.id} href={fin("mine", r.id)} className={cx(s.row, s.rInv)} aria-current={r.id === id ? "page" : undefined}>
                <span className={s.t}>
                  <b>{r.first_item ?? "Fatura"}{r.item_count > 1 ? ` +${r.item_count - 1}` : ""}</b>
                  <span>{formatDay(r.purchased_on)}{r.event_titles.length > 0 ? ` · ${r.event_titles.join(", ")}` : ""}</span>
                </span>
                <StatusTag {...INVOICE_STATUS[r.status]} />
                <span className={s.num}>{money(r.total, r.currency)}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
      {id !== null ? <InvoiceDetail id={id} /> : (
        <div className={s.panel}><div className={s.empty}>Ayrıntı için bir fatura seç.</div></div>
      )}
    </div>
  );
}

function NewInvoice() {
  const toast = useToast();
  const [done, setDone] = useState(false);
  if (done) return null;
  return (
    <div className={s.panel}>
      <div className={s.ph}><h2>Fatura ekle</h2><span className={s.sub}>herkes gönderebilir · yönetici onaylar</span></div>
      <div className={s.pb}>
        <InvoiceForm
          initialMaterialId={new URLSearchParams(location.search).get("material")}
          accountsHref={profileHref("accounts", fin("new"))}
          eventHref={(eventId) => `/events/${eventId}?focus=supplies&return=${encodeURIComponent(fin("new"))}`}
          onDone={(inv) => {
            setDone(true);
            toast({ text: "Fatura onaya gönderildi", error: false });
            navigate(fin("mine", inv.id));
          }}
        />
      </div>
    </div>
  );
}

function EditInvoice({ id }: { id: string }) {
  return <InvoiceDetail id={id} editing />;
}
