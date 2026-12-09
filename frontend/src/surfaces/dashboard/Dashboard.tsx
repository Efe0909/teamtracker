// dashboard. yuzu: kenar cubugu + icerik. Kenar cubugu tam etiketli (ikon +
// ad), takimlar kisayol olarak listelenir, en altta kisi menusu (tema, cikis).
// Dar ekranda cubuk cekmeceye doner. ⌘K her yerden komut paletini acar.
// Mobil yuze BAGLANTI YOK — bilincli ayrim (KNOW-153).

import { useEffect, useRef, useState } from "react";
import { useEvents, useNotifications } from "../../api/hooks";
import { useProfileGate } from "../../features/profile/ProfilePage";
import { RecordMarkdownProvider } from "../../features/record/MarkdownRecords";
import { useLookup } from "../../lib/lookup";
import { mergeOrder, moveTo } from "../../lib/order";
import { navigate, useLocation } from "../../lib/router";
import { useStored } from "../../lib/stored";
import { UiModeProvider } from "../../lib/uiMode";
import { Icon } from "../../ui/icons";
import { Avatar, cx, IconButton, Kbd, Link, Menu, MenuItem, MenuSep } from "../../ui/ui";
import { ErrorScreen } from "../errors/ErrorScreen";
import { signOut } from "../Session";
import { Admin } from "./Admin";
import { AdminLlmProfile } from "./AdminLlmProfile";
import { AdminLlmTask } from "./AdminLlmTask";
import s from "./dashboard.module.css";
import { DataTree } from "./DataTree";
import { EventPage } from "./EventPage";
import { Events, EventMonth } from "./Events";
import { Finance } from "./Finance";
import { Home } from "./Home";
import { available, MODULES, useNavPrefs, type AppModule } from "./modules";
import { Chats } from "./Chats";
import { Notifications } from "./Notifications";
import { People } from "./People";
import { Palette } from "./Palette";
import { PillarPage, Pillars } from "./Pillars";
import { RecordPage } from "./RecordPage";
import { href, parse, type Route } from "./routes";
import { Settings } from "./Settings";
import { Tasks } from "./Tasks";
import { TeamPage, Teams } from "./Teams";

const recordHref = (id: string) => href({ name: "record", id });
const recordSearchHref = (title: string) => href({ name: "tasks", query: { search: title } });

export default function Dashboard() {
  const route = parse(useLocation());
  const [drawer, setDrawer] = useState(false);
  const [palette, setPalette] = useState(false);
  // Masaustunde kenar cubugu daraltilir; tercih cihazda hatirlanir.
  const [storedFolded, setStoredFolded] = useStored("side.folded", false);
  // Sohbetlerim genis calisma alani ister: orada kenar cubugu hep daralarak acilir
  // (kalici tercih degismez), dugmeyle gecici acilir; cikinca tercih aynen geri gelir.
  const inChats = route.name === "chats";
  const [peek, setPeek] = useState(false);
  useEffect(() => setPeek(false), [inChats]);
  const folded = inChats ? !peek : storedFolded;
  const setFolded = (v: boolean) => (inChats ? setPeek(!v) : setStoredFolded(v));

  // Gezinince cekmece kapanir.
  useEffect(() => setDrawer(false), [route.name, "id" in route ? route.id : ""]);
  // Telefonsuz profil (spec/82 P6): her adres Ayarlar > Profil'e doner.
  useProfileGate(route.name === "settings" && route.section === "profile", goProfileSettings);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <UiModeProvider>
    <RecordMarkdownProvider recordHref={recordHref} searchHref={recordSearchHref}>
    <div className={s.shell} data-drawer={drawer} data-folded={folded}>
      <a className={s.skip} href="#main">İçeriğe geç</a>
      <Sidebar route={route} onSearch={() => setPalette(true)} />
      {/* Sabit yer: sol ust kose, acik ya da kapali hep ayni nokta (Claude masaustu gibi). */}
      <span className={s.foldOpen}>
        <IconButton icon="panelLeft" label={folded ? "Kenar çubuğunu aç" : "Kenar çubuğunu kapat"} aria-pressed={!folded}
          onClick={() => setFolded(!folded)} />
      </span>
      <button type="button" className={s.scrim} aria-label="Menüyü kapat" tabIndex={-1} onClick={() => setDrawer(false)} />
      <div className={s.column}>
        <header className={s.mobileBar}>
          <IconButton icon="panelLeft" label="Menü" onClick={() => setDrawer(true)} />
          <Brand />
          <IconButton icon="search" label="Ara" onClick={() => setPalette(true)} />
        </header>
        <main className={s.main} id="main">
          <Page route={route} />
        </main>
      </div>
      <Palette open={palette} onOpenChange={setPalette} />
    </div>
    </RecordMarkdownProvider>
    </UiModeProvider>
  );
}

