
import React, { useState, useMemo, useEffect } from 'react';
import { User, ClassGroup, ScheduleItem, UserRole, TeacherStatus, ClassSessionStatus, HRRecommendation, HRLog } from '../types';
import { generateId, generateUserCode } from '../services/dataService';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { AlertTriangle, UserPlus, Calendar, Trash2, AlertOctagon, Users, Clock, PlusCircle, Layers, CheckSquare, X, UserCheck, Star, TrendingUp, Search, RefreshCw, Unlock, Edit, ArrowRight, ArrowLeft, Save, CheckCircle, LayoutDashboard, BookOpen, Upload, FileDown, Briefcase, Database } from 'lucide-react';
import * as XLSX from 'xlsx';

interface AdminPanelProps {
  users: User[];
  classes: ClassGroup[];
  schedule: ScheduleItem[];
  subjects: string[];
  hrRecommendations: HRRecommendation[];
  hrLogs: HRLog[];
  setUsers: (u: User[]) => void;
  setClasses: (c: ClassGroup[]) => void;
  setSchedule: (s: ScheduleItem[]) => void;
  setSubjects: (s: string[]) => void;
  setHrRecommendations: (r: HRRecommendation[]) => void;
  setHrLogs: (l: HRLog[]) => void;
}

const AdminPanel: React.FC<AdminPanelProps> = ({ 
  users, classes, schedule, subjects, hrRecommendations, hrLogs, 
  setUsers, setClasses, setSchedule, setSubjects, setHrRecommendations, setHrLogs 
}) => {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'users' | 'teachers' | 'classes' | 'subjects'>('dashboard');
  const [reassignSelections, setReassignSelections] = useState<Record<string, string>>({});
  
  // Teacher Modal State
  const [showTeacherModal, setShowTeacherModal] = useState(false);
  const [isEditingTeacher, setIsEditingTeacher] = useState(false);
  const [editingTeacherId, setEditingTeacherId] = useState<string | null>(null);
  const [newTeacherName, setNewTeacherName] = useState('');
  const [newTeacherSpec, setNewTeacherSpec] = useState('');

  // USER MANAGEMENT STATE
  const [showUserModal, setShowUserModal] = useState(false);
  const [isEditingUser, setIsEditingUser] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  
  const [userForm, setUserForm] = useState({
    name: '',
    email: '',
    mobile: '',
    role: UserRole.TEACHER,
    branch: 'Main Branch',
    specialization: '',
    classId: '',
    generatedCode: ''
  });
  const [userSearch, setUserSearch] = useState('');

  // Class Modal State
  const [showClassModal, setShowClassModal] = useState(false);
  const [isEditingClass, setIsEditingClass] = useState(false);
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  
  const [newClassName, setNewClassName] = useState('');
  const [newCoordinatorName, setNewCoordinatorName] = useState('');
  const [newExecutives, setNewExecutives] = useState(0); 
  const [newSeniors, setNewSeniors] = useState(0);
  const [newInters, setNewInters] = useState(0);
  const [newClassDefaultDay, setNewClassDefaultDay] = useState(1); // Default Mon
  const [newClassDefaultTime, setNewClassDefaultTime] = useState('10:00');
  
  // Subject Modal State
  const [showSubjectModal, setShowSubjectModal] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [isEditingSubject, setIsEditingSubject] = useState(false);
  const [editingOldSubjectName, setEditingOldSubjectName] = useState('');

  // View State for Subjects Tab
  const [viewMonth, setViewMonth] = useState(new Date().toISOString().slice(0, 7)); // YYYY-MM

  // Search State
  const [teacherSearch, setTeacherSearch] = useState('');
  
  // --- Computed Stats ---
  const flaggedItems = schedule.filter(s => s.flagRaised);
  const unlockRequests = schedule.filter(s => s.lateReportRequest?.status === 'PENDING');
  
  const teacherStats = useMemo(() => {
    const teachers = users.filter(u => u.role === UserRole.TEACHER);
    return teachers.map(t => {
      const tSchedule = schedule.filter(s => s.teacherId === t.id && s.status === ClassSessionStatus.COMPLETED);
      const ratings = tSchedule.map(s => s.rating || 0);
      const avgRating = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;
      return { 
        id: t.id,
        name: t.name, 
        specialization: t.specialization,
        status: t.status,
        avgRating: Number(avgRating.toFixed(1)), 
        classes: tSchedule.length, 
        flags: schedule.filter(s => s.teacherId === t.id && s.flagRaised).length 
      };
    }).sort((a,b) => b.avgRating - a.avgRating);
  }, [users, schedule]);

  const classPerformance = useMemo(() => {
    return classes.map(c => {
      const cSchedule = schedule.filter(s => s.classGroupId === c.id && s.status === ClassSessionStatus.COMPLETED);
      
      let totalMemberAttendancePercent = 0;
      let totalNewcomers = 0;

      cSchedule.forEach(sess => {
        if (sess.attendance) {
          const membersPresent = (sess.attendance.executivesPresent || 0) + sess.attendance.seniorsPresent + sess.attendance.intermediatesPresent;
          const totalMembers = (c.totalExecutives || 0) + c.totalSeniors + c.totalIntermediates;
          const sessionPerc = totalMembers > 0 ? (membersPresent / totalMembers) * 100 : 0;
          totalMemberAttendancePercent += sessionPerc;
          totalNewcomers += sess.attendance.newcomersCount;
        }
      });

      const avgMemberAttendance = cSchedule.length ? totalMemberAttendancePercent / cSchedule.length : 0;
      
      const coordinator = users.find(u => u.id === c.coordinatorId);

      return { 
        id: c.id,
        name: c.name, 
        coordinatorName: coordinator?.name || 'Unassigned',
        avgAttendance: Number(avgMemberAttendance.toFixed(1)), 
        newcomers: totalNewcomers,
        classesHeld: cSchedule.length,
        totalStudents: (c.totalExecutives || 0) + c.totalSeniors + c.totalIntermediates,
        defaultDay: c.defaultDay,
        defaultTime: c.defaultTime
      };
    });
  }, [classes, schedule, users]);

  const availableSubjects = useMemo(() => {
    const teacherSpecs = users
      .filter(u => u.role === UserRole.TEACHER && u.specialization)
      .map(u => u.specialization as string);
    return Array.from(new Set([...subjects, ...teacherSpecs])).sort();
  }, [users, subjects]);

  const subjectStats = useMemo(() => {
    const stats: Record<string, { totalClasses: number, ratings: number[], classesReached: Set<string> }> = {};
    availableSubjects.forEach(sub => {
       stats[sub] = { totalClasses: 0, ratings: [], classesReached: new Set() };
    });
    const allSchedule = schedule; 
    allSchedule.forEach(s => {
      const teacher = users.find(u => u.id === s.teacherId);
      const subject = teacher?.specialization || 'General';
      if (!stats[subject]) {
        stats[subject] = { totalClasses: 0, ratings: [], classesReached: new Set() };
      }
      stats[subject].totalClasses++;
      if (s.status === ClassSessionStatus.COMPLETED && s.rating) {
        stats[subject].ratings.push(s.rating);
      }
      stats[subject].classesReached.add(s.classGroupId);
    });
    return Object.entries(stats).map(([subject, data]) => ({
      subject,
      totalClasses: data.totalClasses,
      avgRating: data.ratings.length ? data.ratings.reduce((a,b)=>a+b,0)/data.ratings.length : 0,
      classesReachedCount: data.classesReached.size
    })).sort((a,b) => b.totalClasses - a.totalClasses);
  }, [schedule, users, availableSubjects]);

  const classSubjectMatrix = useMemo(() => {
    return classes.map(cls => {
      // Filter by the selected viewMonth
      const clsMonthSchedule = schedule.filter(s => s.classGroupId === cls.id && s.date.startsWith(viewMonth));
      const subjectCounts: Record<string, number> = {};
      
      clsMonthSchedule.forEach(s => {
        const teacher = users.find(u => u.id === s.teacherId);
        const sub = teacher?.specialization || 'General';
        subjectCounts[sub] = (subjectCounts[sub] || 0) + 1;
      });

      const scheduledCount = clsMonthSchedule.length;
      const target = 4; // Mock target per month
      const schoolManaged = scheduledCount;
      const cta = Math.max(0, target - schoolManaged);
      
      return {
        ...cls,
        subjectCounts,
        stats: { target, scheduled: schoolManaged, cta }
      };
    });
  }, [classes, schedule, users, viewMonth]);

  const activeTeachers = users.filter(u => u.role === UserRole.TEACHER && u.status === TeacherStatus.ACTIVE);

  // --- Handlers ---
  
  const handleDownloadTemplate = () => {
    const wb = XLSX.utils.book_new();
    
    // Teachers Sheet Template
    const teachersWs = XLSX.utils.json_to_sheet([
      { Name: "John Doe", Email: "john@school.com", Mobile: "555-0101", Specialization: "Math" },
      { Name: "Jane Smith", Email: "jane@school.com", Mobile: "555-0102", Specialization: "Physics" }
    ]);
    XLSX.utils.book_append_sheet(wb, teachersWs, "Teachers");

    // Classes Sheet Template
    const classesWs = XLSX.utils.json_to_sheet([
      { Name: "Grade 10-A", Coordinator: "John Doe", Executives: 5, Seniors: 15, Intermediates: 20 },
      { Name: "Grade 11-B", Coordinator: "Jane Smith", Executives: 2, Seniors: 18, Intermediates: 25 }
    ]);
    XLSX.utils.book_append_sheet(wb, classesWs, "Classes");

    // Subjects Sheet Template
    const subjectsWs = XLSX.utils.json_to_sheet([
      { Subject: "Math" },
      { Subject: "Physics" },
      { Subject: "Chemistry" }
    ]);
    XLSX.utils.book_append_sheet(wb, subjectsWs, "Subjects");

    XLSX.writeFile(wb, "TeachTime_Data_Template.xlsx");
  };

  const handleFullBackup = () => {
    const data = { users, classes, schedule, subjects, hrRecommendations, hrLogs };
    const jsonStr = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `TeachTime_Backup_${new Date().toISOString().slice(0,10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    alert("Database backup downloaded.\nYou can upload this file to your Google Drive manually for safekeeping.");
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    // Reset value to allow re-uploading the same file if needed
    e.target.value = '';

    try {
      const fileName = file.name.toLowerCase();

      // JSON IMPORT LOGIC
      if (fileName.endsWith('.json')) {
         const text = await file.text();
         let data;
         try {
            data = JSON.parse(text);
         } catch (e) {
            console.error("JSON Parse Error", e);
            alert("Error parsing JSON file. Please ensure the file is valid JSON.");
            return;
         }

         if (!data || typeof data !== 'object') {
             alert("Invalid backup format. File content must be a JSON object.");
             return;
         }

         // Check if it's a full backup
         if (data.users && Array.isArray(data.users)) {
             if (confirm("Restore full system from backup? This will OVERWRITE all current data with the contents of this file.")) {
                 console.log("Restoring data from JSON...", data);
                 
                 // Batch updates
                 setUsers(data.users);
                 if (data.classes && Array.isArray(data.classes)) setClasses(data.classes);
                 if (data.schedule && Array.isArray(data.schedule)) setSchedule(data.schedule);
                 if (data.subjects && Array.isArray(data.subjects)) setSubjects(data.subjects);
                 if (data.hrRecommendations && Array.isArray(data.hrRecommendations)) setHrRecommendations(data.hrRecommendations);
                 if (data.hrLogs && Array.isArray(data.hrLogs)) setHrLogs(data.hrLogs);
                 
                 alert(`System restored successfully!\n
Data Loaded:
- Users: ${data.users.length}
- Classes: ${data.classes?.length || 0}
- Schedule Items: ${data.schedule?.length || 0}
- Subjects: ${data.subjects?.length || 0}
                 `);
             }
         } else {
             alert("Invalid backup structure. Could not find 'users' array in the JSON file.");
         }
         return;
      }

      // EXCEL IMPORT LOGIC
      // @ts-ignore
      const xlsxLib = XLSX.default || XLSX;
      const { read, utils } = xlsxLib;
      if (!read || !utils) throw new Error("XLSX lib load failed");

      const data = await file.arrayBuffer();
      const workbook = read(data, { type: 'array' });
      const findSheet = (name: string) => workbook.SheetNames.find((n: string) => n.toLowerCase() === name.toLowerCase());
      
      let importedTeachersCount = 0;
      let importedSubjectsCount = 0;
      let importedClassesCount = 0;

      let currentUsers = [...users]; 
      let currentClasses = [...classes];
      let currentSubjects = [...subjects];

      // 1. Import Teachers
      const teachersSheetName = findSheet('Teachers');
      if (teachersSheetName) {
        const rawData: any[] = utils.sheet_to_json(workbook.Sheets[teachersSheetName]);
        rawData.forEach((row: any) => {
           const name = row['Name'] || row['name'];
           if (!name) return;
           const code = row['Code'] || row['code'] || generateUserCode(UserRole.TEACHER);
           if (!currentUsers.find(u => u.code === code || u.name === name)) {
              currentUsers.push({
                  id: generateId(),
                  name: name,
                  code: code,
                  email: row['Email'] || row['email'] || '',
                  mobile: row['Mobile'] || row['mobile'] || '',
                  specialization: row['Specialization'] || row['specialization'] || '',
                  role: UserRole.TEACHER,
                  status: TeacherStatus.ACTIVE,
                  branch: 'Main Branch'
              });
              importedTeachersCount++;
           }
        });
      }

      // 2. Import Subjects
      const subjectSheetName = findSheet('Subjects');
      if (subjectSheetName) {
        const rawData: any[] = utils.sheet_to_json(workbook.Sheets[subjectSheetName]);
        rawData.forEach((row: any) => {
          const name = (row['Subject'] || row['Name'] || Object.values(row)[0] || '').toString().trim();
          if (name && !currentSubjects.includes(name)) {
             currentSubjects.push(name);
             importedSubjectsCount++;
          }
        });
      }

      // 3. Import Classes
      const classesSheetName = findSheet('Classes');
      if (classesSheetName) {
         const rawData: any[] = utils.sheet_to_json(workbook.Sheets[classesSheetName]);
         rawData.forEach((row: any) => {
            const name = row['Name'] || row['Class Name'];
            if (!name) return;
            if (!currentClasses.find(c => c.name === name)) {
                const coordinatorName = row['Coordinator'];
                let coordinatorId = 'unassigned';
                if (coordinatorName) {
                    let coordinator = currentUsers.find(u => u.name.toLowerCase() === coordinatorName.toLowerCase());
                    if (!coordinator) {
                        coordinator = {
                            id: generateId(),
                            name: coordinatorName,
                            code: generateUserCode(UserRole.CLASS_TEACHER),
                            role: UserRole.CLASS_TEACHER,
                            status: TeacherStatus.ACTIVE,
                            branch: 'Main Branch'
                        };
                        currentUsers.push(coordinator);
                    }
                    coordinatorId = coordinator.id;
                }
                const newClassId = generateId();
                if (coordinatorId !== 'unassigned') {
                    const coordIndex = currentUsers.findIndex(u => u.id === coordinatorId);
                    if (coordIndex >= 0) {
                        currentUsers[coordIndex] = { ...currentUsers[coordIndex], classId: newClassId };
                    }
                }
                currentClasses.push({
                    id: newClassId,
                    name: name,
                    coordinatorId: coordinatorId,
                    totalExecutives: parseInt(row['Executives']) || 0,
                    totalSeniors: parseInt(row['Seniors']) || 0,
                    totalIntermediates: parseInt(row['Intermediates']) || 0,
                    defaultDay: 1, 
                    defaultTime: '09:00'
                });
                importedClassesCount++;
            }
         });
      }

      setUsers(currentUsers);
      setClasses(currentClasses);
      setSubjects(currentSubjects);

      alert(`Import Successful!\n\nSummary:\n- Teachers: ${importedTeachersCount}\n- Subjects: ${importedSubjectsCount}\n- Classes: ${importedClassesCount}`);

    } catch (err) {
      console.error(err);
      alert("Failed to parse file. " + (err as Error).message);
    }
  };

  const handleApproveUnlock = (scheduleId: string) => {
    setSchedule(schedule.map(s => 
      s.id === scheduleId 
        ? { ...s, lateReportRequest: { status: 'APPROVED', requestDate: (s as any).lateReportRequest?.requestDate } } 
        : s
    ) as any);
    alert("Request approved.");
  };

  const handleRejectUnlock = (scheduleId: string) => {
    setSchedule(schedule.map(s => 
      s.id === scheduleId 
        ? { ...s, lateReportRequest: { status: 'REJECTED', requestDate: (s as any).lateReportRequest?.requestDate } } 
        : s
    ) as any);
    alert("Request rejected.");
  };

  const generateNewUserCode = () => {
    const code = generateUserCode(userForm.role);
    setUserForm({...userForm, generatedCode: code});
  };

  const openEditUser = (user: User) => {
    setIsEditingUser(true);
    setEditingUserId(user.id);
    setUserForm({
        name: user.name,
        email: user.email || '',
        mobile: user.mobile || '',
        role: user.role,
        branch: user.branch || 'Main Branch',
        specialization: user.specialization || '',
        classId: user.classId || '',
        generatedCode: user.code
    });
    setShowUserModal(true);
  };

  const handleSaveUser = () => {
     if (!userForm.name || !userForm.generatedCode) {
        alert("Name and Access Code are required.");
        return;
     }
     if (isEditingUser && editingUserId) {
         setUsers(users.map(u => u.id === editingUserId ? {
             ...u,
             name: userForm.name,
             email: userForm.email,
             mobile: userForm.mobile,
             role: userForm.role,
             branch: userForm.branch,
             specialization: userForm.role === UserRole.TEACHER ? userForm.specialization : undefined,
             classId: userForm.role === UserRole.CLASS_TEACHER ? userForm.classId : undefined,
             code: userForm.generatedCode
         } : u));
         alert("User updated successfully.");
     } else {
         const newUser: User = {
            id: generateId(),
            code: userForm.generatedCode,
            name: userForm.name,
            role: userForm.role,
            email: userForm.email,
            mobile: userForm.mobile,
            branch: userForm.branch,
            specialization: userForm.role === UserRole.TEACHER ? userForm.specialization : undefined,
            classId: userForm.role === UserRole.CLASS_TEACHER ? userForm.classId : undefined,
            status: TeacherStatus.ACTIVE
         };
         setUsers([...users, newUser]);
         alert(`User Created!\nAccess Code: ${newUser.code}`);
     }
     setShowUserModal(false);
     setIsEditingUser(false);
     setEditingUserId(null);
     setUserForm({
        name: '', email: '', mobile: '', role: UserRole.TEACHER, branch: 'Main Branch', specialization: '', classId: '', generatedCode: ''
     });
  };

  const handleDeleteUser = (id: string) => {
      if (confirm("Are you sure you want to delete this user? This action cannot be undone.")) {
          setUsers(users.filter(u => u.id !== id));
      }
  };

  const resetUserCode = (id: string, role: UserRole) => {
    if (confirm("Generate new access code for this user? The old code will stop working.")) {
      const newCode = generateUserCode(role);
      setUsers(users.map(u => u.id === id ? { ...u, code: newCode } : u));
      alert(`New Code Generated: ${newCode}`);
    }
  };

  const openEditTeacher = (teacher: User) => {
      setIsEditingTeacher(true);
      setEditingTeacherId(teacher.id);
      setNewTeacherName(teacher.name);
      setNewTeacherSpec(teacher.specialization || '');
      setShowTeacherModal(true);
  };

  const handleSaveTeacher = () => {
    if (!newTeacherName) return;
    if (isEditingTeacher && editingTeacherId) {
        setUsers(users.map(u => u.id === editingTeacherId ? {
            ...u,
            name: newTeacherName,
            specialization: newTeacherSpec
        } : u));
        alert("Teacher Updated!");
    } else {
        const existingCount = users.filter(u => u.role === UserRole.TEACHER).length;
        const code = `T-${1000 + existingCount + 1}`;
        const teacher: User = {
            id: generateId(),
            code: code,
            name: newTeacherName,
            role: UserRole.TEACHER,
            specialization: newTeacherSpec,
            status: TeacherStatus.ACTIVE
        };
        setUsers([...users, teacher]);
        alert(`Teacher Added! Login Code: ${code}`);
    }
    setShowTeacherModal(false);
    setNewTeacherName('');
    setNewTeacherSpec('');
    setIsEditingTeacher(false);
    setEditingTeacherId(null);
  };

  const handleDeleteTeacher = (id: string) => {
    if (confirm('Are you sure you want to remove this teacher?')) {
      setUsers(users.filter(u => u.id !== id));
    }
  };

  const openEditClass = (cls: ClassGroup) => {
      setIsEditingClass(true);
      setEditingClassId(cls.id);
      setNewClassName(cls.name);
      const coordinator = users.find(u => u.id === cls.coordinatorId);
      setNewCoordinatorName(coordinator ? coordinator.name : '');
      setNewExecutives(cls.totalExecutives || 0);
      setNewSeniors(cls.totalSeniors);
      setNewInters(cls.totalIntermediates);
      setNewClassDefaultDay(cls.defaultDay !== undefined ? cls.defaultDay : 1);
      setNewClassDefaultTime(cls.defaultTime || '10:00');
      setShowClassModal(true);
  };

  const handleSaveClass = () => {
    if (!newClassName || !newCoordinatorName) {
      alert("Please enter Class Name and Coordinator Name");
      return;
    }
    
    if (isEditingClass && editingClassId) {
        const existingClass = classes.find(c => c.id === editingClassId);
        if (existingClass) {
            let coordinatorId = existingClass.coordinatorId;
            let updatedUsers = [...users];

            const existingCoordinator = users.find(u => u.id === coordinatorId);

            if (existingCoordinator) {
                updatedUsers = updatedUsers.map(u => u.id === coordinatorId ? { ...u, name: newCoordinatorName } : u);
            } else {
                const newCoordId = generateId();
                const newCode = generateUserCode(UserRole.CLASS_TEACHER);
                const newCoord: User = {
                    id: newCoordId,
                    name: newCoordinatorName,
                    code: newCode,
                    role: UserRole.CLASS_TEACHER,
                    classId: editingClassId,
                    status: TeacherStatus.ACTIVE
                };
                updatedUsers.push(newCoord);
                coordinatorId = newCoordId;
                alert(`New Coordinator Created: ${newCoordinatorName} (Code: ${newCode})`);
            }

            setUsers(updatedUsers);
            setClasses(classes.map(c => c.id === editingClassId ? {
                ...c,
                name: newClassName,
                coordinatorId: coordinatorId, 
                totalExecutives: Number(newExecutives),
                totalSeniors: Number(newSeniors),
                totalIntermediates: Number(newInters),
                defaultDay: Number(newClassDefaultDay),
                defaultTime: newClassDefaultTime
            } : c));

            if (existingClass.defaultTime !== newClassDefaultTime) {
                const todayStr = new Date().toISOString().split('T')[0];
                setSchedule(schedule.map(s => {
                    if (s.classGroupId === editingClassId && 
                        s.status === ClassSessionStatus.SCHEDULED && 
                        s.date >= todayStr) {
                        return { ...s, time: newClassDefaultTime };
                    }
                    return s;
                }));
            }
            alert("Class Updated!");
        }
    } else {
        const newClassId = generateId();
        const existingCoordinators = users.filter(u => u.role === UserRole.CLASS_TEACHER).length;
        const code = `C-${100 + existingCoordinators + 1}`;
        const newCoordinator: User = {
            id: generateId(),
            code: code,
            name: newCoordinatorName,
            role: UserRole.CLASS_TEACHER,
            classId: newClassId
        };
        const newClass: ClassGroup = {
            id: newClassId,
            name: newClassName,
            coordinatorId: newCoordinator.id,
            totalExecutives: Number(newExecutives),
            totalSeniors: Number(newSeniors),
            totalIntermediates: Number(newInters),
            defaultDay: Number(newClassDefaultDay),
            defaultTime: newClassDefaultTime
        };
        setUsers([...users, newCoordinator]);
        setClasses([...classes, newClass]);
        alert(`Class Created!\nClass Teacher Login Code: ${code}`);
    }
    setShowClassModal(false);
    setNewClassName('');
    setNewCoordinatorName('');
    setNewExecutives(0); setNewSeniors(0); setNewInters(0);
    setNewClassDefaultDay(1); setNewClassDefaultTime('10:00');
    setIsEditingClass(false); setEditingClassId(null);
  };

  const handleDeleteClass = (id: string) => {
    if (confirm('Delete this class? This will also remove the assigned Class Teacher access.')) {
      setClasses(classes.filter(c => c.id !== id));
      setUsers(users.filter(u => u.classId !== id)); 
    }
  };

  const openAddSubject = () => {
    setIsEditingSubject(false);
    setNewSubjectName('');
    setEditingOldSubjectName('');
    setShowSubjectModal(true);
  };

  const openEditSubject = (subjectName: string) => {
    setIsEditingSubject(true);
    setNewSubjectName(subjectName);
    setEditingOldSubjectName(subjectName);
    setShowSubjectModal(true);
  };

  const handleSaveSubject = () => {
    const trimmedName = newSubjectName.trim();
    if (!trimmedName) return;

    if (isEditingSubject) {
      if (trimmedName !== editingOldSubjectName && subjects.includes(trimmedName)) {
        alert("Subject name already exists!");
        return;
      }
      setSubjects(subjects.map(s => s === editingOldSubjectName ? trimmedName : s));
    } else {
      if (subjects.includes(trimmedName)) {
        alert("Subject already exists!");
        return;
      }
      setSubjects([...subjects, trimmedName]);
    }
    setNewSubjectName('');
    setEditingOldSubjectName('');
    setShowSubjectModal(false);
  };

  const handleDeleteSubject = (sub: string) => {
      if (confirm(`Delete subject "${sub}"? This will remove it from the master list.`)) {
          setSubjects(subjects.filter(s => s !== sub));
      }
  };

  const handleReassign = (scheduleId: string) => {
    const targetTeacherId = reassignSelections[scheduleId];
    if (!targetTeacherId) {
      alert("Please select a teacher from the dropdown first.");
      return;
    }
    const targetTeacher = users.find(u => u.id === targetTeacherId);
    if (!targetTeacher) return;
    setSchedule(schedule.map(s => 
      s.id === scheduleId 
        ? { ...s, teacherId: targetTeacherId, flagRaised: false, flagReason: undefined } 
        : s
    ));
    const newSelections = {...reassignSelections};
    delete newSelections[scheduleId];
    setReassignSelections(newSelections);
    alert(`Reassigned to ${targetTeacher.name}`);
  };

  const filteredTeachers = useMemo(() => {
      let result = users.filter(u => u.role === UserRole.TEACHER);
      if (teacherSearch) {
          const searchLower = teacherSearch.toLowerCase();
          result = result.filter(u => u.name.toLowerCase().includes(searchLower) || (u.specialization || '').toLowerCase().includes(searchLower));
      }
      return result;
  }, [users, teacherSearch]);

  const filteredUsers = useMemo(() => {
    let result = users;
    if (userSearch) {
        const searchLower = userSearch.toLowerCase();
        result = result.filter(u => u.name.toLowerCase().includes(searchLower) || u.code.toLowerCase().includes(searchLower));
    }
    return result;
  }, [users, userSearch]);

  return (
    <div className="p-4 md:p-8 max-w-[1600px] mx-auto font-sans">
      <header className="mb-8 flex flex-col md:flex-row justify-between items-center gap-6 animate-in fade-in slide-in-from-top-4 duration-700">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight drop-shadow-sm flex items-center gap-3">
             <LayoutDashboard className="text-primary"/> Admin Console
          </h1>
          <p className="text-slate-400 font-medium mt-1">Manage teachers, schedules, and view deep analytics</p>
        </div>
        
        <div className="flex bg-slate-900/50 p-1.5 rounded-2xl shadow-glass border border-slate-700/50 overflow-x-auto max-w-full backdrop-blur-md items-center gap-1">
            <button onClick={handleFullBackup} className="group flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white hover:bg-slate-800 transition-all border border-transparent hover:border-slate-600">
                <Database size={16} className="text-slate-500 group-hover:text-amber-400 transition-colors"/>
                <span className="hidden xl:inline">Backup</span>
            </button>
            <button onClick={handleDownloadTemplate} className="group flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white hover:bg-slate-800 transition-all border border-transparent hover:border-slate-600">
                <FileDown size={16} className="text-slate-500 group-hover:text-primary transition-colors"/>
                <span className="hidden xl:inline">Template</span>
            </button>
            <label className="cursor-pointer group flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white hover:bg-slate-800 transition-all mr-2 border border-transparent hover:border-slate-600">
                <Upload size={16} className="text-slate-500 group-hover:text-emerald-400 transition-colors"/>
                <span className="hidden xl:inline">Import Data</span>
                <input type="file" accept=".xlsx, .xls, .json" className="hidden" onChange={handleFileUpload} />
            </label>
            <div className="w-px h-6 bg-slate-700/50 mx-1"></div>
            {['dashboard', 'users', 'teachers', 'classes', 'subjects'].map((tab) => (
              <button
                key={tab}
                onClick={() => { setActiveTab(tab as any); }}
                className={`px-5 py-2.5 rounded-xl capitalize text-sm font-bold transition-all whitespace-nowrap duration-300 ${
                  activeTab === tab 
                    ? 'bg-gradient-to-r from-primaryDark to-primary text-white shadow-lg shadow-primary/25 scale-105' 
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                {tab.toUpperCase()}
              </button>
            ))}
        </div>
      </header>

      {/* --- DASHBOARD TAB --- */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6 animate-in fade-in duration-500">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Emergency Flags Section */}
            {flaggedItems.length > 0 && (
              <div className="bg-red-950/20 border-l-4 border-red-500 p-6 rounded-2xl shadow-lg border-y border-r border-red-900/30 backdrop-blur-sm relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity transform group-hover:scale-110"><AlertTriangle size={80}/></div>
                <div className="flex items-center justify-between mb-4 relative z-10">
                  <h3 className="font-bold text-red-400 flex items-center gap-2 text-lg"><AlertTriangle size={24}/> Emergency Flags</h3>
                  <span className="bg-red-500 text-white px-3 py-1 rounded-full text-xs font-bold shadow-md animate-pulse">{flaggedItems.length} Active</span>
                </div>
                <div className="space-y-3 max-h-48 overflow-y-auto pr-2 custom-scrollbar relative z-10">
                  {flaggedItems.map(item => (
                    <div key={item.id} className="flex flex-col sm:flex-row justify-between items-start bg-slate-900/60 p-4 rounded-xl border border-red-500/20 shadow-sm text-sm gap-3 transition hover:border-red-500/40">
                      <div>
                        <span className="font-bold text-slate-100 text-base">{users.find(u => u.id === item.teacherId)?.name}</span>
                        <div className="text-slate-400 text-xs mt-1 flex items-center gap-1"><Clock size={12}/> {item.date} @ {item.time}</div>
                        <div className="text-red-300 text-xs italic mt-2 bg-red-950/40 px-2 py-1 rounded border border-red-900/30">"{item.flagReason}"</div>
                      </div>
                      <div className="flex flex-col gap-2 w-full sm:w-auto">
                        <select 
                          className="bg-slate-950 text-slate-300 text-xs p-2 rounded-lg border border-slate-700 outline-none focus:border-primary focus:ring-1 focus:ring-primary w-full"
                          value={reassignSelections[item.id] || ""}
                          onChange={(e) => setReassignSelections({...reassignSelections, [item.id]: e.target.value})}
                        >
                          <option value="">Select substitute...</option>
                          {activeTeachers.filter(t => t.id !== item.teacherId).map(t => (
                            <option key={t.id} value={t.id}>{t.name}</option>
                          ))}
                        </select>
                        <button onClick={() => handleReassign(item.id)} disabled={!reassignSelections[item.id]} className="bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg hover:bg-primary hover:text-white transition text-xs font-bold border border-slate-600 hover:border-primary w-full shadow-md">Reassign Teacher</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            {/* Unlock Requests Section */}
            {unlockRequests.length > 0 && (
              <div className="bg-amber-950/20 border-l-4 border-amber-500 p-6 rounded-2xl shadow-lg border-y border-r border-amber-900/30 backdrop-blur-sm relative overflow-hidden group">
                  <div className="flex items-center justify-between mb-4">
                      <h3 className="font-bold text-amber-400 flex items-center gap-2 text-lg"><Unlock size={24}/> Unlock Requests</h3>
                      <span className="bg-amber-500 text-white px-3 py-1 rounded-full text-xs font-bold shadow-md">{unlockRequests.length} Pending</span>
                  </div>
                  <div className="space-y-3 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
                    {unlockRequests.map(item => (
                        <div key={item.id} className="flex justify-between items-center bg-slate-900/60 p-4 rounded-xl border border-amber-500/20 shadow-sm text-sm">
                            <div>
                                <span className="font-bold text-slate-200">{classes.find(c => c.id === item.classGroupId)?.name}</span>
                                <div className="text-slate-400 text-xs mt-1">{item.date}</div>
                            </div>
                            <div className="flex gap-2">
                                <button onClick={() => handleApproveUnlock(item.id)} className="text-xs bg-emerald-600 px-3 py-1.5 rounded-lg text-white font-bold hover:bg-emerald-500">Approve</button>
                                <button onClick={() => handleRejectUnlock(item.id)} className="text-xs bg-slate-700 px-3 py-1.5 rounded-lg text-slate-300 font-bold hover:bg-slate-600">Reject</button>
                            </div>
                        </div>
                    ))}
                  </div>
              </div>
            )}
          </div>
          
           {/* Detailed Stats Grid */}
           <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="glass-panel p-6 rounded-2xl shadow-lg hover:shadow-glow hover:-translate-y-1 transition-all duration-300 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity"><CheckSquare size={60} /></div>
                    <p className="text-primary text-xs font-bold uppercase tracking-wider flex items-center gap-2"><CheckSquare size={14}/> Classes Delivered</p>
                    <p className="text-4xl font-extrabold text-white mt-3">{schedule.filter(s => s.status === ClassSessionStatus.COMPLETED).length}</p>
                    <div className="h-1 w-12 bg-primary rounded-full mt-4"></div>
                </div>
                <div className="glass-panel p-6 rounded-2xl shadow-lg hover:shadow-glow hover:-translate-y-1 transition-all duration-300 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity"><Users size={60} /></div>
                    <p className="text-emerald-400 text-xs font-bold uppercase tracking-wider flex items-center gap-2"><Users size={14}/> Member Attendance</p>
                    <p className="text-4xl font-extrabold text-white mt-3">
                        {classPerformance.length > 0 ? (classPerformance.reduce((acc, c) => acc + c.avgAttendance, 0) / classPerformance.length).toFixed(1) : 0}%
                    </p>
                    <div className="h-1 w-12 bg-emerald-500 rounded-full mt-4"></div>
                </div>
                <div className="glass-panel p-6 rounded-2xl shadow-lg hover:shadow-glow hover:-translate-y-1 transition-all duration-300 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity"><UserPlus size={60} /></div>
                    <p className="text-blue-400 text-xs font-bold uppercase tracking-wider flex items-center gap-2"><UserPlus size={14}/> Total Newcomers</p>
                    <p className="text-4xl font-extrabold text-white mt-3">{classPerformance.reduce((acc, c) => acc + c.newcomers, 0)}</p>
                    <div className="h-1 w-12 bg-blue-500 rounded-full mt-4"></div>
                </div>
                <div className="glass-panel p-6 rounded-2xl shadow-lg hover:shadow-glow hover:-translate-y-1 transition-all duration-300 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity"><Briefcase size={60} /></div>
                    <p className="text-slate-400 text-xs font-bold uppercase tracking-wider flex items-center gap-2"><Briefcase size={14}/> Teacher Pool</p>
                    <div className="flex items-end justify-between mt-3">
                        <p className="text-4xl font-extrabold text-white">{users.filter(u => u.role === UserRole.TEACHER).length}</p>
                        <span className="text-xs text-emerald-300 bg-emerald-950/50 border border-emerald-500/30 px-3 py-1 rounded-full mb-1 font-bold shadow-sm">{activeTeachers.length} Active</span>
                    </div>
                    <div className="h-1 w-12 bg-slate-500 rounded-full mt-4"></div>
                </div>
           </div>

           {/* Dashboard Charts */}
           <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="glass-panel p-6 rounded-2xl shadow-lg border border-slate-700/50 flex flex-col min-h-[320px]">
                    <h3 className="font-bold text-slate-200 mb-6 flex items-center gap-2 text-lg"><Calendar size={20} className="text-primary"/> Class Attendance Performance</h3>
                    <div className="h-80 w-full flex-1">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={classPerformance}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.5} />
                                <XAxis dataKey="name" tick={{fontSize: 11, fill: '#94a3b8'}} stroke="#475569" tickLine={false} axisLine={false} dy={10} />
                                <YAxis tick={{fontSize: 11, fill: '#94a3b8'}} stroke="#475569" tickLine={false} axisLine={false} dx={-10} />
                                <Tooltip cursor={{fill: '#1e293b', opacity: 0.4}} contentStyle={{backgroundColor: '#0f172a', border: '1px solid #334155', color: '#f8fafc', borderRadius: '12px'}}/>
                                <Bar dataKey="avgAttendance" fill="#06b6d4" name="Attendance %" radius={[6, 6, 0, 0]} barSize={32} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
                <div className="glass-panel p-6 rounded-2xl shadow-lg border border-slate-700/50 flex flex-col min-h-[320px]">
                    <h3 className="font-bold text-slate-200 mb-6 flex items-center gap-2 text-lg"><Star size={20} className="text-accent"/> Teacher Ratings & Flags</h3>
                    <div className="h-80 w-full flex-1">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={teacherStats} layout="vertical">
                                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#334155" opacity={0.5} />
                                <XAxis type="number" domain={[0, 10]} hide />
                                <YAxis dataKey="name" type="category" width={100} tick={{fontSize: 11, fill: '#94a3b8'}} stroke="#475569" tickLine={false} axisLine={false} />
                                <Tooltip cursor={{fill: 'transparent'}} contentStyle={{backgroundColor: '#0f172a', border: '1px solid #334155', color: '#f8fafc', borderRadius: '12px'}}/>
                                <Bar dataKey="avgRating" fill="#10B981" name="Avg Rating" barSize={18} radius={[0, 4, 4, 0]} />
                                <Bar dataKey="flags" fill="#EF4444" name="Flags Raised" barSize={18} radius={[0, 4, 4, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
           </div>
        </div>
      )}

      {/* --- USERS TAB --- */}
      {activeTab === 'users' && (
          <div className="space-y-6 animate-in fade-in duration-500">
              <div className="flex justify-between items-center glass-panel p-4 rounded-2xl">
                  <div className="relative w-full max-w-md">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={18}/>
                      <input type="text" placeholder="Search Users..." className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-white focus:ring-2 focus:ring-primary outline-none" value={userSearch} onChange={e => setUserSearch(e.target.value)}/>
                  </div>
                  <button onClick={() => { 
                      setIsEditingUser(false); 
                      setUserForm({ name: '', email: '', mobile: '', role: UserRole.TEACHER, branch: 'Main Branch', specialization: '', classId: '', generatedCode: '' }); 
                      generateNewUserCode(); 
                      setShowUserModal(true); 
                  }} className="bg-primary hover:bg-primaryDark text-white px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 shadow-lg"><UserPlus size={18}/> Add User</button>
              </div>

              <div className="glass-panel p-6 rounded-2xl border border-slate-700/50 overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                      <thead>
                          <tr className="border-b border-slate-700 text-xs font-bold text-slate-400 uppercase tracking-wider">
                              <th className="py-4 px-4">Name</th>
                              <th className="py-4 px-4">Role</th>
                              <th className="py-4 px-4">Access Code</th>
                              <th className="py-4 px-4">Branch</th>
                              <th className="py-4 px-4">Status</th>
                              <th className="py-4 px-4 text-right">Actions</th>
                          </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800 text-sm">
                          {filteredUsers.map(user => (
                              <tr key={user.id} className="hover:bg-slate-800/30 transition-colors">
                                  <td className="py-3 px-4 font-bold text-white">{user.name}</td>
                                  <td className="py-3 px-4 text-slate-300"><span className="bg-slate-800 px-2 py-1 rounded text-xs font-bold">{user.role}</span></td>
                                  <td className="py-3 px-4 font-mono text-primary">{user.code}</td>
                                  <td className="py-3 px-4 text-slate-400">{user.branch}</td>
                                  <td className="py-3 px-4">
                                      {user.status && (
                                          <span className={`px-2 py-1 rounded text-xs font-bold ${user.status === TeacherStatus.ACTIVE ? 'bg-emerald-950 text-emerald-400' : 'bg-red-950 text-red-400'}`}>{user.status}</span>
                                      )}
                                  </td>
                                  <td className="py-3 px-4 text-right flex justify-end gap-2">
                                      <button onClick={() => openEditUser(user)} className="p-2 bg-slate-800 hover:bg-primary hover:text-white rounded-lg transition"><Edit size={14}/></button>
                                      <button onClick={() => resetUserCode(user.id, user.role)} className="p-2 bg-slate-800 hover:bg-amber-600 hover:text-white rounded-lg transition" title="Reset Code"><RefreshCw size={14}/></button>
                                      <button onClick={() => handleDeleteUser(user.id)} className="p-2 bg-slate-800 hover:bg-red-600 hover:text-white rounded-lg transition"><Trash2 size={14}/></button>
                                  </td>
                              </tr>
                          ))}
                      </tbody>
                  </table>
              </div>
          </div>
      )}

      {/* --- TEACHERS TAB --- */}
      {activeTab === 'teachers' && (
          <div className="space-y-6 animate-in fade-in duration-500">
               {/* Header Section */}
               <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-slate-900/50 p-6 rounded-2xl border border-slate-700/50">
                  <div>
                      <h2 className="text-xl font-bold text-white">Teacher Directory</h2>
                      <p className="text-sm text-slate-400">Manage access and view status</p>
                  </div>
                  <div className="flex items-center gap-4 w-full md:w-auto">
                      <div className="relative w-full md:w-64">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={18}/>
                          <input 
                            type="text" 
                            placeholder="Search by name or subject..." 
                            className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-white focus:ring-2 focus:ring-primary outline-none placeholder:text-slate-600 text-sm" 
                            value={teacherSearch} 
                            onChange={e => setTeacherSearch(e.target.value)}
                          />
                      </div>
                      <button 
                        onClick={() => { setIsEditingTeacher(false); setNewTeacherName(''); setNewTeacherSpec(''); setShowTeacherModal(true); }} 
                        className="bg-primary hover:bg-primaryDark text-white px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 shadow-lg text-sm whitespace-nowrap"
                      >
                        <UserPlus size={18}/> Add Teacher
                      </button>
                  </div>
              </div>

              {/* Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                  {filteredTeachers.map(teacher => {
                      const stats = teacherStats.find(s => s.id === teacher.id);
                      // Initials for avatar
                      const initials = teacher.name.split(' ').map(n => n[0]).join('').substring(0,2).toUpperCase();
                      
                      return (
                          <div key={teacher.id} className="bg-slate-900/40 border border-slate-700/50 rounded-2xl p-6 hover:border-slate-600 transition-all group">
                              <div className="flex justify-between items-start mb-6">
                                  <div className="flex items-center gap-4">
                                      <div className="w-12 h-12 rounded-xl bg-slate-800 flex items-center justify-center text-primary font-bold text-lg border border-slate-700 shadow-inner">
                                          {initials}
                                      </div>
                                      <div>
                                          <h3 className="font-bold text-white text-lg leading-tight">{teacher.name}</h3>
                                          <p className="text-xs text-slate-400 mt-1">{teacher.specialization || 'General'}</p>
                                      </div>
                                  </div>
                                  <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wide border ${
                                      teacher.status === TeacherStatus.ACTIVE 
                                      ? 'bg-emerald-950/30 text-emerald-400 border-emerald-500/20' 
                                      : teacher.status === TeacherStatus.BUSY 
                                      ? 'bg-red-950/30 text-red-400 border-red-500/20'
                                      : 'bg-slate-800 text-slate-400 border-slate-700'
                                  }`}>
                                      {teacher.status}
                                  </span>
                              </div>

                              <div className="space-y-3 bg-slate-950/50 p-4 rounded-xl border border-slate-800 mb-6">
                                  <div className="flex justify-between items-center text-sm">
                                      <span className="text-slate-500 font-medium">Login Code</span>
                                      <span className="text-slate-300 font-mono font-bold bg-slate-900 px-2 py-0.5 rounded border border-slate-800">{teacher.code}</span>
                                  </div>
                                  <div className="flex justify-between items-center text-sm">
                                      <span className="text-slate-500 font-medium">Classes</span>
                                      <span className="text-white font-bold">{stats?.classes || 0}</span>
                                  </div>
                                  <div className="flex justify-between items-center text-sm">
                                      <span className="text-slate-500 font-medium">Rating</span>
                                      <span className="text-amber-400 font-bold flex items-center gap-1"><Star size={12} className="fill-current"/> {stats?.avgRating || 0.0.toFixed(1)}</span>
                                  </div>
                              </div>

                              <div className="flex justify-end gap-4 border-t border-slate-800 pt-4">
                                  <button onClick={() => openEditTeacher(teacher)} className="text-xs font-bold text-slate-400 hover:text-white flex items-center gap-1.5 transition-colors">
                                      <Edit size={14}/> Edit
                                  </button>
                                  <button onClick={() => handleDeleteTeacher(teacher.id)} className="text-xs font-bold text-slate-400 hover:text-red-400 flex items-center gap-1.5 transition-colors">
                                      <Trash2 size={14}/> Delete
                                  </button>
                              </div>
                          </div>
                      );
                  })}
              </div>
          </div>
      )}

      {/* --- CLASSES TAB --- */}
      {activeTab === 'classes' && (
           <div className="space-y-6 animate-in fade-in duration-500">
               {/* Header Section */}
               <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-slate-900/50 p-6 rounded-2xl border border-slate-700/50">
                  <div>
                      <h2 className="text-xl font-bold text-white">Class Groups</h2>
                      <p className="text-sm text-slate-400">Manage cohorts and coordinators</p>
                  </div>
                  <div>
                      <button 
                        onClick={() => { 
                           setIsEditingClass(false); setNewClassName(''); setNewCoordinatorName(''); 
                           setNewExecutives(0); setNewSeniors(0); setNewInters(0);
                           setNewClassDefaultDay(1); setNewClassDefaultTime('10:00');
                           setShowClassModal(true); 
                        }} 
                        className="bg-primary hover:bg-primaryDark text-white px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 shadow-lg text-sm"
                      >
                        <PlusCircle size={18}/> New Class
                      </button>
                  </div>
               </div>
               
               {/* Class Cards Grid */}
               <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
                   {classPerformance.map(cls => (
                       <div key={cls.id} className="bg-slate-900/40 border border-slate-700/50 rounded-2xl p-6 hover:border-slate-600 transition-all flex flex-col justify-between">
                           {/* Card Top */}
                           <div>
                               <div className="flex justify-between items-start mb-6">
                                   <div>
                                       <h3 className="text-xl font-bold text-white leading-tight mb-1">{cls.name}</h3>
                                       <p className="text-primary text-sm flex items-center gap-1.5 font-medium">
                                           <UserCheck size={14}/> {cls.coordinatorName}
                                       </p>
                                   </div>
                                   <div className="bg-slate-950 border border-slate-800 px-3 py-2 rounded-xl text-center min-w-[70px]">
                                       <span className="block text-2xl font-extrabold text-white leading-none">{cls.totalStudents}</span>
                                       <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wide">Students</span>
                                   </div>
                               </div>

                               <div className="mb-6 bg-slate-950/30 p-4 rounded-xl border border-slate-800/50">
                                   <div className="flex justify-between items-end mb-2">
                                       <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">Avg Attendance</span>
                                       <span className={`text-sm font-extrabold ${cls.avgAttendance >= 80 ? 'text-emerald-400' : cls.avgAttendance >= 50 ? 'text-amber-400' : 'text-red-400'}`}>{cls.avgAttendance}%</span>
                                   </div>
                                   <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                                       <div 
                                          className={`h-full rounded-full transition-all duration-1000 ${cls.avgAttendance >= 80 ? 'bg-emerald-500' : cls.avgAttendance >= 50 ? 'bg-amber-500' : 'bg-red-500'}`} 
                                          style={{width: `${cls.avgAttendance}%`}}
                                       ></div>
                                   </div>
                               </div>

                               <div className="grid grid-cols-2 gap-4 mb-6">
                                   <div className="bg-slate-950/50 p-3 rounded-xl border border-slate-800 text-center">
                                       <span className="block text-xl font-bold text-white">{cls.newcomers}</span>
                                       <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wide">Newcomers</span>
                                   </div>
                                   <div className="bg-slate-950/50 p-3 rounded-xl border border-slate-800 text-center">
                                       <span className="block text-xl font-bold text-white">{cls.classesHeld}</span>
                                       <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wide">Sessions</span>
                                   </div>
                               </div>
                           </div>

                           {/* Card Footer */}
                           <div className="flex justify-between items-center pt-4 border-t border-slate-800">
                               <div>
                                   <span className="block text-[9px] font-bold text-slate-500 uppercase tracking-wide mb-0.5">Default Schedule</span>
                                   <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                                      {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][cls.defaultDay || 0]} <span className="text-slate-600">@</span> {cls.defaultTime || '10:00'}
                                   </div>
                               </div>
                               <div className="flex gap-4">
                                   <button onClick={() => openEditClass(classes.find(c => c.id === cls.id)!)} className="text-xs font-bold text-slate-400 hover:text-white flex items-center gap-1.5 transition-colors">
                                       <Edit size={14}/> Edit
                                   </button>
                                   <button onClick={() => handleDeleteClass(cls.id)} className="text-xs font-bold text-slate-400 hover:text-red-400 flex items-center gap-1.5 transition-colors">
                                       <Trash2 size={14}/> Delete
                                   </button>
                               </div>
                           </div>
                       </div>
                   ))}
               </div>
           </div>
      )}

      {/* --- SUBJECTS TAB --- */}
      {activeTab === 'subjects' && (
          <div className="space-y-6 animate-in fade-in duration-500">
              {/* Header & Catalog Section */}
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 glass-panel p-6 rounded-2xl border border-slate-700/50">
                  <div>
                     <h3 className="text-xl font-bold text-white">Subject Catalog</h3>
                     <p className="text-sm text-slate-400">Manage curriculum and track coverage</p>
                  </div>
                  <button onClick={openAddSubject} className="bg-primary hover:bg-primaryDark text-white px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 shadow-lg transition-transform transform hover:-translate-y-0.5"><BookOpen size={18}/> Add Subject</button>
              </div>

              {/* Catalog Chips */}
              <div className="glass-panel p-6 rounded-2xl border border-slate-700/50">
                  <div className="flex flex-wrap gap-3">
                      {subjects.map(sub => (
                          <div key={sub} className="bg-slate-900 border border-slate-700 text-slate-300 px-4 py-2 rounded-xl flex items-center gap-3 text-sm font-bold shadow-sm group hover:border-primary/50 hover:text-white transition-all">
                              {sub}
                              <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity pl-2 border-l border-slate-700">
                                  <button onClick={() => openEditSubject(sub)} className="text-blue-400 hover:text-blue-300"><Edit size={12}/></button>
                                  <button onClick={() => handleDeleteSubject(sub)} className="text-red-400 hover:text-red-300"><X size={12}/></button>
                              </div>
                          </div>
                      ))}
                  </div>
              </div>
              
              {/* Grid: Matrix & Top Subjects */}
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                   {/* Matrix */}
                   <div className="xl:col-span-2 glass-panel p-6 rounded-2xl border border-slate-700/50 flex flex-col h-[600px]">
                       <div className="flex justify-between items-center mb-6">
                          <h3 className="font-bold text-white flex items-center gap-2"><Layers size={20} className="text-primary"/> Class Subject Matrix</h3>
                          <div className="flex items-center gap-2">
                             <span className="text-xs font-bold text-slate-500 uppercase">View:</span>
                             <input 
                               type="month" 
                               value={viewMonth} 
                               onChange={(e) => setViewMonth(e.target.value)} 
                               className="bg-slate-900 border border-slate-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg outline-none focus:border-primary cursor-pointer"
                             />
                          </div>
                       </div>
                       
                       <div className="overflow-auto custom-scrollbar flex-1 relative border border-slate-800/50 rounded-xl bg-slate-900/20">
                           <table className="w-full text-left border-collapse">
                               <thead className="sticky top-0 z-20 bg-slate-900 shadow-sm">
                                   <tr className="border-b border-slate-700 text-xs font-bold text-slate-500 uppercase tracking-wider">
                                       <th className="p-4 bg-slate-900 sticky left-0 z-30 border-r border-slate-800 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.5)]">Class</th>
                                       {availableSubjects.map(s => (
                                           <th key={s} className="p-4 text-center whitespace-nowrap min-w-[100px] border-l border-slate-800/50 bg-slate-900">
                                               {s}
                                           </th>
                                       ))}
                                       <th className="p-4 text-right bg-slate-900 min-w-[80px]">Target</th>
                                   </tr>
                               </thead>
                               <tbody className="divide-y divide-slate-800 text-sm">
                                   {classSubjectMatrix.map(row => (
                                       <tr key={row.id} className="hover:bg-slate-800/30 transition-colors">
                                           <td className="p-4 font-bold text-white sticky left-0 bg-slate-900/95 z-10 border-r border-slate-800 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.5)]">{row.name}</td>
                                           {availableSubjects.map(s => {
                                               const count = row.subjectCounts[s] || 0;
                                               return (
                                                   <td key={s} className="p-4 text-center border-l border-slate-800/30">
                                                       {count > 0 ? (
                                                           <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-cyan-950 text-cyan-400 font-bold text-xs border border-cyan-500/30 shadow-[0_0_10px_rgba(6,182,212,0.2)]">
                                                               {count}
                                                           </span>
                                                       ) : (
                                                           <span className="text-slate-700 font-medium text-xs">-</span>
                                                       )}
                                                   </td>
                                               );
                                           })}
                                           <td className="p-4 text-right bg-slate-900/30">
                                               <div className="flex flex-col items-end">
                                                   <span className="text-slate-300 font-bold">{row.stats.scheduled} / {row.stats.target}</span>
                                                   {row.stats.cta > 0 && <span className="text-[10px] text-amber-500 font-bold">+{row.stats.cta} CTA</span>}
                                               </div>
                                           </td>
                                       </tr>
                                   ))}
                               </tbody>
                           </table>
                       </div>
                   </div>

                   {/* Top Subjects Card */}
                   <div className="xl:col-span-1 glass-panel p-6 rounded-2xl border border-slate-700/50 h-full">
                        <h3 className="font-bold text-white mb-6 flex items-center gap-2"><TrendingUp size={20} className="text-amber-500"/> Top Subjects</h3>
                        <div className="space-y-6">
                            {subjectStats.slice(0, 5).map((stat, index) => (
                                <div key={stat.subject} className="group">
                                    <div className="flex justify-between items-center mb-2">
                                        <div className="flex items-center gap-3">
                                            <span className="bg-slate-800 text-slate-400 text-[10px] font-bold px-2 py-1 rounded-md border border-slate-700">#{index + 1}</span>
                                            <span className="font-bold text-white text-sm">{stat.subject}</span>
                                        </div>
                                        <span className="text-xs text-slate-400 font-medium">{stat.totalClasses} classes</span>
                                    </div>
                                    <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                                        <div 
                                            className="h-full rounded-full transition-all duration-1000 bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.4)]"
                                            style={{ width: `${(stat.totalClasses / (subjectStats[0]?.totalClasses || 1)) * 100}%` }}
                                        ></div>
                                    </div>
                                </div>
                            ))}
                            {subjectStats.length === 0 && <div className="text-slate-500 text-sm italic text-center py-10">No classes recorded yet.</div>}
                        </div>
                   </div>
              </div>
          </div>
      )}
      
      {/* ... (Keep Modals: User, Teacher, Class, Subject, Cancel) ... */}
      
      {/* MODAL: User Form */}
      {showUserModal && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
            <div className="bg-slate-900 p-8 rounded-2xl border border-slate-700 w-full max-w-lg shadow-2xl">
                <h3 className="text-2xl font-bold text-white mb-6">{isEditingUser ? 'Edit User' : 'Add New User'}</h3>
                <div className="space-y-4">
                    <input type="text" placeholder="Full Name" className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 text-white" value={userForm.name} onChange={e => setUserForm({...userForm, name: e.target.value})}/>
                    <div className="grid grid-cols-2 gap-4">
                        <select className="bg-slate-800 border border-slate-600 rounded-lg p-3 text-white" value={userForm.role} onChange={e => { setUserForm({...userForm, role: e.target.value as UserRole}); generateNewUserCode(); }}>
                            {Object.values(UserRole).map(r => <option key={r} value={r}>{r}</option>)}
                        </select>
                        <input type="text" placeholder="Branch" className="bg-slate-800 border border-slate-600 rounded-lg p-3 text-white" value={userForm.branch} onChange={e => setUserForm({...userForm, branch: e.target.value})}/>
                    </div>
                    {userForm.role === UserRole.TEACHER && (
                        <input type="text" placeholder="Specialization (e.g. Math)" className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 text-white" value={userForm.specialization} onChange={e => setUserForm({...userForm, specialization: e.target.value})}/>
                    )}
                    {userForm.role === UserRole.CLASS_TEACHER && (
                        <select className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 text-white" value={userForm.classId} onChange={e => setUserForm({...userForm, classId: e.target.value})}>
                            <option value="">Select Class Group...</option>
                            {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                    )}
                    <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 flex justify-between items-center">
                        <span className="text-slate-400 text-sm font-bold">Access Code:</span>
                        <span className="text-primary font-mono font-bold text-lg">{userForm.generatedCode}</span>
                    </div>
                </div>
                <div className="flex justify-end gap-3 mt-8">
                    <button onClick={() => setShowUserModal(false)} className="px-4 py-2 text-slate-400 font-bold hover:text-white">Cancel</button>
                    <button onClick={handleSaveUser} className="px-6 py-2 bg-primary text-white font-bold rounded-lg hover:bg-primaryDark">Save User</button>
                </div>
            </div>
        </div>
      )}

      {/* MODAL: Teacher Form (Simple) */}
      {showTeacherModal && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
              <div className="bg-slate-900 p-8 rounded-2xl border border-slate-700 w-full max-w-md shadow-2xl">
                  <h3 className="text-2xl font-bold text-white mb-6">{isEditingTeacher ? 'Edit Teacher' : 'Add Teacher'}</h3>
                  <div className="space-y-4">
                      <input type="text" placeholder="Teacher Name" className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 text-white" value={newTeacherName} onChange={e => setNewTeacherName(e.target.value)}/>
                      <input type="text" placeholder="Specialization (Subject)" className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 text-white" value={newTeacherSpec} onChange={e => setNewTeacherSpec(e.target.value)}/>
                  </div>
                  <div className="flex justify-end gap-3 mt-8">
                      <button onClick={() => setShowTeacherModal(false)} className="px-4 py-2 text-slate-400 font-bold hover:text-white">Cancel</button>
                      <button onClick={handleSaveTeacher} className="px-6 py-2 bg-emerald-600 text-white font-bold rounded-lg hover:bg-emerald-500">Save Teacher</button>
                  </div>
              </div>
          </div>
      )}

      {/* MODAL: Class Form */}
      {showClassModal && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
              <div className="bg-slate-900 p-8 rounded-2xl border border-slate-700 w-full max-w-lg shadow-2xl">
                  <h3 className="text-2xl font-bold text-white mb-6">{isEditingClass ? 'Edit Class' : 'New Class'}</h3>
                  <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                          <input type="text" placeholder="Class Name" className="bg-slate-800 border border-slate-600 rounded-lg p-3 text-white" value={newClassName} onChange={e => setNewClassName(e.target.value)}/>
                          <input type="text" placeholder="Coordinator Name" className="bg-slate-800 border border-slate-600 rounded-lg p-3 text-white" value={newCoordinatorName} onChange={e => setNewCoordinatorName(e.target.value)}/>
                      </div>
                      <div className="grid grid-cols-3 gap-3">
                          <input type="number" placeholder="Exec" className="bg-slate-800 border border-slate-600 rounded-lg p-3 text-white" value={newExecutives} onChange={e => setNewExecutives(parseInt(e.target.value) || 0)}/>
                          <input type="number" placeholder="Senior" className="bg-slate-800 border border-slate-600 rounded-lg p-3 text-white" value={newSeniors} onChange={e => setNewSeniors(parseInt(e.target.value) || 0)}/>
                          <input type="number" placeholder="Inter" className="bg-slate-800 border border-slate-600 rounded-lg p-3 text-white" value={newInters} onChange={e => setNewInters(parseInt(e.target.value) || 0)}/>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                          <div>
                              <label className="block text-xs font-bold text-slate-500 mb-1">Pref. Day</label>
                              <select className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 text-white" value={newClassDefaultDay} onChange={e => setNewClassDefaultDay(parseInt(e.target.value))}>
                                  {[1,2,3,4,5].map(d => <option key={d} value={d}>{['Mon','Tue','Wed','Thu','Fri'][d-1]}</option>)}
                              </select>
                          </div>
                          <div>
                              <label className="block text-xs font-bold text-slate-500 mb-1">Pref. Time</label>
                              <input type="time" className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 text-white" value={newClassDefaultTime} onChange={e => setNewClassDefaultTime(e.target.value)}/>
                          </div>
                      </div>
                  </div>
                  <div className="flex justify-end gap-3 mt-8">
                      <button onClick={() => setShowClassModal(false)} className="px-4 py-2 text-slate-400 font-bold hover:text-white">Cancel</button>
                      <button onClick={handleSaveClass} className="px-6 py-2 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-500">Save Class</button>
                  </div>
              </div>
          </div>
      )}

      {/* MODAL: Subject Form */}
      {showSubjectModal && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
              <div className="bg-slate-900 p-8 rounded-2xl border border-slate-700 w-full max-w-sm shadow-2xl">
                  <h3 className="text-2xl font-bold text-white mb-6">{isEditingSubject ? 'Edit Subject' : 'New Subject'}</h3>
                  <input type="text" placeholder="Subject Name" className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 text-white" value={newSubjectName} onChange={e => setNewSubjectName(e.target.value)}/>
                  <div className="flex justify-end gap-3 mt-8">
                      <button onClick={() => setShowSubjectModal(false)} className="px-4 py-2 text-slate-400 font-bold hover:text-white">Cancel</button>
                      <button onClick={handleSaveSubject} className="px-6 py-2 bg-purple-600 text-white font-bold rounded-lg hover:bg-purple-500">Save</button>
                  </div>
              </div>
          </div>
      )}
    </div>
  );
};

export default AdminPanel;
