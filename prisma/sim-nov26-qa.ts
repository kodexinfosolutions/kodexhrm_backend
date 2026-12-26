import 'dotenv/config';
import { PrismaClient, AttendanceStatus, StaffCategory, LeaveStatus, PunchMethod } from '@prisma/client';

const prisma = new PrismaClient();

const TARGET_MONTH = '2026-11';
const SIM_TAG = 'SIM-NOV26';

// Strict QA safety guard: never run unless explicitly confirmed for QA
function assertQaEnvironment() {
  const dbUrl = process.env.DATABASE_URL || '';
  if (!dbUrl) {
    throw new Error('ABORT: DATABASE_URL is not set.');
  }
  if (process.env.NODE_ENV === 'production' && process.env.SIM_ALLOW_DB !== 'true') {
    throw new Error('ABORT: Refusing to run in production mode without SIM_ALLOW_DB=true.');
  }
  if (process.env.SIM_ALLOW_DB !== 'true') {
    throw new Error(
      'ABORT (Safety Guard): Set SIM_ALLOW_DB=true to confirm this target database is QA and safe for SIM-NOV26 synthetic records.'
    );
  }
}

const SYNTHETIC_STAFF = [
  { employeeId: 'SIM-NOV26-001', name: 'SIM-NOV26 Aravind Kumar', department: 'Spinning', designation: 'Machine Operator', category: StaffCategory.PRODUCTION_OPERATOR, salary: 18000, pf: true, esi: true, ot: 12 },
  { employeeId: 'SIM-NOV26-002', name: 'SIM-NOV26 Meenakshi S', department: 'Weaving', designation: 'Senior Weaver', category: StaffCategory.PRODUCTION_OPERATOR, salary: 20500, pf: true, esi: true, ot: 8 },
  { employeeId: 'SIM-NOV26-003', name: 'SIM-NOV26 Karthik Raja', department: 'Dyeing & Bleaching', designation: 'Dyeing Supervisor', category: StaffCategory.PRODUCTION_SUPERVISOR, salary: 28000, pf: true, esi: false, ot: 6 },
  { employeeId: 'SIM-NOV26-004', name: 'SIM-NOV26 Priya Dharshini', department: 'Quality Control', designation: 'QC Inspector', category: StaffCategory.OFFICE_STAFF, salary: 22000, pf: true, esi: false, ot: 0 },
  { employeeId: 'SIM-NOV26-005', name: 'SIM-NOV26 Senthil Nathan', department: 'Maintenance', designation: 'Maintenance Technician', category: StaffCategory.MAINTENANCE_STAFF, salary: 19500, pf: true, esi: true, ot: 16 },
  { employeeId: 'SIM-NOV26-006', name: 'SIM-NOV26 Divya Bharathi', department: 'Stitching / Sewing', designation: 'Tailor Grade A', category: StaffCategory.PRODUCTION_OPERATOR, salary: 16500, pf: true, esi: true, ot: 10 },
  { employeeId: 'SIM-NOV26-007', name: 'SIM-NOV26 Vigneshwaran M', department: 'Cutting', designation: 'Master Cutter', category: StaffCategory.PRODUCTION_OPERATOR, salary: 21000, pf: true, esi: true, ot: 4 },
  { employeeId: 'SIM-NOV26-008', name: 'SIM-NOV26 Lakshmi Narayanan', department: 'Finishing & Packing', designation: 'Packing Supervisor', category: StaffCategory.PRODUCTION_SUPERVISOR, salary: 24500, pf: true, esi: false, ot: 5 },
  { employeeId: 'SIM-NOV26-009', name: 'SIM-NOV26 Ramesh Babu', department: 'Administration', designation: 'Security Guard', category: StaffCategory.NON_TEACHING_SECURITY, salary: 14000, pf: true, esi: true, ot: 0 },
  { employeeId: 'SIM-NOV26-010', name: 'SIM-NOV26 Anitha Raj', department: 'Human Resources', designation: 'HR Executive', category: StaffCategory.OFFICE_STAFF, salary: 30000, pf: true, esi: false, ot: 0 },
  { employeeId: 'SIM-NOV26-011', name: 'SIM-NOV26 Suresh K', department: 'Printing', designation: 'Printing Operator', category: StaffCategory.PRODUCTION_OPERATOR, salary: 17500, pf: true, esi: true, ot: 9 },
  { employeeId: 'SIM-NOV26-012', name: 'SIM-NOV26 Kavitha Devi', department: 'Stitching / Sewing', designation: 'Trainee Operator', category: StaffCategory.NON_TEACHING_TRAINEE, salary: 12000, pf: false, esi: false, ot: 0, isStipend: true },
  { employeeId: 'SIM-NOV26-013', name: 'SIM-NOV26 Manoj Kumar', department: 'Spinning', designation: 'New Joiner Operator', category: StaffCategory.PRODUCTION_OPERATOR, salary: 16000, pf: true, esi: true, ot: 2, joiningDate: new Date('2026-11-15') },
  { employeeId: 'SIM-NOV26-014', name: 'SIM-NOV26 Deepa Krishnan', department: 'Weaving', designation: 'Resigned Weaver', category: StaffCategory.PRODUCTION_OPERATOR, salary: 19000, pf: true, esi: true, ot: 0, relievingDate: new Date('2026-11-20') },
  { employeeId: 'SIM-NOV26-015', name: 'SIM-NOV26 Bala Murugan', department: 'Finance & Accounts', designation: 'Accounts Officer', category: StaffCategory.OFFICE_STAFF, salary: 34000, pf: true, esi: false, ot: 0 },
];

