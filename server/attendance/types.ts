export type AttendanceSourceType = 'excel' | 'csv' | 'image' | 'text' | 'manual';

export type OverallPolicy =
  | 'present_only'
  | 'include_od'
  | 'include_od_makeup';

export type AttendanceStatus = 'Safe' | 'Warning' | 'Critical';

export interface AttendanceRecord {
  subjectCode: string;
  subjectName: string;
  subjectType: string;
  present: number | null;
  od: number | null;
  makeup: number | null;
  absent: number | null;
  percentage: number | null;
  flaggedCells?: string[];
  flagReason?: string;
}

export interface ExtractionResult {
  sourceType: 'excel' | 'csv' | 'image' | 'text';
  extractionMethod: string;
  fileName: string;
  records: AttendanceRecord[];
  warnings: string[];
  isDuplicate: boolean;
}

export interface AttendanceSettings {
  minPercentage: number;
  overallPolicy: OverallPolicy;
}

export interface SubjectInsight {
  subjectCode: string;
  subjectName: string;
  percentage: number;
  status: AttendanceStatus;
  classesFor75: number | null;
  classesFor80: number | null;
  classesFor85: number | null;
  maxAdditionalAbsences: number | null;
  message: string;
}

export interface AttendanceSummary {
  overallPercentage: number;
  totalSubjects: number;
  totalPresent: number;
  totalOD: number;
  totalMakeup: number;
  totalAbsent: number;
  totalClasses: number;
  policyLabel: string;
  policyExplanation: string;
}
