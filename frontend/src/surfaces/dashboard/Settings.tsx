// Ayarlar: tam sayfa, solda bolum listesi (URL'de: /settings/profile).
// Profil = kisinin kendi formu; Kenar cubugu = cihaza ozel gorunum (modules.ts).

import { useEffect } from "react";
import { useWall, WALLS } from "../../features/chat/wall";
import { BankAccounts } from "../../features/profile/BankAccounts";
import { NotifyForm } from "../../features/profile/NotifySection";
import { PrivacySection } from "../../features/profile/ProfilePage";
import { ProfileForm } from "../../features/profile/ProfileForm";
import { onLinkClick } from "../../lib/router";
import { setTheme, useTheme, type Theme } from "../../lib/theme";
import { useAdvanced, useUiModePref, type UiMode } from "../../lib/uiMode";
import { Button, Segmented } from "../../ui/ui";
import { useLookup } from "../../lib/lookup";
import { Icon, type IconName } from "../../ui/icons";
import { cx, Link, ui } from "../../ui/ui";
import s from "./dashboard.module.css";
import { available, useNavPrefs } from "./modules";
import { href, type SettingsSection } from "./routes";

const SECTIONS: { key: SettingsSection; label: string; icon: IconName; hint: string }[] = [
  { key: "profile", label: "Profil", icon: "user", hint: "Ad, fotoğraf, telefon ve doğum günün." },
  {
    key: "accounts", label: "Hesap numaralarım", icon: "wallet",
    hint: "Geri ödemelerin yatacağı IBAN'lar. Yalnız sen, yöneticiler ve maliye yetkilisi görür.",
  },
  {
    key: "notifications", label: "Bildirimler", icon: "bell",
    hint: "Varsayılan seçimin. Bir sohbette farklı istersen, o sohbetin zil simgesinden ayrıca seç.",
  },
  {
    key: "appearance", label: "Görünüm", icon: "sun",
    hint: "Tema ve yerleşim tercihleri. Bu cihazda saklanır; sunucuya gitmez.",
  },
  {
    key: "privacy", label: "Gizlilik ve veri", icon: "lock",
    hint: "Hangi verinin saklandığı, kimin gördüğü ve verilerini indirme.",
  },
  {
    key: "sidebar", label: "Kenar çubuğu", icon: "sliders",
    hint: "Neyin görüneceğini seç. Gizlenen modüller Panolar'daki listeden ve ⌘K'dan yine açılır. Tercihler bu cihazda saklanır.",
  },
];

export function Settings({ section, ret }: { section: SettingsSection; ret: string | null }) {
  useEffect(() => {
    document.title = "Ayarlar — EkipTakip";
  }, []);
  // Basit kipte kenar cubugu sabit (modules.ts); ayari da gizli.
  const adv = useAdvanced();
  const sections = SECTIONS.filter((x) => adv || x.key !== "sidebar");
  const cur = sections.find((x) => x.key === section) ?? sections[0]!;
  return (
    <div className={s.page}>
      <div className={s.pageHead}>
        <h1>Ayarlar</h1>
      </div>
      <div className={s.setLayout}>
        <nav className={s.setNav} aria-label="Ayar bölümleri">
          {sections.map((x) => (
            <Link key={x.key} href={href({ name: "settings", section: x.key })}
              className={cx(s.nav, x.key === cur.key && s.navOn)} aria-current={x.key === cur.key ? "page" : undefined}>
              <Icon name={x.icon} size={16} />
              <span>{x.label}</span>
            </Link>
          ))}
        </nav>
        <section className={s.surface} aria-labelledby="set-h">
          <div className={s.surfaceHead}>
            <span id="set-h">{cur.label}</span>
          </div>
          <div className={s.setBody}>
            <p className={s.setHint}>{cur.hint}</p>
            {ret !== null && cur.key === "accounts" && (
              <p className={s.returnStrip} role="status">
                Fatura yüklemek için önce bir hesap numarası eklemelisin.{" "}
                <a href={ret} onClick={(e) => onLinkClick(e, ret)}>Faturaya dön</a>
              </p>
            )}
            {cur.key === "profile" ? <ProfileForm />
              : cur.key === "accounts" ? <BankAccounts />
              : cur.key === "notifications" ? <NotifyForm />
              : cur.key === "privacy" ? <PrivacySection />
              : cur.key === "appearance" ? <AppearanceSection />
              : <SidebarSection />}
          </div>
        </section>
      </div>
    </div>
  );
}

