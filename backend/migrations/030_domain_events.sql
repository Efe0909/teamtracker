-- Commit sonrasi alan olaylari. Kullanici silinse bile kayit kalir; FK yok.
create table domain_events (
    id bigserial primary key,
    envelope_id uuid not null,
    seq int not null,
    at timestamptz not null,
    actor uuid not null,
    via text not null,
    entity text not null,
    verb text not null,
    entity_id uuid not null,
    key text,
    refs jsonb not null default '[]',
    change jsonb
);
create index domain_events_at_idx on domain_events (at);
create index domain_events_entity_verb_at_idx on domain_events (entity, verb, at);
create index domain_events_entity_id_idx on domain_events (entity_id);
