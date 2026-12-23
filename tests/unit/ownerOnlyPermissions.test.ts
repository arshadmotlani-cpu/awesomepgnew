/**
 * Owner decision (23 Dec 2026): permission granting and salary viewing/management
 * are Owner-only, and Managers must not be able to raise their own access.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { resolvePermissions } from '@/src/hair/lib/auth/permissionTypes';
import { nonOwnerTeamEditError } from '@/src/hair/lib/auth/teamManagementAccess';
import { employeeToHairAdmin } from '@/src/workforce/compat/hairAdminBridge';
import { permissionSatisfied } from '@/src/workforce/permissions/aliases';
import {
  nonOwnerProfileEditError,
  OWNER_ONLY_CAPABILITIES,
  restrictGrantsToRole,
} from '@/src/workforce/permissions/ownerOnly';
import { resolveEffectiveGrants } from '@/src/workforce/permissions/resolve';
import { codeTemplateForAccessRole } from '@/src/workforce/permissions/roleTemplates';

const read = (rel: string) => readFileSync(join(process.cwd(), rel), 'utf8');

/** A grant row that tries to give everything the Owner has. */
const everything = {
  usesRoleTemplate: false,
  permissions: [...codeTemplateForAccessRole('owner').permissions],
  maxBackdateDays: null,
};

describe('Owner-only rights cannot be granted to other roles', () => {
  for (const role of ['manager', 'biller', 'receptionist', 'staff'] as const) {
    it(`${role}: a custom override with every key still has none of them`, async () => {
      const grants = await resolveEffectiveGrants({
        engineId: 'fyh_salon',
        accessRole: role,
        grantRow: everything,
      });
      for (const capability of OWNER_ONLY_CAPABILITIES) {
        assert.equal(permissionSatisfied(grants.permissions, capability), false, capability);
      }
    });
  }

  it('staff.edit no longer implies permission management', () => {
    assert.equal(permissionSatisfied(['staff.edit'], 'permissions.manage'), false);
  });

  it('a manager session is not promoted to super_admin', () => {
    const employee = { id: 'e1', fullName: 'M', createdAt: new Date() } as never;
    const admin = employeeToHairAdmin(employee, codeTemplateForAccessRole('manager'));
    assert.equal(admin.role, 'admin');
    assert.equal(employeeToHairAdmin(employee, codeTemplateForAccessRole('owner')).role, 'super_admin');
  });

  it('manager keeps operational rights', () => {
    const { permissions } = codeTemplateForAccessRole('manager');
    for (const key of ['staff.view', 'staff.add', 'staff.edit', 'customers.view', 'billing.create_invoice', 'expenses.general.view']) {
      assert.equal(permissionSatisfied(permissions, key), true, key);
    }
  });

  it('owner with a customised staff.edit override can still manage permissions', () => {
    assert.ok(restrictGrantsToRole('owner', ['staff.edit']).includes('permissions.manage'));
  });
});

describe('non-owner profile edits', () => {
  const base = {
    actorEmployeeId: 'manager-1',
    target: { id: 'staff-1', accessRole: 'staff', email: 'a@example.com' },
    submitted: { accessRole: 'staff', email: 'a@example.com', password: '' },
  };

  it('allows ordinary detail changes', () => {
    assert.equal(nonOwnerProfileEditError(base), null);
  });

  it('blocks role changes, including on themselves', () => {
    assert.match(
      nonOwnerProfileEditError({
        ...base,
        target: { id: 'manager-1', accessRole: 'manager', email: 'm@example.com' },
        submitted: { accessRole: 'owner', email: 'm@example.com', password: '' },
      }) ?? '',
      /access roles/,
    );
  });

  it('blocks owner profiles, and other people’s password or login email', () => {
    assert.match(
      nonOwnerProfileEditError({ ...base, target: { ...base.target, accessRole: 'owner' } }) ?? '',
      /owner profile/,
    );
    assert.match(
      nonOwnerProfileEditError({ ...base, submitted: { ...base.submitted, password: 'secret1' } }) ?? '',
      /password/,
    );
    assert.match(
      nonOwnerProfileEditError({ ...base, submitted: { ...base.submitted, email: 'me@example.com' } }) ?? '',
      /login email/,
    );
  });
});

