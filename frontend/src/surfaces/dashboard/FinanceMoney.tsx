// Maliye > Kasa ve Butce: eski Genel'in kutucuklari + uyelere odeme + yaklasan odemeler,
// ardindan defter, tekrarlayan giderler, donem butcesi ve analiz tek sayfada.
// Maliye disi `MoneyOverview` gorur: yalniz toplamlar (/api/finance/overview).

import { errorText } from "../../api/client";
import { useFinanceOverview, useFinanceSummary, useLedgerWrite } from "../../api/hooks";
import type { FinanceSummary } from "../../api/types";
import { useLookup } from "../../lib/lookup";
import { money } from "../../lib/money";
import { PaginatedList } from "../../ui/PaginatedList";
import { Button, cx, Loading, useToast } from "../../ui/ui";
import { formatDay, StatusTag } from "./Finance";
import { FinanceAnalysis } from "./FinanceAnalysis";
import { FinanceBudget } from "./FinanceBudget";
import { FinanceLedger } from "./FinanceLedger";
import { FinanceRecurring } from "./FinanceRecurring";
import s from "./fin.module.css";

export function FinanceMoney() {
  const q = useFinanceSummary();
  if (q.error !== null) return <p role="alert">{errorText(q.error)}</p>;
  if (q.data === undefined) return <Loading />;
  const v = q.data;
  return (
    <>
      <Tiles v={v} />
      <div className={s.cols}>
        <Payouts v={v} />
        <Upcoming v={v} />
      </div>
      <div id="ledger"><FinanceLedger /></div>
      <div id="recurring"><FinanceRecurring /></div>
      <div id="budget"><FinanceBudget /></div>
      <div id="analysis"><FinanceAnalysis /></div>
    </>
  );
}

function Tiles({ v }: { v: FinanceSummary }) {
  const debt = v.member_debts.reduce((a, x) => a + x.outstanding, 0);
  return (
    <div className={s.panel}>
      <div className={s.pos}>
        <a href="#ledger" className={cx(s.tile, s.tileLink)}>
          <span className={s.lbl}><span className={cx(s.dot, s.dotOk)} />Kulüp kasası</span>
          <span className={s.val}>{money(v.cash_balance)}</span>
          <span className={s.meta}>
            {v.last_check === null ? "Mutabakat yapılmadı"
              : `Son mutabakat ${formatDay(v.last_check.checked_on)} · ${v.last_check.diff === 0 ? "banka ile aynı" : `fark ${money(v.last_check.diff)}`}`}
          </span>
        </a>
        <div className={s.tile}>
          <span className={s.lbl}><span className={cx(s.dot, s.dotWarn)} />SEB'den alacak</span>
          <span className={s.val}>{money(v.seb_receivable)}</span>
          <span className={s.meta}>{v.claims_waiting} dosyada iade bekliyor</span>
        </div>
        <a href="#payouts" className={cx(s.tile, s.tileLink)}>
          <span className={s.lbl}><span className={cx(s.dot, s.dotErr)} />Üyelere borç</span>
          <span className={cx(s.val, debt > 0 && s.neg)}>{debt > 0 ? `−${money(debt)}` : money(0)}</span>
          <span className={s.meta}>{v.member_debts.length} kişi</span>
        </a>
        <div className={s.tile}>
          <span className={s.lbl}>Net durum</span>
          <span className={s.val}>{money(v.cash_balance + v.seb_receivable - debt)}</span>
          <span className={s.meta}>Kasa + SEB alacağı − üyelere borç</span>
        </div>
      </div>
    </div>
  );
}

