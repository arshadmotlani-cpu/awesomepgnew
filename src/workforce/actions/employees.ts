'use server';

import { revalidatePath } from 'next/cache';
import { getEmployeeDashboard } from '@/src/workforce/brains/employeeBrain';
import {
  createEmployee,
  setEmployeeReceiveBookings,
  updateEmployee,
} from '@/src/workforce/services/employees';
import { nonOwnerProfileEditError } from '@/src/workforce/permissions/ownerOnly';
import { buildDefaultIncentivePlan } from '@/src/workforce/lib/salonCompensationRules';
import { getIncentivePlan } from '@/src/workforce/services/incentivePlans';
import { requireWorkforcePermission } from '@/src/workforce/permissions/guards';
import {
  logWorkforceEmployeeDbError,
  sanitizeWorkforceEmployeeError,
} from '@/src/workforce/lib/workforceDbError';
import {
  persistEmployeeQrCodeUrl,
  persistEmployeeQrFromFile,
} from '@/src/workforce/lib/persistEmployeeQr';
import {
  isWorkforceEngineEnabled,
  WORKFORCE_ACCESS_ROLES,
  type WorkforceJobRole,
} from '@/src/workforce/types';
import { parseStaffRightsFromForm } from '@/src/workforce/permissions/parseStaffRights';
import { codeTemplateForAccessRole } from '@/src/workforce/permissions/roleTemplates';
import {
  parseBasicCreateHrDefaults,
  parseHrFieldsFromForm,
  parseScheduleDaysFromForm,
} from '@/src/workforce/actions/parseHrForm';
import {
  reconcileScheduleWithWeekOff,
  validateScheduleDays,
} from '@/src/workforce/lib/scheduleEditor';
import {
  isIncentivePlanActive,
  normalizeIncentivePlan,
} from '@/src/workforce/lib/incentiveRuleEngine';
import { resolveEmployeeCreateTenant } from '@/src/workforce/lib/resolveEmployeeTenant';

export type WorkforceActionState = { error?: string; success?: string; employeeId?: string };

function formStr(formData: FormData, key: string): string {
  return String(formData.get(key) ?? '').trim();
}

function parseAccessRole(raw: string): WorkforceJobRole {
  const value = raw || 'staff';
  if ((WORKFORCE_ACCESS_ROLES as readonly string[]).includes(value)) {
    return value as WorkforceJobRole;
  }
  return 'staff';
}

async function resolveQrCodeUrlFromForm(formData: FormData): Promise<string | null> {
  const stored = formStr(formData, 'qrCodeStoredUrl');
  if (stored) return persistEmployeeQrCodeUrl(stored);
  const file = formData.get('qrCodeFile');
  if (file instanceof File && file.size > 0) {
    return persistEmployeeQrFromFile(file);
  }
  const legacy = formStr(formData, 'qrCodeUrl');
  if (legacy) return persistEmployeeQrCodeUrl(legacy);
  return null;
}

