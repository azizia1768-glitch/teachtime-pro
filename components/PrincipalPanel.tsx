
import React, { useState, useMemo } from 'react';
import { User, ClassGroup, ScheduleItem, UserRole, HRRecommendation, HRLog, DateRange, ClassSessionStatus, TeacherStatus } from '../types';
import { generateId } from '../services/dataService';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ComposedChart, Line, Area } from 'recharts';
import { 
  Award, Users, UserPlus, AlertTriangle, LayoutDashboard, FileText, Activity, 
  History, ArrowRight, Download, Crown, UserCheck, Filter, 
  CheckSquare, Shield, Clock, AlertOctagon, Star, CheckCircle, Unlock, Lock, Calendar, Search 
} from 'lucide-react';

interface PrincipalPanelProps {
  users: User[];
  classes: ClassGroup[];
  schedule: ScheduleItem[];
  hrRecommendations: HRRecommendation[];
  hrLogs: HRLog[];
  hrDateRange: DateRange;
  setClasses: (c: ClassGroup[]) => void;
  setHrRecommendations: (r: HRRecommendation[]) => void;
  setHrLogs: (l: HRLog[]) => void;
  setHrDateRange: (range: DateRange) => void;
  setSchedule: (s: ScheduleItem[]) => void;
}

const PrincipalPanel: React.FC<PrincipalPanelProps> = ({ 
  users, classes, schedule, hrRecommendations, hrLogs, hrDateRange, 
  setClasses, setHrRecommendations, setHrLogs, setHrDateRange, setSchedule 
}) => {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'reports' | 'detailed_reports' | 'hr'>('dashboard');
  const [reportSubTab, setReportSubTab] = useState<'teachers' | 'classes' | 'subjects' | 'alerts'>('teachers');
  const [reportSearch, setReportSearch] = useState('');
  const [reassignSelections, setReassignSelections] = useState<Record<string, string>>({});

  // Analytics Filter State (Default to current month)
  const [analyticsDateRange, setAnalyticsDateRange] = useState<DateRange>({
    start: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
    end: new Date().toISOString().split('T')[0]
  });

  // --- DASHBOARD COMPUTATIONS (GLOBAL) ---
  const flaggedItems = schedule.filter(s => s.flagRaised);
  const unlockRequests = schedule.filter(s => (s as any).lateReportRequest?.status === 'PENDING');
  const activeTeachers = users.filter(u => u.role === UserRole.TEACHER && u.status === TeacherStatus.ACTIVE);

  const dashboardTeacherStats = useMemo(() => {
    const teachers = users.filter(u => u.role === UserRole.TEACHER);
    return teachers.map(t => {
      const tSchedule = schedule.filter(s => s.teacherId === t.id && s.status === ClassSessionStatus.COMPLETED);
      const ratings = tSchedule.map(s => s.rating || 0);
      const avgRating = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;
      return { 
        id: t.id,
        name: t.name, 
        avgRating: Number(avgRating.toFixed(1)), 
        classes: tSchedule.length,
        flags: schedule.filter(s => s.teacherId === t.id && s.flagRaised).length 
      };
    }).sort((a,b) => b.avgRating - a.avgRating);
  }, [users, schedule]);

  const dashboardClassPerformance = useMemo(() => {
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
      
      return { 
        id: c.id,
        name: c.name, 
        avgAttendance: Number(avgMemberAttendance.toFixed(1)), 
        newcomers: totalNewcomers,
        classesHeld: cSchedule.length,
        totalStudents: (c.totalExecutives || 0) + c.totalSeniors + c.totalIntermediates,
      };
    });
  }, [classes, schedule]);

  const lowAttendanceClasses = dashboardClassPerformance.filter(c => c.avgAttendance < 60 && c.classesHeld > 0);

  // --- ANALYTICS COMPUTATIONS (FILTERED) ---
  const analyticsSchedule = useMemo(() => {
    const start = new Date(analyticsDateRange.start);
    const end = new Date(analyticsDateRange.end);
    end.setHours(23, 59, 59, 999);

    return schedule.filter(s => {
      const sDate = new Date(s.date);
      return sDate >= start && sDate <= end;
    });
  }, [schedule, analyticsDateRange]);

  const analyticsTeacherStats = useMemo(() => {
    const teachers = users.filter(u => u.role === UserRole.TEACHER);
    return teachers.map(t => {
      const tSchedule = analyticsSchedule.filter(s => s.teacherId === t.id && s.status === ClassSessionStatus.COMPLETED);
      const ratings = tSchedule.map(s => s.rating || 0);
      const avgRating = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;
      return { 
        id: t.id,
        name: t.name, 
        specialization: t.specialization || 'General',
        avgRating: Number(avgRating.toFixed(1)), 
        classes: tSchedule.length,
        flags: analyticsSchedule.filter(s => s.teacherId === t.id && s.flagRaised).length 
      };
    }).sort((a,b) => b.avgRating - a.avgRating);
  }, [users, analyticsSchedule]);

  const analyticsClassPerformance = useMemo(() => {
    return classes.map(c => {
      const cSchedule = analyticsSchedule.filter(s => s.classGroupId === c.id && s.status === ClassSessionStatus.COMPLETED);
      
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
      const seniorityRatio = (c.totalSeniors + c.totalIntermediates) > 0 
        ? (c.totalSeniors / (c.totalSeniors + c.totalIntermediates)) * 100 
        : 0;
      
      const coordinator = users.find(u => u.id === c.coordinatorId);

      return { 
        id: c.id,
        name: c.name, 
        coordinatorName: coordinator?.name || 'Unassigned',
        avgAttendance: Number(avgMemberAttendance.toFixed(1)), 
        newcomers: totalNewcomers,
        seniorityRatio,
        classesHeld: cSchedule.length
      };
    });
  }, [classes, analyticsSchedule, users]);

  const analyticsSubjectStats = useMemo(() => {
    const stats: Record<string, { totalClasses: number; totalRating: number; countRating: number }> = {};
    analyticsSchedule.forEach(s => {
      if (s.status === ClassSessionStatus.COMPLETED) {
         const teacher = users.find(u => u.id === s.teacherId);
         const sub = teacher?.specialization || 'General';
         if (!stats[sub]) stats[sub] = { totalClasses: 0, totalRating: 0, countRating: 0 };
         stats[sub].totalClasses++;
         if (s.rating) {
           stats[sub].totalRating += s.rating;
           stats[sub].countRating++;
         }
      }
    });
    return Object.entries(stats).map(([name, val]) => ({
      name,
      classes: val.totalClasses,
      avgRating: val.countRating ? Number((val.totalRating / val.countRating).toFixed(1)) : 0
    })).sort((a, b) => b.avgRating - a.avgRating);
  }, [analyticsSchedule, users]);

  // --- Daily Trends Calculation ---
  const dailyTrends = useMemo(() => {
    const statsByDate: Record<string, { totalAttendancePerc: number; count: number; newcomers: number }> = {};

    analyticsSchedule.forEach(s => {
      if (s.status !== ClassSessionStatus.COMPLETED) return;
      
      if (!statsByDate[s.date]) {
        statsByDate[s.date] = { totalAttendancePerc: 0, count: 0, newcomers: 0 };
      }

      if (s.attendance) {
        const cls = classes.find(c => c.id === s.classGroupId);
        if (cls) {
           const totalStudents = (cls.totalExecutives || 0) + cls.totalSeniors + cls.totalIntermediates;
           const present = (s.attendance.executivesPresent || 0) + s.attendance.seniorsPresent + s.attendance.intermediatesPresent;
           const perc = totalStudents > 0 ? (present / totalStudents) * 100 : 0;
           
           statsByDate[s.date].totalAttendancePerc += perc;
           statsByDate[s.date].count++;
           statsByDate[s.date].newcomers += (s.attendance.newcomersCount || 0);
        }
      }
    });

    return Object.entries(statsByDate).map(([date, data]) => ({
      date,
      avgAttendance: data.count > 0 ? Number((data.totalAttendancePerc / data.count).toFixed(1)) : 0,
      newcomers: data.newcomers
    })).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [analyticsSchedule, classes]);

  // Analytics Leaders
  const analyticsTopTeacher = useMemo(() => analyticsTeacherStats.length ? analyticsTeacherStats[0] : null, [analyticsTeacherStats]);
  const analyticsTopClass = useMemo(() => [...analyticsClassPerformance].sort((a,b) => b.avgAttendance - a.avgAttendance)[0], [analyticsClassPerformance]);
  const analyticsProductiveClass = useMemo(() => [...analyticsClassPerformance].sort((a,b) => b.newcomers - a.newcomers)[0], [analyticsClassPerformance]);
  const analyticsFlaggedTeacher = useMemo(() => [...analyticsTeacherStats].sort((a,b) => b.flags - a.flags)[0], [analyticsTeacherStats]);
  const analyticsTopConverters = useMemo(() => [...analyticsClassPerformance].sort((a,b) => b.seniorityRatio - a.seniorityRatio), [analyticsClassPerformance]);

  const alertReports = useMemo(() => {
    const lowAttClasses = analyticsClassPerformance.filter(c => c.avgAttendance < 60 && c.classesHeld > 0);
    const lowRatedTeachers = analyticsTeacherStats.filter(t => t.avgRating < 6.0 && t.classes > 0); 
    const flaggedSessions = analyticsSchedule.filter(s => s.flagRaised).map(s => {
       const teacher = users.find(u => u.id === s.teacherId);
       const cls = classes.find(c => c.id === s.classGroupId);
       return { ...s, teacherName: teacher?.name, className: cls?.name };
    });
    return { lowAttClasses, lowRatedTeachers, flaggedSessions };
  }, [analyticsClassPerformance, analyticsTeacherStats, analyticsSchedule, users, classes]);

  // --- DASHBOARD HANDLERS ---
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

  // --- HR HANDLERS & CALCULATIONS ---
  const handleDownloadLogs = () => {
    const start = new Date(hrDateRange.start);
    const end = new Date(hrDateRange.end);
    end.setHours(23, 59, 59, 999);
    const logsToExport = hrLogs.filter(log => {
      const logDate = new Date(log.date);
      return logDate >= start && logDate <= end;
    });
    if (logsToExport.length === 0) {
      alert("No logs to export for the selected period.");
      return;
    }
    const headers = ["ID", "Date", "Class Name", "Admin ID", "Change Description", "Old Values", "New Values"];
    const csvRows = [headers.join(',')];
    for (const log of logsToExport) {
        const cls = classes.find(c => c.id === log.classId)?.name || 'Unknown';
        const escape = (txt: string) => `"${String(txt).replace(/"/g, '""')}"`;
        csvRows.push([
            log.id, new Date(log.date).toLocaleDateString(), escape(cls), log.adminId, escape(log.changes), escape(log.oldValues), escape(log.newValues)
        ].join(','));
    }
    const csvString = csvRows.join('\n');
    const blob = new Blob([csvString], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `HR_Logs_${hrDateRange.start}_${hrDateRange.end}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const processHrRecommendation = (rec: HRRecommendation, approved: boolean) => {
    if (approved) {
       setClasses(classes.map(c => 
          c.id === rec.classId 
            ? { ...c, totalExecutives: rec.proposed.executives, totalSeniors: rec.proposed.seniors, totalIntermediates: rec.proposed.inters }
            : c
       ));
       const log: HRLog = {
          id: generateId(), date: new Date().toISOString(), classId: rec.classId, adminId: 'PRINCIPAL', changes: 'HR Recommendation Approved', oldValues: JSON.stringify(rec.current), newValues: JSON.stringify(rec.proposed)
       };
       setHrLogs([log, ...hrLogs]);
    }
    setHrRecommendations(hrRecommendations.map(r => r.id === rec.id ? { ...r, status: approved ? 'APPROVED' : 'REJECTED' } : r));
 };

 // HR Totals
 const totalExecutives = classes.reduce((acc, c) => acc + (c.totalExecutives || 0), 0);
 const totalSeniors = classes.reduce((acc, c) => acc + c.totalSeniors, 0);
 const totalIntermediates = classes.reduce((acc, c) => acc + c.totalIntermediates, 0);
 const totalNewcomers = hrLogs.filter(l => l.changes.includes('Newcomer')).length + 31; // Mock base + logs

 // Conversion Ratios (Mock/Calculated)
 const retentionRate = totalNewcomers > 0 ? Math.min(100, Math.round((totalIntermediates / totalNewcomers) * 100)) : 0; 
 const conversionRate = totalIntermediates > 0 ? Math.min(100, Math.round((totalSeniors / totalIntermediates) * 100)) : 0;
 const eliteRate = totalSeniors > 0 ? Math.min(100, Math.round((totalExecutives / totalSeniors) * 100)) : 0;

  return (
    <div className="p-4 md:p-8 max-w-[1600px] mx-auto font-sans">
      <header className="mb-8 flex flex-col md:flex-row justify-between items-center gap-6 animate-in fade-in slide-in-from-top-4 duration-700">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight drop-shadow-sm flex items-center gap-3">
             <Crown className="text-primary"/> Principal Console
          </h1>
          <p className="text-slate-400 font-medium mt-1">Operational oversight, analytics and HR management</p>
        </div>
        <div className="flex bg-slate-900/50 p-1.5 rounded-2xl shadow-glass border border-slate-700/50 overflow-x-auto max-w-full backdrop-blur-md">
          {['dashboard', 'reports', 'detailed_reports', 'hr'].map((tab) => (
            <button
              key={tab}
              onClick={() => { setActiveTab(tab as any); }}
              className={`px-5 py-2.5 rounded-xl capitalize text-sm font-bold transition-all whitespace-nowrap duration-300 ${
                activeTab === tab 
                  ? 'bg-gradient-to-r from-primaryDark to-primary text-white shadow-lg shadow-primary/25 scale-105' 
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              {tab === 'reports' ? 'Analytics' : tab === 'detailed_reports' ? 'Reports' : tab === 'hr' ? 'HR & Staffing' : 'Dashboard'}
            </button>
          ))}
        </div>
      </header>

      {/* --- DASHBOARD TAB --- */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6 animate-in fade-in duration-500">
           {/* Critical Alerts */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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
                        <button 
                          onClick={() => handleReassign(item.id)}
                          disabled={!reassignSelections[item.id]} 
                          className="bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg hover:bg-primary hover:text-white transition text-xs font-bold border border-slate-600 hover:border-primary w-full shadow-md"
                        >
                          Reassign Teacher
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            {unlockRequests.length > 0 && (
              <div className="bg-amber-950/20 border-l-4 border-amber-500 p-6 rounded-2xl shadow-lg border-y border-r border-amber-900/30 backdrop-blur-sm relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity transform group-hover:scale-110"><Lock size={80}/></div>
                <div className="flex items-center justify-between mb-4 relative z-10">
                  <h3 className="font-bold text-amber-400 flex items-center gap-2 text-lg"><Unlock size={24}/> Unlock Requests</h3>
                  <span className="bg-amber-500 text-white px-3 py-1 rounded-full text-xs font-bold shadow-md animate-pulse">{unlockRequests.length} Pending</span>
                </div>
                <div className="space-y-3 max-h-48 overflow-y-auto pr-2 custom-scrollbar relative z-10">
                  {unlockRequests.map(item => {
                    const cls = classes.find(c => c.id === item.classGroupId);
                    const teacher = users.find(u => u.id === item.teacherId);
                    return (
                      <div key={item.id} className="flex flex-col sm:flex-row justify-between items-center bg-slate-900/60 p-4 rounded-xl border border-amber-500/20 shadow-sm text-sm gap-3 transition hover:border-amber-500/40">
                        <div>
                          <span className="font-bold text-slate-100 text-base">{cls?.name}</span>
                          <div className="text-slate-400 text-xs mt-1 flex items-center gap-1">
                             <UserCheck size={12}/> {teacher?.name}
                          </div>
                          <div className="text-amber-300 text-xs italic mt-2 bg-amber-950/40 px-2 py-1 rounded border border-amber-900/30">
                             Report for {item.date}
                          </div>
                        </div>
                        <div className="flex gap-2 w-full sm:w-auto">
                          <button onClick={() => handleApproveUnlock(item.id)} className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-2 rounded-lg font-bold text-xs transition border border-emerald-500/30 shadow-lg">Approve</button>
                          <button onClick={() => handleRejectUnlock(item.id)} className="flex-1 bg-slate-700 hover:bg-red-900/50 hover:text-red-400 text-slate-300 px-3 py-2 rounded-lg font-bold text-xs transition border border-slate-600">Reject</button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {lowAttendanceClasses.length > 0 && (
              <div className="bg-amber-950/20 border-l-4 border-amber-500 p-6 rounded-2xl shadow-lg border-y border-r border-amber-900/30 backdrop-blur-sm relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity transform group-hover:scale-110"><AlertOctagon size={80}/></div>
                <div className="flex items-center justify-between mb-4 relative z-10">
                  <h3 className="font-bold text-amber-400 flex items-center gap-2 text-lg"><AlertOctagon size={24}/> Low Attendance Alerts</h3>
                </div>
                <div className="space-y-3 relative z-10">
                  {lowAttendanceClasses.map(c => (
                    <div key={c.id} className="flex justify-between items-center bg-slate-900/60 p-4 rounded-xl border border-amber-500/20 shadow-sm text-sm transition hover:bg-slate-900/80">
                      <span className="font-bold text-slate-200">{c.name}</span>
                      <span className="text-amber-500 font-bold bg-amber-950/40 px-3 py-1 rounded-lg border border-amber-500/30">{c.avgAttendance.toFixed(1)}% Avg</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Stats Grid */}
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
              <p className="text-4xl font-extrabold text-white mt-3">{dashboardClassPerformance.length > 0 ? (dashboardClassPerformance.reduce((a,b) => a+b.avgAttendance, 0) / dashboardClassPerformance.length).toFixed(1) : 0}%</p>
              <div className="h-1 w-12 bg-emerald-500 rounded-full mt-4"></div>
            </div>
            <div className="glass-panel p-6 rounded-2xl shadow-lg hover:shadow-glow hover:-translate-y-1 transition-all duration-300 relative overflow-hidden group">
               <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity"><UserPlus size={60} /></div>
              <p className="text-blue-400 text-xs font-bold uppercase tracking-wider flex items-center gap-2"><UserPlus size={14}/> Total Newcomers</p>
              <p className="text-4xl font-extrabold text-white mt-3">{dashboardClassPerformance.reduce((a,b) => a+b.newcomers, 0)}</p>
              <div className="h-1 w-12 bg-blue-500 rounded-full mt-4"></div>
            </div>
            <div className="glass-panel p-6 rounded-2xl shadow-lg hover:shadow-glow hover:-translate-y-1 transition-all duration-300 relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity"><Shield size={60} /></div>
              <p className="text-slate-400 text-xs font-bold uppercase tracking-wider flex items-center gap-2"><Shield size={14}/> Teacher Pool</p>
              <div className="flex items-end justify-between mt-3">
                 <p className="text-4xl font-extrabold text-white">{users.filter(u => u.role === UserRole.TEACHER).length}</p>
                 <span className="text-xs text-emerald-300 bg-emerald-950/50 border border-emerald-500/30 px-3 py-1 rounded-full mb-1 font-bold shadow-sm">{users.filter(u => u.role === UserRole.TEACHER && u.status === TeacherStatus.ACTIVE).length} Active</span>
              </div>
              <div className="h-1 w-12 bg-slate-500 rounded-full mt-4"></div>
            </div>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-panel p-6 rounded-2xl shadow-lg border border-slate-700/50 flex flex-col min-h-[300px]">
              <h3 className="font-bold text-slate-200 mb-6 flex items-center gap-2 text-lg"><Calendar size={20} className="text-primary"/> Class Attendance Performance</h3>
              <div className="h-80 w-full flex-1">
                {dashboardClassPerformance.length > 0 && (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dashboardClassPerformance}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.5} />
                      <XAxis dataKey="name" tick={{fontSize: 11, fill: '#94a3b8'}} stroke="#475569" tickLine={false} axisLine={false} dy={10} />
                      <YAxis tick={{fontSize: 11, fill: '#94a3b8'}} stroke="#475569" tickLine={false} axisLine={false} dx={-10} />
                      <Tooltip cursor={{fill: '#1e293b', opacity: 0.4}} contentStyle={{backgroundColor: '#0f172a', border: '1px solid #334155', color: '#f8fafc', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'}}/>
                      <Bar dataKey="avgAttendance" fill="url(#colorAttendance)" name="Attendance %" radius={[6, 6, 0, 0]} barSize={32} />
                      <defs>
                        <linearGradient id="colorAttendance" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.9}/>
                          <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.4}/>
                        </linearGradient>
                      </defs>
                    </BarChart>
                  </ResponsiveContainer>
                )}
                {dashboardClassPerformance.length === 0 && <div className="flex h-full items-center justify-center text-slate-500 italic">No class performance data available</div>}
              </div>
            </div>
            <div className="glass-panel p-6 rounded-2xl shadow-lg border border-slate-700/50 flex flex-col min-h-[300px]">
              <h3 className="font-bold text-slate-200 mb-6 flex items-center gap-2 text-lg"><Star size={20} className="text-accent"/> Teacher Ratings & Flags</h3>
              <div className="h-80 w-full flex-1">
                {dashboardTeacherStats.length > 0 && (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dashboardTeacherStats} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#334155" opacity={0.5} />
                      <XAxis type="number" domain={[0, 10]} hide />
                      <YAxis dataKey="name" type="category" width={100} tick={{fontSize: 11, fill: '#94a3b8'}} stroke="#475569" tickLine={false} axisLine={false} />
                      <Tooltip cursor={{fill: 'transparent'}} contentStyle={{backgroundColor: '#0f172a', border: '1px solid #334155', color: '#f8fafc', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'}}/>
                      <Bar dataKey="avgRating" fill="#10B981" name="Avg Rating" barSize={18} radius={[0, 4, 4, 0]} stackId="a" />
                      <Bar dataKey="flags" fill="#EF4444" name="Flags Raised" barSize={18} radius={[0, 4, 4, 0]} stackId="b" />
                    </BarChart>
                  </ResponsiveContainer>
                )}
                 {dashboardTeacherStats.length === 0 && <div className="flex h-full items-center justify-center text-slate-500 italic">No teacher data available</div>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- ANALYTICS (REPORTS) TAB --- */}
      {activeTab === 'reports' && (
         <div className="space-y-6 animate-in fade-in duration-500">
            {/* Header & Date Filter */}
            <div className="flex flex-col md:flex-row justify-between items-end md:items-center mb-2 gap-4">
               <div>
                  <h2 className="text-2xl font-bold text-white tracking-tight">Analytics Dashboard</h2>
                  <p className="text-sm text-slate-400">Performance metrics for selected period</p>
               </div>
               <div className="flex items-center gap-4 bg-slate-900/50 p-2 rounded-xl border border-slate-800">
                 <div className="flex items-center gap-2 px-3">
                    <span className="text-xs font-bold text-slate-500 uppercase">From</span>
                    <input type="date" value={analyticsDateRange.start} onChange={(e) => setAnalyticsDateRange({...analyticsDateRange, start: e.target.value})} className="bg-slate-800 text-white text-xs font-bold px-2 py-1.5 rounded border border-slate-600 outline-none focus:border-primary"/>
                 </div>
                 <div className="w-px h-6 bg-slate-700"></div>
                 <div className="flex items-center gap-2 px-3">
                    <span className="text-xs font-bold text-slate-500 uppercase">To</span>
                    <input type="date" value={analyticsDateRange.end} onChange={(e) => setAnalyticsDateRange({...analyticsDateRange, end: e.target.value})} className="bg-slate-800 text-white text-xs font-bold px-2 py-1.5 rounded border border-slate-600 outline-none focus:border-primary"/>
                 </div>
               </div>
            </div>

            {/* Top 4 KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
               {/* Card 1: Top Performer */}
               <div className="glass-panel p-6 rounded-2xl shadow-lg border border-slate-700/50 relative overflow-hidden group">
                  <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-10 transition-opacity"><Award size={100} /></div>
                  <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-4">TOP PERFORMER</h3>
                  <div className="flex items-center gap-4">
                     <div className="w-12 h-12 rounded-full bg-cyan-500/20 flex items-center justify-center text-primary border border-cyan-500/30 shadow-glow"><Award size={24} /></div>
                     <div>
                        {analyticsTopTeacher ? (
                           <>
                              <h4 className="text-lg font-extrabold text-white leading-tight">{analyticsTopTeacher.name}</h4>
                              <p className="text-sm font-bold text-primary">{analyticsTopTeacher.avgRating.toFixed(1)} Rating</p>
                           </>
                        ) : (<span className="text-slate-500 italic">No Data</span>)}
                     </div>
                  </div>
               </div>

               {/* Card 2: Most Attentive Class */}
               <div className="glass-panel p-6 rounded-2xl shadow-lg border border-slate-700/50 relative overflow-hidden group">
                  <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-10 transition-opacity"><Users size={100} /></div>
                  <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-4">MOST ATTENTIVE CLASS</h3>
                  <div className="flex items-center gap-4">
                     <div className="w-12 h-12 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400 border border-emerald-500/30 shadow-glow"><Users size={24} /></div>
                     <div>
                        {analyticsTopClass && analyticsTopClass.classesHeld > 0 ? (
                           <>
                              <h4 className="text-lg font-extrabold text-white leading-tight">{analyticsTopClass.name}</h4>
                              <p className="text-sm font-bold text-emerald-400">{analyticsTopClass.avgAttendance}% Attendance</p>
                           </>
                        ) : (<span className="text-slate-500 italic">No Data</span>)}
                     </div>
                  </div>
               </div>

               {/* Card 3: Most Productive Class */}
               <div className="glass-panel p-6 rounded-2xl shadow-lg border border-slate-700/50 relative overflow-hidden group">
                  <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-10 transition-opacity"><UserPlus size={100} /></div>
                  <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-4">MOST PRODUCTIVE CLASS</h3>
                  <div className="flex items-center gap-4">
                     <div className="w-12 h-12 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400 border border-blue-500/30 shadow-glow"><UserPlus size={24} /></div>
                     <div>
                        {analyticsProductiveClass && analyticsProductiveClass.newcomers > 0 ? (
                           <>
                              <h4 className="text-lg font-extrabold text-white leading-tight">{analyticsProductiveClass.name}</h4>
                              <p className="text-sm font-bold text-blue-400">{analyticsProductiveClass.newcomers} Newcomers</p>
                           </>
                        ) : (<span className="text-slate-500 italic">No Data</span>)}
                     </div>
                  </div>
               </div>

               {/* Card 4: Attention Needed */}
               <div className="glass-panel p-6 rounded-2xl shadow-lg border border-slate-700/50 relative overflow-hidden group">
                  <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-10 transition-opacity"><AlertTriangle size={100} /></div>
                  <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-4">ATTENTION NEEDED</h3>
                  <div className="flex items-center gap-4">
                     <div className="w-12 h-12 rounded-full bg-red-500/20 flex items-center justify-center text-red-400 border border-red-500/30 shadow-glow"><AlertTriangle size={24} /></div>
                     <div>
                        {analyticsFlaggedTeacher && analyticsFlaggedTeacher.flags > 0 ? (
                           <>
                              <h4 className="text-lg font-extrabold text-white leading-tight">{analyticsFlaggedTeacher.name}</h4>
                              <p className="text-sm font-bold text-red-400">{analyticsFlaggedTeacher.flags} Flags Raised</p>
                           </>
                        ) : (<span className="text-slate-500 italic text-sm">All Clear</span>)}
                     </div>
                  </div>
               </div>
            </div>

            {/* Comprehensive Analytics Section */}
            <div className="glass-panel p-8 rounded-3xl shadow-lg border border-slate-700/50">
               <div className="flex justify-between items-center mb-8">
                  <h2 className="text-xl font-bold text-white flex items-center gap-2"><LayoutDashboard size={20} className="text-primary"/> Comprehensive Analytics</h2>
                  <button className="bg-slate-800 hover:bg-slate-700 text-white px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 border border-slate-600 transition shadow-sm"><FileText size={14}/> Export Report</button>
               </div>
               <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-1 bg-slate-900/40 p-6 rounded-2xl border border-slate-800">
                     <h3 className="text-[10px] font-bold text-slate-500 uppercase mb-6 tracking-widest">CONVERSION LEADERS</h3>
                     <div className="space-y-6">
                        {analyticsTopConverters.slice(0, 5).map((item, index) => (
                           <div key={item.id}>
                              <div className="flex justify-between items-end mb-2">
                                 <div className="flex items-center gap-3"><span className="text-xs font-mono text-slate-600">0{index + 1}</span><span className="text-sm font-bold text-white">{item.name}</span></div>
                                 <span className={`text-xs font-bold ${index === 0 ? 'text-emerald-400' : 'text-slate-400'}`}>{item.seniorityRatio.toFixed(0)}% Seniority</span>
                              </div>
                              <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden"><div className={`h-full rounded-full ${index === 0 ? 'bg-emerald-500' : 'bg-primary'}`} style={{width: `${item.seniorityRatio}%`}}></div></div>
                           </div>
                        ))}
                        {analyticsTopConverters.length === 0 && <div className="text-slate-500 text-xs italic text-center py-4">No data available</div>}
                     </div>
                  </div>
                  <div className="lg:col-span-2 bg-slate-900/40 p-6 rounded-2xl border border-slate-800">
                     <h3 className="text-[10px] font-bold text-slate-500 uppercase mb-6 tracking-widest">PERFORMANCE OVERVIEW</h3>
                     <div className="h-[300px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                           <ComposedChart data={analyticsClassPerformance}>
                              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.3} />
                              <XAxis dataKey="name" tick={{fontSize: 10, fill: '#64748b'}} stroke="#334155" tickLine={false} axisLine={false} dy={10} />
                              <YAxis yAxisId="left" tick={{fontSize: 10, fill: '#64748b'}} stroke="#334155" tickLine={false} axisLine={false} dx={-10} />
                              <Tooltip contentStyle={{backgroundColor: '#0f172a', border: '1px solid #334155', color: '#f8fafc', borderRadius: '8px', fontSize: '12px'}} cursor={{fill: 'rgba(51, 65, 85, 0.2)'}}/>
                              <Legend wrapperStyle={{fontSize: '12px', paddingTop: '10px'}} iconSize={8} />
                              <Bar yAxisId="left" dataKey="newcomers" name="Newcomers" fill="#3b82f6" barSize={20} radius={[4, 4, 0, 0]} />
                              <Line yAxisId="left" type="monotone" dataKey="avgAttendance" name="Attendance %" stroke="#22d3ee" strokeWidth={3} dot={{r: 4, fill: '#0f172a', strokeWidth: 2}} activeDot={{r: 6}} />
                           </ComposedChart>
                        </ResponsiveContainer>
                     </div>
                  </div>
               </div>
            </div>
            
            {/* Daily Trends */}
            <div className="glass-panel p-8 rounded-3xl shadow-lg border border-slate-700/50 mt-6">
                <h3 className="text-[10px] font-bold text-slate-500 uppercase mb-6 tracking-widest flex items-center gap-2">
                    <Activity size={12} /> DAILY PERFORMANCE TRENDS
                </h3>
                <div className="h-[300px] w-full">
                    {dailyTrends.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                            <ComposedChart data={dailyTrends}>
                                <defs>
                                    <linearGradient id="colorNewcomers" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8}/>
                                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.3} />
                                <XAxis dataKey="date" tickFormatter={(val) => new Date(val).toLocaleDateString(undefined, {month:'short', day:'numeric'})} tick={{fontSize: 10, fill: '#64748b'}} stroke="#334155" tickLine={false} axisLine={false} dy={10} minTickGap={30}/>
                                <YAxis yAxisId="attendance" tick={{fontSize: 10, fill: '#22d3ee'}} stroke="#334155" tickLine={false} axisLine={false} dx={-10} domain={[0, 100]} unit="%"/>
                                <YAxis yAxisId="newcomers" orientation="right" tick={{fontSize: 10, fill: '#3b82f6'}} stroke="#334155" tickLine={false} axisLine={false} dx={10}/>
                                <Tooltip contentStyle={{backgroundColor: '#0f172a', border: '1px solid #334155', color: '#f8fafc', borderRadius: '8px', fontSize: '12px'}} labelFormatter={(val) => new Date(val).toDateString()}/>
                                <Legend wrapperStyle={{fontSize: '12px', paddingTop: '10px'}} iconSize={8} />
                                <Area yAxisId="newcomers" type="monotone" dataKey="newcomers" name="Total Newcomers" stroke="#3b82f6" fillOpacity={1} fill="url(#colorNewcomers)" />
                                <Line yAxisId="attendance" type="monotone" dataKey="avgAttendance" name="Avg Attendance %" stroke="#22d3ee" strokeWidth={3} dot={{r: 3, fill: '#0f172a', strokeWidth: 2}} activeDot={{r: 5}} />
                            </ComposedChart>
                        </ResponsiveContainer>
                    ) : (
                        <div className="h-full flex items-center justify-center text-slate-500 italic border border-dashed border-slate-800 rounded-xl">
                            No data available for the selected date range.
                        </div>
                    )}
                </div>
            </div>
         </div>
      )}

      {/* --- DETAILED REPORTS TAB --- */}
      {activeTab === 'detailed_reports' && (
        <div className="space-y-6 animate-in fade-in duration-500">
           {/* Controls Header */}
           <div className="glass-panel p-5 rounded-2xl shadow-lg border border-slate-700/50 flex flex-col lg:flex-row justify-between items-center gap-6">
              <div className="flex gap-2 bg-slate-900/50 p-1.5 rounded-xl border border-slate-700/50">
                 <button onClick={() => setReportSubTab('teachers')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${reportSubTab === 'teachers' ? 'bg-primary text-white shadow-md' : 'text-slate-400 hover:text-white'}`}>Teachers</button>
                 <button onClick={() => setReportSubTab('classes')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${reportSubTab === 'classes' ? 'bg-primary text-white shadow-md' : 'text-slate-400 hover:text-white'}`}>Classes</button>
                 <button onClick={() => setReportSubTab('subjects')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${reportSubTab === 'subjects' ? 'bg-primary text-white shadow-md' : 'text-slate-400 hover:text-white'}`}>Subjects</button>
                 <button onClick={() => setReportSubTab('alerts')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${reportSubTab === 'alerts' ? 'bg-red-600 text-white shadow-md' : 'text-slate-400 hover:text-white'}`}><AlertTriangle size={12}/> Alerts</button>
              </div>
              <div className="flex items-center gap-4 w-full lg:w-auto">
                 {reportSubTab !== 'alerts' && (
                    <div className="relative flex-1 lg:w-64">
                       <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"/>
                       <input type="text" placeholder="Search..." value={reportSearch} onChange={(e) => setReportSearch(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-9 pr-4 py-2 text-sm text-white focus:ring-1 focus:ring-primary outline-none" />
                    </div>
                 )}
                 <div className="flex items-center gap-2 px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl">
                    <span className="text-[10px] font-bold text-slate-500 uppercase">Period:</span>
                    <div className="flex items-center gap-2 text-xs font-bold text-white">
                       <input type="date" value={analyticsDateRange.start} onChange={(e) => setAnalyticsDateRange({...analyticsDateRange, start: e.target.value})} className="bg-transparent outline-none w-24"/>
                       <span className="text-slate-600">-</span>
                       <input type="date" value={analyticsDateRange.end} onChange={(e) => setAnalyticsDateRange({...analyticsDateRange, end: e.target.value})} className="bg-transparent outline-none w-24"/>
                    </div>
                 </div>
              </div>
           </div>

           {/* Content Area */}
           <div className="glass-panel p-6 rounded-2xl shadow-lg border border-slate-700/50 min-h-[400px]">
              
              {reportSubTab === 'teachers' && (
                 <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                       <thead>
                          <tr className="border-b border-slate-700 text-xs font-bold text-slate-400 uppercase tracking-wider">
                             <th className="py-4 px-4">Teacher Name</th>
                             <th className="py-4 px-4">Specialization</th>
                             <th className="py-4 px-4">Avg Rating</th>
                             <th className="py-4 px-4">Classes Held</th>
                             <th className="py-4 px-4 text-center">Flags Raised</th>
                          </tr>
                       </thead>
                       <tbody className="divide-y divide-slate-800 text-sm">
                          {analyticsTeacherStats.filter(t => t.name.toLowerCase().includes(reportSearch.toLowerCase())).map(t => (
                             <tr key={t.id} className="hover:bg-slate-800/30 transition-colors">
                                <td className="py-3 px-4 font-bold text-white">{t.name}</td>
                                <td className="py-3 px-4 text-slate-400">{t.specialization}</td>
                                <td className="py-3 px-4">
                                   <div className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md font-bold ${t.avgRating >= 8 ? 'bg-emerald-950 text-emerald-400' : t.avgRating >= 6 ? 'bg-yellow-950 text-yellow-400' : 'bg-red-950 text-red-400'}`}>
                                      {t.avgRating} <Star size={10} className="fill-current"/>
                                   </div>
                                </td>
                                <td className="py-3 px-4 text-slate-300">{t.classes}</td>
                                <td className="py-3 px-4 text-center">
                                   {t.flags > 0 ? <span className="text-red-400 font-bold bg-red-950/50 px-2 py-1 rounded border border-red-900">{t.flags}</span> : <span className="text-slate-600">-</span>}
                                </td>
                             </tr>
                          ))}
                          {analyticsTeacherStats.length === 0 && <tr><td colSpan={5} className="py-8 text-center text-slate-500 italic">No data found in selected period.</td></tr>}
                       </tbody>
                    </table>
                 </div>
              )}

              {reportSubTab === 'classes' && (
                 <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                       <thead>
                          <tr className="border-b border-slate-700 text-xs font-bold text-slate-400 uppercase tracking-wider">
                             <th className="py-4 px-4">Class Name</th>
                             <th className="py-4 px-4">Coordinator</th>
                             <th className="py-4 px-4">Avg Attendance</th>
                             <th className="py-4 px-4">Newcomers</th>
                             <th className="py-4 px-4">Sessions</th>
                          </tr>
                       </thead>
                       <tbody className="divide-y divide-slate-800 text-sm">
                          {analyticsClassPerformance.filter(c => c.name.toLowerCase().includes(reportSearch.toLowerCase())).map(c => (
                             <tr key={c.id} className="hover:bg-slate-800/30 transition-colors">
                                <td className="py-3 px-4 font-bold text-white">{c.name}</td>
                                <td className="py-3 px-4 text-slate-400">{c.coordinatorName}</td>
                                <td className="py-3 px-4">
                                   <div className="w-24 bg-slate-800 rounded-full h-1.5 mb-1 overflow-hidden">
                                      <div className={`h-full rounded-full ${c.avgAttendance >= 75 ? 'bg-emerald-500' : c.avgAttendance >= 50 ? 'bg-yellow-500' : 'bg-red-500'}`} style={{width: `${c.avgAttendance}%`}}></div>
                                   </div>
                                   <span className={`text-xs font-bold ${c.avgAttendance >= 75 ? 'text-emerald-400' : 'text-slate-300'}`}>{c.avgAttendance}%</span>
                                </td>
                                <td className="py-3 px-4 text-blue-400 font-bold">+{c.newcomers}</td>
                                <td className="py-3 px-4 text-slate-300">{c.classesHeld}</td>
                             </tr>
                          ))}
                       </tbody>
                    </table>
                 </div>
              )}

              {reportSubTab === 'subjects' && (
                 <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                       <thead>
                          <tr className="border-b border-slate-700 text-xs font-bold text-slate-400 uppercase tracking-wider">
                             <th className="py-4 px-4">Subject</th>
                             <th className="py-4 px-4">Total Sessions</th>
                             <th className="py-4 px-4">Avg Rating</th>
                          </tr>
                       </thead>
                       <tbody className="divide-y divide-slate-800 text-sm">
                          {analyticsSubjectStats.filter(s => s.name.toLowerCase().includes(reportSearch.toLowerCase())).map(s => (
                             <tr key={s.name} className="hover:bg-slate-800/30 transition-colors">
                                <td className="py-3 px-4 font-bold text-white">{s.name}</td>
                                <td className="py-3 px-4 text-slate-300">{s.classes}</td>
                                <td className="py-3 px-4">
                                   <span className="text-accent font-bold">{s.avgRating} / 10</span>
                                </td>
                             </tr>
                          ))}
                       </tbody>
                    </table>
                 </div>
              )}

              {reportSubTab === 'alerts' && (
                 <div className="space-y-8">
                    {/* Low Attendance Section */}
                    <div>
                       <h3 className="text-sm font-bold text-amber-400 uppercase tracking-wider mb-4 flex items-center gap-2"><AlertOctagon size={16}/> Low Attendance Classes (&lt; 60%)</h3>
                       {alertReports.lowAttClasses.length > 0 ? (
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                             {alertReports.lowAttClasses.map(c => (
                                <div key={c.id} className="bg-slate-900/50 border border-amber-500/20 p-4 rounded-xl flex justify-between items-center">
                                   <div>
                                      <div className="font-bold text-white">{c.name}</div>
                                      <div className="text-xs text-slate-500">Coordinator: {c.coordinatorName}</div>
                                   </div>
                                   <div className="text-amber-500 font-extrabold text-xl">{c.avgAttendance}%</div>
                                </div>
                             ))}
                          </div>
                       ) : (
                          <div className="text-slate-500 text-sm italic p-4 bg-slate-900/30 rounded-xl border border-slate-800">No classes with critically low attendance.</div>
                       )}
                    </div>

                    {/* Low Rating Section */}
                    <div>
                       <h3 className="text-sm font-bold text-red-400 uppercase tracking-wider mb-4 flex items-center gap-2"><Star size={16}/> Low Performance Teachers (Rating &lt; 6.0)</h3>
                       {alertReports.lowRatedTeachers.length > 0 ? (
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                             {alertReports.lowRatedTeachers.map(t => (
                                <div key={t.id} className="bg-slate-900/50 border border-red-500/20 p-4 rounded-xl flex justify-between items-center">
                                   <div>
                                      <div className="font-bold text-white">{t.name}</div>
                                      <div className="text-xs text-slate-500">{t.specialization}</div>
                                   </div>
                                   <div className="text-red-400 font-extrabold text-xl">{t.avgRating}</div>
                                </div>
                             ))}
                          </div>
                       ) : (
                          <div className="text-slate-500 text-sm italic p-4 bg-slate-900/30 rounded-xl border border-slate-800">All active teachers are performing above threshold.</div>
                       )}
                    </div>

                    {/* Flagged Sessions Section */}
                    <div>
                       <h3 className="text-sm font-bold text-slate-300 uppercase tracking-wider mb-4 flex items-center gap-2"><AlertTriangle size={16}/> Flagged Incidents Log</h3>
                       {alertReports.flaggedSessions.length > 0 ? (
                          <div className="space-y-2">
                             {alertReports.flaggedSessions.map(s => (
                                <div key={s.id} className="bg-slate-900/30 border border-slate-700 p-3 rounded-lg flex items-start gap-4 text-sm">
                                   <div className="text-xs font-mono text-slate-500 mt-1 whitespace-nowrap">{s.date}</div>
                                   <div>
                                      <div className="font-bold text-white">{s.teacherName} <span className="text-slate-500 font-normal">in</span> {s.className}</div>
                                      <div className="text-red-400 text-xs mt-1">"{s.flagReason}"</div>
                                   </div>
                                </div>
                             ))}
                          </div>
                       ) : (
                          <div className="text-slate-500 text-sm italic p-4 bg-slate-900/30 rounded-xl border border-slate-800">No flags raised in selected period.</div>
                       )}
                    </div>
                 </div>
              )}

           </div>
        </div>
      )}

      {/* --- HR TAB --- */}
      {activeTab === 'hr' && (
        <div className="space-y-6 animate-in fade-in duration-500">
           
           {/* HEADER SECTION */}
           <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 bg-slate-900/40 p-6 rounded-2xl border border-slate-800">
              <div>
                 <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2 mb-1">
                    <Crown size={22} className="text-amber-500"/> HR Strength Monitoring
                 </h2>
                 <p className="text-sm text-slate-400">Manage student body, approve teacher requests, and track conversion.</p>
              </div>
              <div className="flex items-center bg-slate-950 rounded-lg p-1 border border-slate-800">
                 <div className="flex items-center px-3 py-1.5 text-xs font-bold text-slate-500 border-r border-slate-800 uppercase tracking-wider">From</div>
                 <input type="date" value={hrDateRange.start} onChange={(e) => setHrDateRange({...hrDateRange, start: e.target.value})} className="bg-transparent text-white text-xs font-bold px-3 py-1.5 outline-none focus:text-primary"/>
                 <div className="flex items-center px-3 py-1.5 text-xs font-bold text-slate-500 border-x border-slate-800 uppercase tracking-wider">To</div>
                 <input type="date" value={hrDateRange.end} onChange={(e) => setHrDateRange({...hrDateRange, end: e.target.value})} className="bg-transparent text-white text-xs font-bold px-3 py-1.5 outline-none focus:text-primary"/>
              </div>
           </div>
           
           {/* KPI Cards Row */}
           <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Executive */}
              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 border-l-2 border-l-amber-500 relative overflow-hidden group hover:border-amber-500/30 transition-all">
                 <div className="absolute -right-4 -bottom-4 opacity-[0.03] group-hover:opacity-[0.05] transition-opacity"><Crown size={80} /></div>
                 <h3 className="text-amber-500 text-[10px] font-bold uppercase tracking-widest mb-1 flex items-center gap-1.5"><Crown size={12}/> Executive</h3>
                 <div className="flex items-baseline gap-2 relative z-10">
                    <p className="text-2xl font-extrabold text-white">{totalExecutives}</p>
                    <span className="text-[9px] text-slate-500 font-bold uppercase">Students</span>
                 </div>
              </div>

              {/* Senior */}
              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 border-l-2 border-l-primary relative overflow-hidden group hover:border-primary/30 transition-all">
                 <div className="absolute -right-4 -bottom-4 opacity-[0.03] group-hover:opacity-[0.05] transition-opacity"><UserCheck size={80} /></div>
                 <h3 className="text-primary text-[10px] font-bold uppercase tracking-widest mb-1 flex items-center gap-1.5"><UserCheck size={12}/> Senior</h3>
                 <div className="flex items-baseline gap-2 relative z-10">
                    <p className="text-2xl font-extrabold text-white">{totalSeniors}</p>
                    <span className="text-[9px] text-slate-500 font-bold uppercase">Students</span>
                 </div>
              </div>

              {/* Intermediate */}
              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 border-l-2 border-l-blue-500 relative overflow-hidden group hover:border-blue-500/30 transition-all">
                 <div className="absolute -right-4 -bottom-4 opacity-[0.03] group-hover:opacity-[0.05] transition-opacity"><Users size={80} /></div>
                 <h3 className="text-blue-500 text-[10px] font-bold uppercase tracking-widest mb-1 flex items-center gap-1.5"><Users size={12}/> Intermediate</h3>
                 <div className="flex items-baseline gap-2 relative z-10">
                    <p className="text-2xl font-extrabold text-white">{totalIntermediates}</p>
                    <span className="text-[9px] text-slate-500 font-bold uppercase">Students</span>
                 </div>
              </div>

              {/* New Comers */}
              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 border-l-2 border-l-emerald-500 relative overflow-hidden group hover:border-emerald-500/30 transition-all">
                 <div className="absolute -right-4 -bottom-4 opacity-[0.03] group-hover:opacity-[0.05] transition-opacity"><UserPlus size={80} /></div>
                 <h3 className="text-emerald-500 text-[10px] font-bold uppercase tracking-widest mb-1 flex items-center gap-1.5"><UserPlus size={12}/> New Comers</h3>
                 <div className="flex items-baseline gap-2 relative z-10">
                    <p className="text-2xl font-extrabold text-white">{totalNewcomers}</p>
                    <span className="text-[9px] text-slate-500 font-bold uppercase">Weekly</span>
                 </div>
              </div>
           </div>

           {/* Pending & Logs Grid */}
           <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Pending Recommendations */}
              <div className="glass-panel p-6 rounded-2xl border border-slate-700/50 flex flex-col min-h-[300px]">
                 <h3 className="font-bold text-white text-sm flex items-center gap-2 mb-6"><CheckCircle size={16} className="text-blue-400"/> Pending Recommendations</h3>
                 
                 {hrRecommendations.filter(r => r.status === 'PENDING').length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center border border-dashed border-slate-800 rounded-xl bg-slate-900/20">
                       <p className="text-slate-500 italic text-sm">No pending requests</p>
                    </div>
                 ) : (
                    <div className="space-y-4">
                       {hrRecommendations.filter(r => r.status === 'PENDING').map(rec => {
                          const cls = classes.find(c => c.id === rec.classId);
                          const teacher = users.find(u => u.id === rec.teacherId);
                          return (
                             <div key={rec.id} className="bg-slate-900/60 p-4 rounded-xl border border-blue-500/20 shadow-sm relative overflow-hidden">
                                <div className="flex justify-between items-start mb-3">
                                   <div>
                                      <h4 className="font-bold text-white">{cls?.name || 'Unknown Class'}</h4>
                                      <p className="text-xs text-slate-400">Req by: <span className="text-blue-300">{teacher?.name}</span></p>
                                   </div>
                                   <div className="flex gap-2">
                                      <button onClick={() => processHrRecommendation(rec, true)} className="bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white px-3 py-1.5 rounded text-xs font-bold transition">Approve</button>
                                      <button onClick={() => processHrRecommendation(rec, false)} className="bg-slate-700 hover:bg-red-500/20 hover:text-red-400 text-slate-400 px-3 py-1.5 rounded text-xs font-bold transition">Reject</button>
                                   </div>
                                </div>
                                <div className="grid grid-cols-3 gap-2 text-[10px] uppercase font-bold text-slate-500 bg-slate-950/50 p-2 rounded-lg">
                                   <div className="text-center">Exec: {rec.current.executives} → <span className="text-white">{rec.proposed.executives}</span></div>
                                   <div className="text-center border-l border-slate-800">Sen: {rec.current.seniors} → <span className="text-white">{rec.proposed.seniors}</span></div>
                                   <div className="text-center border-l border-slate-800">Int: {rec.current.inters} → <span className="text-white">{rec.proposed.inters}</span></div>
                                </div>
                             </div>
                          );
                       })}
                    </div>
                 )}
              </div>

              {/* HR Logs */}
              <div className="glass-panel p-6 rounded-2xl border border-slate-700/50 flex flex-col min-h-[300px]">
                 <div className="flex justify-between items-center mb-6">
                    <h3 className="font-bold text-white text-sm flex items-center gap-2"><History size={16} className="text-slate-400"/> Recent HR Logs</h3>
                    <button onClick={handleDownloadLogs} className="flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg transition-all border border-slate-700 shadow-sm hover:shadow-md">
                       <Download size={14}/> Export CSV
                    </button>
                 </div>
                 <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 space-y-3 max-h-[250px]">
                    {hrLogs.length === 0 ? (
                       <div className="h-full flex flex-col items-center justify-center text-slate-500 italic text-sm">
                          No activity logs found.
                       </div>
                    ) : (
                       hrLogs.slice(0, 5).map(log => (
                          <div key={log.id} className="bg-slate-900/40 p-3 rounded-xl border border-slate-800 text-sm hover:border-slate-700 transition">
                             <div className="flex justify-between items-start mb-1">
                                <span className="font-bold text-slate-300 text-xs">{new Date(log.date).toLocaleDateString()}</span>
                                <span className="text-[10px] font-bold text-slate-500">{log.adminId}</span>
                             </div>
                             <p className="text-white text-xs opacity-80">{log.changes}</p>
                          </div>
                       ))
                    )}
                 </div>
              </div>
           </div>

           {/* Conversion Path Tracking Section */}
           <div className="glass-panel p-8 rounded-3xl border border-slate-700/50 mt-4">
              <h3 className="font-bold text-white flex items-center gap-2 mb-8"><Filter size={20} className="text-purple-400"/> Conversion Path Tracking</h3>
              
              <div className="flex flex-col md:flex-row items-center justify-between gap-4 md:gap-0 relative">
                 {/* Step 1 */}
                 <div className="flex flex-col items-center w-full md:w-1/4">
                    <div className="bg-slate-950 border border-slate-800 w-full py-6 rounded-xl text-center shadow-lg relative group hover:border-blue-500/30 transition-all">
                       <span className="text-3xl font-extrabold text-white group-hover:text-blue-400 transition-colors">{totalNewcomers}</span>
                       <span className="block text-[10px] font-bold text-slate-500 uppercase mt-1 tracking-wider">Newcomers</span>
                    </div>
                 </div>

                 <div className="flex flex-col items-center justify-center w-full md:w-[10%]">
                    <ArrowRight size={24} className="text-slate-600 hidden md:block"/>
                    <ArrowRight size={24} className="text-slate-600 md:hidden rotate-90 my-2"/>
                    <span className="text-[10px] font-bold text-emerald-500 mt-1">{retentionRate}% Retention</span>
                 </div>

                 {/* Step 2 */}
                 <div className="flex flex-col items-center w-full md:w-1/4">
                    <div className="bg-slate-950 border border-slate-800 w-full py-6 rounded-xl text-center shadow-lg relative group hover:border-blue-500/30 transition-all">
                       <span className="text-3xl font-extrabold text-white group-hover:text-blue-400 transition-colors">{totalIntermediates}</span>
                       <span className="block text-[10px] font-bold text-slate-500 uppercase mt-1 tracking-wider">Intermediates</span>
                    </div>
                 </div>

                 <div className="flex flex-col items-center justify-center w-full md:w-[10%]">
                    <ArrowRight size={24} className="text-slate-600 hidden md:block"/>
                    <ArrowRight size={24} className="text-slate-600 md:hidden rotate-90 my-2"/>
                    <span className="text-[10px] font-bold text-emerald-500 mt-1">{conversionRate}% Conversion</span>
                 </div>

                 {/* Step 3 */}
                 <div className="flex flex-col items-center w-full md:w-1/4">
                    <div className="bg-slate-950 border border-slate-800 w-full py-6 rounded-xl text-center shadow-lg relative group hover:border-blue-500/30 transition-all">
                       <span className="text-3xl font-extrabold text-white group-hover:text-blue-400 transition-colors">{totalSeniors}</span>
                       <span className="block text-[10px] font-bold text-slate-500 uppercase mt-1 tracking-wider">Seniors</span>
                    </div>
                 </div>

                 <div className="flex flex-col items-center justify-center w-full md:w-[10%]">
                    <ArrowRight size={24} className="text-slate-600 hidden md:block"/>
                    <ArrowRight size={24} className="text-slate-600 md:hidden rotate-90 my-2"/>
                    <span className="text-[10px] font-bold text-emerald-500 mt-1">{eliteRate}% Elite</span>
                 </div>

                 {/* Step 4 */}
                 <div className="flex flex-col items-center w-full md:w-1/4">
                    <div className="bg-slate-950 border border-slate-800 w-full py-6 rounded-xl text-center shadow-lg relative group hover:border-blue-500/30 transition-all">
                       <span className="text-3xl font-extrabold text-white group-hover:text-blue-400 transition-colors">{totalExecutives}</span>
                       <span className="block text-[10px] font-bold text-slate-500 uppercase mt-1 tracking-wider">Executives</span>
                    </div>
                 </div>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

export default PrincipalPanel;