async function main() {
  assertQaEnvironment();
  console.log(`[${SIM_TAG}] Starting November 2026 QA Simulation...`);

  // 1. Ensure Departments exist (idempotent)
  const depts = Array.from(new Set(SYNTHETIC_STAFF.map((s) => s.department)));
  for (const name of depts) {
    await prisma.department.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  // 2. Ensure Shift exists (idempotent)
  const shift = await prisma.shift.upsert({
    where: { code: 'SIM-GS' },
    update: {},
    create: {
      name: 'SIM-NOV26 General Shift',
      code: 'SIM-GS',
      startTime: '08:30',
      endTime: '17:30',
      totalWorkingHours: 8,
      isActive: true,
    },
  });

  // 3. Upsert 15 synthetic employees + statutory profiles + shift assignments
  const createdStaff: any[] = [];
  for (const s of SYNTHETIC_STAFF) {
    const staff = await prisma.staff.upsert({
      where: { employeeId: s.employeeId },
      update: {
        name: s.name,
        department: s.department,
        designation: s.designation,
        category: s.category,
        salary: s.salary,
        isActive: !s.relievingDate,
        joiningDate: s.joiningDate || new Date('2025-04-01'),
        relievingDate: s.relievingDate || null,
      },
      create: {
        employeeId: s.employeeId,
        name: s.name,
        email: `${s.employeeId.toLowerCase()}@sim-qa.local`,
        phone: '9000000000',
        department: s.department,
        designation: s.designation,
        category: s.category,
        salary: s.salary,
        isActive: !s.relievingDate,
        joiningDate: s.joiningDate || new Date('2025-04-01'),
        relievingDate: s.relievingDate || null,
      },
    });

    await prisma.staffStatutory.upsert({
      where: { staffId: staff.id },
      update: {
        grossSalary: s.salary,
        basicSalary: Math.round(s.salary * 0.5),
        pfEnabled: s.pf,
        esiEnabled: s.esi,
        isStipend: Boolean(s.isStipend),
      },
      create: {
        staffId: staff.id,
        grossSalary: s.salary,
        basicSalary: Math.round(s.salary * 0.5),
        pfEnabled: s.pf,
        esiEnabled: s.esi,
        isStipend: Boolean(s.isStipend),
      },
    });

    createdStaff.push({ ...staff, simConfig: s });
  }

  // 4. Simulate 30 days of November 2026 attendance (2026-11-01 to 2026-11-30)
  for (const st of createdStaff) {
    for (let day = 1; day <= 30; day++) {
      const dateObj = new Date(Date.UTC(2026, 10, day)); // Nov = month 10
      const dow = dateObj.getUTCDay();
      let status: AttendanceStatus = AttendanceStatus.PRESENT;
      let overtimeHours = 0;

      if (dow === 0) {
        status = AttendanceStatus.WEEKLY_OFF;
      } else if (day === 10) {
        status = AttendanceStatus.HOLIDAY;
      } else if (st.simConfig.joiningDate && dateObj < st.simConfig.joiningDate) {
        status = AttendanceStatus.ABSENT;
      } else if (st.simConfig.relievingDate && dateObj > st.simConfig.relievingDate) {
        status = AttendanceStatus.ABSENT;
      } else if (day === 18 && st.employeeId === 'SIM-NOV26-004') {
        status = AttendanceStatus.HALF_DAY;
      } else if (day === 22 && st.employeeId === 'SIM-NOV26-006') {
        status = AttendanceStatus.LATE;
      } else if (day === 12 && st.employeeId === 'SIM-NOV26-001') {
        overtimeHours = st.simConfig.ot;
      }

      await prisma.attendance.upsert({
        where: { staffId_date: { staffId: st.id, date: dateObj } },
        update: { status, overtimeHours, punchMethod: PunchMethod.MANUAL, remarks: SIM_TAG },
        create: {
          staffId: st.id,
          date: dateObj,
          status,
          overtimeHours,
          punchMethod: PunchMethod.MANUAL,
          remarks: SIM_TAG,
        },
      });
    }
  }

  console.log(`[${SIM_TAG}] Created/updated ${createdStaff.length} staff and 30-day attendance for ${TARGET_MONTH}.`);
  console.log(`[${SIM_TAG}] Next: Trigger POST /erp/api/hr/payroll/generate { "month": "${TARGET_MONTH}" } in QA UI or API to generate payroll & payslips.`);
}

main()
  .catch((err) => {
    console.error(err.message || err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
