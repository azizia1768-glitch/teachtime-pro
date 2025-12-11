
import React, { useState, useMemo, useEffect } from 'react';
import { User, ClassGroup, ScheduleItem, UserRole, TeacherStatus, ClassSessionStatus } from '../types';
import { generateId } from '../services/dataService';
import { Layers, Calendar, Trash2, AlertOctagon, CheckCircle, ArrowRight, ArrowLeft, Save, X, Search, ChevronLeft, ChevronRight, Grid3X3, CalendarRange, Maximize2, Columns, RefreshCw, AlertCircle } from 'lucide-react';

interface SchedulerPanelProps {
  users: User[];
  classes: ClassGroup[];
  schedule: ScheduleItem[];
  subjects: string[];
  setSchedule: (s: ScheduleItem[]) => void;
}

const SchedulerPanel: React.FC<SchedulerPanelProps> = ({ users, classes, schedule, subjects, setSchedule }) => {
  const [activeTab, setActiveTab] = useState<'matrix' | 'manage'>('matrix');
  
  // Matrix View State
  const [matrixViewMode, setMatrixViewMode] = useState<'week' | 'full' | 'custom'>('week');
  const [matrixStartDate, setMatrixStartDate] = useState(new Date());
  const [customRange, setCustomRange] = useState({
      start: new Date().toISOString().split('T')[0],
      end: new Date(new Date().setDate(new Date().getDate() + 6)).toISOString().split('T')[0]
  });

  // Wizard State
  const [showSubjectWizard, setShowSubjectWizard] = useState(false);
  const [wizardStep, setWizardStep] = useState(1);
  const [subjectWizConfig, setSubjectWizConfig] = useState({
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date(new Date().setMonth(new Date().getMonth() + 4)).toISOString().split('T')[0], // Default 4 months
    selectedSubjects: [] as string[],
    selectedClassIds: [] as string[],
    selectedTeacherIds: [] as string[],
    rotationLimit: 0, // 0 = Unlimited/Fill, 1 = Once per teacher, 2 = Twice, etc.
    weekModes: {} as Record<number, 'AUTO' | 'CTA'>,
    conflictMode: 'REPLACE' as 'REPLACE' | 'SKIP' // NEW: Conflict Handling Mode
  });

  // Reassign / Edit State
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);
  const [tempTeacherId, setTempTeacherId] = useState<string>('');
  
  // Cancel Session State
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [sessionToCancel, setSessionToCancel] = useState<string | null>(null);
  const [cancellationReason, setCancellationReason] = useState('');

  const activeTeachers = users.filter(u => u.role === UserRole.TEACHER && u.status === TeacherStatus.ACTIVE);

  // --- MATRIX LOGIC ---
  const matrixDates = useMemo(() => {
    const dates = [];
    let start = new Date();
    let end = new Date();

    if (matrixViewMode === 'week') {
        start = new Date(matrixStartDate);
        end = new Date(matrixStartDate);
        end.setDate(end.getDate() + 6);
    } else if (matrixViewMode === 'full') {
        if (schedule.length > 0) {
            const sorted = [...schedule].sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime());
            start = new Date(sorted[0].date);
            end = new Date(sorted[sorted.length - 1].date);
            // Add slight buffer if single day
            if (start.getTime() === end.getTime()) {
                end.setDate(end.getDate() + 6);
            }
        } else {
            // Default if empty
            start = new Date();
            end = new Date();
            end.setDate(end.getDate() + 6);
        }
    } else if (matrixViewMode === 'custom') {
        start = new Date(customRange.start);
        end = new Date(customRange.end);
        if (isNaN(start.getTime())) start = new Date();
        if (isNaN(end.getTime())) end = new Date();
    }

    // Safety cap to prevent browser freeze on huge ranges (max 1 year)
    const MAX_DAYS = 365;
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
    
    if (diffDays > MAX_DAYS) {
        end = new Date(start);
        end.setDate(end.getDate() + MAX_DAYS);
    }

    const current = new Date(start);
    while (current <= end) {
        dates.push({
            fullDate: current.toISOString().split('T')[0],
            displayDay: current.toLocaleDateString('en-US', { weekday: 'short' }),
            displayDate: current.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
        });
        current.setDate(current.getDate() + 1);
    }
    return dates;
  }, [matrixStartDate, matrixViewMode, customRange, schedule]);

  const handlePrevWeek = () => {
      const d = new Date(matrixStartDate);
      d.setDate(d.getDate() - 7);
      setMatrixStartDate(d);
  };

  const handleNextWeek = () => {
      const d = new Date(matrixStartDate);
      d.setDate(d.getDate() + 7);
      setMatrixStartDate(d);
  };

  const handleToday = () => {
      setMatrixStartDate(new Date());
  };

  // --- WIZARD LOGIC ---
  const generatedWeeks = useMemo(() => {
    const start = new Date(subjectWizConfig.startDate);
    const end = new Date(subjectWizConfig.endDate);
    const weeksArr = [];
    let current = new Date(start);
    let weekNum = 1;
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || start > end) return [];
    while (current <= end) {
      const weekStart = new Date(current);
      const weekEnd = new Date(current);
      weekEnd.setDate(weekEnd.getDate() + 6);
      const actualEnd = weekEnd > end ? end : weekEnd;
      weeksArr.push({
        index: weekNum - 1,
        label: `Week ${weekNum}`,
        range: `${weekStart.toLocaleDateString(undefined, {month:'short', day:'numeric'})} - ${actualEnd.toLocaleDateString(undefined, {month:'short', day:'numeric'})}`,
        start: new Date(weekStart),
        end: new Date(actualEnd)
      });
      current.setDate(current.getDate() + 7);
      weekNum++;
    }
    return weeksArr;
  }, [subjectWizConfig.startDate, subjectWizConfig.endDate]);

  useEffect(() => {
      if (generatedWeeks.length > 0 && Object.keys(subjectWizConfig.weekModes).length === 0) {
          const initialModes: Record<number, 'AUTO' | 'CTA'> = {};
          generatedWeeks.forEach(w => initialModes[w.index] = 'AUTO');
          setSubjectWizConfig(prev => ({
              ...prev,
              weekModes: initialModes
          }));
      }
  }, [generatedWeeks.length]);

  const runSubjectPlanner = () => {
    const { startDate, endDate, selectedClassIds, selectedTeacherIds, selectedSubjects, rotationLimit, weekModes, conflictMode } = subjectWizConfig;
    
    // 1. Validation
    if (!selectedClassIds.length || !selectedTeacherIds.length) {
      alert("Please select at least one class and one teacher.");
      return;
    }
    if (Object.keys(weekModes).length === 0) {
      alert("Please select at least one Active Week to schedule classes.");
      return;
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    const newItems: ScheduleItem[] = [];
    
    // --- SETUP TEACHER & SUBJECT POOLS ---
    
    // A. Identify which teachers are in the pool
    const poolTeachers = users.filter(u => selectedTeacherIds.includes(u.id));

    // B. Identify Target Subjects (If 12 are selected, we must rotate through these 12)
    let targetSubjects = selectedSubjects;
    if (targetSubjects.length === 0) {
        // If no specific subjects selected, infer from teachers
        targetSubjects = Array.from(new Set(poolTeachers.map(t => t.specialization || 'General'))).sort();
    }

    if (targetSubjects.length === 0) {
        alert("No subjects identified. Please select subjects or ensure teachers have specializations.");
        return;
    }

    // C. Group Teachers by Subject for easy lookup
    const teachersBySubject: Record<string, string[]> = {};
    targetSubjects.forEach(sub => {
        teachersBySubject[sub] = poolTeachers
            .filter(t => (t.specialization || 'General') === sub)
            .map(t => t.id);
    });

    // D. Initialize Rotation Indexes
    // We track:
    // 1. usageTracker: How many times a teacher has been used per class (for rotation limit)
    // 2. classSubjectIndex: Which subject is "next" in the rotation for each class
    // 3. teacherRotationIndex: Which teacher to pick next within a specific subject group (round robin)
    
    const usageTracker: Record<string, Record<string, number>> = {};
    const classSubjectIndex: Record<string, number> = {};
    const teacherRotationIndex: Record<string, number> = {}; // Key: "classId_subjectName" -> index

    selectedClassIds.forEach(cid => {
      usageTracker[cid] = {};
      classSubjectIndex[cid] = 0; // Start at first subject
      selectedTeacherIds.forEach(tid => {
        usageTracker[cid][tid] = 0;
      });
      targetSubjects.forEach(sub => {
          teacherRotationIndex[`${cid}_${sub}`] = 0;
      });
    });

    const oneWeekMs = 7 * 24 * 60 * 60 * 1000;

    // Helper: Convert "HH:MM" to minutes for gap calculation
    const getMinutes = (timeStr: string) => {
        const [h, m] = timeStr.split(':').map(Number);
        return h * 60 + m;
    };

    // Helper: Check teacher availability (4-hour gap rule)
    const isTeacherAvailable = (tid: string, date: string, time: string, currentBatch: ScheduleItem[]) => {
        const targetMin = getMinutes(time);
        const allRelevant = [...schedule, ...currentBatch];
        
        const sessionsToday = allRelevant.filter(s => s.teacherId === tid && s.date === date && s.status !== ClassSessionStatus.CANCELLED);

        for (const s of sessionsToday) {
            // Rule: Same time not allowed
            if (s.time === time) return false;
            // Rule: 4 Hour Gap (240 minutes)
            const sMin = getMinutes(s.time);
            if (Math.abs(targetMin - sMin) < 240) return false;
        }
        return true;
    };

    // 2. Generation Loop
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        const dayOfWeek = d.getDay(); 
        const dateStr = d.toISOString().split('T')[0];
        const diffTime = d.getTime() - start.getTime();
        const weekIndex = Math.floor(diffTime / oneWeekMs);
        
        const mode = weekModes[weekIndex]; 
        if (!mode) continue; 

        selectedClassIds.forEach(classId => {
            const cls = classes.find(c => c.id === classId);
            if (!cls) return;

            // Strict Rule: Only schedule on the class's designated Default Day
            if (cls.defaultDay === dayOfWeek) {
                const coordinatorId = cls.coordinatorId;
                const classTime = cls.defaultTime || '10:00';

                // Conflict Check
                if (conflictMode === 'SKIP') {
                    const existing = schedule.find(s => s.classGroupId === classId && s.date === dateStr && s.status !== ClassSessionStatus.CANCELLED);
                    if (existing) return; 
                }

                if (mode === 'CTA') {
                    if (coordinatorId) {
                        newItems.push({
                            id: generateId(),
                            classGroupId: classId,
                            teacherId: coordinatorId,
                            date: dateStr,
                            time: classTime,
                            status: ClassSessionStatus.SCHEDULED,
                            flagRaised: true,
                            flagReason: "CTA - Class Teacher to Arrange"
                        });
                    }
                } else if (mode === 'AUTO') {
                    let assignedTeacherId: string | null = null;
                    let assignedSubject: string | null = null;
                    
                    // --- SUBJECT ROTATION LOGIC ---
                    const subjectCount = targetSubjects.length;
                    
                    // We try to schedule the "Next Due Subject".
                    // If no teacher is available for that subject, we try the one after that, and so on.
                    // This prevents the slot from being empty just because Math is busy, while English is free.
                    
                    for (let i = 0; i < subjectCount; i++) {
                        // Calculate pointer based on current class index + offset i
                        const currentSubPointer = (classSubjectIndex[classId] + i) % subjectCount;
                        const subjectName = targetSubjects[currentSubPointer];
                        const eligibleTeachers = teachersBySubject[subjectName] || [];

                        if (eligibleTeachers.length === 0) continue; // No teachers for this subject, try next subject

                        // --- FIND TEACHER FOR THIS SUBJECT ---
                        // We use a round-robin index specific to this class+subject to rotate teachers of the same subject
                        let teacherFound = false;
                        const tRotationKey = `${classId}_${subjectName}`;
                        const tCount = eligibleTeachers.length;

                        for (let k = 0; k < tCount; k++) {
                            const tIdx = (teacherRotationIndex[tRotationKey] + k) % tCount;
                            const candidateId = eligibleTeachers[tIdx];
                            const currentUsage = usageTracker[classId][candidateId];
                            
                            const isUnderLimit = rotationLimit === 0 || currentUsage < rotationLimit;
                            const isFree = isTeacherAvailable(candidateId, dateStr, classTime, newItems);

                            if (isUnderLimit && isFree) {
                                assignedTeacherId = candidateId;
                                assignedSubject = subjectName;
                                
                                // Update Trackers
                                usageTracker[classId][candidateId]++;
                                teacherRotationIndex[tRotationKey] = (tIdx + 1) % tCount; // Rotate teacher for next time
                                teacherFound = true;
                                break;
                            }
                        }

                        if (teacherFound) {
                            // Important: Update the CLASS SUBJECT INDEX so next week we start with the NEXT subject in the list
                            // We set the index to (currentSubPointer + 1) to ensure we move forward in the subject list
                            classSubjectIndex[classId] = (currentSubPointer + 1) % subjectCount;
                            break; // Stop looking for subjects, we found one
                        }
                    }

                    if (assignedTeacherId) {
                        newItems.push({
                            id: generateId(),
                            classGroupId: classId,
                            teacherId: assignedTeacherId,
                            date: dateStr,
                            time: classTime,
                            status: ClassSessionStatus.SCHEDULED
                        });
                    } else {
                        // Fallback to CTA if ALL subjects failed (no teachers available for any subject)
                        if (coordinatorId) {
                            newItems.push({
                                id: generateId(),
                                classGroupId: classId,
                                teacherId: coordinatorId,
                                date: dateStr,
                                time: classTime,
                                status: ClassSessionStatus.SCHEDULED,
                                flagRaised: true,
                                flagReason: "Auto-Fail: No Subject Teacher Available (CTA)"
                            });
                        }
                    }
                }
            }
        });
    }

    // 3. Commit Changes
    let finalSchedule = [...schedule];

    if (conflictMode === 'REPLACE') {
        // Filter out ANY existing items for the selected classes within the selected date range
        finalSchedule = finalSchedule.filter(s => {
            const isTargetClass = selectedClassIds.includes(s.classGroupId);
            const inDateRange = s.date >= startDate && s.date <= endDate;
            return !(isTargetClass && inDateRange);
        });
        finalSchedule = [...finalSchedule, ...newItems];
        alert(`Rescheduled! Cleared conflicting range and added ${newItems.length} new sessions covering ${targetSubjects.length} subjects.`);
    } else {
        finalSchedule = [...finalSchedule, ...newItems];
        alert(`Generated ${newItems.length} new sessions covering ${targetSubjects.length} subjects.`);
    }

    setSchedule(finalSchedule);
    setShowSubjectWizard(false);
    setWizardStep(1); 
  };

  const handleClearSchedule = () => {
      if (schedule.length === 0) {
          alert("Schedule is already empty.");
          return;
      }
      if (window.confirm("Are you sure you want to CLEAR the entire master schedule? This action cannot be undone.")) {
          setSchedule([]);
      }
  };

  const startReassign = (item: ScheduleItem) => {
      setEditingScheduleId(item.id);
      setTempTeacherId(item.teacherId);
  };
  
  const saveReassign = () => {
      if (editingScheduleId && tempTeacherId) {
          setSchedule(schedule.map(s => s.id === editingScheduleId ? { ...s, teacherId: tempTeacherId, flagRaised: false, flagReason: undefined } : s));
          setEditingScheduleId(null);
          setTempTeacherId('');
      }
  };

  const handleCancelSession = () => {
      if (!sessionToCancel) return;
      setSchedule(schedule.map(s => 
          s.id === sessionToCancel 
              ? { ...s, status: ClassSessionStatus.CANCELLED, flagRaised: false, flagReason: cancellationReason || "Cancelled by Scheduler" } 
              : s
      ));
      setShowCancelModal(false);
      setSessionToCancel(null);
      setCancellationReason('');
      alert("Session cancelled.");
  };

  return (
    <div className="p-4 md:p-8 max-w-[1600px] mx-auto font-sans">
      <header className="mb-8 flex flex-col md:flex-row justify-between items-center gap-6 animate-in fade-in slide-in-from-top-4 duration-700">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight drop-shadow-sm flex items-center gap-3">
             <Layers className="text-primary"/> Scheduler Console
          </h1>
          <p className="text-slate-400 font-medium mt-1">Master schedule operations and generation</p>
        </div>
        <div className="flex bg-slate-900/50 p-1.5 rounded-2xl shadow-glass border border-slate-700/50">
            <button
              onClick={() => setActiveTab('matrix')}
              className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'matrix' ? 'bg-primary text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}
            >
              <Grid3X3 size={16}/> Matrix View
            </button>
            <button
              onClick={() => setActiveTab('manage')}
              className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'manage' ? 'bg-primary text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}
            >
              <Calendar size={16}/> List & Actions
            </button>
        </div>
      </header>

      {/* --- MATRIX VIEW TAB --- */}
      {activeTab === 'matrix' && (
        <div className="space-y-6 animate-in fade-in duration-500">
            {/* Matrix Controls */}
            <div className="flex flex-col lg:flex-row justify-between items-center bg-slate-900/50 p-4 rounded-2xl border border-slate-700/50 shadow-lg gap-4">
                <div className="flex items-center gap-4">
                    <h2 className="text-xl font-bold text-white flex items-center gap-2 hidden md:flex"><Grid3X3 className="text-primary"/> Matrix</h2>
                    
                    {/* View Mode Switcher */}
                    <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800">
                        <button 
                            onClick={() => setMatrixViewMode('week')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 transition-all ${matrixViewMode === 'week' ? 'bg-slate-800 text-white shadow' : 'text-slate-500 hover:text-slate-300'}`}
                        >
                            <Columns size={14}/> Weekly
                        </button>
                        <button 
                            onClick={() => setMatrixViewMode('full')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 transition-all ${matrixViewMode === 'full' ? 'bg-slate-800 text-white shadow' : 'text-slate-500 hover:text-slate-300'}`}
                        >
                            <Maximize2 size={14}/> Full Schedule
                        </button>
                        <button 
                            onClick={() => setMatrixViewMode('custom')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 transition-all ${matrixViewMode === 'custom' ? 'bg-slate-800 text-white shadow' : 'text-slate-500 hover:text-slate-300'}`}
                        >
                            <CalendarRange size={14}/> Custom Range
                        </button>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    {matrixViewMode === 'week' && (
                        <div className="flex items-center gap-2 bg-slate-800 p-1 rounded-xl animate-in fade-in">
                            <button onClick={handlePrevWeek} className="p-2 hover:bg-slate-700 rounded-lg text-slate-300 hover:text-white transition"><ChevronLeft size={20}/></button>
                            <button onClick={handleToday} className="px-4 py-1.5 text-xs font-bold text-white bg-slate-700 rounded-lg hover:bg-slate-600 transition">Today</button>
                            <button onClick={handleNextWeek} className="p-2 hover:bg-slate-700 rounded-lg text-slate-300 hover:text-white transition"><ChevronRight size={20}/></button>
                        </div>
                    )}
                    
                    {matrixViewMode === 'custom' && (
                        <div className="flex items-center gap-2 bg-slate-800 p-2 rounded-xl animate-in fade-in border border-slate-700">
                            <div className="flex items-center gap-2">
                                <span className="text-[10px] font-bold text-slate-500 uppercase">From</span>
                                <input 
                                    type="date" 
                                    value={customRange.start}
                                    onChange={(e) => setCustomRange({...customRange, start: e.target.value})}
                                    className="bg-slate-900 border border-slate-600 rounded-lg px-2 py-1 text-xs font-bold text-white outline-none focus:border-primary"
                                />
                            </div>
                            <ArrowRight size={14} className="text-slate-600"/>
                            <div className="flex items-center gap-2">
                                <span className="text-[10px] font-bold text-slate-500 uppercase">To</span>
                                <input 
                                    type="date" 
                                    value={customRange.end}
                                    onChange={(e) => setCustomRange({...customRange, end: e.target.value})}
                                    className="bg-slate-900 border border-slate-600 rounded-lg px-2 py-1 text-xs font-bold text-white outline-none focus:border-primary"
                                />
                            </div>
                        </div>
                    )}

                    {matrixViewMode === 'full' && (
                        <div className="bg-slate-800/50 px-4 py-2 rounded-xl border border-slate-700 text-xs text-slate-400 font-medium italic animate-in fade-in">
                            Showing entire schedule range
                        </div>
                    )}
                </div>
            </div>

            {/* The Matrix Container with Fixed Height and Scroll */}
            <div className="glass-panel rounded-2xl border border-slate-700/50 overflow-hidden shadow-2xl bg-slate-900/30 flex flex-col h-[75vh]">
                <div className="overflow-auto custom-scrollbar flex-1 relative w-full h-full">
                    <table className="w-full text-left border-collapse" style={{ minWidth: `${Math.max(1000, matrixDates.length * 160 + 180)}px` }}>
                        <thead className="bg-slate-950/95 sticky top-0 z-40 shadow-md">
                            <tr>
                                <th className="p-4 border-b border-r border-slate-800 text-slate-400 font-bold uppercase text-xs w-[180px] sticky left-0 bg-slate-950 z-50 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.5)]">Class Group</th>
                                {matrixDates.map((dateObj, idx) => (
                                    <th key={idx} className={`p-4 border-b border-slate-800 text-center min-w-[160px] ${dateObj.fullDate === new Date().toISOString().split('T')[0] ? 'bg-primary/10' : ''}`}>
                                        <div className="text-xs font-bold text-slate-500 uppercase">{dateObj.displayDay}</div>
                                        <div className={`text-lg font-extrabold ${dateObj.fullDate === new Date().toISOString().split('T')[0] ? 'text-primary' : 'text-white'}`}>{dateObj.displayDate}</div>
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/50">
                            {classes.map(cls => (
                                <tr key={cls.id} className="hover:bg-slate-800/30 transition-colors">
                                    <td className="p-4 border-r border-slate-800 font-bold text-white sticky left-0 bg-slate-900/95 z-30 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.5)]">
                                        {cls.name}
                                        <div className="text-[10px] text-slate-500 font-normal mt-1 truncate">Coord: {users.find(u => u.id === cls.coordinatorId)?.name || 'N/A'}</div>
                                    </td>
                                    {matrixDates.map((dateObj, idx) => {
                                        const items = schedule.filter(s => s.classGroupId === cls.id && s.date === dateObj.fullDate && s.status !== ClassSessionStatus.CANCELLED)
                                            .sort((a,b) => a.time.localeCompare(b.time));
                                        
                                        return (
                                            <td key={idx} className={`p-2 border-r border-slate-800/50 align-top ${dateObj.fullDate === new Date().toISOString().split('T')[0] ? 'bg-primary/5' : ''}`}>
                                                {items.length > 0 ? (
                                                    <div className="space-y-2">
                                                        {items.map(item => {
                                                            const teacher = users.find(u => u.id === item.teacherId);
                                                            const isCTA = item.flagReason === "CTA - Class Teacher to Arrange";
                                                            const isAutoFail = item.flagReason === "Auto-Fail: No Subject Teacher Available (CTA)";
                                                            return (
                                                                <div key={item.id} className={`p-2.5 rounded-xl border text-xs shadow-sm transition hover:scale-105 cursor-pointer group ${
                                                                    isCTA || isAutoFail
                                                                        ? 'bg-amber-950/40 border-amber-500/30' 
                                                                        : item.status === ClassSessionStatus.COMPLETED 
                                                                            ? 'bg-emerald-950/40 border-emerald-500/30' 
                                                                            : 'bg-slate-800 border-slate-700 hover:border-primary/50'
                                                                }`}>
                                                                    <div className="flex justify-between items-center mb-1">
                                                                        <span className={`font-mono font-bold ${isCTA || isAutoFail ? 'text-amber-400' : 'text-primary'}`}>{item.time}</span>
                                                                        {item.status === ClassSessionStatus.COMPLETED && <CheckCircle size={10} className="text-emerald-500"/>}
                                                                        {item.flagRaised && <AlertOctagon size={10} className="text-red-500 animate-pulse"/>}
                                                                    </div>
                                                                    <div className="font-bold text-white truncate">
                                                                        {isCTA || isAutoFail ? "CTA Pending" : (teacher?.specialization || "General")}
                                                                    </div>
                                                                    <div className="text-slate-400 truncate text-[10px]">
                                                                        {isCTA || isAutoFail ? "Class Teacher" : teacher?.name}
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                ) : (
                                                    <div className="h-full min-h-[60px] flex items-center justify-center opacity-30 hover:opacity-100 transition-opacity">
                                                        <span className="text-[10px] text-slate-600 font-medium">-</span>
                                                    </div>
                                                )}
                                            </td>
                                        );
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
      )}

      {/* --- MANAGE (LIST) TAB --- */}
      {activeTab === 'manage' && (
        <div className="space-y-6 animate-in fade-in duration-500">
            <div className="flex flex-col md:flex-row justify-between items-center gap-4 glass-panel p-5 rounded-2xl shadow-lg">
            <div>
                <h2 className="text-xl font-bold text-white tracking-tight">Schedule List Management</h2>
                <p className="text-sm text-slate-400">Clear, reassign, or generate bulk schedules</p>
            </div>
            <div className="flex gap-3">
                <button onClick={handleClearSchedule} className="bg-red-950/30 hover:bg-red-900/50 text-red-400 border border-red-900/50 px-5 py-2.5 rounded-xl font-bold text-sm shadow-lg transition-all flex items-center gap-2">
                    <Trash2 size={18}/> Clear All
                </button>
                <button onClick={() => setShowSubjectWizard(true)} className="bg-gradient-to-r from-primaryDark to-primary text-white px-5 py-2.5 rounded-xl font-bold text-sm shadow-lg hover:shadow-primary/30 transition-all flex items-center gap-2">
                    <Layers size={18}/> Auto-Generate
                </button>
            </div>
            </div>

            <div className="glass-panel rounded-2xl border border-slate-700/50 overflow-hidden flex flex-col shadow-xl bg-slate-900/30">
            <div className="overflow-auto custom-scrollbar h-[65vh]">
                {schedule.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full py-20 text-slate-500">
                        <Layers size={48} className="opacity-20 mb-4"/>
                        <p>No scheduled sessions found. Use Auto-Generate to create a schedule.</p>
                    </div>
                ) : (
                    <table className="w-full text-left border-collapse min-w-[1000px]">
                        <thead className="text-xs text-slate-400 uppercase bg-slate-900/95 border-b border-slate-700 sticky top-0 z-20 shadow-md backdrop-blur-md">
                        <tr>
                            <th className="px-6 py-5 font-bold tracking-wider">Date</th>
                            <th className="px-6 py-5 font-bold tracking-wider">Class</th>
                            <th className="px-6 py-5 font-bold tracking-wider">Teacher</th>
                            <th className="px-6 py-5 font-bold tracking-wider">Status</th>
                            <th className="px-6 py-5 font-bold text-right tracking-wider">Actions</th>
                        </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/70">
                        {schedule.sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime()).map(item => (
                            <tr key={item.id} className="hover:bg-slate-800/50 transition-colors group">
                                <td className="px-6 py-4 text-sm text-slate-300 font-mono">{item.date} <span className="text-slate-500 mx-1">•</span> {item.time}</td>
                                <td className="px-6 py-4 text-sm font-bold text-white">{classes.find(c => c.id === item.classGroupId)?.name}</td>
                                <td className="px-6 py-4 text-sm text-slate-300">
                                    {editingScheduleId === item.id ? (
                                        <div className="flex items-center gap-2 animate-in fade-in">
                                            <select 
                                                className="bg-slate-950 text-white text-xs p-2 rounded border border-blue-500/50 focus:border-blue-500 outline-none w-full min-w-[150px]"
                                                value={tempTeacherId}
                                                onChange={(e) => setTempTeacherId(e.target.value)}
                                                onClick={(e) => e.stopPropagation()}
                                                autoFocus
                                            >
                                                <option value="">Select Teacher...</option>
                                                {activeTeachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                                            </select>
                                        </div>
                                    ) : (
                                        item.flagReason?.includes("CTA") ? (
                                            <span className="text-amber-500 font-bold flex items-center gap-1.5"><AlertOctagon size={14}/> CTA (Class Teacher)</span>
                                        ) : (
                                            users.find(u => u.id === item.teacherId)?.name
                                        )
                                    )}
                                </td>
                                <td className="px-6 py-4">
                                    <span className={`text-[10px] px-2.5 py-1 rounded-full font-bold uppercase tracking-wide border ${
                                        item.status === 'COMPLETED' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 
                                        item.status === 'CANCELLED' ? 'bg-red-500/10 text-red-400 border-red-500/20' : 
                                        'bg-blue-500/10 text-blue-400 border-blue-500/20'
                                    }`}>
                                    {item.status}
                                    </span>
                                </td>
                                <td className="px-6 py-4 text-right">
                                    {item.status !== 'COMPLETED' && item.status !== 'CANCELLED' ? (
                                        editingScheduleId === item.id ? (
                                            <div className="flex justify-end gap-2">
                                                <button onClick={saveReassign} className="text-emerald-400 hover:text-emerald-300 text-xs font-bold border border-emerald-500/20 bg-emerald-500/5 px-3 py-1.5 rounded transition-colors flex items-center gap-1"><CheckCircle size={12}/> Save</button>
                                                <button onClick={() => setEditingScheduleId(null)} className="text-slate-400 hover:text-slate-300 text-xs font-bold border border-slate-600/20 bg-slate-700/30 px-3 py-1.5 rounded transition-colors"><X size={12}/></button>
                                            </div>
                                        ) : (
                                            <div className="flex justify-end gap-2">
                                                <button onClick={() => startReassign(item)} className="text-blue-400 hover:text-blue-300 text-xs font-bold border border-blue-500/20 bg-blue-500/5 px-3 py-1.5 rounded hover:bg-blue-500/20 transition-colors">Reassign</button>
                                                <button onClick={() => { setSessionToCancel(item.id); setShowCancelModal(true); }} className="text-red-400 hover:text-red-300 text-xs font-bold border border-red-500/20 bg-red-500/5 px-3 py-1.5 rounded hover:bg-red-500/20 transition-colors">Cancel</button>
                                            </div>
                                        )
                                    ) : (
                                        <span className="text-slate-600 text-xs font-mono">-</span>
                                    )}
                                </td>
                            </tr>
                        ))}
                        </tbody>
                    </table>
                )}
            </div>
            </div>
        </div>
      )}

      {/* SCHEDULE WIZARD */}
      {showSubjectWizard && (
         <div className="fixed inset-0 bg-slate-950/95 flex items-center justify-center z-50 p-4 backdrop-blur-md">
            <div className="glass-panel p-8 rounded-3xl w-full max-w-5xl h-[90vh] flex flex-col border border-slate-700 shadow-2xl animate-in zoom-in-95">
               <div className="flex justify-between items-center mb-8 border-b border-slate-700/50 pb-4"><h2 className="text-2xl font-bold text-white">Auto-generate rotating schedules</h2><button onClick={() => setShowSubjectWizard(false)} className="text-slate-400 hover:text-white"><X size={24}/></button></div>
               <div className="flex justify-center mb-8"><div className="flex items-center gap-4"><span className={`w-8 h-8 rounded-full flex items-center justify-center font-bold ${wizardStep === 1 ? 'bg-primary text-white' : 'bg-emerald-500 text-white'}`}>1</span><span className={`font-bold ${wizardStep === 1 ? 'text-primary' : 'text-slate-400'}`}>Configuration</span><div className="w-16 h-1 bg-slate-800 rounded-full"></div><span className={`w-8 h-8 rounded-full flex items-center justify-center font-bold ${wizardStep === 2 ? 'bg-primary text-white' : 'bg-slate-800 text-slate-500'}`}>2</span><span className={`font-bold ${wizardStep === 2 ? 'text-primary' : 'text-slate-400'}`}>Week Selection</span></div></div>
               <div className="flex-1 overflow-y-auto custom-scrollbar px-4">
                  {wizardStep === 1 && (
                     <div className="space-y-8">
                        <div className="grid grid-cols-2 gap-6"><div><label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Start Date</label><input type="date" min={new Date().toISOString().split('T')[0]} value={subjectWizConfig.startDate} onChange={e => setSubjectWizConfig({...subjectWizConfig, startDate: e.target.value})} className="w-full bg-slate-900/50 border border-slate-700 rounded-xl p-3 text-white focus:ring-2 focus:ring-primary outline-none" /></div><div><label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">End Date</label><input type="date" value={subjectWizConfig.endDate} onChange={e => setSubjectWizConfig({...subjectWizConfig, endDate: e.target.value})} className="w-full bg-slate-900/50 border border-slate-700 rounded-xl p-3 text-white focus:ring-2 focus:ring-primary outline-none" /></div></div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                           <div className="bg-slate-900/30 p-4 rounded-xl border border-slate-800 h-64 overflow-y-auto custom-scrollbar"><label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Subjects (Optional Filter)</label><div className="space-y-2">{subjects.map(sub => (<label key={sub} className="flex items-center gap-2 p-2 rounded hover:bg-slate-800/50 cursor-pointer"><input type="checkbox" checked={subjectWizConfig.selectedSubjects.includes(sub)} onChange={e => { if (e.target.checked) setSubjectWizConfig({...subjectWizConfig, selectedSubjects: [...subjectWizConfig.selectedSubjects, sub]}); else setSubjectWizConfig({...subjectWizConfig, selectedSubjects: subjectWizConfig.selectedSubjects.filter(s => s !== sub)}); }} className="rounded bg-slate-700 border-slate-600 text-primary focus:ring-0" /><span className="text-sm font-medium text-slate-300">{sub}</span></label>))}</div></div>
                           <div className="bg-slate-900/30 p-4 rounded-xl border border-slate-800 h-64 overflow-y-auto custom-scrollbar"><label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Classes to Schedule</label><div className="space-y-2">{classes.map(cls => (<label key={cls.id} className="flex items-center gap-2 p-2 rounded hover:bg-slate-800/50 cursor-pointer"><input type="checkbox" checked={subjectWizConfig.selectedClassIds.includes(cls.id)} onChange={e => { if (e.target.checked) setSubjectWizConfig({...subjectWizConfig, selectedClassIds: [...subjectWizConfig.selectedClassIds, cls.id]}); else setSubjectWizConfig({...subjectWizConfig, selectedClassIds: subjectWizConfig.selectedClassIds.filter(id => id !== cls.id)}); }} className="rounded bg-slate-700 border-slate-600 text-primary focus:ring-0" /><span className="text-sm font-medium text-slate-300">{cls.name}</span></label>))}</div></div>
                           <div className="bg-slate-900/30 p-4 rounded-xl border border-slate-800 h-64 overflow-y-auto custom-scrollbar"><label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex justify-between"><span>Teachers Pool</span><button onClick={() => setSubjectWizConfig({...subjectWizConfig, selectedTeacherIds: users.filter(u => u.role === UserRole.TEACHER && u.status === TeacherStatus.ACTIVE && (subjectWizConfig.selectedSubjects.length === 0 || (u.specialization && subjectWizConfig.selectedSubjects.includes(u.specialization)))).map(t => t.id)})} className="text-primary text-[10px]">Select All Eligible</button></label><div className="space-y-2">{users.filter(u => u.role === UserRole.TEACHER && u.status === TeacherStatus.ACTIVE && (subjectWizConfig.selectedSubjects.length === 0 || (u.specialization && subjectWizConfig.selectedSubjects.includes(u.specialization)))).map(t => (<label key={t.id} className="flex items-center gap-2 p-2 rounded hover:bg-slate-800/50 cursor-pointer"><input type="checkbox" checked={subjectWizConfig.selectedTeacherIds.includes(t.id)} onChange={e => { if (e.target.checked) setSubjectWizConfig({...subjectWizConfig, selectedTeacherIds: [...subjectWizConfig.selectedTeacherIds, t.id]}); else setSubjectWizConfig({...subjectWizConfig, selectedTeacherIds: subjectWizConfig.selectedTeacherIds.filter(id => id !== t.id)}); }} className="rounded bg-slate-700 border-slate-600 text-primary focus:ring-0" /><div className="flex flex-col"><span className="text-sm font-bold text-white">{t.name}</span><span className="text-[10px] text-slate-500">{t.specialization}</span></div></label>))}</div></div>
                        </div>
                        <div className="grid grid-cols-2 gap-6">
                            <div><label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Teacher Rotation Limit (Per Class)</label><select className="w-full bg-slate-900/50 border border-slate-700 rounded-xl p-3 text-white focus:ring-2 focus:ring-primary outline-none appearance-none" value={subjectWizConfig.rotationLimit} onChange={e => setSubjectWizConfig({...subjectWizConfig, rotationLimit: parseInt(e.target.value)})}><option value={0}>Unlimited (Fill all available slots)</option><option value={1}>Once per rotation (Round Robin)</option><option value={2}>Twice per rotation</option></select></div>
                            <div>
                                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-2"><AlertCircle size={14}/> Conflict Handling</label>
                                <select 
                                    className="w-full bg-slate-900/50 border border-slate-700 rounded-xl p-3 text-white focus:ring-2 focus:ring-primary outline-none appearance-none"
                                    value={subjectWizConfig.conflictMode}
                                    onChange={e => setSubjectWizConfig({...subjectWizConfig, conflictMode: e.target.value as 'REPLACE' | 'SKIP'})}
                                >
                                    <option value="REPLACE">Overwrite / Reschedule (Clear existing)</option>
                                    <option value="SKIP">Skip (Only fill empty slots)</option>
                                </select>
                            </div>
                        </div>
                     </div>
                  )}
                  {wizardStep === 2 && (
                     <div className="space-y-6">
                        <div className="flex justify-between items-center mb-4">
                            <div><h3 className="text-lg font-bold text-white">Select Active Weeks</h3><p className="text-sm text-slate-400">Click to cycle: <span className="text-emerald-400 font-bold">Auto</span> → <span className="text-amber-400 font-bold">CTA</span> → <span className="text-slate-500">Off</span></p></div>
                            <div className="flex gap-2">
                                <button onClick={() => { const all: Record<number, 'AUTO'> = {}; generatedWeeks.forEach(w => all[w.index] = 'AUTO'); setSubjectWizConfig({...subjectWizConfig, weekModes: all}); }} className="text-xs bg-emerald-900/50 border border-emerald-500/30 hover:bg-emerald-900 px-3 py-1.5 rounded text-emerald-400">Set All Auto</button>
                                <button onClick={() => { const all: Record<number, 'CTA'> = {}; generatedWeeks.forEach(w => all[w.index] = 'CTA'); setSubjectWizConfig({...subjectWizConfig, weekModes: all}); }} className="text-xs bg-amber-900/50 border border-amber-500/30 hover:bg-amber-900 px-3 py-1.5 rounded text-amber-400">Set All CTA</button>
                            </div>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3">
                            {generatedWeeks.map(week => { 
                                const mode = subjectWizConfig.weekModes[week.index]; 
                                return (
                                    <div key={week.index} onClick={() => {
                                        let nextMode: 'AUTO' | 'CTA' | undefined;
                                        if (!mode) nextMode = 'AUTO';
                                        else if (mode === 'AUTO') nextMode = 'CTA';
                                        else nextMode = undefined; // Cycle to Off
                                        
                                        const newModes = {...subjectWizConfig.weekModes};
                                        if (nextMode) newModes[week.index] = nextMode;
                                        else delete newModes[week.index];
                                        
                                        setSubjectWizConfig({...subjectWizConfig, weekModes: newModes}); 
                                    }} className={`p-4 rounded-xl border cursor-pointer transition-all relative overflow-hidden group select-none ${
                                        mode === 'AUTO' ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-100 shadow-[0_0_15px_rgba(16,185,129,0.1)]' : 
                                        mode === 'CTA' ? 'bg-amber-950/40 border-amber-500/50 text-amber-100 shadow-[0_0_15px_rgba(245,158,11,0.1)]' : 
                                        'bg-slate-900/30 border-slate-700 text-slate-500 hover:border-slate-500'
                                    }`}>
                                        <div className="flex justify-between items-center mb-1">
                                            <span className="text-xs font-bold uppercase">{week.label}</span>
                                            {mode === 'AUTO' && <CheckCircle size={14} className="text-emerald-400"/>}
                                            {mode === 'CTA' && <AlertOctagon size={14} className="text-amber-400"/>}
                                        </div>
                                        <div className="text-[10px] font-mono opacity-80 mb-2">{week.range}</div>
                                        <div className={`text-[10px] font-bold uppercase tracking-wide text-center py-1 rounded ${
                                            mode === 'AUTO' ? 'bg-emerald-500/20 text-emerald-400' :
                                            mode === 'CTA' ? 'bg-amber-500/20 text-amber-400' :
                                            'bg-slate-800 text-slate-600'
                                        }`}>
                                            {mode || 'SKIPPED'}
                                        </div>
                                    </div>
                                ); 
                            })}
                        </div>
                     </div>
                  )}
               </div>
               <div className="mt-8 pt-6 border-t border-slate-700/50 flex justify-end gap-4">{wizardStep === 1 ? (<><button onClick={() => setShowSubjectWizard(false)} className="px-6 py-3 rounded-xl font-bold text-slate-400 hover:bg-slate-800">Cancel</button><button onClick={() => setWizardStep(2)} className="px-8 py-3 bg-primary text-white font-bold rounded-xl shadow-lg hover:shadow-primary/30 hover:bg-primaryDark flex items-center gap-2">Next: Week Selection <ArrowRight size={18}/></button></>) : (<><button onClick={() => setWizardStep(1)} className="px-6 py-3 rounded-xl font-bold text-slate-400 hover:bg-slate-800 flex items-center gap-2"><ArrowLeft size={18}/> Back</button><button onClick={runSubjectPlanner} className="px-8 py-3 bg-emerald-600 text-white font-bold rounded-xl shadow-lg hover:shadow-emerald-600/30 hover:bg-emerald-500 flex items-center gap-2"><Save size={18}/> Generate Schedule</button></>)}</div>
            </div>
         </div>
      )}

      {/* Cancel Modal */}
      {showCancelModal && (
          <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 p-4 backdrop-blur-md">
              <div className="bg-slate-900 p-8 rounded-2xl border border-red-900/50 w-full max-w-md shadow-2xl">
                  <h3 className="text-xl font-bold text-white mb-4 text-center">Cancel Session?</h3>
                  <p className="text-slate-400 text-sm text-center mb-6">This action will remove the session from the active schedule.</p>
                  <textarea placeholder="Reason for cancellation..." className="w-full bg-slate-800 border border-slate-700 rounded-lg p-3 text-white mb-6" value={cancellationReason} onChange={e => setCancellationReason(e.target.value)}></textarea>
                  <div className="flex justify-center gap-4">
                      <button onClick={() => setShowCancelModal(false)} className="px-6 py-2 text-slate-400 font-bold hover:text-white">Back</button>
                      <button onClick={handleCancelSession} className="px-6 py-2 bg-red-600 text-white font-bold rounded-lg hover:bg-red-500">Confirm Cancel</button>
                  </div>
              </div>
          </div>
      )}
    </div>
  );
};

export default SchedulerPanel;