/** Surecin son adimi (8): iade gelince odenebilir olan uyeye transfer, "Öde" kasaya yazar. */
function Payouts({ v }: { v: FinanceSummary }) {
  const L = useLookup();
  const pay = useLedgerWrite();
  const toast = useToast();
  const canPay = L.can("manage_ledger");
  return (
    <div id="payouts" className={s.panel}>
      <div className={s.ph}><h2>Üyelere ödenecek</h2><span className={s.sub}>onaylı, üyenin ödediği faturalar − yapılan ödemeler</span></div>
      <PaginatedList label="Üyelere ödenecek" className={s.list}
        empty={<div className={s.empty}>Kimseye borç yok.</div>}>
        {v.member_debts.map((x) => (
          <div key={x.user_id} className={cx(s.row, s.rPerson)}>
            <span className={s.t}>
              <b>{L.user(x.user_id)?.name ?? "?"}</b>
              <span>{x.payable > 0 ? `${money(x.payable)} ödenebilir` : "SEB iadesi bekleniyor"}</span>
            </span>
            <span className={s.num}>{money(x.outstanding)}</span>
            {canPay && x.payable > 0 ? (
              <Button size="sm" disabled={pay.isPending} onClick={() => {
                if (!window.confirm(`${L.user(x.user_id)?.name ?? "Üye"} için ${money(x.payable)} kasadan ödenmiş olarak yazılacak.`)) return;
                pay.mutate({ op: "payout", user_id: x.user_id, amount: Math.round(x.payable * 100) / 100 }, {
                  onSuccess: () => toast({ text: "Ödeme kasaya yazıldı", error: false }),
                  onError: (e) => toast({ text: errorText(e), error: true }),
                });
              }}>Öde</Button>
            ) : <span />}
          </div>
        ))}
      </PaginatedList>
    </div>
  );
}

function Upcoming({ v }: { v: FinanceSummary }) {
  return (
    <div className={s.panel}>
      <div className={s.ph}><h2>Yaklaşan ödemeler</h2><span className={s.sub}>önümüzdeki 30 gün</span></div>
      <PaginatedList label="Yaklaşan ödemeler" className={s.list}
        empty={<div className={s.empty}>Önümüzdeki 30 günde ödeme görünmüyor.</div>}>
        {v.upcoming.map((u) => (
          <div key={`${u.kind}-${u.id}`} className={cx(s.row, s.rDue)}>
            <span className={s.date}>{formatDay(u.due)}</span>
            <span className={s.t}>
              <b>{u.label}</b>
              <span>{u.kind === "material" ? `Onaylı, henüz alınmadı${u.event !== null && u.event !== undefined ? ` · ${u.event}` : ""}` : "Tekrarlayan gider"}</span>
            </span>
            <StatusTag label={u.kind === "material" ? "Alınmadı" : "Tekrarlayan"} tone={u.kind === "material" ? s.tWarn ?? "" : ""} />
            <span className={s.num}>{u.amount === null ? "—" : money(u.amount, u.currency ?? "TRY")}</span>
          </div>
        ))}
      </PaginatedList>
    </div>
  );
}

/** Maliye disi: kasa bakiyesi, SEB alacagi, donemin kategori toplamlari. Satir, kisi yok. */
export function MoneyOverview() {
  const L = useLookup();
  const q = useFinanceOverview(true);
  if (q.error !== null) return <p role="alert">{errorText(q.error)}</p>;
  if (q.data === undefined) return <Loading />;
  const v = q.data;
  const name = (id: string | null) => id === null ? "Kategorisiz" : L.meta.nodes.find((n) => n.id === id)?.name ?? "?";
  const total = (k: "planned" | "spent" | "committed") => v.categories.reduce((a, c) => a + c[k], 0);
  return (
    <>
      <div className={s.panel}>
        <div className={s.pos}>
          <div className={s.tile}>
            <span className={s.lbl}><span className={cx(s.dot, s.dotOk)} />Kulüp kasası</span>
            <span className={s.val}>{money(v.cash_balance)}</span>
          </div>
          <div className={s.tile}>
            <span className={s.lbl}><span className={cx(s.dot, s.dotWarn)} />SEB'den alacak</span>
            <span className={s.val}>{money(v.seb_receivable)}</span>
          </div>
        </div>
      </div>
      <div className={s.panel}>
        <div className={s.ph}><h2>Dönem bütçesi</h2><span className={s.sub}>{v.period?.name ?? "dönem tanımlı değil"}</span></div>
        {v.categories.length === 0 ? <div className={s.empty}>Bu dönem için bütçe yok.</div> : (
          <>
            <div className={s.budTotals}>
              <span><b>{money(total("planned"))}</b> plan</span>
              <span><b>{money(total("spent"))}</b> harcanan</span>
              <span><b>{money(total("committed"))}</b> taahhüt</span>
            </div>
            <div className={s.list}>
              {v.categories.map((c) => (
                <div key={c.category_id ?? "none"} className={cx(s.row, s.rPerson)}>
                  <span className={s.t}><b>{name(c.category_id)}</b><span>{money(c.spent)} harcandı · {money(c.committed)} taahhüt</span></span>
                  <span className={s.num}>{money(c.planned)}</span>
                  <span />
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}
