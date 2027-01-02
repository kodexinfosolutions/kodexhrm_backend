import { Injectable } from '@nestjs/common';

export interface PayrollCalculationInput {
  monthlyGross: number;
  monthlyBasic: number;
  monthlyDa: number;
  monthlyHra: number;
  configuredWorkingDays: number;
  presentDays: number;
  halfDays: number;
  overtimeAmount?: number;
  approvedBonus?: number;
  pfConfig: {
    enabled: boolean;
    employeeRate: number;
    employerRate: number;
    wageLimit: number;
  };
  esiConfig: {
    enabled: boolean;
    employeeRate: number;
    employerRate: number;
    wageLimit: number;
    dailyWageThreshold: number;
  };
  ptConfig?: {
    enabled: boolean;
    amount: number;
  };
  employeeEligibility: {
    pfEligible: boolean;
    esiEligible: boolean;
    isStipend?: boolean;
  };
  otherDeductions?: number;
  advanceDeduction?: number;
  loanEMIDeduction?: number;
  transportDeduction?: number;
  lunchDeduction?: number;
  tdsDeduction?: number;
}

export interface PayrollCalculationResult {
  configuredWorkingDays: number;
  dailyRate: number;
  paidDays: number;
  lopDays: number;
  lopDeduction: number;
  monthlyGross: number;
  earnedGross: number;
  monthlyBasic: number;
  monthlyDa: number;
  monthlyHra: number;
  earnedBasic: number;
  earnedDa: number;
  earnedHra: number;
  pfBase: number;
  employeePf: number;
  employerPf: number;
  esiBase: number;
  employeeEsi: number;
  employerEsi: number;
  ptDeduction: number;
  otherDeductions: number;
  advanceDeduction: number;
  loanEMIDeduction: number;
  transportDeduction: number;
  lunchDeduction: number;
  tdsDeduction: number;
  totalEmployeeDeductions: number;
  netPayable: number;
  ctc: number;
}

const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

@Injectable()
export class PayrollCalculationService {
  /**
   * Authoritative centralized payroll calculation engine.
   * Used by Regular Payroll, Payroll Simulation, Manual Entry, Bulk Processing,
   * Recalculation, Payslips, and all Statutory/Payroll Reports.
   */
  calculate(input: PayrollCalculationInput): PayrollCalculationResult {
    const workingDays = Math.max(1, input.configuredWorkingDays);
    const monthlyGross = Math.max(0, input.monthlyGross || 0);
    const dailyRate = round2(monthlyGross / workingDays);

    const paidDays = Math.max(0, (input.presentDays || 0) + (input.halfDays || 0) * 0.5);
    const lopDays = Math.max(0, round2(workingDays - paidDays));
    const lopDeduction = round2((monthlyGross / workingDays) * lopDays);

    const extraEarnings = round2((input.overtimeAmount || 0) + (input.approvedBonus || 0));
    const earnedGross = round2(Math.max(0, monthlyGross - lopDeduction + extraEarnings));

    const lopRatio = workingDays > 0 ? Math.min(1, paidDays / workingDays) : 1;
    const monthlyBasic = Math.max(0, input.monthlyBasic || 0);
    const monthlyDa = Math.max(0, input.monthlyDa || 0);
    const monthlyHra = Math.max(0, input.monthlyHra || 0);

    const earnedBasic = round2(monthlyBasic * lopRatio);
    const earnedDa = round2(monthlyDa * lopRatio);
    const earnedHra = round2(monthlyHra * lopRatio);

    // PF Calculation (on LOP-adjusted Basic + DA, capped at pfWageLimit)
    let pfBase = 0;
    let employeePf = 0;
    let employerPf = 0;
    const isPfEligible =
      input.pfConfig.enabled &&
      input.employeeEligibility.pfEligible &&
      !input.employeeEligibility.isStipend;

    if (isPfEligible) {
      const rawPfBase = earnedBasic + earnedDa;
      pfBase =
        input.pfConfig.wageLimit > 0
          ? round2(Math.min(rawPfBase, input.pfConfig.wageLimit))
          : round2(rawPfBase);
      employeePf = Math.round((pfBase * input.pfConfig.employeeRate) / 100);
      employerPf = Math.round((pfBase * input.pfConfig.employerRate) / 100);
    }

    // ESI Calculation (on LOP-adjusted Earned Gross, subject to esiWageLimit)
    let esiBase = 0;
    let employeeEsi = 0;
    let employerEsi = 0;
    const isEsiEligible =
      input.esiConfig.enabled &&
      input.employeeEligibility.esiEligible &&
      !input.employeeEligibility.isStipend &&
      (input.esiConfig.wageLimit <= 0 || monthlyGross <= input.esiConfig.wageLimit);

    if (isEsiEligible && earnedGross > 0) {
      esiBase = earnedGross;
      employeeEsi = Math.round((esiBase * input.esiConfig.employeeRate) / 100);
      employerEsi = Math.round((esiBase * input.esiConfig.employerRate) / 100);
    }

    const ptDeduction =
      input.ptConfig?.enabled && earnedGross > 0 ? round2(input.ptConfig.amount || 0) : 0;

    const otherDeductions = round2(Math.max(0, input.otherDeductions || 0));
    const advanceDeduction = round2(Math.max(0, input.advanceDeduction || 0));
    const loanEMIDeduction = round2(Math.max(0, input.loanEMIDeduction || 0));
    const transportDeduction = round2(Math.max(0, input.transportDeduction || 0));
    const lunchDeduction = round2(Math.max(0, input.lunchDeduction || 0));
    const tdsDeduction = round2(Math.max(0, input.tdsDeduction || 0));

    // Total Employee Deductions does NOT include LOP (already subtracted from Earned Gross)
    // and does NOT include Employer PF or Employer ESI.
    const totalEmployeeDeductions = round2(
      employeePf +
        employeeEsi +
        ptDeduction +
        tdsDeduction +
        transportDeduction +
        lunchDeduction +
        loanEMIDeduction +
        advanceDeduction +
        otherDeductions,
    );

    const netPayable = round2(Math.max(0, earnedGross - totalEmployeeDeductions));
    const ctc = round2(earnedGross + employerPf + employerEsi);

    return {
      configuredWorkingDays: workingDays,
      dailyRate,
      paidDays,
      lopDays,
      lopDeduction,
      monthlyGross,
      earnedGross,
      monthlyBasic,
      monthlyDa,
      monthlyHra,
      earnedBasic,
      earnedDa,
      earnedHra,
      pfBase,
      employeePf,
      employerPf,
      esiBase,
      employeeEsi,
      employerEsi,
      ptDeduction,
      otherDeductions,
      advanceDeduction,
      loanEMIDeduction,
      transportDeduction,
      lunchDeduction,
      tdsDeduction,
      totalEmployeeDeductions,
      netPayable,
      ctc,
    };
  }
}
