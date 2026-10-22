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
pub enum Entity {
    User,
    Scope,
    Role,
    RoleScope,
    UserScope,
    UserRole,
    Node,
    UserNodeScope,
    Chat,
    Team,
    TeamMember,
    Record,
    Participant,
    Action,
    Card,
    Message,
    StorageVolume,
    Attachment,
    CardAttachment,
    MessageAttachment,
    Tag,
    AttachmentTag,
    PushSubscription,
    UserPin,
    Pillar,
    TeamNode,
    ChatPref,
    RecordPin,
    CardOrder,
    RecordJoinRequest,
    Event,
    EventParticipant,
    EventTeam,
    EventCheckpoint,
    EventCheckpointRequest,
    EventWidget,
    Material,
    Provider,
    EventOtf,
    EventOtfItem,
    EventOtfContact,
    NodeFavorite,
    QualityConfig,
    RoleNodeScope,
    EventMaterial,
    OverageBase,
    EventOtfOutcome,
    LlmConfig,
    LlmProfile,
    LlmTask,
    LlmLimit,
    LlmPrompt,
    MaterialSuggestion,
    BankAccount,
    FinancePeriod,
    Vendor,
    Invoice,
    InvoiceItem,
    InvoiceReview,
    InvoiceAttachment,
    LedgerEntry,
    LedgerAttachment,
    LedgerCheck,
    ReimbursementClaim,
    RecurringExpense,
    FxRate,
    BudgetLine,
    MailTemplate,
    ActionAssignee,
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
    pub refs: Vec<(Role, Entity, Uuid)>,
    pub change: Option<Change>,
}
impl DomainEvent {
    fn event(entity: Entity, verb: Verb, id: Uuid) -> Self {
        Self {
            entity,
            verb,
            id,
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
        "insert into domain_events (envelope_id, seq, at, actor, via, entity, verb, entity_id, refs, change) ");
    query.push_values(&rows, |mut row, (seq, event, entity, verb)| {
        row.push_bind(envelope_id)
            .push_bind(*seq)
            .push_bind(envelope.at)
            .push_bind(envelope.actor)
            .push_bind(&via)
            .push_bind(entity)
            .push_bind(verb)
            .push_bind(event.id)
            .push_bind(sqlx::types::Json(&event.refs))
            .push_bind(event.change.as_ref().map(sqlx::types::Json));
    });
    query.build().execute(pool).await?;
    Ok(())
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
    fn serialized_catalog_names_are_stable() {
        let catalog = [
            (Entity::User, "user"),
            (Entity::Scope, "scope"),
            (Entity::Role, "role"),
            (Entity::RoleScope, "role_scope"),
            (Entity::UserScope, "user_scope"),
            (Entity::UserRole, "user_role"),
            (Entity::Node, "node"),
            (Entity::UserNodeScope, "user_node_scope"),
            (Entity::Chat, "chat"),
            (Entity::Team, "team"),
            (Entity::TeamMember, "team_member"),
            (Entity::Record, "record"),
            (Entity::Participant, "participant"),
            (Entity::Action, "action"),
            (Entity::Card, "card"),
            (Entity::Message, "message"),
            (Entity::StorageVolume, "storage_volume"),
            (Entity::Attachment, "attachment"),
            (Entity::CardAttachment, "card_attachment"),
            (Entity::MessageAttachment, "message_attachment"),
            (Entity::Tag, "tag"),
            (Entity::AttachmentTag, "attachment_tag"),
            (Entity::PushSubscription, "push_subscription"),
            (Entity::UserPin, "user_pin"),
            (Entity::Pillar, "pillar"),
            (Entity::TeamNode, "team_node"),
            (Entity::ChatPref, "chat_pref"),
            (Entity::RecordPin, "record_pin"),
            (Entity::CardOrder, "card_order"),
            (Entity::RecordJoinRequest, "record_join_request"),
            (Entity::Event, "event"),
            (Entity::EventParticipant, "event_participant"),
            (Entity::EventTeam, "event_team"),
            (Entity::EventCheckpoint, "event_checkpoint"),
            (Entity::EventCheckpointRequest, "event_checkpoint_request"),
            (Entity::EventWidget, "event_widget"),
            (Entity::Material, "material"),
            (Entity::Provider, "provider"),
            (Entity::EventOtf, "event_otf"),
            (Entity::EventOtfItem, "event_otf_item"),
            (Entity::EventOtfContact, "event_otf_contact"),
            (Entity::NodeFavorite, "node_favorite"),
            (Entity::QualityConfig, "quality_config"),
            (Entity::RoleNodeScope, "role_node_scope"),
            (Entity::EventMaterial, "event_material"),
            (Entity::OverageBase, "overage_base"),
            (Entity::EventOtfOutcome, "event_otf_outcome"),
            (Entity::LlmConfig, "llm_config"),
            (Entity::LlmProfile, "llm_profile"),
            (Entity::LlmTask, "llm_task"),
            (Entity::LlmLimit, "llm_limit"),
            (Entity::LlmPrompt, "llm_prompt"),
            (Entity::MaterialSuggestion, "material_suggestion"),
            (Entity::BankAccount, "bank_account"),
            (Entity::FinancePeriod, "finance_period"),
            (Entity::Vendor, "vendor"),
            (Entity::Invoice, "invoice"),
            (Entity::InvoiceItem, "invoice_item"),
            (Entity::InvoiceReview, "invoice_review"),
            (Entity::InvoiceAttachment, "invoice_attachment"),
            (Entity::LedgerEntry, "ledger_entry"),
            (Entity::LedgerAttachment, "ledger_attachment"),
            (Entity::LedgerCheck, "ledger_check"),
            (Entity::ReimbursementClaim, "reimbursement_claim"),
            (Entity::RecurringExpense, "recurring_expense"),
            (Entity::FxRate, "fx_rate"),
            (Entity::BudgetLine, "budget_line"),
            (Entity::MailTemplate, "mail_template"),
            (Entity::ActionAssignee, "action_assignee"),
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
