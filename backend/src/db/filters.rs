//! Gorev tablosu filtreleri.
//!
//! Kurallar (spec/10-kararlar.md "Sorgular"):
//!   - suzme/siralama SQL'de; Rust'a donen satir EKRANDA GORUNEN satirdir
//!   - siralama SABIT sozlukten okunur, kullanici girdisiyle birlestirilmez
//!   - alt agac tin/tout ile bellekteki agactan — recursive CTE yok
//!   - metin aramasi tsvector/GIN, LIKE '%..%' yok
//!
//! GECERSIZ DEGER FILTREYI DUSURUR, ISTEGI DEGIL. `?team=xx` ya da
//! `?sort='; drop table records;--` sessizce yok sayilir ve tablo suzmesiz
//! doner — 400 vermek kullaniciya bir sey kazandirmiyor, sorguya sizmak ise
//! kaybettiriyor.

use std::collections::HashMap;

use chrono::NaiveDate;
use sqlx::{Postgres, QueryBuilder};
use uuid::Uuid;

use crate::{db::tree::TreeIndex, models::user::User};

/// Anahtar disaridan gelir ama SQL SABIT buradan okunur — birlestirme yok.
const ORDERINGS: &[(&str, &str)] = &[
    ("activity", "r.updated_at desc"),
    ("date", "r.due_date is null, r.due_date"),
    ("priority", "case r.priority when 'critical' then 0 when 'high' then 1 \
                  when 'medium' then 2 else 3 end"),
    ("newest", "r.created_at desc"),
];
const DEFAULT_ORDER: &str = "activity";

/// Mobil "Yapilacaklar": benimle ilgili her kayit — sahibi, acani, katilimcisi
/// ya da acik bir eyleminin sahibi oldugum. Masaustu hazir gorunumleri cip
/// doldurur (frontend `taskPresets`), sunucuda GIZLI sorgu YOK.
const QUICK_MINE: &str = "mine";

const KINDS: &[&str] = &["issue", "task"];
const STATUSES: &[&str] = &["open", "in_progress", "pending", "closed"];
const PRIORITIES: &[&str] = &["critical", "high", "medium", "low"];

#[derive(Debug, Clone, PartialEq)]
pub enum Person { Me, None_, Id(Uuid) }

#[derive(Debug, Clone, PartialEq)]
pub enum Pillar { None_, Id(Uuid) }

/// Cok degerli alanlar virgulle gelir (`status=open,pending`) ve VEYA'lanir;
/// alanlar birbiriyle VE'lenir. Bos liste = o alanda suzme yok.
#[derive(Debug, Default)]
pub struct Filters {
    pub kind: Vec<String>,
    pub status: Vec<String>,
    pub priority: Vec<String>,
    pub team: Vec<Uuid>,
    pub person: Vec<Person>,
    pub node: Vec<Uuid>,
    pub pillar: Vec<Pillar>,
    /// Son tarih araligi (dahil): kaydin son tarihi YA DA acik bir eyleminin son tarihi.
    pub due_from: Option<NaiveDate>,
    pub due_to: Option<NaiveDate>,
    pub search: Option<String>,
    /// `true` = kapali/iptal, `false` = acik olanlar (mobil sekmeler).
    pub done: Option<bool>,
    pub quick: String,
    pub sort: String,
}

/// `a,b,c` -> gecerli olanlar; gecersiz parca yalniz kendisi duser.
fn list_of<T>(p: &HashMap<String, String>, key: &str, f: impl Fn(&str) -> Option<T>) -> Vec<T> {
    p.get(key).map(|s| s.split(',').map(str::trim).filter(|v| !v.is_empty()).filter_map(&f).collect())
        .unwrap_or_default()
}

fn pick_list(p: &HashMap<String, String>, key: &str, allowed: &[&str]) -> Vec<String> {
    list_of(p, key, |v| allowed.contains(&v).then(|| v.to_string()))
}

fn date_of(p: &HashMap<String, String>, key: &str) -> Option<NaiveDate> {
    p.get(key).and_then(|s| NaiveDate::parse_from_str(s.trim(), "%Y-%m-%d").ok())
}

