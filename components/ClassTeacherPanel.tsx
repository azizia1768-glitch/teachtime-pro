
import React, { useState } from 'react';
import { User, ScheduleItem, ClassGroup, ClassSessionStatus, HRRecommendation } from '../types';
import { Users, Star, PieChart, CheckCircle2, UserCheck, RefreshCw, Send, PlusCircle, LayoutDashboard, Calendar, Clock, Lock, Unlock, AlertTriangle } from 'lucide-react';
import { generateId } from '../services/dataService';

interface ClassTeacherPanelProps {
  currentUser: User;
  schedule: ScheduleItem[];
  classes: ClassGroup[];
  users: User[];
  setSchedule: (s: ScheduleItem[]) => void;
  hrRecommendations: HRRecommendation[];
  setHrRecommendations: (r: HRRecommendation[]) => void;
}

const ClassTeacherPanel: React.FC<ClassTeacherPanelProps> = ({ currentUser, schedule, classes, users, setSchedule, hrRecommendations, setHrRecommendations }) => {
  const [selectedSession, setSelectedSession] = useState<string | null>(null);
  // Attendance Form State
  const [attForm, setAttForm] = useState({ executives: 0, seniors: 0, inters: 0, newcomers: 0, rating: 5 });
  
  // HR Update Request State
  const [showHrModal, setShowHrModal] = useState(false);
  const [hrReqForm, setHrReqForm] = useState({ executives: 0, seniors: 0, inters: 0 });

  const myClass = classes.find(c => c.id === currentUser.classId);
  
  // All sessions for this class (for the list)
  const classSessions = schedule
    .filter(s => s.classGroupId === myClass?.id)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  // Logic for Next Class (Upcoming) - Sorted Ascending to get the immediate next
  const upcomingSessions = schedule
    .filter(s => s.classGroupId === myClass?.id && s.status === ClassSessionStatus.SCHEDULED)
    .sort((a, b) => new Date(`${a.date}T${a.time}`).getTime() - new Date(`${b.date}T${b.time}`).getTime());
  
  const nextClass = upcomingSessions.length > 0 ? upcomingSessions[0] : null;
  const nextClassTeacher = nextClass ? users.find(u => u.id === nextClass.teacherId) : null;

  // Get local today string YYYY-MM-DD
  const todayDate = new Date();
  const todayStr = `${todayDate.getFullYear()}-${String(todayDate.getMonth() + 1).padStart(2, '0')}-${String(todayDate.getDate()).padStart(2, '0')}`;

  if (!myClass) {
    return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-8">
            <div className="w-20 h-20 bg-red-900/20 rounded-full flex items-center justify-center mb-4 border border-red-500/20">
                <Users size={40} className="text-red-500"/>
            </div>
            <h2 className="text-2xl font-bold text-white">No Class Assigned</h2>
            <p className="text-slate-400 mt-2">Contact Admin to assign you a class group.</p>
        </div>
    );
  }

  // Calculate Weekly Newcomers automatically
  const weeklyNewcomersCount = classSessions.reduce((acc, session) => {
      if (session.status !== ClassSessionStatus.COMPLETED || !session.attendance) return acc;
      
      const sessionDate = new Date(session.date);
      const today = new Date();
      // Calculate start of current week (assuming Monday start)
      const dayOfWeek = today.getDay(); // 0 (Sun) to 6 (Sat)
      const diff = today.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1); // Adjust when day is Sunday
      const startOfWeek = new Date(today.setDate(diff));
      startOfWeek.setHours(0, 0, 0, 0);

      if (sessionDate >= startOfWeek) {
        return acc + (session.attendance.newcomersCount || 0);
      }
      return acc;
  }, 0);

  const handleMarkComplete = (session: ScheduleItem) => {
    setSelectedSession(session.id);
    // Pre-fill with reasonable defaults
    setAttForm({ 
      executives: myClass.totalExecutives || 0,
      seniors: myClass.totalSeniors, 
      inters: myClass.totalIntermediates, 
      newcomers: 0, 
      rating: 8 
    });
  };

  const handleSubmitAttendance = () => {
    if (!selectedSession) return;

    setSchedule(schedule.map(s => 
      s.id === selectedSession 
        ? { 
            ...s, 
            status: ClassSessionStatus.COMPLETED,
            attendance: { 
              executivesPresent: Number(attForm.executives),
              seniorsPresent: Number(attForm.seniors), 
              intermediatesPresent: Number(attForm.inters), 
              newcomersCount: Number(attForm.newcomers) 
            },
            rating: Number(attForm.rating)
          }
        : s
    ));
    setSelectedSession(null);
  };

  const handleRequestUnlock = (sessionId: string) => {
    setSchedule(schedule.map(s => 
      s.id === sessionId 
        ? { ...s, lateReportRequest: { status: 'PENDING', requestDate: new Date().toISOString() } }
        : s
    ));
  };

  const handleSubmitHrRecommendation = () => {
    if (!myClass) return;

    const newRec: HRRecommendation = {
        id: generateId(),
        classId: myClass.id,
        teacherId: currentUser.id,
        current: { executives: myClass.totalExecutives || 0, seniors: myClass.totalSeniors, inters: myClass.totalIntermediates },
        proposed: { executives: Number(hrReqForm.executives), seniors: Number(hrReqForm.seniors), inters: Number(hrReqForm.inters) },
        status: 'PENDING',
        timestamp: new Date().toISOString()
    };
    
    setHrRecommendations([...hrRecommendations, newRec]);
    setShowHrModal(false);
    alert("Recommendation sent to Admin for approval.");
  };

  const openHrModal = () => {
    if (!myClass) return;
    setHrReqForm({
        executives: myClass.totalExecutives || 0,
        seniors: myClass.totalSeniors,
        inters: myClass.totalIntermediates
    });
    setShowHrModal(true);
  };

  const getStats = (s: ScheduleItem) => {
    if (!s.attendance) return { memberPerc: 0, newcomerPerc: 0 };
    
    const membersPresent = (s.attendance.executivesPresent || 0) + s.attendance.seniorsPresent + s.attendance.intermediatesPresent;
    const totalMembers = (myClass.totalExecutives || 0) + myClass.totalSeniors + myClass.totalIntermediates;
    const totalHeadCount = membersPresent + s.attendance.newcomersCount;

    const memberPerc = totalMembers > 0 ? ((membersPresent / totalMembers) * 100).toFixed(0) : 0;
    // Newcomer % relative to total headcount
    const newcomerPerc = totalHeadCount > 0 ? ((s.attendance.newcomersCount / totalHeadCount) * 100).toFixed(0) : 0;

    return { memberPerc, newcomerPerc };
  };

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-8 font-sans">
      <header className="mb-10 bg-gradient-to-r from-cyan-900 to-slate-900 text-white p-8 rounded-3xl shadow-xl border border-primary/20 relative overflow-hidden animate-in fade-in slide-in-from-top-4 duration-700">
        <div className="absolute top-0 right-0 p-8 opacity-5">
           <LayoutDashboard size={140} />
        </div>
        <div className="absolute inset-0 bg-primary/5"></div>
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
             <h1 className="text-4xl font-extrabold tracking-tight drop-shadow-md">{myClass.name}</h1>
             <p className="text-primary font-bold mt-1 tracking-wide flex items-center gap-2"><UserCheck size={16}/> Coordinator Dashboard</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-4 w-full md:w-auto">
             <button 
                onClick={openHrModal}
                className="bg-white/10 hover:bg-white/20 text-white px-5 py-3 rounded-xl backdrop-blur-md border border-white/20 flex items-center justify-center gap-2 text-sm font-bold transition-all shadow-lg hover:shadow-primary/20"
             >
                <RefreshCw size={18}/> Recommend HR Update
             </button>
             <div className="bg-black/30 p-4 rounded-2xl backdrop-blur-md border border-white/10 text-right min-w-[140px] shadow-lg">
                <span className="block text-4xl font-extrabold text-white">{(myClass.totalExecutives || 0) + myClass.totalSeniors + myClass.totalIntermediates}</span>
                <span className="text-[10px] uppercase font-bold tracking-wider opacity-70 text-cyan-200">Total Strength</span>
             </div>
          </div>
        </div>
        <div className="relative z-10 mt-8 flex flex-wrap gap-8 border-t border-white/10 pt-6">
           <div className="flex flex-col">
             <span className="text-3xl font-extrabold text-accent">{myClass.totalExecutives || 0}</span>
             <span className="text-xs uppercase font-bold text-slate-400 mt-1">Executive</span>
           </div>
           <div className="w-px bg-white/10"></div>
           <div className="flex flex-col">
             <span className="text-3xl font-extrabold text-primary">{myClass.totalSeniors}</span>
             <span className="text-xs uppercase font-bold text-slate-400 mt-1">Seniors</span>
           </div>
           <div className="w-px bg-white/10"></div>
           <div className="flex flex-col">
             <span className="text-3xl font-extrabold text-blue-400">{myClass.totalIntermediates}</span>
             <span className="text-xs uppercase font-bold text-slate-400 mt-1">Interm</span>
           </div>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left: Schedule & Actions */}
        <div className="lg:col-span-2 space-y-6">

          {/* New Next Class Card */}
          {nextClass && (
            <div className="glass-panel rounded-3xl shadow-lg border border-slate-700/50 overflow-hidden flex flex-col hover:shadow-glow transition-shadow duration-500 mb-6 group">
                <div className="p-6 border-b border-slate-700/50 bg-gradient-to-r from-slate-900/60 to-slate-800/60 flex justify-between items-center backdrop-blur-md">
                   <h2 className="text-xl font-bold flex items-center gap-2 text-white">
                      <Clock className="text-primary" size={24} /> Upcoming Class
                   </h2>
                   <span className="bg-slate-800 text-primary text-xs font-bold px-3 py-1.5 rounded-full border border-primary/20 shadow-sm">
                      {nextClass.date} • {nextClass.time}
                   </span>
                </div>
                <div className="p-8 flex flex-col bg-gradient-to-b from-transparent to-slate-900/30">
                   <div className="flex flex-col md:flex-row justify-between items-start gap-6">
                      <div>
                         <span className={`text-[10px] font-bold uppercase tracking-wide px-2.5 py-1 rounded-full mb-3 inline-block shadow-sm ${nextClass.flagRaised ? 'bg-red-500 text-white' : 'bg-emerald-500 text-white'}`}>
                            {nextClass.flagRaised ? 'Flag Raised' : 'Scheduled'}
                         </span>
                         <h3 className="text-3xl font-extrabold text-white tracking-tight">{nextClassTeacher?.name || 'Unknown Teacher'}</h3>
                         <p className="text-slate-400 font-medium text-lg mt-1">{nextClassTeacher?.specialization || 'General Subject'}</p>
                      </div>
                      
                      {nextClass.flagRaised && (
                         <div className="bg-red-950/30 p-4 rounded-xl border border-red-500/20 max-w-sm">
                            <div className="flex items-center gap-2 mb-1">
                               <AlertTriangle className="text-red-400" size={18}/>
                               <span className="text-red-400 font-bold text-sm">Emergency Alert</span>
                            </div>
                            <p className="text-red-300/80 text-xs italic">"{nextClass.flagReason}"</p>
                         </div>
                      )}
                   </div>
                </div>
            </div>
          )}

          <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2 tracking-tight"><CheckCircle2 className="text-primary"/> Class Schedule</h2>
          
          {classSessions.length === 0 && <div className="p-8 text-center text-slate-500 italic glass-panel rounded-2xl">No classes scheduled yet.</div>}

          {classSessions.map(session => {
             const teacherName = users.find(u => u.id === session.teacherId)?.name || 'Unknown';
             const isCompleted = session.status === ClassSessionStatus.COMPLETED;
             const stats = getStats(session);
             const isSessionToday = session.date === todayStr;
             const isUnlocked = session.lateReportRequest?.status === 'APPROVED';
             const isPending = session.lateReportRequest?.status === 'PENDING';
             const canSubmit = isSessionToday || isUnlocked;
             
             return (
               <div key={session.id} className={`glass-panel rounded-2xl shadow-lg border transition-all duration-300 ${isCompleted ? 'border-emerald-500/30' : 'border-slate-700/50 hover:border-primary/40 hover:shadow-glow'}`}>
                 <div className="p-6">
                   <div className="flex flex-col md:flex-row justify-between md:items-start gap-4">
                     <div>
                       <div className="flex items-center gap-2 text-sm text-slate-400 mb-2 font-medium">
                          <span className="bg-slate-800/80 px-2.5 py-1 rounded-lg border border-slate-700 flex items-center gap-1.5"><Calendar size={12}/> {session.date}</span>
                          <span className="bg-slate-800/80 px-2.5 py-1 rounded-lg border border-slate-700 flex items-center gap-1.5"><Clock size={12}/> {session.time}</span>
                       </div>
                       <h3 className="text-lg font-bold text-white mt-1">Teacher: <span className="text-primary">{teacherName}</span></h3>
                       
                       {session.flagRaised && (
                         <div className="mt-3 bg-red-950/30 text-red-400 px-3 py-2 rounded-xl text-sm inline-flex items-center gap-2 border border-red-500/20 font-medium">
                           <span className="font-bold flex items-center gap-1"><Clock className="animate-pulse" size={14}/> Emergency:</span> {session.flagReason || 'Teacher unavailable'}
                         </div>
                       )}
                     </div>
                     
                     {!isCompleted && !session.flagRaised && selectedSession !== session.id && (
                       canSubmit ? (
                         <div className="flex flex-col gap-2 items-end">
                            {isUnlocked && <span className="text-[10px] font-bold text-emerald-400 flex items-center gap-1 bg-emerald-950/30 px-2 py-1 rounded border border-emerald-500/20"><Unlock size={10}/> Unlocked by Admin</span>}
                            <button 
                              onClick={() => handleMarkComplete(session)}
                              className="bg-gradient-to-r from-primaryDark to-primary text-white px-6 py-3 rounded-xl hover:shadow-lg hover:shadow-primary/30 font-bold transition-all transform hover:-translate-y-0.5 active:scale-95 text-sm"
                            >
                              Complete Class
                            </button>
                         </div>
                       ) : (
                         <div className="flex flex-col items-end gap-2">
                             <div className="px-4 py-2 rounded-xl bg-slate-800/80 text-slate-500 font-bold text-sm border border-slate-700 cursor-not-allowed flex items-center gap-2" title="Reporting only allowed on the scheduled date">
                                <Lock size={14} /> Report Locked
                             </div>
                             {isPending ? (
                                <span className="text-xs text-amber-500 font-bold flex items-center gap-1"><Clock size={12}/> Unlock Pending</span>
                             ) : (
                                <button onClick={() => handleRequestUnlock(session.id)} className="text-xs text-blue-400 hover:text-blue-300 font-bold underline decoration-blue-500/30 hover:decoration-blue-400 flex items-center gap-1">
                                    Request Unlock
                                </button>
                             )}
                         </div>
                       )
                     )}
                     
                     {isCompleted && (
                       <div className="flex gap-6 text-right bg-slate-900/40 px-4 py-2 rounded-xl border border-slate-700/50">
                          <div>
                            <span className="block text-xl font-extrabold text-white">{stats.memberPerc}%</span>
                            <span className="text-[10px] text-slate-400 font-bold uppercase">Attendance</span>
                          </div>
                          <div className="w-px bg-slate-700/50"></div>
                          <div>
                            <span className="block text-xl font-extrabold text-blue-400">{stats.newcomerPerc}%</span>
                            <span className="text-[10px] text-slate-400 font-bold uppercase">Newcomers</span>
                          </div>
                          <div className="w-px bg-slate-700/50"></div>
                          <div className="flex flex-col items-end">
                            <span className="block text-xl font-extrabold text-accent flex items-center gap-1">{session.rating} <Star size={12} className="fill-accent"/></span>
                            <span className="text-[10px] text-slate-400 font-bold uppercase">Rating</span>
                          </div>
                       </div>
                     )}
                   </div>
                   
                   {/* Form for completing class */}
                   {selectedSession === session.id && (
                     <div className="mt-6 pt-6 border-t border-slate-700/50 animate-in fade-in slide-in-from-top-2">
                       <h4 className="font-bold mb-5 text-slate-200 text-sm uppercase tracking-wide flex items-center gap-2"><CheckCircle2 size={16}/> Enter Session Data</h4>
                       
                       <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                         <div className="bg-slate-900/50 p-4 rounded-xl border border-slate-700 hover:border-accent/50 transition-colors">
                           <label className="block text-[10px] font-bold text-accent uppercase tracking-wider mb-2">Executives</label>
                           <input 
                             type="number" min="0" max={myClass.totalExecutives || 0}
                             className="w-full bg-slate-800 border border-slate-600 p-2.5 rounded-lg focus:ring-2 focus:ring-accent outline-none text-xl font-bold text-white text-center shadow-inner"
                             value={attForm.executives}
                             onChange={e => setAttForm({...attForm, executives: parseInt(e.target.value) || 0})}
                           />
                           <span className="text-[10px] text-slate-500 block text-center mt-1 font-bold">/ {myClass.totalExecutives || 0}</span>
                         </div>
                         <div className="bg-slate-900/50 p-4 rounded-xl border border-slate-700 hover:border-primary/50 transition-colors">
                           <label className="block text-[10px] font-bold text-primary uppercase tracking-wider mb-2">Seniors</label>
                           <input 
                             type="number" min="0" max={myClass.totalSeniors}
                             className="w-full bg-slate-800 border border-slate-600 p-2.5 rounded-lg focus:ring-2 focus:ring-primary outline-none text-xl font-bold text-white text-center shadow-inner"
                             value={attForm.seniors}
                             onChange={e => setAttForm({...attForm, seniors: parseInt(e.target.value) || 0})}
                           />
                           <span className="text-[10px] text-slate-500 block text-center mt-1 font-bold">/ {myClass.totalSeniors}</span>
                         </div>
                         <div className="bg-slate-900/50 p-4 rounded-xl border border-slate-700 hover:border-blue-500/50 transition-colors">
                           <label className="block text-[10px] font-bold text-blue-400 uppercase tracking-wider mb-2">Inters</label>
                           <input 
                             type="number" min="0" max={myClass.totalIntermediates}
                             className="w-full bg-slate-800 border border-slate-600 p-2.5 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-xl font-bold text-white text-center shadow-inner"
                             value={attForm.inters}
                             onChange={e => setAttForm({...attForm, inters: parseInt(e.target.value) || 0})}
                           />
                           <span className="text-[10px] text-slate-500 block text-center mt-1 font-bold">/ {myClass.totalIntermediates}</span>
                         </div>
                         <div className="bg-blue-900/10 p-4 rounded-xl border border-blue-500/20 hover:bg-blue-900/20 transition-colors">
                           <label className="block text-[10px] font-bold text-blue-300 uppercase tracking-wider mb-2">Newcomers</label>
                           <input 
                             type="number" min="0"
                             className="w-full bg-slate-800 border border-blue-500/30 p-2.5 rounded-lg focus:ring-2 focus:ring-blue-400 outline-none text-xl font-bold text-blue-400 text-center shadow-inner"
                             value={attForm.newcomers}
                             onChange={e => setAttForm({...attForm, newcomers: parseInt(e.target.value) || 0})}
                           />
                         </div>
                       </div>

                       <div className="mb-8">
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Lecture Quality Rating</label>
                          <div className="flex items-center gap-6 bg-slate-900/50 p-5 rounded-xl border border-slate-700">
                            <span className="text-slate-500 text-xs font-bold uppercase">Poor</span>
                            <input 
                               type="range" min="1" max="10" 
                               value={attForm.rating} 
                               className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-primary"
                               onChange={e => setAttForm({...attForm, rating: parseInt(e.target.value)})}
                            />
                            <span className="text-slate-500 text-xs font-bold uppercase">Excellent</span>
                            <div className="bg-gradient-to-tr from-primaryDark to-primary text-white w-12 h-12 flex items-center justify-center rounded-2xl font-bold shadow-lg shadow-primary/30 text-lg border border-white/10">
                              {attForm.rating}
                            </div>
                          </div>
                       </div>

                       <div className="flex justify-end gap-4">
                          <button onClick={() => setSelectedSession(null)} className="px-6 py-2.5 text-slate-400 hover:bg-slate-800 rounded-xl font-bold transition">Cancel</button>
                          <button onClick={handleSubmitAttendance} className="px-8 py-2.5 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-500 shadow-lg shadow-emerald-900/30 transition-all transform hover:-translate-y-0.5">Submit Report</button>
                       </div>
                     </div>
                   )}
                 </div>
               </div>
             );
          })}
        </div>

        {/* Right: Stats Summary */}
        <div className="space-y-6">
           {/* Weekly Newcomer Tracking Section (Automated) */}
           <div className="glass-panel p-6 rounded-2xl shadow-lg border border-slate-700/50 hover:border-blue-500/30 transition-all duration-300 group">
             <h3 className="font-bold text-white mb-4 flex items-center gap-2 border-b border-slate-700 pb-3">
               <PlusCircle size={20} className="text-blue-400"/> Weekly Newcomers
             </h3>
             <div className="space-y-4">
               <p className="text-sm text-slate-400 font-medium">Total new students joined this week (aggregated from attendance).</p>
               <div className="flex items-center gap-4 bg-slate-900/40 p-3 rounded-xl border border-slate-800">
                 <div className="bg-blue-500/10 text-blue-400 text-4xl font-extrabold px-5 py-3 rounded-xl border border-blue-500/20 shadow-inner">
                    {weeklyNewcomersCount}
                 </div>
                 <div className="text-xs text-slate-500 font-medium leading-relaxed">
                    Automated count from verified session reports.
                 </div>
               </div>
             </div>
           </div>

           <div className="glass-panel p-6 rounded-2xl shadow-lg border border-slate-700/50 sticky top-24">
             <h3 className="font-bold text-white mb-6 flex items-center gap-2 border-b border-slate-700 pb-3"><PieChart size={20} className="text-primary"/> Class Performance</h3>
             
             <div className="space-y-8">
               <div>
                  <div className="flex justify-between text-sm mb-2 font-bold">
                    <span className="text-slate-400">Sessions Completed</span>
                    <span className="text-white">{classSessions.filter(s => s.status === ClassSessionStatus.COMPLETED).length} <span className="text-slate-500 text-xs font-normal">/ {classSessions.length}</span></span>
                  </div>
                  <div className="h-3 bg-slate-800 rounded-full overflow-hidden shadow-inner">
                    <div className="h-full bg-gradient-to-r from-primaryDark to-primary shadow-[0_0_10px_rgba(6,182,212,0.5)] transition-all duration-1000" style={{width: `${(classSessions.filter(s => s.status === ClassSessionStatus.COMPLETED).length / (classSessions.length || 1)) * 100}%`}}></div>
                  </div>
               </div>

               <div>
                  <div className="flex justify-between items-center bg-slate-900/50 p-4 rounded-xl border border-slate-700/50">
                    <span className="text-slate-400 text-sm font-bold">Avg Attendance</span>
                    <span className="font-extrabold text-2xl text-emerald-400">
                      {(classSessions.reduce((acc, s) => acc + (getStats(s).memberPerc as any / 1), 0) / (classSessions.filter(s=>s.status===ClassSessionStatus.COMPLETED).length || 1)).toFixed(0)}%
                    </span>
                  </div>
               </div>

               <div>
                 <h4 className="text-xs font-bold text-slate-500 uppercase mb-4 tracking-wider">Recent Ratings</h4>
                 <div className="space-y-3">
                    {classSessions.filter(s => s.status === ClassSessionStatus.COMPLETED).slice(0, 5).map(s => (
                      <div key={s.id} className="flex justify-between items-center text-sm p-3 bg-slate-900/40 rounded-xl border border-slate-700/30 hover:bg-slate-800/60 transition-colors">
                        <span className="text-slate-400 font-mono text-xs">{s.date}</span>
                        <div className="flex items-center gap-1.5 bg-slate-800 px-2 py-1 rounded-lg">
                          <Star size={10} className="fill-accent text-accent"/>
                          <span className="font-bold text-white">{s.rating}</span>
                        </div>
                      </div>
                    ))}
                 </div>
               </div>
             </div>
           </div>
        </div>
      </div>

      {/* HR Update Request Modal */}
      {showHrModal && (
        <div className="fixed inset-0 bg-slate-950/90 flex items-center justify-center z-50 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className="glass-panel p-8 rounded-3xl w-full max-w-md shadow-2xl border border-slate-700/50 animate-in zoom-in-95 duration-300">
             <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-blue-500/20 rounded-lg text-blue-400 border border-blue-500/20"><RefreshCw size={24}/></div>
                <h3 className="text-2xl font-bold text-white">Recommend Update</h3>
             </div>
             <p className="text-sm text-slate-400 mb-8 font-medium">
               Propose new strength numbers for <strong className="text-white">{myClass.name}</strong>. Admin approval required.
             </p>

             <div className="space-y-5">
                <div className="flex items-center justify-between bg-slate-900/50 p-3 rounded-xl border border-slate-700">
                   <label className="text-sm font-bold text-slate-300 ml-2">Executives</label>
                   <input 
                     type="number" min="0" 
                     className="bg-slate-800 border border-slate-600 rounded-lg p-2.5 text-white font-bold text-right focus:ring-2 focus:ring-accent outline-none w-24"
                     value={hrReqForm.executives}
                     onChange={e => setHrReqForm({...hrReqForm, executives: parseInt(e.target.value) || 0})}
                   />
                </div>
                <div className="flex items-center justify-between bg-slate-900/50 p-3 rounded-xl border border-slate-700">
                   <label className="text-sm font-bold text-slate-300 ml-2">Seniors</label>
                   <input 
                     type="number" min="0" 
                     className="bg-slate-800 border border-slate-600 rounded-lg p-2.5 text-white font-bold text-right focus:ring-2 focus:ring-primary outline-none w-24"
                     value={hrReqForm.seniors}
                     onChange={e => setHrReqForm({...hrReqForm, seniors: parseInt(e.target.value) || 0})}
                   />
                </div>
                <div className="flex items-center justify-between bg-slate-900/50 p-3 rounded-xl border border-slate-700">
                   <label className="text-sm font-bold text-slate-300 ml-2">Intermediates</label>
                   <input 
                     type="number" min="0" 
                     className="bg-slate-800 border border-slate-600 rounded-lg p-2.5 text-white font-bold text-right focus:ring-2 focus:ring-blue-500 outline-none w-24"
                     value={hrReqForm.inters}
                     onChange={e => setHrReqForm({...hrReqForm, inters: parseInt(e.target.value) || 0})}
                   />
                </div>
             </div>

             <div className="flex justify-end gap-3 mt-8 pt-4 border-t border-slate-700/50">
               <button onClick={() => setShowHrModal(false)} className="px-5 py-2.5 text-slate-400 hover:text-white font-bold transition hover:bg-slate-800 rounded-xl">Cancel</button>
               <button onClick={handleSubmitHrRecommendation} className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold flex items-center gap-2 shadow-lg shadow-blue-900/30 transition-all transform hover:-translate-y-0.5">
                 <Send size={16}/> Send Request
               </button>
             </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default ClassTeacherPanel;
