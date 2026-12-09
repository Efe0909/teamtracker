// Metin alanlarinin altindaki tek not: kalite kontrolu kapaliysa bunu, aciksa
// kisisel veri uyarisini soyler (spec/76). Alti yerde ayni cumle tekrarlanmasin diye.

import { privacyUrl } from "../../api/session";
import { useLookup } from "../../lib/lookup";
import { ui } from "../../ui/ui";

/** Alt sinir sayaci: yalniz yazmaya baslanmis ve sinirin altindayken gorunur; bos alanda
 *  ya da sinir asilinca (veya kalite atlama yetkisinde) sessiz. */
export function CharCount({ text, min }: { text: string; min: number }) {
  const bypass = useLookup().can("bypass_text_quality");
  const n = Array.from(text.trim()).length;
  if (bypass || n === 0 || n >= min) return null;
  return <small className={ui.fieldHint}>{n}/{min} karakter</small>;
}

export function QualityNote() {
  const off = useLookup().meta.external_off;
  // Kapaliysa soylenecek bir sey yok: ic durum, kullaniciya ait degil (spec/18).
  if (off?.includes("decision")) return null;
  return (
    <p className={ui.fieldHint}>
      Lütfen telefon, e-posta, adres ya da kişi adı yazmamaya çalış. Metin kalite kontrolü için bir yapay zekâ
      modeline gider; kişisel veriler ona ulaşmadan maskelenir.{" "}
      <a href={privacyUrl()} target="_blank" rel="noreferrer">Ayrıntı</a>
    </p>
  );
}