impl Filters {
    /// Ham sorgu parametrelerinden. Her alan KENDI BASINA dogrulanir; biri
    /// gecersizse yalniz o duser.
    pub fn parse(p: &HashMap<String, String>) -> Self {
        Filters {
            kind: pick_list(p, "kind", KINDS),
            status: pick_list(p, "status", STATUSES),
            priority: pick_list(p, "priority", PRIORITIES),
            team: list_of(p, "team", |v| v.parse().ok()),
            person: list_of(p, "person", |v| match v {
                "me" => Some(Person::Me),
                "none" => Some(Person::None_),
                other => other.parse().ok().map(Person::Id),
            }),
            node: list_of(p, "node", |v| v.parse().ok()),
            pillar: list_of(p, "pillar", |v| match v {
                "none" => Some(Pillar::None_),
                other => other.parse().ok().map(Pillar::Id),
            }),
            due_from: date_of(p, "due_from"),
            due_to: date_of(p, "due_to"),
            search: p.get("search").map(|s| s.trim().to_string()).filter(|s| !s.is_empty()),
            done: match p.get("done").map(|s| s.trim()) {
                Some("true") => Some(true),
                Some("false") => Some(false),
                _ => None,
            },
            quick: p.get("quick").map(|s| s.trim()).filter(|q| *q == QUICK_MINE).unwrap_or("").to_string(),
            sort: p.get("sort").map(|s| s.trim()).filter(|s| {
                ORDERINGS.iter().any(|(k, _)| k == s)
            }).unwrap_or(DEFAULT_ORDER).to_string(),
        }
    }

    /// `where` parcalarini ekler. Sorgu `records r` takma adini kullanir.
    pub fn push_where(&self, qb: &mut QueryBuilder<Postgres>, user: &User, tree: &TreeIndex) {
        qb.push(" where 1=1");

        if !self.kind.is_empty() { qb.push(" and r.kind = any(").push_bind(self.kind.clone()).push(")"); }
        if !self.status.is_empty() {
            // "closed" iptali de kapsar (mobil `done` ile ayni tanim).
            let mut v = self.status.clone();
            if v.iter().any(|s| s == "closed") { v.push("cancelled".into()); }
            qb.push(" and r.status = any(").push_bind(v).push(")");
        }
        if !self.priority.is_empty() { qb.push(" and r.priority = any(").push_bind(self.priority.clone()).push(")"); }
        if !self.team.is_empty() { qb.push(" and r.team_id = any(").push_bind(self.team.clone()).push(")"); }
        match self.done {
            Some(true) => { qb.push(" and r.status in ('closed','cancelled')"); }
            Some(false) => { qb.push(" and r.status not in ('closed','cancelled')"); }
            None => {}
        }

        // SORUMLU: kaydin sahibi YA DA acik bir eyleminin sahibi ("Gorevlerim"
        // kaydin icindeki eylemi de kapsar). Secimler VEYA'lanir.
        if !self.person.is_empty() {
            qb.push(" and (");
            for (i, who) in self.person.iter().enumerate() {
                if i > 0 { qb.push(" or "); }
                match who {
                    Person::None_ => { qb.push("r.owner_id is null"); }
                    Person::Me | Person::Id(_) => {
                        let id = if let Person::Id(id) = who { *id } else { user.id };
                        qb.push("(r.owner_id = ").push_bind(id)
                          .push(" or r.id in (select a.record_id from actions a \
                                 join action_assignees x on x.action_id = a.id where x.user_id = ").push_bind(id)
                          .push(" and a.status in ('open','in_progress')))");
                    }
                }
            }
            qb.push(")");
        }

        // ALT AGAC bellekteki agactan — Euler araligi, recursive CTE yok.
        // Bilinmeyen dugum bos kume verir ve o secim DUSER (istegi dusurmez).
        let ids: Vec<Uuid> = self.node.iter().flat_map(|id| tree.subtree(*id)).collect();
        if !ids.is_empty() {
            qb.push(" and r.unit_id = any(").push_bind(ids).push(")");
        }

        if !self.pillar.is_empty() {
            let ids: Vec<Uuid> = self.pillar.iter().filter_map(|p| match p { Pillar::Id(id) => Some(*id), _ => None }).collect();
            let none = self.pillar.contains(&Pillar::None_);
            // FK pillars'a: var olmayan kimlik zaten bos kume verir.
            qb.push(" and (").push(if none { "r.pillar_id is null or " } else { "" })
              .push("r.pillar_id = any(").push_bind(ids).push("))");
        }

        // SON TARIH araligi: kaydin tarihi ya da acik eylemlerinden birinin tarihi.
        if self.due_from.is_some() || self.due_to.is_some() {
            let range = |col: &str, qb: &mut QueryBuilder<Postgres>| {
                qb.push(format!("{col} is not null"));
                if let Some(d) = self.due_from { qb.push(format!(" and {col} >= ")).push_bind(d); }
                if let Some(d) = self.due_to { qb.push(format!(" and {col} <= ")).push_bind(d); }
            };
            qb.push(" and ((");
            range("r.due_date", qb);
            qb.push(") or r.id in (select record_id from actions where status in ('open','in_progress') and (");
            range("due_date", qb);
            qb.push(")))");
        }

        if let Some(q) = &self.search {
            // tsvector/GIN. Kullanici metni HAM sorguya degil, kelime basi
            // prefix'ine cevrilir (KNOW-145'in Postgres karsiligi).
            let terms: Vec<String> = q.split_whitespace()
                .filter(|w| !w.is_empty())
                .map(|w| format!("{}:*", w.replace(['&', '|', '!', '(', ')', ':', '\''], " ").trim()))
                .filter(|w| w.len() > 2)
                .collect();
            if !terms.is_empty() {
                qb.push(" and r.search_vector @@ to_tsquery('tr', ")
                  .push_bind(terms.join(" & ")).push(")");
            }
        }

        self.push_quick(qb, user);
    }