export async function createWorkforceEmployeeAction(
  _prev: WorkforceActionState,
  formData: FormData,
): Promise<WorkforceActionState> {
  try {
    if (!isWorkforceEngineEnabled()) return { error: 'Workforce Engine is not enabled.' };
    const session = await requireWorkforcePermission('staff.add');
    const tenant = await resolveEmployeeCreateTenant(session);
    const accessRole = parseAccessRole(formStr(formData, 'accessRole'));
    const password = formStr(formData, 'password');
    const receiveBookings = formData.get('receiveBookings') === '1';

    const staffRights = parseStaffRightsFromForm(formData);
    const template = codeTemplateForAccessRole(accessRole);
    const maxBackdateDays = template.maxBackdateDays;

    const email = formStr(formData, 'email');
    if (!email) return { error: 'Email address is required.' };

    if (password && password.length > 0 && password.length < 6) {
      return { error: 'Password must be at least 6 characters.' };
    }

    const sessionDash = session?.workforceEmployeeId
      ? await getEmployeeDashboard(session.workforceEmployeeId, 'fyh_salon')
      : null;
    const viewerIsOwner =
      session?.admin.role === 'super_admin' ||
      sessionDash?.membership?.jobRole === 'owner';

    if (!viewerIsOwner && accessRole !== 'staff') {
      return { error: 'Only the owner can give a new employee a role other than Staff.' };
    }
    // Salary, bank details and incentive rules are Owner-only; others get the salon defaults.
    const hr = viewerIsOwner
      ? parseHrFieldsFromForm(formData, {
          canToggleIncentive: true,
          defaultIncentiveEnabled: true,
        })
      : {
          ...parseBasicCreateHrDefaults(formData),
          incentivePlan: buildDefaultIncentivePlan(true),
        };
    const scheduleDays = reconcileScheduleWithWeekOff(
      parseScheduleDaysFromForm(formData),
      hr.weekOffDays,
    );
    validateScheduleDays(scheduleDays);

    const qrCodeUrl = viewerIsOwner ? await resolveQrCodeUrlFromForm(formData) : null;

    const emp = await createEmployee({
      fullName: formStr(formData, 'fullName'),
      email,
      mobile: formStr(formData, 'mobile') || null,
      password: password || null,
      gender: (formStr(formData, 'gender') || 'unspecified') as 'unspecified',
      emergencyContact: formStr(formData, 'emergencyContact') || null,
      joiningDate: formStr(formData, 'joiningDate') || null,
      aadhaarNumber: formStr(formData, 'aadhaarNumber') || null,
      panNumber: formStr(formData, 'panNumber') || null,
      photoUrl: formStr(formData, 'photoUrl') || null,
      status: formStr(formData, 'status') === 'inactive' ? 'inactive' : 'active',
      accessRole,
      permissions: viewerIsOwner && staffRights.length ? staffRights : undefined,
      maxBackdateDays,
      receiveBookings,
      canLogin: password.length >= 6,
      actorEmployeeId: session.workforceEmployeeId ?? null,
      organizationId: tenant.organizationId,
      locationId: tenant.locationId,
      ...hr.employee,
      qrCodeUrl,
      salaryPaise: hr.employee.salaryPaise ?? 0,
      weekOffDays: hr.weekOffDays,
      scheduleDays,
      incentivePlan: hr.incentivePlan,
    });

    revalidatePath('/workforce');
    revalidatePath('/staff');
    revalidatePath('/appointments');
    return { success: 'Employee created.', employeeId: emp.id };
  } catch (e) {
    logWorkforceEmployeeDbError('createWorkforceEmployeeAction', e);
    return { error: sanitizeWorkforceEmployeeError(e, 'create') };
  }
}

