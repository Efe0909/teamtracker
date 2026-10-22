//! Alan olaylari: degerle tasinir, commit sonrasi kenarda kalici kuyruga verilir.
#![allow(dead_code)] // Katalog ve bilesim arayuzu diger domain donusumleri icin hazir.
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Debug, Clone, PartialEq, Eq)]
#[must_use = "olaylar yayinlanmadan duser: bind, into_parts ya da gerekceli into_inner"]
pub struct Logged<T> {
    value: T,
    events: Vec<DomainEvent>,
}
impl<T> Logged<T> {
    pub fn pure(value: T) -> Self {
        Self {
            value,
            events: vec![],
        }
    }
    pub fn new(value: T, event: DomainEvent) -> Self {
        Self::pure(value).with(event)
    }
    pub fn with(mut self, event: DomainEvent) -> Self {
        self.events.push(event);
        self
    }
    pub fn map<U>(self, f: impl FnOnce(T) -> U) -> Logged<U> {
        Logged {
            value: f(self.value),
            events: self.events,
        }
    }
    pub fn bind<U>(self, f: impl FnOnce(T) -> Logged<U>) -> Logged<U> {
        let next = f(self.value);
        let mut events = self.events;
        events.extend(next.events);
        Logged {
            value: next.value,
            events,
        }
    }
    pub async fn bind_async<U, E>(
        self,
        f: impl AsyncFnOnce(T) -> Result<Logged<U>, E>,
    ) -> Result<Logged<U>, E> {
        let next = f(self.value).await?;
        let mut events = self.events;
        events.extend(next.events);
        Ok(Logged {
            value: next.value,
            events,
        })
    }
    pub fn into_parts(self) -> (T, Vec<DomainEvent>) {
        (self.value, self.events)
    }
    pub fn into_inner(self) -> T {
        self.value
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
/// Servisin adlandirdigi kavramlar; DAL tablolari ya da satir turleri degil.
pub enum Entity {
    User,
    Role,
    ScopeGrant,
    Node,
    Team,
    Pillar,
    Member,
    TeamNode,
    Record,
    Action,
    Participant,
    JoinRequest,
    Card,
    Chat,
    Message,
    Attachment,
    Event,
    Checkpoint,
    CheckpointRequest,
    Widget,
    Material,
    MaterialSuggestion,
    Provider,
    Vendor,
    Invoice,
    ReimbursementClaim,
    LedgerEntry,
    LedgerCheck,
    RecurringExpense,
    FinancePeriod,
    BudgetLine,
    BankAccount,
    MailTemplate,
    LlmProfile,
    LlmLimit,
    QualityConfig,
    LlmConfig,
    LlmTask,
    LlmPrompt,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Verb {
    Added,
    Changed,
    Deleted,
    Disabled,
    Moved,
    Closed,
    Merged,
}
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Role {
    Of,
    From,
    To,
    With,
}
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Attr {
    None,
    Bool(bool),
    Int(i64),
    Id(Uuid),
    Tag(String),
    Withheld,
}
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
/// Alan adi servis girdi/yama sozlesmesindendir; depolama kolonu degildir.
pub struct Change {
    pub field: &'static str,
    pub from: Attr,
    pub to: Attr,
}
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct DomainEvent {
    pub entity: Entity,
    pub verb: Verb,
    pub id: Uuid,
    /// Yalniz kod sabiti servis anahtari; serbest metin ve kisisel veri degil.
    pub key: Option<String>,
    pub refs: Vec<(Role, Entity, Uuid)>,
    pub change: Option<Change>,
}
impl DomainEvent {
    fn event(entity: Entity, verb: Verb, id: Uuid) -> Self {
        Self {
            entity,
            verb,
            id,
            key: None,
            refs: vec![],
            change: None,
        }
    }
    pub fn added(entity: Entity, id: Uuid) -> Self {
        Self::event(entity, Verb::Added, id)
    }
    pub fn deleted(entity: Entity, id: Uuid) -> Self {
        Self::event(entity, Verb::Deleted, id)
    }
    pub fn disabled(entity: Entity, id: Uuid) -> Self {
        Self::event(entity, Verb::Disabled, id)
    }
    pub fn moved(entity: Entity, id: Uuid) -> Self {
        Self::event(entity, Verb::Moved, id)
    }
    pub fn closed(entity: Entity, id: Uuid) -> Self {
        Self::event(entity, Verb::Closed, id)
    }
    pub fn merged(entity: Entity, id: Uuid) -> Self {
        Self::event(entity, Verb::Merged, id)
    }
    pub fn changed(entity: Entity, id: Uuid, field: &'static str, from: Attr, to: Attr) -> Self {
        Self {
            change: Some(Change { field, from, to }),
            ..Self::event(entity, Verb::Changed, id)
        }
    }
    /// UUID'siz servis nesnesinin kodda tanimli anahtari.
    pub fn keyed(mut self, key: &'static str) -> Self {
        self.key = Some(key.to_owned());
        self
    }
    pub fn field(&self) -> Option<&'static str> {
        self.change.as_ref().map(|c| c.field)
    }
    pub fn with_ref(mut self, role: Role, entity: Entity, id: Uuid) -> Self {
        self.refs.push((role, entity, id));
        self
    }
    pub fn of(self, entity: Entity, id: Uuid) -> Self {
        self.with_ref(Role::Of, entity, id)
    }
    pub fn from(self, entity: Entity, id: Uuid) -> Self {
        self.with_ref(Role::From, entity, id)
    }
    pub fn to(self, entity: Entity, id: Uuid) -> Self {
        self.with_ref(Role::To, entity, id)
    }
    pub fn with(self, entity: Entity, id: Uuid) -> Self {
        self.with_ref(Role::With, entity, id)
    }
}
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Via {
    Web,
    Mobile,
    System,
}
#[derive(Debug, Clone, Serialize)]
pub struct Envelope {
    pub actor: Uuid,
    pub via: Via,
    pub at: DateTime<Utc>,
    pub events: Vec<DomainEvent>,
}

#[derive(Clone)]
pub struct EventBus {
    sender: tokio::sync::mpsc::UnboundedSender<BusCommand>,
}
enum BusCommand {
    Publish(Envelope),
    Flush(tokio::sync::oneshot::Sender<()>),
}
impl EventBus {
    pub fn new(pool: sqlx::PgPool) -> Self {
        let (sender, mut receiver) = tokio::sync::mpsc::unbounded_channel();
        tokio::spawn(async move {
            while let Some(command) = receiver.recv().await {
                match command {
                    BusCommand::Publish(envelope) => {
                        if let Err(error) = persist(&pool, &envelope).await {
                            tracing::error!(%error, actor = %envelope.actor, "alan olaylari kalici yazilamadi");
                        }
                    }
                    BusCommand::Flush(done) => {
                        let _ = done.send(());
                    }
                }
            }
        });
        Self { sender }
    }
    pub fn publish(&self, envelope: Envelope) {
        if envelope.events.is_empty() {
            return;
        }
        if self.sender.send(BusCommand::Publish(envelope)).is_err() {
            tracing::error!("alan olayi yazici kuyrugu kapali");
        }
    }
    /// Onceki zarflarin yazma denemelerini bekler; hata yeniden denenmez.
    pub async fn flush(&self) {
        let (done, wait) = tokio::sync::oneshot::channel();
        if self.sender.send(BusCommand::Flush(done)).is_err() || wait.await.is_err() {
            tracing::error!("alan olayi kuyrugu bosaltilamadi");
        }
    }
}
async fn persist(pool: &sqlx::PgPool, envelope: &Envelope) -> Result<(), sqlx::Error> {
    let envelope_id = Uuid::new_v4();
    // Serde adlarini tek kaynaktan al: Rust kol adi SQL'e sizmaz.
    let text = |v: serde_json::Value| v.as_str().unwrap_or("").to_owned();
    let via = text(serde_json::to_value(envelope.via).map_err(|e| sqlx::Error::Encode(e.into()))?);
    let mut rows = Vec::with_capacity(envelope.events.len());
    for (seq, event) in envelope.events.iter().enumerate() {
        let entity =
            text(serde_json::to_value(event.entity).map_err(|e| sqlx::Error::Encode(e.into()))?);
        let verb =
            text(serde_json::to_value(event.verb).map_err(|e| sqlx::Error::Encode(e.into()))?);
        rows.push((seq as i32, event, entity, verb));
    }
    let mut query = sqlx::QueryBuilder::<sqlx::Postgres>::new(
        "insert into domain_events (envelope_id, seq, at, actor, via, entity, verb, entity_id, key, refs, change) ");
    query.push_values(&rows, |mut row, (seq, event, entity, verb)| {
        row.push_bind(envelope_id)
            .push_bind(*seq)
            .push_bind(envelope.at)
            .push_bind(envelope.actor)
            .push_bind(&via)
            .push_bind(entity)
            .push_bind(verb)
            .push_bind(event.id)
            .push_bind(&event.key)
            .push_bind(sqlx::types::Json(&event.refs))
            .push_bind(event.change.as_ref().map(sqlx::types::Json));
    });
    query.build().execute(pool).await?;
    Ok(())
}

/// KNOW-427: kalici ama kisa omurlu servis penceresi; denetim arsivi degil.
pub const RETENTION_HOURS: i32 = 48;
pub const PRUNE_EVERY_HOURS: u64 = 12;

fn retention_cutoff(at: DateTime<Utc>) -> DateTime<Utc> {
    at - chrono::Duration::hours(i64::from(RETENTION_HOURS))
}

pub async fn run_prune(pool: sqlx::PgPool) {
    let mut every = tokio::time::interval(std::time::Duration::from_secs(PRUNE_EVERY_HOURS * 3600));
    loop {
        every.tick().await;
        // Kesme DB saatiyle; uygulama saati yalniz gozlem icin.
        let cutoff = retention_cutoff(Utc::now());
        match sqlx::query("delete from domain_events where at < now() - ($1::int * interval '1 hour')")
            .bind(RETENTION_HOURS)
            .execute(&pool)
            .await
        {
            Ok(result) => {
                tracing::info!(rows = result.rows_affected(), %cutoff, "alan olaylari budandi")
            }
            Err(error) => tracing::error!(%error, "alan olaylari budanamadi"),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn event(n: u128) -> DomainEvent {
        DomainEvent::added(Entity::Team, Uuid::from_u128(n))
    }
    fn f(n: i32) -> Logged<i32> {
        Logged::new(n + 1, event(2))
    }
    fn g(n: i32) -> Logged<i32> {
        Logged::new(n * 3, event(3))
    }
    #[test]
    fn monad_laws_preserve_values_and_event_order() {
        assert_eq!(Logged::pure(4).bind(f), f(4));
        let m = || Logged::new(4, event(1));
        assert_eq!(m().bind(Logged::pure), m());
        assert_eq!(m().bind(f).bind(g), m().bind(|n| f(n).bind(g)));
        let (value, events) = m().bind(f).bind(g).into_parts();
        assert_eq!(value, 15);
        assert_eq!(events, vec![event(1), event(2), event(3)]);
    }
    #[test]
    fn with_and_map_preserve_order() {
        let (value, events) = Logged::new(1, event(1))
            .with(event(2))
            .with(event(3))
            .map(|n| n + 9)
            .into_parts();
        assert_eq!(value, 10);
        assert_eq!(events, vec![event(1), event(2), event(3)]);
        assert!(Logged::pure(()).into_parts().1.is_empty());
    }
    #[tokio::test]
    async fn async_bind_preserves_order_and_discards_events_on_error() {
        let out = Logged::new(4, event(1))
            .bind_async(async |n| Ok::<_, &str>(f(n)))
            .await
            .unwrap();
        assert_eq!(out.into_parts(), (5, vec![event(1), event(2)]));
        let failed = Logged::new(4, event(1))
            .bind_async(async |_| Err::<Logged<()>, _>("rollback"))
            .await;
        assert_eq!(failed, Err("rollback"));
    }
    #[test]
    fn event_builders_preserve_operands_and_withheld_values() {
        let id = Uuid::nil();
        let event = DomainEvent::changed(Entity::Team, id, "name", Attr::Withheld, Attr::Withheld)
            .of(Entity::Team, id)
            .from(Entity::Node, id)
            .to(Entity::Node, id)
            .with(Entity::User, id);
        assert_eq!(event.field(), Some("name"));
        assert_eq!(
            event.refs.iter().map(|r| r.0).collect::<Vec<_>>(),
            vec![Role::Of, Role::From, Role::To, Role::With]
        );
        assert_eq!(
            serde_json::to_value(event.change).unwrap(),
            serde_json::json!({"field":"name","from":"withheld","to":"withheld"})
        );
        for event in [
            DomainEvent::added(Entity::Team, id),
            DomainEvent::deleted(Entity::Team, id),
            DomainEvent::disabled(Entity::Team, id),
            DomainEvent::moved(Entity::Team, id),
            DomainEvent::closed(Entity::Team, id),
            DomainEvent::merged(Entity::Team, id),
        ] {
            assert_eq!(event.field(), None);
            assert_eq!(event.id, id);
        }
    }
    #[test]
    fn singleton_and_keyed_service_identities_serialize() {
        let singleton = DomainEvent::changed(
            Entity::QualityConfig,
            Uuid::nil(),
            "questions",
            Attr::Withheld,
            Attr::Withheld,
        );
        let task = DomainEvent::changed(
            Entity::LlmTask,
            Uuid::nil(),
            "enabled",
            Attr::Bool(false),
            Attr::Bool(true),
        )
        .keyed("material_suggestions");
        let json = serde_json::to_value(&task).unwrap();
        assert_eq!(json["id"], Uuid::nil().to_string());
        assert_eq!(json["key"], "material_suggestions");
        assert_eq!(json["entity"], "llm_task");
        assert_eq!(
            serde_json::to_value(singleton).unwrap()["key"],
            serde_json::Value::Null
        );
    }
    #[test]
    fn retention_cutoff_is_exactly_forty_eight_hours() {
        let at = DateTime::parse_from_rfc3339("2026-11-01T00:30:00+03:00")
            .unwrap()
            .with_timezone(&Utc);
        let cutoff = retention_cutoff(at);
        assert_eq!(
            cutoff,
            DateTime::parse_from_rfc3339("2026-10-29T21:30:00Z")
                .unwrap()
                .with_timezone(&Utc)
        );
        assert_eq!(
            at.signed_duration_since(cutoff),
            chrono::Duration::hours(48)
        );
    }
    #[test]
    fn serialized_catalog_names_are_stable() {
        let catalog = [
            (Entity::User, "user"),
            (Entity::Role, "role"),
            (Entity::ScopeGrant, "scope_grant"),
            (Entity::Node, "node"),
            (Entity::Team, "team"),
            (Entity::Pillar, "pillar"),
            (Entity::Member, "member"),
            (Entity::TeamNode, "team_node"),
            (Entity::Record, "record"),
            (Entity::Action, "action"),
            (Entity::Participant, "participant"),
            (Entity::JoinRequest, "join_request"),
            (Entity::Card, "card"),
            (Entity::Chat, "chat"),
            (Entity::Message, "message"),
            (Entity::Attachment, "attachment"),
            (Entity::Event, "event"),
            (Entity::Checkpoint, "checkpoint"),
            (Entity::CheckpointRequest, "checkpoint_request"),
            (Entity::Widget, "widget"),
            (Entity::Material, "material"),
            (Entity::MaterialSuggestion, "material_suggestion"),
            (Entity::Provider, "provider"),
            (Entity::Vendor, "vendor"),
            (Entity::Invoice, "invoice"),
            (Entity::ReimbursementClaim, "reimbursement_claim"),
            (Entity::LedgerEntry, "ledger_entry"),
            (Entity::LedgerCheck, "ledger_check"),
            (Entity::RecurringExpense, "recurring_expense"),
            (Entity::FinancePeriod, "finance_period"),
            (Entity::BudgetLine, "budget_line"),
            (Entity::BankAccount, "bank_account"),
            (Entity::MailTemplate, "mail_template"),
            (Entity::LlmProfile, "llm_profile"),
            (Entity::LlmLimit, "llm_limit"),
            (Entity::QualityConfig, "quality_config"),
            (Entity::LlmConfig, "llm_config"),
            (Entity::LlmTask, "llm_task"),
            (Entity::LlmPrompt, "llm_prompt"),
        ];
        for (entity, name) in catalog {
            assert_eq!(
                serde_json::to_string(&entity).unwrap(),
                format!("\"{name}\"")
            );
            assert_eq!(
                serde_json::from_value::<Entity>(serde_json::json!(name)).unwrap(),
                entity
            );
        }
        assert_eq!(
            serde_json::to_value([
                Verb::Added,
                Verb::Changed,
                Verb::Deleted,
                Verb::Disabled,
                Verb::Moved,
                Verb::Closed,
                Verb::Merged
            ])
            .unwrap(),
            serde_json::json!([
                "added", "changed", "deleted", "disabled", "moved", "closed", "merged"
            ])
        );
        assert_eq!(
            serde_json::to_value([Via::Web, Via::Mobile, Via::System]).unwrap(),
            serde_json::json!(["web", "mobile", "system"])
        );
    }
}
