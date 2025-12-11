
import { ClassGroup, ClassSessionStatus, ScheduleItem, TeacherStatus, User, UserRole, HRRecommendation, HRLog } from "../types";
import { get, set, del } from 'idb-keyval';

// Initial Mock Data
const INITIAL_USERS: User[] = [
  { id: 'u1', code: 'ADM-88123', name: 'System Admin', role: UserRole.ADMIN, email: 'admin@school.com', branch: 'Main' },
  { id: 'u2', code: 'TCH-99201', name: 'John Smith', role: UserRole.TEACHER, specialization: 'Mathematics', status: TeacherStatus.ACTIVE, email: 'john@school.com', branch: 'Main' },
  { id: 'u3', code: 'TCH-99202', name: 'Sarah Connor', role: UserRole.TEACHER, specialization: 'Physics', status: TeacherStatus.ACTIVE, branch: 'Main' },
  { id: 'u4', code: 'TCH-99203', name: 'Mike Ross', role: UserRole.TEACHER, specialization: 'Chemistry', status: TeacherStatus.BUSY, branch: 'Main' },
  { id: 'u5', code: 'CT-77101', name: 'Emily Coordinator', role: UserRole.CLASS_TEACHER, classId: 'c1', email: 'emily@school.com', branch: 'Main' },
  { id: 'u6', code: 'CT-77102', name: 'David Coordinator', role: UserRole.CLASS_TEACHER, classId: 'c2', branch: 'Main' },
  { id: 'u7', code: 'PRN-55001', name: 'Principal Skinner', role: UserRole.PRINCIPAL, email: 'principal@school.com', branch: 'Main' },
  { id: 'u8', code: 'BM-44001', name: 'Manager Karen', role: UserRole.BRANCH_MANAGER, email: 'karen@school.com', branch: 'North Branch' },
  { id: 'u9', code: 'SCH-33001', name: 'Master Scheduler', role: UserRole.SCHEDULER, email: 'scheduler@school.com', branch: 'Main' },
];

const INITIAL_CLASSES: ClassGroup[] = [
  { id: 'c1', name: 'Grade 10-A', coordinatorId: 'u5', totalExecutives: 5, totalSeniors: 20, totalIntermediates: 15, defaultDay: 1, defaultTime: '09:00' }, // Mon 9am
  { id: 'c2', name: 'Grade 11-B', coordinatorId: 'u6', totalExecutives: 3, totalSeniors: 18, totalIntermediates: 22, defaultDay: 3, defaultTime: '11:00' }, // Wed 11am
  { id: 'c3', name: 'Grade 12-C', coordinatorId: 'u1', totalExecutives: 8, totalSeniors: 25, totalIntermediates: 5, defaultDay: 5, defaultTime: '14:00' }, // Fri 2pm
];

// Initial Subjects derived from initial teachers + commons
const INITIAL_SUBJECTS: string[] = ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'History', 'English', 'Computer Science'];

// Generate some initial schedule history
const today = new Date();
const pastSchedule: ScheduleItem[] = [];

// Helper to add days
const addDays = (d: Date, days: number) => {
  const result = new Date(d);
  result.setDate(result.getDate() + days);
  return result;
};

// Generate last 30 days of history roughly
for (let i = 0; i < 4; i++) {
   const dateStr = addDays(today, - (i * 7)).toISOString().split('T')[0];
   
   // Class 1 (Mon)
   pastSchedule.push({
     id: `s_past_1_${i}`, classGroupId: 'c1', teacherId: 'u2', date: dateStr, time: '09:00', status: ClassSessionStatus.COMPLETED,
     attendance: { executivesPresent: 5, seniorsPresent: 18, intermediatesPresent: 12, newcomersCount: 2 }, rating: 9
   });

   // Class 2 (Wed)
   pastSchedule.push({
     id: `s_past_2_${i}`, classGroupId: 'c2', teacherId: 'u3', date: addDays(new Date(dateStr), 2).toISOString().split('T')[0], time: '11:00', status: ClassSessionStatus.COMPLETED,
     attendance: { executivesPresent: 2, seniorsPresent: 15, intermediatesPresent: 20, newcomersCount: 5 }, rating: 8
   });
}

