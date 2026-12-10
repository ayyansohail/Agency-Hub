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


## REQ-001 Clarify whether Managers can reopen Done tasks

- **Status** Open · Requirement clarification
- **Stories and requirement** US-07 and US-08 · FR-PRJ-07 · SRS section 7.3
- **Affected role** Project Manager
- **Environment** Hosted AgencyHub QA on 6 December 2026

### Steps to reproduce

1. Sign in as a Project Manager and open the task board.
2. Move a test task from **In Review** to **Done**.
3. Open that card’s status menu in the **Done** column and check whether **In Progress** is selectable.
4. Reload the board and check the task’s stored status.

### Earlier test plan expectation

Cases **US-07.029** and **US-07.051** expect the Project Manager to move the same task from **Done** to **In Progress**. After refresh, the task should remain **In Progress**, with no duplicate task created. [Acceptance test plan](workspace-test-cases.md#us-07-create-tasks-and-enforce-status-transitions)

### Hosted board behavior

The card’s status menu disables **In Progress** while the task is **Done**. The stored status remains **Done**, which matches the current project rules that make **Done** final.

### Decision needed

Confirm whether **Done** is final or Project Managers may reopen completed tasks. Align the acceptance cases and board rules with that decision.

### Evidence

[Hosted QA report, US-08 board and status transitions](qa-us-07-us-08-2026-12-06.md#us-08-board-and-status-transitions)

