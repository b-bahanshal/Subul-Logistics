# Subul Logistics Portal — Security Specification (Phase 0)

## 1. Data Invariants
1. Every `/userProfiles/{userId}` document belongs strictly to `request.auth.uid == userId`, contains no self-assigned role/admin field, and is readable only by the owner or a verified admin.
2. Every `/rfqRequests/{rfqId}` document must be created with `ownerId == request.auth.uid`, `ownerEmail == request.auth.token.email`, `status == 'submitted'`, `adminNote == ''`, and server timestamps `request.time`.
3. Regular clients can list only their own `rfqRequests` (`resource.data.ownerId == request.auth.uid`) and cannot transition `status`, edit `adminNote`, or alter `closed` records.
4. Only a verified admin (`email_verified == true` matching the bootstrapped owner email or present in `/admins/{uid}`) can view all `rfqRequests`, update `status`, or add `adminNote`.
5. `/admins/{userId}` cannot be written from client SDKs under any circumstance.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Profile Create**: Creating `/userProfiles/alice` while authenticated as `bob` -> `PERMISSION_DENIED`.
2. **Self-Assigned Admin Role on Profile Create**: Including `isAdmin: true` or `role: 'admin'` in `/userProfiles/bob` -> `PERMISSION_DENIED` (blocked by `hasOnly`).
3. **Unverified Email Access**: Calling write with `email_verified: false` matching admin email -> `PERMISSION_DENIED`.
4. **Shadow Field Injection on RFQ Create**: Adding `discountApproved: true` to `/rfqRequests/req1` -> `PERMISSION_DENIED` (blocked by `hasOnly`).
5. **RFQ Owner Spoofing**: Creating `/rfqRequests/req1` with `ownerId: 'victim_uid'` -> `PERMISSION_DENIED`.
6. **RFQ Status Shortcutting on Create**: Creating `/rfqRequests/req1` with `status: 'quoted'` -> `PERMISSION_DENIED`.
7. **RFQ Admin Note Tampering by Client**: Creating with non-empty `adminNote` or updating `adminNote` as non-admin -> `PERMISSION_DENIED`.
8. **Cross-User RFQ Read**: Reading `/rfqRequests/alice_req` as `bob` -> `PERMISSION_DENIED`.
9. **Blanket List Query**: Listing `/rfqRequests` without filtering `ownerId == uid` as non-admin -> `PERMISSION_DENIED`.
10. **Terminal State Mutation**: Client attempting to edit `details` after `status == 'closed'` -> `PERMISSION_DENIED`.
11. **Resource / ID Poisoning**: Document ID longer than 128 chars or containing invalid symbols, or `serviceTitles` > 10 items -> `PERMISSION_DENIED`.
12. **Client Timestamp Forgery**: Creating with `createdAt` different from `request.time` -> `PERMISSION_DENIED`.