const THEME_OPTS: { value: Theme; label: string }[] = [
  { value: "light", label: "Açık" },
  { value: "dark", label: "Koyu" },
  { value: "system", label: "Sistem" },
];

// Yerlesim anahtarlari: sutun genislikleri, siralamalar, yan panel, kart/widget daraltmalari.
// Kenar cubugu secimleri (nav.*) ve tema sifirlanmaz.
const LAYOUT_KEYS = /^ekiptakip\.ui\.(table\.|sort\.|side\.(width|open)|events\.(width|open)|widgets\.|cards\.|record\.props|event\.members|nodes\.open)/;

const MODE_OPTS: { value: UiMode; label: string }[] = [
  { value: "simple", label: "Basit" },
  { value: "advanced", label: "Gelişmiş" },
];

function AppearanceSection() {
  const theme = useTheme();
  const [mode, setMode] = useUiModePref();
  const wall = useWall();
  const reset = () => {
    for (const k of Object.keys(localStorage)) if (LAYOUT_KEYS.test(k)) localStorage.removeItem(k);
    window.location.reload();
  };
  return (
    <div className={ui.formStack}>
      <div className={ui.field}>
        <span>Tema</span>
        <div style={{ display: "flex" }}><Segmented<Theme> label="Tema" options={THEME_OPTS} value={theme} onChange={setTheme} /></div>
      </div>
      <div className={ui.field}>
        <span>Arayüz</span>
        <span className={ui.fieldHint}>
          Basit: günlük iş için gereken alanlar. Gelişmiş: takım, pillar, tür ve erişim gibi ayrıntılar, ek filtreler ve kenar çubuğu ayarları.
        </span>
        <div style={{ display: "flex" }}><Segmented<UiMode> label="Arayüz" options={MODE_OPTS} value={mode} onChange={setMode} /></div>
      </div>
      <div className={ui.field}>
        <span>Sohbet arka planı</span>
        <span className={ui.fieldHint}>Bütün sohbetlerde ve Sohbetlerim'de görünür; bu cihazda saklanır.</span>
        <div className={s.wallRow}>
          {WALLS.map((w) => (
            <button key={w.key} type="button" className={s.wallBtn} aria-pressed={wall.key === w.key}
              onClick={() => wall.setKey(w.key)}>
              <span className={s.wallSwatch} style={{ backgroundColor: w.color }} data-doodle={w.key === "doodle"} aria-hidden="true" />
              {w.label}
            </button>
          ))}
        </div>
      </div>
      {mode === "advanced" && <div className={ui.field}>
        <span>Yerleşim</span>
        <span className={ui.fieldHint}>
          Sütun genişlikleri, tablo sıralamaları, yan panel boyutu ve daraltılmış kartlar varsayılana döner.
        </span>
        <div><Button onClick={reset}>Yerleşimi sıfırla</Button></div>
      </div>}
    </div>
  );
}

function SidebarSection() {
  const L = useLookup();
  const prefs = useNavPrefs();
  return (
    <ul className={s.setList}>
      {available(L).map((m) => (
        <li key={m.route.name} className={s.setRow}>
          <label className={s.setCheck}>
            <input type="checkbox" checked={prefs.isShown(m)} disabled={m.route.name === "home"}
              onChange={(e) => prefs.setShown(m, e.target.checked)} />
            <Icon name={m.icon} size={15} />
            <span>{m.label}</span>
          </label>
          {m.widget !== undefined && (
            <label className={s.setCheck}>
              <input type="checkbox" checked={prefs.hasWidget(m.widget.key)}
                onChange={(e) => prefs.setWidget(m.widget!.key, e.target.checked)} />
              <span>{m.widget.label}</span>
              <span className={s.navMeta}>widget</span>
            </label>
          )}
        </li>
      ))}
    </ul>
  );
}