const INITIAL_SCHEDULE: ScheduleItem[] = [
  ...pastSchedule,
  // Future
  { id: 's1', classGroupId: 'c1', teacherId: 'u2', date: '2025-11-20', time: '10:00', status: ClassSessionStatus.COMPLETED, attendance: { executivesPresent: 4, seniorsPresent: 18, intermediatesPresent: 14, newcomersCount: 2 }, rating: 9 },
  { id: 's2', classGroupId: 'c1', teacherId: 'u3', date: '2025-11-25', time: '10:00', status: ClassSessionStatus.COMPLETED, attendance: { executivesPresent: 5, seniorsPresent: 19, intermediatesPresent: 13, newcomersCount: 1 }, rating: 8 },
  { id: 's3', classGroupId: 'c2', teacherId: 'u4', date: '2025-12-01', time: '14:00', status: ClassSessionStatus.SCHEDULED, flagRaised: true, flagReason: "Medical Emergency" },
  { id: 's4', classGroupId: 'c1', teacherId: 'u2', date: '2025-12-02', time: '09:00', status: ClassSessionStatus.SCHEDULED },
];

const INITIAL_HR_LOGS: HRLog[] = [];
const INITIAL_HR_RECS: HRRecommendation[] = [];

// New Async Load Function using IndexedDB
export const loadData = async () => {
  try {
    // Check if data exists in IndexedDB
    const users = await get('app_users');
    
    // If not found in IndexedDB, check for Migration from LocalStorage
    if (!users) {
       console.log("Checking for LocalStorage data to migrate...");
       const lsUsers = localStorage.getItem('app_users');
       
       if (lsUsers) {
          console.log("Migrating legacy data to IndexedDB...");
          const data = {
             users: JSON.parse(localStorage.getItem('app_users') || '[]'),
             classes: JSON.parse(localStorage.getItem('app_classes') || '[]'),
             schedule: JSON.parse(localStorage.getItem('app_schedule') || '[]'),
             subjects: JSON.parse(localStorage.getItem('app_subjects') || '[]'),
             hrLogs: JSON.parse(localStorage.getItem('app_hr_logs') || '[]'),
             hrRecs: JSON.parse(localStorage.getItem('app_hr_recs') || '[]'),
          };
          
          // Save to IndexedDB
          await set('app_users', data.users);
          await set('app_classes', data.classes);
          await set('app_schedule', data.schedule);
          await set('app_subjects', data.subjects);
          await set('app_hr_logs', data.hrLogs);
          await set('app_hr_recs', data.hrRecs);
          
          // Clear LocalStorage to free up space/avoid confusion
          localStorage.clear();
          
          return data;
       }
       
       // If no LS data either, return defaults
       console.log("No data found. Initializing defaults.");
       return {
          users: INITIAL_USERS,
          classes: INITIAL_CLASSES,
          schedule: INITIAL_SCHEDULE,
          subjects: INITIAL_SUBJECTS,
          hrLogs: INITIAL_HR_LOGS,
          hrRecs: INITIAL_HR_RECS
       };
    }
    
    // Return Data from IndexedDB
    return {
       users: users || INITIAL_USERS,
       classes: await get('app_classes') || INITIAL_CLASSES,
       schedule: await get('app_schedule') || INITIAL_SCHEDULE,
       subjects: await get('app_subjects') || INITIAL_SUBJECTS,
       hrLogs: await get('app_hr_logs') || INITIAL_HR_LOGS,
       hrRecs: await get('app_hr_recs') || INITIAL_HR_RECS,
    };
    
  } catch (e) {
    console.error("Database Error:", e);
    // Fallback
    return {
       users: INITIAL_USERS,
       classes: INITIAL_CLASSES,
       schedule: INITIAL_SCHEDULE,
       subjects: INITIAL_SUBJECTS,
       hrLogs: INITIAL_HR_LOGS,
       hrRecs: INITIAL_HR_RECS
    };
  }
};

export const saveData = async (key: string, data: any) => {
  try {
    await set(key, data);
  } catch (error: any) {
    console.error(`Error saving ${key} to DB:`, error);
  }
};

export const generateId = () => {
  return Math.random().toString(36).substr(2, 9);
};

// Generate Role-Based Access Code
export const generateUserCode = (role: UserRole): string => {
  const prefixMap: Record<string, string> = {
    [UserRole.ADMIN]: 'ADM',
    [UserRole.PRINCIPAL]: 'PRN',
    [UserRole.BRANCH_MANAGER]: 'BM',
    [UserRole.CLASS_TEACHER]: 'CT',
    [UserRole.TEACHER]: 'TCH',
    [UserRole.SCHEDULER]: 'SCH',
  };
  
  const prefix = prefixMap[role] || 'USR';
  const randomNum = Math.floor(10000 + Math.random() * 90000); // 5 digit number
  return `${prefix}-${randomNum}`;
};