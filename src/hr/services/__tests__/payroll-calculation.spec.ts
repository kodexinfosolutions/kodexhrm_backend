import { PayrollCalculationService } from '../payroll-calculation.service';

describe('PayrollCalculationService', () => {
  const service = new PayrollCalculationService();

  const defaultPf = { enabled: true, employeeRate: 12, employerRate: 12, wageLimit: 15000 };
  const defaultEsi = { enabled: true, employeeRate: 0.75, employerRate: 3.25, wageLimit: 21000, dailyWageThreshold: 176 };

  it('calculates Abdul (KDX20260001) correctly with 25 working days and 2 LOP days', () => {
    const res = service.calculate({
      monthlyGross: 37000,
      monthlyBasic: 18500,
      monthlyDa: 0,
      monthlyHra: 11100,
      configuredWorkingDays: 25,
      presentDays: 23,
      halfDays: 0,
      pfConfig: defaultPf,
      esiConfig: defaultEsi,
      employeeEligibility: { pfEligible: false, esiEligible: false },
    });
    expect(res.dailyRate).toBe(1480);
    expect(res.lopDays).toBe(2);
    expect(res.lopDeduction).toBe(2960);
    expect(res.earnedGross).toBe(34040);
    expect(res.employeePf).toBe(0);
    expect(res.employeeEsi).toBe(0);
    expect(res.totalEmployeeDeductions).toBe(0);
    expect(res.netPayable).toBe(34040);
  });

  it('calculates M. Shalini (KDX20260002) preserving monthly Basic/HRA and applying LOP-adjusted PF/ESI', () => {
    const res = service.calculate({
      monthlyGross: 9500,
      monthlyBasic: 4750,
      monthlyDa: 0,
      monthlyHra: 2850,
      configuredWorkingDays: 25,
      presentDays: 23,
      halfDays: 0,
      pfConfig: defaultPf,
      esiConfig: defaultEsi,
      employeeEligibility: { pfEligible: true, esiEligible: true },
    });
    expect(res.monthlyBasic).toBe(4750);
    expect(res.monthlyHra).toBe(2850);
    expect(res.earnedGross).toBe(8740);
    expect(res.earnedBasic).toBe(4370);
    expect(res.pfBase).toBe(4370);
    expect(res.employeePf).toBe(524);
    expect(res.employerPf).toBe(524);
    expect(res.esiBase).toBe(8740);
    expect(res.employeeEsi).toBe(66);
    expect(res.employerEsi).toBe(284);
    expect(res.totalEmployeeDeductions).toBe(590);
    expect(res.netPayable).toBe(8150);
  });

  it.each([
    [21, 1, 21.5, 3.5],
    [20, 1, 20.5, 4.5],
    [17, 1, 17.5, 7.5],
    [14, 1, 14.5, 10.5],
    [4, 1, 4.5, 20.5],
    [0, 0, 0, 25],
  ])('preserves decimal attendance (%i full, %i half -> %s paid, %s LOP)', (full, half, expectedPaid, expectedLop) => {
    const res = service.calculate({
      monthlyGross: 10000,
      monthlyBasic: 5000,
      monthlyDa: 0,
      monthlyHra: 3000,
      configuredWorkingDays: 25,
      presentDays: full,
      halfDays: half,
      pfConfig: defaultPf,
      esiConfig: defaultEsi,
      employeeEligibility: { pfEligible: false, esiEligible: false },
    });
    expect(res.paidDays).toBe(expectedPaid);
    expect(res.lopDays).toBe(expectedLop);
    expect(res.earnedGross).toBe(Number((10000 - (10000 / 25) * expectedLop).toFixed(2)));
  });

  it('respects PF disabled, ESI disabled, PF-only, ESI-only, and wage-limit boundaries', () => {
    const pfOnly = service.calculate({
      monthlyGross: 25000,
      monthlyBasic: 20000,
      monthlyDa: 0,
      monthlyHra: 5000,
      configuredWorkingDays: 25,
      presentDays: 25,
      halfDays: 0,
      pfConfig: defaultPf,
      esiConfig: defaultEsi,
      employeeEligibility: { pfEligible: true, esiEligible: true },
    });
    expect(pfOnly.pfBase).toBe(15000); // Capped at pfWageLimit
    expect(pfOnly.employeePf).toBe(1800);
    expect(pfOnly.employeeEsi).toBe(0); // Above esiWageLimit 21000

    const disabledAll = service.calculate({
      monthlyGross: 10000,
      monthlyBasic: 5000,
      monthlyDa: 0,
      monthlyHra: 3000,
      configuredWorkingDays: 25,
      presentDays: 25,
      halfDays: 0,
      pfConfig: { ...defaultPf, enabled: false },
      esiConfig: { ...defaultEsi, enabled: false },
      employeeEligibility: { pfEligible: true, esiEligible: true },
    });
    expect(disabledAll.employeePf).toBe(0);
    expect(disabledAll.employeeEsi).toBe(0);
  });

  it('handles OT, bonus, advance recovery, and other deductions without duplicate LOP', () => {
    const res = service.calculate({
      monthlyGross: 10000,
      monthlyBasic: 5000,
      monthlyDa: 0,
      monthlyHra: 3000,
      configuredWorkingDays: 25,
      presentDays: 20,
      halfDays: 1,
      overtimeAmount: 500,
      approvedBonus: 1000,
      pfConfig: defaultPf,
      esiConfig: defaultEsi,
      employeeEligibility: { pfEligible: true, esiEligible: false },
      otherDeductions: 250,
      advanceDeduction: 1000,
    });
    expect(res.paidDays).toBe(20.5);
    expect(res.lopDays).toBe(4.5);
    expect(res.lopDeduction).toBe(1800);
    expect(res.earnedGross).toBe(9700); // 10000 - 1800 + 500 + 1000
    expect(res.employeeEsi).toBe(0);
    expect(res.totalEmployeeDeductions).toBe(res.employeePf + 250 + 1000);
    expect(res.netPayable).toBe(res.earnedGross - res.totalEmployeeDeductions);
  });

  it('dynamically reads PF wageLimit (25000 vs 15000) from configuration without hardcoding', () => {
    const with25k = service.calculate({
      monthlyGross: 40000,
      monthlyBasic: 20000,
      monthlyDa: 0,
      monthlyHra: 12000,
      configuredWorkingDays: 25,
      presentDays: 25,
      halfDays: 0,
      pfConfig: { enabled: true, employeeRate: 12, employerRate: 12, wageLimit: 25000 },
      esiConfig: defaultEsi,
      employeeEligibility: { pfEligible: true, esiEligible: false },
    });
    expect(with25k.pfBase).toBe(20000);
    expect(with25k.employeePf).toBe(2400);
    expect(with25k.employerPf).toBe(2400);

    const with15k = service.calculate({
      monthlyGross: 40000,
      monthlyBasic: 20000,
      monthlyDa: 0,
      monthlyHra: 12000,
      configuredWorkingDays: 25,
      presentDays: 25,
      halfDays: 0,
      pfConfig: { enabled: true, employeeRate: 12, employerRate: 12, wageLimit: 15000 },
      esiConfig: defaultEsi,
      employeeEligibility: { pfEligible: true, esiEligible: false },
    });
    expect(with15k.pfBase).toBe(15000);
    expect(with15k.employeePf).toBe(1800);
  });
});
