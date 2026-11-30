import assert from 'node:assert/strict';
import { db } from './db';
import {
  acceptInvitation,
  passwordResetToken,
  resetPasswordWithToken,
  verifyPasswordResetToken,
  authenticateTeamMember,
  createInvitation,
  deleteInvitation,
  deleteMember,
  hashPassword,
  hashToken,
  listAuditLogs,
  resendInvitation,
  revokeInvitation,
  setMemberStatus,
  updateMemberRole,
} from './team';
import { hasPermissionRule } from './rbac';

process.env.SESSION_SECRET ||= 'x'.repeat(40); // reset links are signed with it; read at call time

type DbRow = Record<string, unknown>;

async function runTests() {
  console.log('--- Running Team Management & RBAC Comprehensive Test Suite ---');
  const d = db();

  // Clean test tables to ensure repeatable state
  await d.prepare("DELETE FROM team_audit_logs WHERE target_email LIKE '%@test.local'").run();
  await d.prepare("DELETE FROM team_invitations WHERE email LIKE '%@test.local'").run();
  await d.prepare("DELETE FROM team_members WHERE email LIKE '%@test.local'").run();

  // Pre-requisite: ensure an initial owner exists for test isolation
  const initialOwnerPw = hashPassword('OwnerSecret123!');
  await d
    .prepare(
      "INSERT OR IGNORE INTO team_members (name, email, password_hash, role, permissions, status) VALUES ('Initial Owner', 'owner@test.local', ?, 'owner', '[]', 'active')"
    )
    .run(initialOwnerPw);

  const owner = (await d.prepare("SELECT * FROM team_members WHERE email = 'owner@test.local'").get()) as DbRow | undefined;
  assert(owner, 'Initial owner must exist');

  // 1. Admin can invite a member
  console.log('Test 1: Admin can invite a member...');
  const invRes = await createInvitation({
    email: 'staff1@test.local',
    role: 'staff',
    permissions: ['products.view', 'orders.view'],
    actorId: owner.id as number,
    actorEmail: owner.email as string,
    clientIp: '127.0.0.1',
  });
  assert.equal(invRes.ok, true, 'Invitation creation should succeed');
  if (!invRes.ok) return;
  // No RESEND_API_KEY in tests, so the caller must be told the mail was NOT sent (the panel then shows the copy link).
  assert.equal(invRes.emailed, false, 'emailed must report real delivery, not an assumption');
  const rawToken = invRes.rawToken;
  assert(rawToken, 'Raw token must be returned upon creation');

  // Verify token in database is hashed (raw token never stored)
  const tokenHash = hashToken(rawToken);
  const storedInv = (await d
    .prepare('SELECT * FROM team_invitations WHERE token_hash = ?')
    .get(tokenHash)) as DbRow | undefined;
  assert(storedInv, 'Invitation must be saved in database with SHA-256 hash');
  assert.equal(storedInv.email, 'staff1@test.local');
  assert.equal(storedInv.status, 'pending');
  assert.notEqual(storedInv.token_hash, rawToken, 'Stored token must NOT be raw token');

  // 1b. Store Owner with actorId 0 (Store Password / Clerk login) can invite without foreign key error
  console.log('Test 1b: Store Owner with actorId: 0 can invite...');
  const ownerInvRes = await createInvitation({
    email: 'staff_from_owner@test.local',
    role: 'staff',
    permissions: ['products.view'],
    actorId: 0,
    actorEmail: 'owner@khaddarvirsa.store',
    clientIp: '127.0.0.1',
  });
  assert.equal(ownerInvRes.ok, true, 'Invitation by store owner (actorId 0) must succeed');
  if (ownerInvRes.ok) {
    const ownerStoredInv = (await d
      .prepare('SELECT invited_by FROM team_invitations WHERE email = ?')
      .get('staff_from_owner@test.local')) as DbRow | undefined;
    assert.equal(ownerStoredInv?.invited_by, null, 'invited_by must be null when invited by store owner');
  }

  // 2. Audit log was recorded
  console.log('Test 2: Audit log was recorded...');
  const logs = await listAuditLogs(10);
  const inviteLog = logs.find((l) => l.action === 'invite_sent' && l.target_email === 'staff1@test.local');
  assert(inviteLog, 'Audit log entry for invite_sent must exist');
  assert.equal(inviteLog.actor_email, owner.email);

  // 3. Valid invitation can be accepted
  console.log('Test 3: Valid invitation can be accepted...');
  const acceptRes = await acceptInvitation(rawToken, {
    name: 'Staff One',
    password: 'Password123!',
    clientIp: '127.0.0.1',
  });
  assert.equal(acceptRes.ok, true, 'Accepting valid invitation should succeed');
  if (!acceptRes.ok) return;

  const staffMember = acceptRes.member;
  assert.equal(staffMember.email, 'staff1@test.local');
  assert.equal(staffMember.role, 'staff');
  assert.equal(staffMember.status, 'active');

  // Verify invitation is marked accepted
  const updatedInv = (await d.prepare('SELECT status FROM team_invitations WHERE id = ?').get(storedInv.id as number)) as DbRow;
  assert.equal(updatedInv.status, 'accepted');

  // Verify staff can authenticate
  const authRes = await authenticateTeamMember('staff1@test.local', 'Password123!');
  assert.equal(authRes.ok, true, 'Authenticated team member should succeed');

  // Verify bad password fails
  const badAuth = await authenticateTeamMember('staff1@test.local', 'WrongPassword!');
  assert.equal(badAuth.ok, false, 'Invalid password must be rejected');

  // 4. Expired invitation cannot be accepted
  console.log('Test 4: Expired invitation cannot be accepted...');
  const expInv = await createInvitation({
    email: 'expired@test.local',
    role: 'manager',
    actorId: owner.id as number,
    actorEmail: owner.email as string,
  });
  assert.equal(expInv.ok, true);
  if (!expInv.ok) return;

  // Manually backdate expiration to 2 days ago
  await d
    .prepare("UPDATE team_invitations SET expires_at = datetime('now', '-2 days') WHERE id = ?")
    .run(expInv.invitation.id);

  const expAccept = await acceptInvitation(expInv.rawToken, {
    name: 'Expired User',
    password: 'Password123!',
  });
  assert.equal(expAccept.ok, false, 'Expired invitation must not be accepted');
  assert.match(expAccept.error, /expired/i);

  // 5. Revoked invitation cannot be accepted
  console.log('Test 5: Revoked invitation cannot be accepted...');
  const revInv = await createInvitation({
    email: 'revoked@test.local',
    role: 'staff',
    actorId: owner.id as number,
    actorEmail: owner.email as string,
  });
  assert.equal(revInv.ok, true);
  if (!revInv.ok) return;

  const revAction = await revokeInvitation(revInv.invitation.id, {
    actorId: owner.id as number,
    actorEmail: owner.email as string,
  });
  assert.equal(revAction.ok, true);

  const revAccept = await acceptInvitation(revInv.rawToken, {
    name: 'Revoked User',
    password: 'Password123!',
  });
  assert.equal(revAccept.ok, false, 'Revoked invitation must not be accepted');
  assert.match(revAccept.error, /revoked/i);

  // 6. Duplicate invitations are handled correctly
  console.log('Test 6: Duplicate invitations handled correctly...');
  // A. Already existing active member cannot be invited again
  const dupMemberInv = await createInvitation({
    email: 'staff1@test.local',
    role: 'staff',
    actorId: owner.id as number,
    actorEmail: owner.email as string,
  });
  assert.equal(dupMemberInv.ok, false, 'Inviting an existing active member must fail');
  assert.match(dupMemberInv.error, /already exists/i);

  // B. Creating an invitation when a pending one already exists revokes the older pending one
  const pending1 = await createInvitation({
    email: 'pending_dup@test.local',
    role: 'staff',
    actorId: owner.id as number,
    actorEmail: owner.email as string,
  });
  assert.equal(pending1.ok, true);
  if (!pending1.ok) return;

  const pending2 = await createInvitation({
    email: 'pending_dup@test.local',
    role: 'manager',
    actorId: owner.id as number,
    actorEmail: owner.email as string,
  });
  assert.equal(pending2.ok, true);
  if (!pending2.ok) return;

  // The first invitation must now be marked revoked
  const firstInvRow = (await d.prepare('SELECT status FROM team_invitations WHERE id = ?').get(pending1.invitation.id)) as DbRow;
  assert.equal(firstInvRow.status, 'revoked', 'First invitation must be automatically revoked upon duplicate');

  // 7. Resend invitation works and generates a new token
  console.log('Test 7: Resend invitation generates fresh token...');
  const resendRes = await resendInvitation(pending2.invitation.id, {
    actorId: owner.id as number,
    actorEmail: owner.email as string,
  });
  assert.equal(resendRes.ok, true);
  if (resendRes.ok) {
    assert.notEqual(resendRes.rawToken, pending2.rawToken, 'Resent token must be freshly generated');
    assert.equal(resendRes.emailed, false, 'Resend must report real delivery');
    assert.equal(resendRes.email, 'pending_dup@test.local', 'Resend must return the recipient for the panel banner');
  }

  // 8. Staff cannot access restricted admin permissions
  console.log('Test 8: Staff permissions are properly restricted...');
  assert.equal(hasPermissionRule('staff', [], 'products.view'), true);
  assert.equal(hasPermissionRule('staff', [], 'settings.manage'), false);
  assert.equal(hasPermissionRule('staff', [], 'team.manage'), false);
  assert.equal(hasPermissionRule('staff', [], 'team.invite'), false);

  // 9. Permissions update correctly
  console.log('Test 9: Updating role and permissions...');
  const updateRes = await updateMemberRole(staffMember.id, {
    role: 'manager',
    permissions: ['analytics.view', 'orders.edit'],
    actorId: owner.id as number,
    actorEmail: owner.email as string,
  });
  assert.equal(updateRes.ok, true);
  const updatedMember = (await d.prepare('SELECT role, permissions FROM team_members WHERE id = ?').get(staffMember.id)) as DbRow;
  assert.equal(updatedMember.role, 'manager');

  // 10. Suspended members cannot authenticate / access resources
  console.log('Test 10: Suspended member enforcement...');
  const suspendRes = await setMemberStatus(staffMember.id, 'suspended', {
    actorId: owner.id as number,
    actorEmail: owner.email as string,
  });
  assert.equal(suspendRes.ok, true);

  const authSuspended = await authenticateTeamMember('staff1@test.local', 'Password123!');
  assert.equal(authSuspended.ok, false, 'Suspended member must be blocked from logging in');
  assert.match(authSuspended.error, /suspended/i);

  // Reactivate
  const reactivateRes = await setMemberStatus(staffMember.id, 'active', {
    actorId: owner.id as number,
    actorEmail: owner.email as string,
  });
  assert.equal(reactivateRes.ok, true);

  // 11. Removed members lose team access
  console.log('Test 11: Member deletion...');
  const delRes = await deleteMember(staffMember.id, {
    actorId: owner.id as number,
    actorEmail: owner.email as string,
  });
  assert.equal(delRes.ok, true);

  const postDeleteAuth = await authenticateTeamMember('staff1@test.local', 'Password123!');
  assert.equal(postDeleteAuth.ok, false, 'Deleted member cannot authenticate');

  // 12. Owner privileges cannot be removed accidentally
  console.log('Test 12: Owner protection checks...');
  // A. Cannot suspend owner
  const suspendOwner = await setMemberStatus(owner.id as number, 'suspended', {
    actorId: owner.id as number,
    actorEmail: owner.email as string,
  });
  assert.equal(suspendOwner.ok, false, 'Owner cannot be suspended');

  // B. Cannot delete owner
  const deleteOwner = await deleteMember(owner.id as number, {
    actorId: owner.id as number,
    actorEmail: owner.email as string,
  });
  assert.equal(deleteOwner.ok, false, 'Owner cannot be deleted');

  // C. Cannot demote the only owner
  const demoteOwner = await updateMemberRole(owner.id as number, {
    role: 'admin',
    actorId: owner.id as number,
    actorEmail: owner.email as string,
  });
  assert.equal(demoteOwner.ok, false, 'Cannot demote the last remaining owner');

  // 13. Password reset links
  console.log('Test 13: Password reset links...');
  const resetRow = (await d
    .prepare('SELECT id, password_hash FROM team_members WHERE id = ?')
    .get(owner.id as number)) as { id: number; password_hash: string | null };

  const goodToken = passwordResetToken(resetRow);
  assert.equal((await verifyPasswordResetToken(goodToken))?.id, resetRow.id, 'A fresh link must resolve to its member');
  assert.equal(await verifyPasswordResetToken(goodToken.slice(0, -1) + 'z'), null, 'A tampered signature must fail');
  assert.equal(await verifyPasswordResetToken(passwordResetToken(resetRow, -60)), null, 'An expired link must fail');
  assert.equal(await verifyPasswordResetToken('999999.9999999999.nope'), null, 'An unknown member must fail');

  const tooShort = await resetPasswordWithToken(goodToken, 'short');
  assert.equal(tooShort.ok, false, 'Passwords under 8 characters must be rejected');

  const done = await resetPasswordWithToken(goodToken, 'BrandNewPass456!');
  assert.equal(done.ok, true, 'A valid link must set the new password');
  assert.equal((await authenticateTeamMember(owner.email as string, 'BrandNewPass456!')).ok, true, 'New password must work');
  assert.equal((await authenticateTeamMember(owner.email as string, 'OwnerSecret123!')).ok, false, 'Old password must stop working');
  assert.equal(await verifyPasswordResetToken(goodToken), null, 'A used link must not work twice');

  // 14. SuperAdmin can revoke access and remove team members
  console.log('Test 14: SuperAdmin revoking access, removing members, and deleting invitations...');
  // Create a member to test with
  const testMemberPw = hashPassword('TestMember123!');
  const insMember = await d.prepare(
    "INSERT INTO team_members (name, email, password_hash, role, permissions, status) VALUES ('Test Revoke', 'revoke_target@test.local', ?, 'staff', '[]', 'active')"
  ).run(testMemberPw);
  const targetId = Number(insMember.lastInsertRowid);

  // SuperAdmin (actorId 0, role owner) revokes access
  const revokeAccessRes = await setMemberStatus(targetId, 'suspended', {
    actorId: 0,
    actorEmail: 'owner@khaddarvirsa.store',
    actorRole: 'owner',
  });
  assert.equal(revokeAccessRes.ok, true, 'SuperAdmin must be able to revoke member access');
  const suspendedCheck = (await d.prepare('SELECT status FROM team_members WHERE id = ?').get(targetId)) as DbRow;
  assert.equal(suspendedCheck.status, 'suspended');

  // SuperAdmin removes member from team
  const removeRes = await deleteMember(targetId, {
    actorId: 0,
    actorEmail: 'owner@khaddarvirsa.store',
    actorRole: 'owner',
  });
  assert.equal(removeRes.ok, true, 'SuperAdmin must be able to remove member from team');
  const removedCheck = await d.prepare('SELECT 1 FROM team_members WHERE id = ?').get(targetId);
  assert.equal(removedCheck, undefined, 'Member should be deleted');

  // SuperAdmin deletes an invitation record
  const testInv = await createInvitation({
    email: 'del_inv@test.local',
    role: 'staff',
    actorId: 0,
    actorEmail: 'owner@khaddarvirsa.store',
  });
  if (testInv.ok) {
    const delInvRes = await deleteInvitation(testInv.invitation.id, {
      actorId: 0,
      actorEmail: 'owner@khaddarvirsa.store',
    });
    assert.equal(delInvRes.ok, true, 'SuperAdmin can delete an invitation record');
  }

  // Clean test records
  await d.prepare("DELETE FROM team_audit_logs WHERE target_email LIKE '%@test.local'").run();
  await d.prepare("DELETE FROM team_invitations WHERE email LIKE '%@test.local'").run();
  await d.prepare("DELETE FROM team_members WHERE email LIKE '%@test.local'").run();

  console.log('--- All 14 Team Management Integration & Security Tests Passed (100% OK) ---');
}

runTests().catch((e) => {
  console.error('Test failure:', e);
  process.exit(1);
});
