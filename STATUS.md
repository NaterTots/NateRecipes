# Phase 1 · 2026-12-14 · Awaiting Phase 1 approval

[Private Nate’s Recipes](https://nates-recipes.naterworks.chatgpt.site) is deployed. The production plugin is installed with a connection grant. The hosted store contains two synthetic recipes at revision 3. No real records, shared databases, external paid dependencies or changes to either reference system.

|Gate|Result|
|---|---|
|Audit, build, schema, native publication, Git tree comparison|PASS|
|Local SQLite mutation, fault, retry, restore and Worker boundary tests|PASS|
|Private anonymous, forged header and cross-site requests|PASS|
|Desktop and Android device acceptance|PASS. Owner confirmed all six steps on both devices, including fresh-chat persistence and automatic production plugin selection. Native approval counts were not recorded.|
|Hosted synthetic export and clean local restore|PASS. A hosted-to-hosted restore remains untested.|
|Signed-in non-owner, public dispatch header handling and anonymous hosted display|WAIVED by owner. Public audience behavior remains unverified. No temporary Site or second account required.|
|Owner authorization v2|Deployed. Verified email and pinned Site user ID digest required together. Local positive and negative checks passed. Live private denials passed. Native owner calls were observed on v1 only.|
|Account usage remaining and exact legacy deploy SHA|Unverified|

**Phase 1 approval gate.** Keep production private and synthetic until authorized otherwise. No Phase 2 work, migration or retirement is authorized. See EVIDENCE.md for the v2 deployment.