const goProfileSettings = () => navigate(href({ name: "settings", section: "profile" }), { replace: true });

function Page({ route }: { route: Route }) {
  switch (route.name) {
    case "home":
      return <Home />;
    case "finance":
      return <Finance section={route.section} id={route.id} />;
    case "tasks":
      return <Tasks query={route.query} />;
    case "record":
      return <RecordPage id={route.id} />;
    case "events":
      return <Events query={route.query} />;
    case "event":
      return <EventPage id={route.id} />;
    case "teams":
      return <Teams />;
    case "team":
      return <TeamPage id={route.id} />;
    case "pillars":
      return <Pillars />;
    case "pillar":
      return <PillarPage id={route.id} />;
    case "tree":
      return <DataTree />;
    case "people":
      return <People />;
    case "notifications":
      return <Notifications />;
    case "chats":
      return <Chats active={route.id} />;
    case "admin":
      return <Admin />;
    case "settings":
      return <Settings section={route.section} ret={route.ret ?? null} />;
    case "llmProfile":
      return <AdminLlmProfile id={route.id} />;
    case "llmTask":
      return <AdminLlmTask feature={route.feature} />;
    case "notFound":
      return <ErrorScreen code="not_found" />;
    default: {
      const never: never = route;
      return never;
    }
  }
}

function Brand() {
  return (
    <span className={s.brand}>
      <svg viewBox="0 0 32 32" width="22" height="22" aria-hidden="true">
        <rect width="32" height="32" rx="8" className={s.logoBg} />
        <path d="M9 11h9M9 16h14M9 21h6" className={s.logoLine} />
      </svg>
      <span>EkipTakip</span>
    </span>
  );
}

