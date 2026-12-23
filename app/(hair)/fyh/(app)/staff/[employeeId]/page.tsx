import { notFound } from 'next/navigation';
import { getEmployeeDashboard } from '@/src/workforce/brains/employeeBrain';
import { EmployeeProfilePanel } from '@/src/workforce/components/EmployeeProfilePanel';
import { getIncentivePlan } from '@/src/workforce/services/incentivePlans';
import { computeSalonPeriodIncentive } from '@/src/workforce/services/salonIncentive';
import { resolvePreviousMonthPeriod } from '@/src/workforce/lib/payrollPeriod';
import { weekOffDaysFromSchedule } from '@/src/workforce/lib/weekOff';
import {
  canEditStaffProfiles,
  canViewStaffFinancialProfiles,
  requireStaffManagementAccess,
} from '@/src/hair/lib/auth/staffManagementAccess';
import { getHairSession } from '@/src/hair/lib/auth/session';
import { isWorkforceEngineEnabled } from '@/src/workforce/types';

type Props = {
  params: Promise<{ employeeId: string }>;
};

export default async function EmployeeProfilePage({ params }: Props) {
  if (!isWorkforceEngineEnabled()) notFound();

  const { employeeId } = await params;
  const access = await requireStaffManagementAccess();
  const session = await getHairSession();
  const viewerDash = session?.workforceEmployeeId
    ? await getEmployeeDashboard(session.workforceEmployeeId, 'fyh_salon')
    : null;

  const dash = await getEmployeeDashboard(employeeId, 'fyh_salon');
  if (!dash?.employee || !dash.membership || !dash.grants) notFound();

  const incentivePlan = await getIncentivePlan(employeeId, 'fyh_salon');
  const weekOffDays = weekOffDaysFromSchedule(dash.schedule);
  const canEdit = canEditStaffProfiles(access);
  const viewerIsOwner =
    access.grants === null || viewerDash?.membership?.jobRole === 'owner';
  const canViewPay = canViewStaffFinancialProfiles(access);

  const prevPeriod = resolvePreviousMonthPeriod();
  const periodIncentive = await computeSalonPeriodIncentive({
    employeeId,
    periodStart: prevPeriod.periodStart,
    periodEnd: prevPeriod.periodEnd,
    engineId: 'fyh_salon',
  });

  const scheduleDays = dash.schedule.map((row) => ({
    dayOfWeek: row.dayOfWeek,
    startTime: row.startTime,
    endTime: row.endTime,
    isOff: Boolean(row.isOff),
  }));

  // Everything passed below reaches the browser: never the password hash, and pay only for the Owner.
  const employee = {
    ...dash.employee,
    passwordHash: null,
    ...(canViewPay
      ? {}
      : {
          salaryPaise: 0,
          salaryEffectiveFrom: null,
          bankAccountHolderName: null,
          bankName: null,
          accountNumber: null,
          ifscCode: null,
          upiId: null,
          qrCodeUrl: null,
        }),
  };

  return (
    <EmployeeProfilePanel
      employee={employee}
      viewerIsOwner={viewerIsOwner}
      isSelf={session?.workforceEmployeeId === employeeId}
      membership={dash.membership}
      grants={dash.grants}
      incentivePlan={canViewPay ? incentivePlan : null}
      weekOffDays={weekOffDays}
      canEdit={canEdit}
      canToggleIncentive={viewerIsOwner}
      periodIncentive={canViewPay ? periodIncentive : null}
      scheduleDays={scheduleDays}
    />
  );
}
