export interface ReportEntry {
  id: string;
  employeeId: string;
  employeeName: string;
  projectId: string;
  project: string;
  activity: string;
  hours: number;
  date: string;
  billingType: string;
  status: string;
  timesheetStatus: string;
}

export interface ReportAllocation {
  id: string;
  employeeId: string;
  employeeName: string;
  projectId: string;
  project: string;
  role: string;
  allocationPercentage: number;
  startDate: string;
  endDate: string | null;
}

export interface DeliveryReport {
  projects: { id: string; name: string }[];
  allocationsReport: ReportAllocation[];
  weeklyTimesheetSummary: ReportEntry[];
  generatedAt: string;
}
