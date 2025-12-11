
import React, { useState } from 'react';
import { User, ScheduleItem, ClassSessionStatus, ClassGroup, TeacherStatus } from '../types';
import { Calendar, Clock, AlertTriangle, CheckCircle, Activity, Star, ChevronDown, X, List, Layout, GraduationCap } from 'lucide-react';

interface TeacherPanelProps {
  currentUser: User;
  schedule: ScheduleItem[];
  classes: ClassGroup[];
  setSchedule: (s: ScheduleItem[]) => void;
  setUsers: (u: User[]) => void;
  allUsers: User[]; 
}

const TeacherPanel: React.FC<TeacherPanelProps> = ({ currentUser, schedule, classes, setSchedule, setUsers, allUsers }) => {
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  // State for Flag Modal
  const [flagModalSessionId, setFlagModalSessionId] = useState<string | null>(null);
  const [flagReason, setFlagReason] = useState('');

  const mySchedule = schedule.filter(s => s.teacherId === currentUser.id);
  // Sort upcoming by date/time
  const upcomingClasses = mySchedule
    .filter(s => s.status === ClassSessionStatus.SCHEDULED)
    .sort((a, b) => new Date(`${a.date}T${a.time}`).getTime() - new Date(`${b.date}T${b.time}`).getTime());
    
  const completedClasses = mySchedule.filter(s => s.status === ClassSessionStatus.COMPLETED);
  
  // The immediate next class
  const nextClass = upcomingClasses.length > 0 ? upcomingClasses[0] : null;

  const avgRating = completedClasses.length 
    ? (completedClasses.reduce((acc, curr) => acc + (curr.rating || 0), 0) / completedClasses.length).toFixed(1) 
    : 'N/A';

  const updateStatus = (status: TeacherStatus) => {
    setUsers(allUsers.map(u => u.id === currentUser.id ? { ...u, status } : u));
  };

  const handleOpenFlagModal = (sessionId: string) => {
    setFlagModalSessionId(sessionId);
    setFlagReason('');
  };

  const submitFlag = () => {
    if (flagModalSessionId && flagReason.trim()) {
      setSchedule(schedule.map(s => 
        s.id === flagModalSessionId 
          ? { ...s, flagRaised: true, flagReason: flagReason } 
          : s
      ));
      setFlagModalSessionId(null);
      setFlagReason('');
    } else {
      alert("Please provide a reason for the emergency flag.");
    }
  };

  const getDayOfWeek = (dateStr: string) => {
    if (!dateStr) return '';
    const [year, month, day] = dateStr.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return date.toLocaleDateString('en-US', { weekday: 'long' });
  };

  return (
    <div className="max-w-5xl mx-auto p-4 md:p-8 font-sans">
      {/* 1. HEADER */}
      <header className="flex flex-col md:flex-row justify-between items-center mb-8 gap-6 glass-panel p-8 rounded-3xl shadow-lg border border-slate-700/50 animate-in fade-in slide-in-from-top-4 duration-700">
        <div>
          <h1 className="text-4xl font-extrabold text-white tracking-tight drop-shadow-sm">Hello, {currentUser.name}</h1>
          <p className="text-primary font-medium mt-1 flex items-center gap-2"><GraduationCap size={16}/> {currentUser.specialization || 'General'} Instructor</p>
        </div>
        
        <div className="flex items-center gap-4 bg-slate-900/40 p-3 rounded-2xl border border-slate-700/50 backdrop-blur-sm">
          <span className="text-sm text-slate-300 font-bold pl-2">Current Status</span>
          <div className="relative group">
            <select
              value={currentUser.status || TeacherStatus.ACTIVE}
              onChange={(e) => updateStatus(e.target.value as TeacherStatus)}
              className={`appearance-none py-2.5 pl-5 pr-12 rounded-xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-900 cursor-pointer transition-all shadow-md ${
                currentUser.status === TeacherStatus.ACTIVE
                  ? 'bg-emerald-500 text-white hover:bg-emerald-400 focus:ring-emerald-500' 
                  : 'bg-red-500 text-white hover:bg-red-400 focus:ring-red-500'
              }`}
            >
              <option value={TeacherStatus.ACTIVE}>Active</option>
              <option value={TeacherStatus.BUSY}>Busy</option>
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-white/90">
              <ChevronDown size={16} strokeWidth={3} />
            </div>
          </div>
        </div>
      </header>

      {/* 2. NEXT CLASS CARD */}
      <div className="mb-8 animate-in fade-in slide-in-from-bottom-4 duration-700 delay-100">
        <div className="glass-panel rounded-3xl shadow-lg border border-slate-700/50 overflow-hidden flex flex-col hover:shadow-glow transition-shadow duration-500">
          <div className="p-6 border-b border-slate-700/50 bg-gradient-to-r from-slate-900/60 to-slate-800/60 flex justify-between items-center backdrop-blur-md">
            <h2 className="text-xl font-bold flex items-center gap-2 text-white">
              <Clock className="text-primary" size={24} /> Next Class
            </h2>
            {nextClass && (
              <span className="bg-slate-800 text-primary text-xs font-bold px-3 py-1.5 rounded-full border border-primary/20 shadow-sm">
                {nextClass.date} • {nextClass.time}
              </span>
            )}
          </div>
          
          <div className="p-8 flex-1 flex flex-col justify-center bg-gradient-to-b from-transparent to-slate-900/30">
            {nextClass ? (
              <div className="space-y-8">
                <div>
                   <span className={`text-[10px] font-bold uppercase tracking-wide px-2.5 py-1 rounded-full mb-3 inline-block shadow-sm ${nextClass.flagRaised ? 'bg-red-500 text-white' : 'bg-emerald-500 text-white'}`}>
                      {nextClass.flagRaised ? 'Flag Raised' : 'Scheduled'}
                   </span>
                   <h3 className="text-4xl font-extrabold text-white tracking-tight">{classes.find(c => c.id === nextClass.classGroupId)?.name || 'Unknown Class'}</h3>
                   <div className="flex items-center gap-5 mt-4 text-slate-300 font-medium">
                      <div className="flex items-center gap-1.5 bg-slate-800/50 px-3 py-1.5 rounded-lg border border-slate-700">
                        <Calendar size={16} className="text-primary"/> 
                        {nextClass.date}
                        <span className="w-px h-4 bg-slate-600 mx-2"></span>
                        <span className="text-white font-bold">{getDayOfWeek(nextClass.date)}</span>
                      </div>
                      <div className="flex items-center gap-1.5 bg-slate-800/50 px-3 py-1.5 rounded-lg border border-slate-700"><Clock size={16} className="text-primary"/> {nextClass.time}</div>
                   </div>
                   {nextClass.flagRaised && (
                     <div className="flex items-start gap-3 mt-4 bg-red-950/30 p-4 rounded-xl border border-red-500/20">
                       <AlertTriangle className="text-red-400 shrink-0" size={20}/>
                       <div>
                         <p className="text-red-400 text-sm font-bold">Emergency Flag Active</p>
                         <p className="text-red-300/80 text-xs italic mt-1">"{nextClass.flagReason}"</p>
                       </div>
                     </div>
                   )}
                </div>

                {!nextClass.flagRaised ? (
                  <button 
                    onClick={() => handleOpenFlagModal(nextClass.id)}
                    className="w-full py-4 rounded-2xl border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white flex items-center justify-center gap-2 font-bold transition-all duration-300 shadow-sm hover:shadow-red-900/40"
                  >
                    <AlertTriangle size={20} /> I Cannot Attend (Raise Flag)
                  </button>
                ) : (
                  <div className="w-full py-4 rounded-2xl border border-slate-700 bg-slate-800/50 text-slate-500 flex items-center justify-center gap-2 font-bold cursor-not-allowed">
                     <CheckCircle size={20}/> Admin Notified
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-12">
                <div className="bg-slate-800/50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 text-slate-600 border border-slate-700">
                  <Layout size={40}/>
                </div>
                <h3 className="text-xl font-bold text-white mb-2">All Caught Up!</h3>
                <p className="text-slate-400 font-medium">No upcoming classes scheduled.</p>
              </div>
            )}
          </div>
          
          <div className="p-5 bg-slate-900/60 border-t border-slate-700/50 backdrop-blur-md">
             <button 
               onClick={() => setShowScheduleModal(true)}
               className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-bold transition-all flex items-center justify-center gap-2 border border-slate-600 hover:border-slate-500 shadow-sm"
             >
               <List size={18}/> View Full Schedule
             </button>
          </div>
        </div>
      </div>

      {/* 3, 4, 5. STATS GRID */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8 animate-in fade-in slide-in-from-bottom-4 duration-700 delay-200">
        
        {/* 3. Upcoming Classes */}
        <div className="glass-panel p-6 rounded-2xl shadow-lg border border-slate-700/50 relative overflow-hidden group hover:-translate-y-1 transition-transform hover:border-primary/30">
           <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity"><Calendar size={80}/></div>
           <h3 className="text-slate-400 text-xs uppercase font-bold tracking-wider flex items-center gap-2"><Calendar size={12}/> Upcoming Classes</h3>
           <p className="text-4xl font-extrabold text-white mt-3 relative z-10">{upcomingClasses.filter(s => !s.flagRaised).length}</p>
        </div>

        {/* 4. Classes Delivered */}
        <div className="glass-panel p-6 rounded-2xl shadow-lg border border-slate-700/50 relative overflow-hidden group hover:-translate-y-1 transition-transform hover:border-primary/30">
           <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity"><CheckCircle size={80}/></div>
           <h3 className="text-slate-400 text-xs uppercase font-bold tracking-wider flex items-center gap-2"><CheckCircle size={12}/> Classes Delivered</h3>
           <p className="text-4xl font-extrabold text-white mt-3 relative z-10">{completedClasses.length}</p>
        </div>

        {/* 5. My Rating */}
        <div className="bg-gradient-to-br from-primaryDark to-primary p-6 rounded-2xl shadow-lg text-white border border-primary/20 relative overflow-hidden group hover:-translate-y-1 transition-transform">
           <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity"><Star size={80}/></div>
           <h3 className="text-cyan-100 text-xs uppercase font-bold tracking-wider opacity-90 flex items-center gap-2"><Star size={12}/> My Rating</h3>
           <div className="flex items-center gap-3 mt-3 relative z-10">
             <div className="bg-white/20 p-2 rounded-lg backdrop-blur-sm">
                <Star className="fill-accent text-accent" size={28} />
             </div>
             <p className="text-5xl font-extrabold tracking-tight">{avgRating}</p>
           </div>
        </div>
      </div>

      {/* 6. RECENT HISTORY */}
      <div className="glass-panel rounded-3xl shadow-lg border border-slate-700/50 overflow-hidden flex flex-col animate-in fade-in slide-in-from-bottom-4 duration-700 delay-300">
        <div className="p-6 border-b border-slate-700/50 bg-slate-900/60 backdrop-blur-md">
           <h2 className="font-bold text-white text-xl flex items-center gap-2">
             <Activity className="text-emerald-500" size={24} /> Recent History
           </h2>
        </div>
        <div className="max-h-[500px] overflow-y-auto custom-scrollbar flex-1 bg-slate-900/20">
          {completedClasses.length === 0 && <div className="p-10 text-center text-slate-500 italic">No history available yet.</div>}
          {completedClasses.slice().reverse().map(session => (
            <div key={session.id} className="p-5 border-b border-slate-800 last:border-0 flex justify-between items-center hover:bg-slate-800/40 transition-colors group">
              <div>
                 <p className="font-bold text-slate-200 text-lg group-hover:text-primary transition-colors">{classes.find(c=>c.id === session.classGroupId)?.name}</p>
                 <p className="text-xs text-slate-500 mt-1 font-mono">{session.date}</p>
              </div>
              <div className="flex items-center gap-2 bg-emerald-950/30 px-3 py-1.5 rounded-xl border border-emerald-500/20 shadow-sm">
                 <Star size={16} className="text-accent fill-accent"/>
                 <span className="font-bold text-emerald-400 text-lg">{session.rating}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* FULL SCHEDULE MODAL */}
      {showScheduleModal && (
        <div className="fixed inset-0 bg-slate-950/90 flex items-center justify-center z-50 backdrop-blur-md p-4">
          <div className="glass-panel rounded-3xl w-full max-w-3xl shadow-2xl border border-slate-700/50 flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-300">
            <div className="p-6 border-b border-slate-700/50 flex justify-between items-center bg-slate-900/50 rounded-t-3xl">
              <div>
                <h3 className="text-2xl font-bold text-white flex items-center gap-2"><Calendar className="text-primary"/> Your Full Schedule</h3>
                <p className="text-sm text-slate-400 font-medium">All upcoming assigned classes.</p>
              </div>
              <button onClick={() => setShowScheduleModal(false)} className="p-2.5 hover:bg-slate-800 rounded-full transition text-slate-400 hover:text-white border border-transparent hover:border-slate-600"><X size={22}/></button>
            </div>
            
            <div className="overflow-y-auto custom-scrollbar p-6 bg-slate-900/30">
               {upcomingClasses.length === 0 ? (
                 <div className="flex flex-col items-center justify-center py-16 text-slate-500">
                    <Calendar size={48} className="opacity-20 mb-4"/>
                    <p>No upcoming classes found.</p>
                 </div>
               ) : (
                 <div className="space-y-4">
                   {upcomingClasses.map((session, idx) => (
                     <div key={session.id} className={`flex flex-col md:flex-row md:items-center justify-between p-5 rounded-2xl border transition-all shadow-sm ${session.flagRaised ? 'bg-red-950/20 border-red-500/30' : 'bg-slate-800/40 border-slate-700/50 hover:border-primary/40 hover:bg-slate-800/70'}`}>
                       <div className="flex items-center gap-5 mb-4 md:mb-0">
                          <div className={`w-16 h-auto py-2 rounded-2xl flex flex-col items-center justify-center border shadow-inner ${session.flagRaised ? 'bg-red-900/20 border-red-500/30' : 'bg-slate-900/60 border-slate-600'}`}>
                             <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wide">{new Date(session.date).toLocaleString('default', { month: 'short' })}</span>
                             <span className={`text-2xl font-extrabold leading-none my-0.5 ${session.flagRaised ? 'text-red-400' : 'text-white'}`}>{new Date(session.date).getDate()}</span>
                             <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wide">{new Date(session.date).toLocaleDateString('en-US', { weekday: 'short' })}</span>
                          </div>
                          <div>
                             <h4 className="font-bold text-white text-xl">{classes.find(c => c.id === session.classGroupId)?.name}</h4>
                             <div className="flex items-center gap-3 text-xs text-slate-400 mt-1">
                                <span className="flex items-center gap-1.5 font-medium bg-slate-900/50 px-2 py-0.5 rounded"><Clock size={12}/> {session.time}</span>
                                {session.flagRaised && <span className="text-red-400 font-bold bg-red-950/30 px-2 py-0.5 rounded border border-red-900/50 flex items-center gap-1"><AlertTriangle size={10}/> Flag Raised</span>}
                             </div>
                             {session.flagRaised && <p className="text-xs text-red-300 mt-2 italic border-l-2 border-red-500/50 pl-2">"{session.flagReason}"</p>}
                          </div>
                       </div>
                       
                       {!session.flagRaised ? (
                          <button 
                            onClick={() => handleOpenFlagModal(session.id)}
                            className="px-5 py-2.5 rounded-xl text-xs font-bold border border-red-500/30 text-red-400 hover:bg-red-500 hover:text-white transition-all flex items-center justify-center gap-2 shadow-sm"
                          >
                            <AlertTriangle size={16}/> Raise Flag
                          </button>
                       ) : (
                          <div className="px-5 py-2.5 text-xs font-bold text-slate-500 flex items-center justify-center gap-2 cursor-not-allowed bg-slate-900/50 rounded-xl border border-slate-800">
                             <CheckCircle size={16}/> Reported
                          </div>
                       )}
                     </div>
                   ))}
                 </div>
               )}
            </div>
            
            <div className="p-5 bg-slate-900/60 border-t border-slate-700/50 rounded-b-3xl flex justify-end backdrop-blur-md">
              <button onClick={() => setShowScheduleModal(false)} className="px-8 py-3 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl transition-all shadow-md border border-slate-600">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* FLAG REASON MODAL */}
      {flagModalSessionId && (
        <div className="fixed inset-0 bg-slate-950/90 flex items-center justify-center z-[60] backdrop-blur-md p-4">
           <div className="glass-panel p-8 rounded-3xl w-full max-w-md shadow-2xl border border-red-500/30 animate-in zoom-in-95 duration-200">
              <div className="flex flex-col items-center text-center mb-6">
                 <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mb-4 border border-red-500/20 shadow-glow-red">
                   <AlertTriangle className="text-red-500" size={32}/>
                 </div>
                 <h3 className="text-2xl font-bold text-white">Raise Emergency Flag</h3>
                 <p className="text-slate-400 text-sm mt-2 font-medium">
                   This will alert the administrator immediately. Please provide a valid reason.
                 </p>
              </div>
              
              <textarea 
                 className="w-full bg-slate-900/80 border border-slate-700 rounded-2xl p-4 text-white focus:ring-2 focus:ring-red-500 outline-none resize-none h-32 shadow-inner"
                 placeholder="e.g., Medical emergency, car breakdown..."
                 value={flagReason}
                 onChange={(e) => setFlagReason(e.target.value)}
              />

              <div className="flex justify-end gap-4 mt-8">
                 <button 
                   onClick={() => setFlagModalSessionId(null)} 
                   className="px-6 py-3 text-slate-400 font-bold hover:bg-slate-800 rounded-xl transition"
                 >
                   Cancel
                 </button>
                 <button 
                   onClick={submitFlag} 
                   className="px-8 py-3 bg-red-600 text-white font-bold rounded-xl hover:bg-red-500 shadow-lg shadow-red-900/30 transition-all transform hover:-translate-y-0.5"
                 >
                   Raise Flag
                 </button>
              </div>
           </div>
        </div>
      )}

    </div>
  );
};

export default TeacherPanel;
