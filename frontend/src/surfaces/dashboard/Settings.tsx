// Ayarlar: tam sayfa, solda bolum listesi (URL'de: /settings/profile).
// Profil = kisinin kendi formu; Kenar cubugu = cihaza ozel gorunum (modules.ts).

import { useEffect } from "react";
import { ProfileForm } from "../../features/profile/ProfileDialog";
import { useLookup } from "../../lib/lookup";
import { Icon, type IconName } from "../../ui/icons";
import { cx, Link } from "../../ui/ui";
import s from "./dashboard.module.css";
import { available, useNavPrefs } from "./modules";
import { href, type SettingsSection } from "./routes";

const SECTIONS: { key: SettingsSection; label: string; icon: IconName; hint: string }[] = [
  { key: "profile", label: "Profil", icon: "user", hint: "Ad, fotoğraf, telefon ve doğum günün." },
  {
    key: "sidebar", label: "Kenar çubuğu", icon: "sliders",
    hint: "Neyin görüneceğini seç. Gizlenen modüller Panolar'daki listeden ve ⌘K'dan yine açılır. Tercihler bu cihazda saklanır.",
  },
];

export function Settings({ section }: { section: SettingsSection }) {
  useEffect(() => {
    document.title = "Ayarlar — EkipTakip";
  }, []);
  const cur = SECTIONS.find((x) => x.key === section) ?? SECTIONS[0]!;
  return (
    <div className={s.page}>
      <div className={s.pageHead}>
        <h1>Ayarlar</h1>
      </div>
      <div className={s.setLayout}>
        <nav className={s.setNav} aria-label="Ayar bölümleri">
          {SECTIONS.map((x) => (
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
            {cur.key === "profile" ? <ProfileForm /> : <SidebarSection />}
          </div>
        </section>
      </div>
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