export async function updateWorkforceEmployeeAction(
  _prev: WorkforceActionState,
  formData: FormData,
): Promise<WorkforceActionState> {
  try {
    if (!isWorkforceEngineEnabled()) return { error: 'Workforce Engine is not enabled.' };
    const session = await requireWorkforcePermission('staff.edit');
    const id = formStr(formData, 'employeeId');
    if (!id) return { error: 'Missing employee' };

    const section = formStr(formData, 'saveSection');
    const actorEmployeeId = session.workforceEmployeeId ?? null;
    const viewerDash = actorEmployeeId
      ? await getEmployeeDashboard(actorEmployeeId, 'fyh_salon')
      : null;
    const viewerIsOwner =
      session.admin.role === 'super_admin' || viewerDash?.membership?.jobRole === 'owner';

    if (section === 'credentials' || section === 'salary') {
      await requireWorkforcePermission('staff.view_financials');
    }

    if (section === 'credentials') {
      const qrCodeUrl = await resolveQrCodeUrlFromForm(formData);
      const hr = parseHrFieldsFromForm(formData, { canToggleIncentive: false });
      await updateEmployee(id, {
        bankAccountHolderName: hr.employee.bankAccountHolderName,
        bankName: hr.employee.bankName,
        accountNumber: hr.employee.accountNumber,
        ifscCode: hr.employee.ifscCode,
        upiId: hr.employee.upiId,
        primaryPaymentMethod: hr.employee.primaryPaymentMethod,
        ...(qrCodeUrl ? { qrCodeUrl } : {}),
        actorEmployeeId,
      });
    } else if (section === 'schedule') {
      const tenant = await resolveEmployeeCreateTenant(session);
      const hr = parseHrFieldsFromForm(formData, { canToggleIncentive: false });
      const scheduleDays = reconcileScheduleWithWeekOff(
        parseScheduleDaysFromForm(formData),
        hr.weekOffDays,
      );
      validateScheduleDays(scheduleDays);
      await updateEmployee(id, {
        weekOffDays: hr.weekOffDays,
        scheduleDays,
        organizationId: tenant.organizationId,
        locationId: tenant.locationId,
        actorEmployeeId,
      });
    } else if (section === 'salary') {
      const existingPlan = await getIncentivePlan(id, 'fyh_salon');
      const existingNormalized = existingPlan
        ? normalizeIncentivePlan(existingPlan.planType, existingPlan.config)
        : null;
      const hr = parseHrFieldsFromForm(formData, {
        canToggleIncentive: viewerIsOwner,
        defaultIncentiveEnabled: existingPlan
          ? isIncentivePlanActive(existingPlan.planType, existingPlan.config)
          : true,
        existingIncentiveConfig: existingNormalized,
      });
      await updateEmployee(id, {
        salaryPaise: hr.employee.salaryPaise,
        salaryFrequency: 'monthly',
        incentivePlan: hr.incentivePlan,
        actorEmployeeId,
      });
    } else if (section === 'rights') {
      if (!viewerIsOwner) return { error: 'Only the owner can change permissions.' };
      const accessRole = parseAccessRole(formStr(formData, 'accessRole'));
      const perms = parseStaffRightsFromForm(formData);
      const template = codeTemplateForAccessRole(accessRole);
      await updateEmployee(id, {
        accessRole,
        permissions: perms,
        permissionsOverride: true,
        receiveBookings: perms.includes('appointments.bookable'),
        maxBackdateDays: template.maxBackdateDays,
        actorEmployeeId,
      });
    } else if (!viewerIsOwner) {
      const target = await getEmployeeDashboard(id, 'fyh_salon');
      if (!target?.membership) return { error: 'Missing employee' };
      const password = formStr(formData, 'password');
      const denied = nonOwnerProfileEditError({
        actorEmployeeId,
        target: {
          id,
          accessRole: target.membership.jobRole,
          email: target.employee.email,
        },
        submitted: {
          accessRole: formStr(formData, 'accessRole'),
          email: formStr(formData, 'email'),
          password,
        },
      });
      if (denied) return { error: denied };
      const isSelf = id === actorEmployeeId;
      await updateEmployee(id, {
        fullName: formStr(formData, 'fullName') || undefined,
        ...(isSelf ? { email: formStr(formData, 'email') || null } : {}),
        mobile: formStr(formData, 'mobile') || null,
        ...(isSelf && password.length >= 6 ? { password, canLogin: true } : {}),
        gender: (formStr(formData, 'gender') || undefined) as 'unspecified' | undefined,
        emergencyContact: formStr(formData, 'emergencyContact') || null,
        joiningDate: formStr(formData, 'joiningDate') || null,
        aadhaarNumber: formStr(formData, 'aadhaarNumber') || null,
        panNumber: formStr(formData, 'panNumber') || null,
        status: formStr(formData, 'status') === 'inactive' ? 'inactive' : 'active',
        actorEmployeeId,
      });
      await setEmployeeReceiveBookings(
        id,
        formData.get('receiveBookings') === '1',
        actorEmployeeId,
      );
    } else {
      const accessRole = parseAccessRole(formStr(formData, 'accessRole'));
      const password = formStr(formData, 'password');
      const receiveBookings = formData.get('receiveBookings') === '1';
      const template = codeTemplateForAccessRole(accessRole);
      await updateEmployee(id, {
        fullName: formStr(formData, 'fullName') || undefined,
        email: formStr(formData, 'email') || null,
        mobile: formStr(formData, 'mobile') || null,
        ...(password.length >= 6 ? { password, canLogin: true } : {}),
        gender: (formStr(formData, 'gender') || undefined) as 'unspecified' | undefined,
        emergencyContact: formStr(formData, 'emergencyContact') || null,
        joiningDate: formStr(formData, 'joiningDate') || null,
        aadhaarNumber: formStr(formData, 'aadhaarNumber') || null,
        panNumber: formStr(formData, 'panNumber') || null,
        status: formStr(formData, 'status') === 'inactive' ? 'inactive' : 'active',
        accessRole,
        maxBackdateDays: template.maxBackdateDays,
        receiveBookings,
        actorEmployeeId,
      });
    }

    revalidatePath('/workforce');
    revalidatePath('/staff');
    revalidatePath(`/staff/${id}`);
    revalidatePath('/dashboard', 'layout');
    revalidatePath('/customers', 'layout');
    revalidatePath('/appointments', 'layout');
    revalidatePath('/billing', 'layout');
    revalidatePath('/expenses', 'layout');
    revalidatePath('/reports', 'layout');
    revalidatePath('/settings', 'layout');

    const successBySection: Record<string, string> = {
      'staff-details': 'Staff details saved.',
      credentials: 'Credentials saved.',
      salary: 'Salary and incentives saved.',
      rights: 'Permissions saved.',
      schedule: 'Schedule saved.',
    };
    return { success: successBySection[section] ?? 'Employee updated.' };
  } catch (e) {
    logWorkforceEmployeeDbError('updateWorkforceEmployeeAction', e);
    return { error: sanitizeWorkforceEmployeeError(e, 'update') };
  }
}
