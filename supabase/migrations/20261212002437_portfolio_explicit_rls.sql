-- These tables are reachable only through the reviewed portfolio RPCs.
create policy portfolio_revision_rpc_only on app.portfolio_audience_revision
  as restrictive for all to anon,authenticated using (false) with check (false);
create policy portfolio_live_rpc_only on app.portfolio_audience_live
  as restrictive for all to anon,authenticated using (false) with check (false);
