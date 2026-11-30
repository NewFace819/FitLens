# Activity save acknowledgement

Owner: Đỗ Huy. getActivities()/saveActivity()/removeActivity() keep their existing
synchronous contract. saveActivity() acknowledges the hydrated cache only.

UI forms must await saveActivityDurable(value). It validates before queuing and
uses the shared updateDurable() transaction, so a device write failure never
publishes a phantom activity or closes the form. Queued updates read the latest
list and upsert by ID, preserving concurrent activity saves and envelope versions.
Do not write another module's key or bypass the hydrated storage facade.

Home keeps the form and fields on failure, reports an actionable error, and locks
modal dismissal while the device write is pending. The form reuses its activity
ID across retries. Only an acknowledged save closes the form and calls
noteActivityMood(date); the existing recovery-mood policy is unchanged.

Tests inject an in-memory Persistence adapter (hydrate(null) intentionally cannot
acknowledge a durable write). Coverage includes delayed writes, disk rejection,
retry/reload, concurrent saves, newer envelopes and the actual Home form.
Physical-phone acceptance remains open in issue #39.
