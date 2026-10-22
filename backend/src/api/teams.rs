//! Takim ve pillar HTTP handler’lari.

use axum::{extract::{Path, State}, http::StatusCode, Json};
use crate::{
    api::common::{Body, emit},
    auth::CurrentUser,
    domain::teams::{self, CreatedPillar, CreatedTeam, NewTeam, PillarPatch, TeamPatch},
    error::Result,
    log::Via,
    state::AppState,
};

pub async fn create_team(
    State(st): State<AppState>, CurrentUser(me): CurrentUser, via: Via, Body(body): Body<NewTeam>,
) -> Result<(StatusCode, Json<CreatedTeam>)> {
    let out = teams::create_team(&st, &me, body).await?;
    let value = emit(&st, &me, via, out);
    Ok((StatusCode::CREATED, Json(value)))
}
pub async fn patch_team(
    State(st): State<AppState>, CurrentUser(me): CurrentUser, via: Via, Path(raw): Path<String>, Body(patch): Body<TeamPatch>,
) -> Result<StatusCode> {
    let out = teams::patch_team(&st, &me, crate::api::common::id(&raw)?, patch).await?;
    emit(&st, &me, via, out);
    Ok(StatusCode::NO_CONTENT)
}

pub async fn delete_team(
    State(st): State<AppState>, CurrentUser(me): CurrentUser, via: Via, Path(raw): Path<String>,
) -> Result<StatusCode> {
    let out = teams::delete_team(&st, &me, crate::api::common::id(&raw)?).await?;
    emit(&st, &me, via, out);
    Ok(StatusCode::NO_CONTENT)
}

pub async fn link_node(
    State(st): State<AppState>, CurrentUser(me): CurrentUser, via: Via, Path((team, node)): Path<(String, String)>,
) -> Result<StatusCode> {
    let out = teams::link_node(&st, &me, crate::api::common::id(&team)?, crate::api::common::id(&node)?).await?;
    emit(&st, &me, via, out);
    Ok(StatusCode::NO_CONTENT)
}

pub async fn unlink_node(
    State(st): State<AppState>, CurrentUser(me): CurrentUser, via: Via, Path((team, node)): Path<(String, String)>,
) -> Result<StatusCode> {
    let out = teams::unlink_node(&st, &me, crate::api::common::id(&team)?, crate::api::common::id(&node)?).await?;
    emit(&st, &me, via, out);
    Ok(StatusCode::NO_CONTENT)
}

pub async fn create_pillar(
    State(st): State<AppState>, CurrentUser(me): CurrentUser, via: Via, Body(body): Body<NewTeam>,
) -> Result<(StatusCode, Json<CreatedPillar>)> {
    let out = teams::create_pillar(&st, &me, body).await?;
    let value = emit(&st, &me, via, out);
    Ok((StatusCode::CREATED, Json(value)))
}

pub async fn patch_pillar(
    State(st): State<AppState>, CurrentUser(me): CurrentUser, via: Via, Path(raw): Path<String>, Body(patch): Body<PillarPatch>,
) -> Result<StatusCode> {
    let out = teams::patch_pillar(&st, &me, crate::api::common::id(&raw)?, patch).await?;
    emit(&st, &me, via, out);
    Ok(StatusCode::NO_CONTENT)
}

pub async fn delete_pillar(
    State(st): State<AppState>, CurrentUser(me): CurrentUser, via: Via, Path(raw): Path<String>,
) -> Result<StatusCode> {
    let out = teams::delete_pillar(&st, &me, crate::api::common::id(&raw)?).await?;
    emit(&st, &me, via, out);
    Ok(StatusCode::NO_CONTENT)
}
