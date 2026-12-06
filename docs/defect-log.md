# Defect log

## DEF-001 Used invitation links lack replacement instructions

- **Status** Open
- **Story and requirement** US-02 · FR-AUTH-04
- **Affected invitee roles** Project Manager, Employee, and Client
- **Environment** Hosted AgencyHub QA on 6 December 2026

### Steps to reproduce

1. Sign in as an Owner or Project Manager and send an invitation to a test recipient. Select a client company for a Client invitation.
2. Open the invitation as the intended recipient and complete acceptance.
3. Reopen the original invitation link and read the message on the page.
4. Repeat for Project Manager, Employee, and Client invitations.

### Expected behavior

The page explains that the invitation has already been used and tells the recipient how to request a fresh link from the person who invited them. The original link remains unusable.

### Actual behavior

The page says the invitation has already been used, offers a link to sign in, and prevents a second acceptance. It gives no instructions for requesting a replacement. This occurred for all three affected roles.

### Evidence

[Hosted QA report, defects and blockers](qa-us-02-us-03-us-28-2026-12-06.md#defects-and-blockers)
