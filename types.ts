
export enum UserRole {
  ADMIN = 'ADMIN',
  PRINCIPAL = 'PRINCIPAL',
  BRANCH_MANAGER = 'BRANCH_MANAGER',
  TEACHER = 'TEACHER', // Subject Teacher
  CLASS_TEACHER = 'CLASS_TEACHER', // Coordinator
  SCHEDULER = 'SCHEDULER', // Dedicated Scheduler
}

export enum TeacherStatus {
  ACTIVE = 'Active',
  BUSY = 'Busy',
  INACTIVE = 'Inactive',
}

export interface User {
  id: string;
  code: string; // Login Code (The ONLY credential)
  password?: string; // Deprecated for login, kept for legacy compatibility if needed
  name: string; // Visible to Admin
  email?: string; // Visible to Admin Only
  mobile?: string; // Visible to Admin Only
  photoUrl?: string; // Visible to Admin Only
  role: UserRole;
  branch?: string; // Assigned Branch
  specialization?: string; // For Subject Teachers
  status?: TeacherStatus;
  classId?: string; // For Class Teachers
}

export interface ClassGroup {
  id: string;
  name: string; // e.g., "Class A", "Class B"
  coordinatorId: string; // User ID of Class Teacher
  totalExecutives: number; // NEW: Executive Students
  totalSeniors: number;
  totalIntermediates: number;
  defaultDay?: number; // 0=Sun, 1=Mon, etc. Preferred weekly day
  defaultTime?: string; // HH:MM Preferred time
}

export interface AttendanceRecord {
  executivesPresent: number; // NEW
  seniorsPresent: number;
  intermediatesPresent: number;
  newcomersCount: number;
}

export enum ClassSessionStatus {
  SCHEDULED = 'SCHEDULED',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export interface ScheduleItem {
  id: string;
  classGroupId: string;
  teacherId: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  status: ClassSessionStatus;
  attendance?: AttendanceRecord;
  rating?: number; // 1-10
  feedback?: string;
  flagRaised?: boolean; // If teacher raised emergency flag
  flagReason?: string;
  lateReportRequest?: {
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    requestDate: string;
  };
}

export interface AutoScheduleConfig {
  startDate: string;
  durationMonths: number;
  daysOfWeek: number[]; // 0=Sun, 1=Mon, etc.
  weeksOfMonth: number[]; // 1, 2, 3, 4 (Week of the month)
  time: string;
  selectedTeacherIds: string[];
  classGroupId: string;
}

// --- NEW HR INTERFACES ---

export interface HRRecommendation {
  id: string;
  classId: string;
  teacherId: string;
  current: { executives: number; seniors: number; inters: number };
  proposed: { executives: number; seniors: number; inters: number };
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  timestamp: string;
}

export interface HRLog {
  id: string;
  date: string;
  classId: string;
  adminId: string;
  changes: string; // Description of change
  oldValues: string;
  newValues: string;
}

export interface DateRange {
  start: string;
  end: string;
}