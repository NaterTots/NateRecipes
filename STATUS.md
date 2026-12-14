# Phase 1 · 2026-12-14 · Hold for acceptance

[Private Nate’s Recipes](https://nates-recipes.naterworks.chatgpt.site) is deployed. The production plugin is installed with a connection grant. The hosted store contains two synthetic recipes at revision 3. No real records, shared databases, external paid dependencies or changes to either reference system.

|Gate|Result|
|---|---|
|Audit, build, schema, native publication, Git tree comparison|PASS|
|Local SQLite mutation, fault, retry, restore and Worker boundary tests|PASS|
|Private anonymous, forged header and cross-site requests|PASS|
|Desktop and Android device acceptance|PASS. Owner confirmed all six steps on both devices, including fresh-chat persistence and automatic production plugin selection. Native approval counts were not recorded.|
|Hosted synthetic export and clean local restore|PASS. A hosted-to-hosted restore remains untested.|
|Signed-in non-owner, public dispatch header handling and anonymous hosted display|Pending a controlled public test and independent account. Keep production private.|
|Account usage remaining and exact legacy deploy SHA|Unverified|

**Do not advance to Phase 2.** Next prompt for the remaining checks — “Continue Phase 1 acceptance only. Reconcile the device results with production receipts, verify remaining access and recovery tests and report the gate. Keep both reference systems unchanged.” See EVIDENCE.md for release IDs. The GitHub revision containing this document can be resolved with git log -1 --format=%H -- STATUS.md.
