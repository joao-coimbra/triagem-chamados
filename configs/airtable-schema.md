# Airtable Schema Contract

- Base: `Support Triage`
- Table: `Tickets`
- Write pattern: one record creation per execution
- Token scopes: `data.records:read`, `data.records:write`, `schema.bases:read`
- Scope restriction: only this base

## Fields

- `Protocol`
- `Name`
- `Email`
- `Subject`
- `Message`
- `Category`
- `Priority`
- `Sentiment`
- `Summary`
- `Responsible_Team`
- `Draft_Reply`
- `Confidence`
- `Status`
- `Execution_Id`
- `Error_Detail`
- `Created_At`

## Status Values

- `Incomplete`
- `Manual_Review`
- `Urgent`
- `Routed`
- `Queued`
- `Error`

## Views

- `Urgent`
- `Manual review`
- `Queue`
- `Errors`