function Sidebar({ route, onSearch }: { route: Route; onSearch: () => void }) {
  const L = useLookup();
  const unread = useNotifications().data?.unread ?? 0;
  const prefs = useNavPrefs();
  const mine = new Set(L.meta.me.team_ids);
  const teams = [...L.plainTeams].sort((a, b) => Number(mine.has(b.id)) - Number(mine.has(a.id)) || a.name.localeCompare(b.name, "tr"));
  const [teamsOpen, setTeamsOpen] = useStored("nav.teams.open", true);
  const current = route.name === "team" || route.name === "pillar" ? route.id : null;

  // Modul dugmeleri surukleyerek (ya da Alt+Yukari/Asagi) siralanir; sira cihazda hatirlanir.
  const [savedOrder, setSavedOrder] = useStored<string[]>("nav.order", []);
  const mods = available(L);
  const order = mergeOrder(savedOrder, MODULES.map((m) => m.route.name));
  const navByKey = new Map<string, AppModule>(mods.map((m) => [m.route.name, m]));
  // Yalniz gorunenler: Alt+Yukari/Asagi gorunmeyen komsuyla yer degistirmesin.
  const shown = order.flatMap((k) => navByKey.get(k) ?? []).filter((m) => prefs.isShown(m));
  const shownKeys = shown.map((m) => m.route.name);
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [overKey, setOverKey] = useState<string | null>(null);
  const refocus = useRef<string | null>(null);
  // DOM tasininca odak dusebilir: klavye ile tasinan oge odagi geri alir.
  useEffect(() => {
    if (refocus.current === null) return;
    document.getElementById(`nav-${refocus.current}`)?.focus();
    refocus.current = null;
  });
  const drop = (from: string, to: string) => {
    setSavedOrder(moveTo(order, from, to));
    setDragKey(null);
    setOverKey(null);
  };

  const item = (n: AppModule) => {
    const on = n.match.includes(route.name);
    const key = n.route.name;
    return (
      <Link
        key={n.label}
        href={href(n.route)}
        className={cx(
          s.nav,
          on && s.navOn,
          dragKey === key && s.navDrag,
          dragKey !== null && dragKey !== key && overKey === key && s.navOver,
        )}
        aria-current={on ? "page" : undefined}
        title={`${n.label} · sürükle ya da Alt+↑/↓ ile sırala`}
        extra={{
          draggable: true,
          id: `nav-${key}`,
          onDragStart: (e) => {
            e.dataTransfer.effectAllowed = "move";
            setDragKey(key);
          },
          onDragEnd: () => {
            setDragKey(null);
            setOverKey(null);
          },
          onDragOver: (e) => {
            if (dragKey === null) return;
            e.preventDefault();
            setOverKey(key);
          },
          onDrop: (e) => {
            e.preventDefault();
            if (dragKey !== null) drop(dragKey, key);
          },
          onKeyDown: (e) => {
            if (!e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
            e.preventDefault();
            const to = shownKeys[shownKeys.indexOf(key) + (e.key === "ArrowUp" ? -1 : 1)];
            if (to === undefined) return;
            refocus.current = key;
            setSavedOrder(moveTo(order, key, to));
          },
        }}
      >
        <Icon name={n.icon} size={16} />
        <span>{n.label}</span>
        {key === "notifications" && unread > 0 && (
          <span className={s.navBadge} aria-label={`${unread} okunmamış`}>{unread > 99 ? "99+" : unread}</span>
        )}
      </Link>
    );
  };

  return (
    <nav className={s.side} aria-label="Ana gezinme">
      <div className={s.sideTop}>
        <Brand />
        <span className={s.ver}>v{L.meta.version ?? __APP_VERSION__}</span>
      </div>

      <button type="button" className={s.searchBtn} onClick={onSearch}>
        <Icon name="search" size={15} />
        <span>Ara ya da git…</span>
        <span className={s.keys}>
          <Kbd>⌘</Kbd>
          <Kbd>K</Kbd>
        </span>
      </button>

      <div className={s.navGroup}>
        <span className={s.navHead}>Çalışma alanı</span>
        {shown.map(item)}
      </div>

      {prefs.hasWidget("events") && (
        <div className={s.navGroup}>
          <span className={s.navHead}>Etkinlik takvimi</span>
          <EventsWidget />
        </div>
      )}

      {prefs.hasWidget("pillars") && L.pillars.length > 0 && (
        <div className={s.navGroup}>
          <span className={s.navHead}>Pillar'lar</span>
          {L.pillars.map((p) => (
            <Link
              key={p.id}
              href={href({ name: "pillar", id: p.id })}
              className={cx(s.nav, current === p.id && s.navOn)}
              aria-current={current === p.id ? "page" : undefined}
            >
              <span className={s.pillarDot} style={p.color !== null ? { background: p.color } : undefined} aria-hidden="true" />
              <span>{p.name}</span>
              {mine.has(p.team_id) && <span className={s.navMeta}>üye</span>}
            </Link>
          ))}
        </div>
      )}

      {prefs.hasWidget("teams") && teams.length > 0 && (
        <div className={s.navGroup}>
          <button type="button" className={s.navHeadBtn} aria-expanded={teamsOpen} onClick={() => setTeamsOpen(!teamsOpen)}>
            <span>Takımlar</span>
            <Icon name="chevron" size={12} />
          </button>
          {teamsOpen && teams.map((t) => (
            <Link
              key={t.id}
              href={href({ name: "team", id: t.id })}
              className={cx(s.nav, current === t.id && s.navOn)}
              aria-current={current === t.id ? "page" : undefined}
            >
              <span className={s.teamDot} style={t.color !== null ? { background: t.color } : undefined} aria-hidden="true" />
              <span>{t.name}</span>
              {mine.has(t.id) && <span className={s.navMeta}>üye</span>}
            </Link>
          ))}
        </div>
      )}

      <div className={s.grow} />

      <Menu
        side="top"
        trigger={
          <button type="button" className={s.me}>
            <Avatar user={L.me} size={26} />
            <span className={s.meText}>
              <b>{L.me.name}</b>
              <span>{L.meta.me.is_admin ? "Yönetici" : "Üye"}</span>
            </span>
            <Icon name="updown" size={14} />
          </button>
        }
      >
        <MenuItem icon="sliders" onSelect={() => navigate(href({ name: "settings", section: "profile" }))}>
          Ayarlar
        </MenuItem>
        <MenuSep />
        <MenuItem icon="logout" onSelect={() => void signOut()}>
          Çıkış yap
        </MenuItem>
      </Menu>
    </nav>
  );
}

/** Kenar cubugu widget'i: yalniz acikken veri ceker. */
function EventsWidget() {
  const events = useEvents().data ?? [];
  return <EventMonth events={events} />;
}