    /// Yalniz mobil "Yapilacaklar" (`quick=mine`).
    fn push_quick(&self, qb: &mut QueryBuilder<Postgres>, user: &User) {
        if self.quick == QUICK_MINE {
            qb.push(" and (r.owner_id = ").push_bind(user.id)
              .push(" or r.created_by = ").push_bind(user.id)
              .push(" or r.id in (select record_id from record_participants where user_id = ")
              .push_bind(user.id)
              .push(") or r.id in (select a.record_id from actions a \
                     join action_assignees x on x.action_id = a.id where x.user_id = ")
              .push_bind(user.id)
              .push(" and a.status in ('open','in_progress')))");
        }
    }

    /// Deterministik kuyruk: (secilen sutun, id). Ayni veride ayni sira.
    pub fn order_by(&self) -> String {
        let col = ORDERINGS.iter().find(|(k, _)| *k == self.sort)
            .map(|(_, v)| *v)
            .unwrap_or_else(|| ORDERINGS[0].1);
        format!(" order by {col}, r.id")
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn params(pairs: &[(&str, &str)]) -> HashMap<String, String> {
        pairs.iter().map(|(k, v)| (k.to_string(), v.to_string())).collect()
    }

    #[test]
    fn gecersiz_deger_filtreyi_dusurur_istegi_degil() {
        let f = Filters::parse(&params(&[
            ("team", "xx"), ("sort", "'; drop table records;--"), ("quick", "bilinmez"),
            ("status", "uydurma"), ("kind", "hicbiri"), ("due_from", "yarin"),
        ]));
        assert!(f.team.is_empty(), "gecersiz uuid duser");
        assert!(f.status.is_empty() && f.kind.is_empty(), "sozlukte olmayan deger duser");
        assert!(f.due_from.is_none(), "gecersiz tarih duser");
        assert_eq!(f.sort, "activity", "gecersiz sort VARSAYILANA duser");
        assert_eq!(f.quick, "", "gecersiz quick duser");
    }

    #[test]
    fn cok_degerli_alanda_yalniz_gecersiz_parca_duser() {
        let f = Filters::parse(&params(&[
            ("status", "open,uydurma, pending"), ("person", "me,none,xx"), ("pillar", "none"),
            ("due_from", "2026-11-09"), ("due_to", "2026-11-15"),
        ]));
        assert_eq!(f.status, vec!["open", "pending"]);
        assert_eq!(f.person, vec![Person::Me, Person::None_]);
        assert_eq!(f.pillar, vec![Pillar::None_]);
        assert_eq!(f.due_from, NaiveDate::from_ymd_opt(2026, 11, 9));
        assert_eq!(f.due_to, NaiveDate::from_ymd_opt(2026, 11, 15));
    }

    #[test]
    fn siralama_sabit_sozlukten() {
        // Kullanici girdisi order by'a HIC girmez: bilinmeyen anahtar zaten
        // parse'ta duser, order_by sabit metinden okur.
        let f = Filters::parse(&params(&[("sort", "'; drop table records;--")]));
        let o = f.order_by();
        assert!(!o.contains("drop"), "kullanici girdisi order by'a sizmamali");
        assert!(o.ends_with(", r.id"), "deterministik kuyruk");
    }

    #[test]
    fn gecerli_degerler_gecer() {
        let f = Filters::parse(&params(&[
            ("kind", "issue"), ("status", "open"), ("priority", "critical"),
            ("person", "me"), ("pillar", "none"), ("quick", "mine"), ("sort", "newest"),
        ]));
        assert_eq!(f.kind, vec!["issue"]);
        assert_eq!(f.person, vec![Person::Me]);
        assert_eq!(f.pillar, vec![Pillar::None_]);
        assert_eq!(f.quick, "mine");
        assert_eq!(Filters::parse(&params(&[("done", "false")])).done, Some(false));
        assert_eq!(Filters::parse(&params(&[("done", "evet")])).done, None, "gecersiz done duser");
        assert_eq!(Filters::parse(&params(&[("quick", "mine")])).quick, "mine");
        assert!(f.order_by().contains("created_at desc"));
    }
}
