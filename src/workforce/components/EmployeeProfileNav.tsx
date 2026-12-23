'use client';

import { cn } from '@/src/hair/lib/utils';

export const EMPLOYEE_PROFILE_SECTIONS = [
  { id: 'staff-details', label: 'Staff Details' },
  { id: 'credentials', label: 'Credentials' },
  { id: 'salary', label: 'Salary & Incentives' },
  { id: 'rights', label: 'Staff Rights' },
  { id: 'schedule', label: 'Shift Schedule' },
] as const;

export type EmployeeProfileSectionId = (typeof EMPLOYEE_PROFILE_SECTIONS)[number]['id'];

/** Tabs for anyone other than the Owner: no pay, bank or permission sections. */
export const NON_OWNER_PROFILE_SECTION_IDS: readonly EmployeeProfileSectionId[] = [
  'staff-details',
  'schedule',
];

export function EmployeeProfileNav({
  active,
  onChange,
  sectionIds,
}: {
  active: EmployeeProfileSectionId;
  onChange: (id: EmployeeProfileSectionId) => void;
  /** Limit the tabs shown; all sections when omitted. */
  sectionIds?: readonly EmployeeProfileSectionId[];
}) {
  return (
    <nav
      className="flex flex-wrap gap-1 border-b border-[color:var(--fyh-border)] pb-2"
      aria-label="Employee profile sections"
    >
      {EMPLOYEE_PROFILE_SECTIONS.filter(
        (section) => !sectionIds || sectionIds.includes(section.id),
      ).map((section) => {
        const isActive = active === section.id;
        return (
          <button
            key={section.id}
            type="button"
            onClick={() => onChange(section.id)}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'rounded-xl px-3 py-2 text-sm font-medium transition',
              isActive
                ? 'bg-[color:var(--fyh-nav-active-bg)] font-semibold text-fyh-text shadow-[inset_2px_0_0_var(--fyh-accent)]'
                : 'text-fyh-text-secondary hover:bg-white/6 hover:text-fyh-text',
            )}
          >
            {section.label}
          </button>
        );
      })}
    </nav>
  );
}