describe('non-owner team edits', () => {
  const base = {
    actorRole: 'manager' as const,
    isSelf: false,
    currentRole: 'biller' as const,
    nextRole: 'biller' as const,
    currentLocationIds: ['l1'],
    nextLocationIds: ['l1', 'l2'],
  };

  it('allows editing a front-desk member without changing the role', () => {
    assert.equal(nonOwnerTeamEditError(base), null);
  });

  it('blocks role changes, owners, peers and their own locations', () => {
    assert.ok(nonOwnerTeamEditError({ ...base, nextRole: 'manager' }));
    assert.ok(nonOwnerTeamEditError({ ...base, currentRole: 'owner', nextRole: 'owner' }));
    assert.ok(nonOwnerTeamEditError({ ...base, currentRole: 'manager', nextRole: 'manager' }));
    assert.ok(nonOwnerTeamEditError({ ...base, isSelf: true, currentRole: 'manager', nextRole: 'manager' }));
  });
});

describe('server wiring', () => {
  it('employee actions reject non-owner permission changes and pay fields', () => {
    const src = read('src/workforce/actions/employees.ts');
    assert.match(src, /Only the owner can change permissions/);
    assert.match(src, /nonOwnerProfileEditError\(/);
    assert.match(src, /permissions: viewerIsOwner && staffRights\.length/);
    assert.match(src, /viewerIsOwner \? await resolveQrCodeUrlFromForm\(formData\) : null/);
  });

  it('commission and incentives require salary management', () => {
    const src = read('src/workforce/actions/operations.ts');
    assert.equal(src.match(/requireWorkforcePermission\('finance\.manage_salary'\)/g)?.length, 2);
  });

  it('pay data is not sent to non-owners', () => {
    const profile = read('app/(hair)/fyh/(app)/staff/[employeeId]/page.tsx');
    assert.match(profile, /passwordHash: null/);
    assert.match(profile, /incentivePlan=\{canViewPay \? incentivePlan : null\}/);
    assert.match(read('app/(hair)/fyh/(app)/dashboard/revenue/page.tsx'), /canViewSalary\s*\?\s*fullReport/);
  });

  it('non-owners cannot invite an email that already has an account', () => {
    assert.match(read('src/hair/actions/team.ts'), /!isOwner && \(await emailAlreadyHasAccount/);
  });
});

describe('salary and attendance policy (23 Dec 2026)', () => {
  const holds = (role: 'owner' | 'manager' | 'biller' | 'receptionist' | 'staff', key: string) =>
    permissionSatisfied(codeTemplateForAccessRole(role).permissions, key);

  it('only the owner can view or manage any salary, including their own', () => {
    for (const key of ['finance.view_own_salary', 'payroll.own.salary.view', 'payroll.salary.view', 'finance.manage_salary']) {
      assert.equal(holds('owner', key), true, key);
      for (const role of ['manager', 'biller', 'receptionist', 'staff'] as const) {
        assert.equal(holds(role, key), false, `${role} ${key}`);
      }
    }
  });

  it('managers view and mark team attendance but cannot correct it', () => {
    assert.equal(holds('manager', 'attendance.staff.view'), true);
    assert.equal(holds('manager', 'attendance.staff.mark'), true);
    assert.equal(holds('manager', 'attendance.correct'), false);
    assert.equal(holds('manager', 'attendance.backdate'), false);
    assert.equal(holds('staff', 'attendance.staff.view'), false);
    assert.equal(holds('staff', 'attendance.staff.mark'), false);
    assert.equal(holds('owner', 'attendance.correct'), true);
  });

  it('commission is left out of performance data unless the caller may see pay', () => {
    assert.match(
      read('src/hair/services/staffPerformanceDashboard.ts'),
      /input\?\.includeCommission\s*\?/,
    );
    for (const caller of [
      'app/(hair)/fyh/(app)/dashboard/staff-performance/page.tsx',
      'src/hair/actions/staffPerformanceExport.ts',
    ]) {
      assert.match(read(caller), /includeCommission: await canViewTeamPayroll\(\)/);
    }
  });
});

describe('unchecking every right removes access', () => {
  it('does not fall back to the default admin preset', () => {
    const employee = { id: 'e1', fullName: 'B', createdAt: new Date() } as never;
    const admin = employeeToHairAdmin(employee, {
      ...codeTemplateForAccessRole('biller'),
      permissions: [],
    });
    assert.equal(resolvePermissions(admin).size, 0);
  });
});
