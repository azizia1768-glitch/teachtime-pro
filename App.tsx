import React, { useState, useEffect } from 'react';
import { loadData, saveData } from './services/dataService';
import { User, ClassGroup, ScheduleItem, UserRole, HRRecommendation, HRLog, DateRange } from './types';
import AdminPanel from './components/AdminPanel';
import PrincipalPanel from './components/PrincipalPanel';
import TeacherPanel from './components/TeacherPanel';
import ClassTeacherPanel from './components/ClassTeacherPanel';
import SchedulerPanel from './components/SchedulerPanel';
import { LogIn, LogOut, Clock, Zap, User as UserIcon, Shield, Crown, GraduationCap, Calendar } from 'lucide-react';

function App() {
  const [dataLoaded, setDataLoaded] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [classes, setClasses] = useState<ClassGroup[]>([]);
  const [schedule, setSchedule] = useState<ScheduleItem[]>([]);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [hrRecommendations, setHrRecommendations] = useState<HRRecommendation[]>([]);
  const [hrLogs, setHrLogs] = useState<HRLog[]>([]);
  
  // Initialize HR Period (Default: Past 3 months to Today)
  const today = new Date();
  const pastDate = new Date();
  pastDate.setMonth(today.getMonth() - 3);
  
  const [hrDateRange, setHrDateRange] = useState<DateRange>({
    start: pastDate.toISOString().split('T')[0],
    end: today.toISOString().split('T')[0]
  });

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  
  // Login Form State (Single Code)
  const [loginCode, setLoginCode] = useState('');
  const [loginError, setLoginError] = useState('');

  // Init Async
  useEffect(() => {
    const init = async () => {
       const data = await loadData();
       setUsers(data.users);
       setClasses(data.classes);
       setSchedule(data.schedule);
       setSubjects(data.subjects);
       setHrRecommendations(data.hrRecs);
       setHrLogs(data.hrLogs);
       setDataLoaded(true);
    };
    init();
  }, []);

  // Persistence (Async Fire & Forget)
  useEffect(() => {
    if (dataLoaded) {
      saveData('app_users', users);
      saveData('app_classes', classes);
      saveData('app_schedule', schedule);
      saveData('app_subjects', subjects);
      saveData('app_hr_recs', hrRecommendations);
      saveData('app_hr_logs', hrLogs);
    }
  }, [users, classes, schedule, subjects, hrRecommendations, hrLogs, dataLoaded]);

  // Sync Current User when Users array changes (e.g. Status Update)
  useEffect(() => {
    if (currentUser) {
      const updatedUser = users.find(u => u.id === currentUser.id);
      if (updatedUser && (updatedUser.status !== currentUser.status || updatedUser.name !== currentUser.name)) {
        setCurrentUser(updatedUser);
      }
    }
  }, [users]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginCode.trim()) {
       setLoginError('Please enter an access code');
       return;
    }

    // Single Code Login - Password check removed
    const user = users.find(u => u.code.toUpperCase() === loginCode.trim().toUpperCase());
    
    if (user) {
      setCurrentUser(user);
      setLoginError('');
    } else {
      setLoginError('Invalid Access Code. Please check and try again.');
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setLoginCode('');
  };

  if (!dataLoaded) return <div className="flex h-screen items-center justify-center bg-darker text-primary animate-pulse font-bold">Loading TeachTime Database...</div>;

  if (!currentUser) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-darker relative overflow-hidden p-4">
        {/* Decorative background elements */}
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden z-0">
          <div className="absolute -top-[20%] -left-[10%] w-[70%] h-[70%] rounded-full bg-primary/10 blur-[100px] animate-pulse"></div>
          <div className="absolute bottom-[10%] right-[10%] w-[40%] h-[40%] rounded-full bg-accent/5 blur-[80px]"></div>
        </div>

        <div className="glass-panel p-8 md:p-10 rounded-3xl shadow-glass w-full max-w-md z-10 border border-slate-700/50">
          <div className="text-center mb-10">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-tr from-primaryDark to-primary text-white mb-6 shadow-glow transform hover:scale-105 transition-transform duration-500">
              <Clock size={42} strokeWidth={2.5} />
            </div>
            <h1 className="text-4xl font-extrabold text-white tracking-tight font-sans">
              TeachTime <span className="text-primary">Pro</span>
            </h1>
            <p className="text-slate-400 mt-3 text-sm font-medium">Smart Education Management Portal</p>
            {/* Version Badge for Build Verification */}
            <span className="inline-block mt-3 px-3 py-1 bg-emerald-500/10 text-emerald-400 text-xs font-bold rounded-full border border-emerald-500/20">
              v1.4 (Ready)
            </span>
          </div>
          
          <form onSubmit={handleLogin} className="space-y-6">
            <div className="group">
              <label className="block text-xs font-bold text-primary uppercase tracking-wider mb-2 group-focus-within:text-white transition-colors">Enter Access Code</label>
              <div className="relative">
                 <input 
                   type="text" 
                   className="w-full pl-10 pr-4 py-4 rounded-xl bg-slate-900/80 border border-slate-700 text-white focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all placeholder-slate-600 shadow-inner font-mono text-lg tracking-wide uppercase"
                   placeholder="e.g. ADM-88123"
                   value={loginCode}
                   onChange={e => setLoginCode(e.target.value)}
                 />
                 <UserIcon size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"/>
              </div>
            </div>
            
            {loginError && (
              <div className="flex items-center gap-2 text-red-400 text-sm bg-red-950/30 p-3 rounded-lg border border-red-900/50 animate-in fade-in slide-in-from-top-2">
                <Zap size={16} /> {loginError}
              </div>
            )}
            
            <button 
              type="submit" 
              className="w-full bg-gradient-to-r from-primaryDark to-primary hover:from-primary hover:to-cyan-400 text-white py-4 rounded-xl font-bold shadow-lg shadow-primary/20 flex items-center justify-center gap-2 transition-all transform hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98]"
            >
              <LogIn size={20} /> Login
            </button>
          </form>
          
          <div className="mt-8 pt-6 border-t border-slate-700/30">
             <p className="text-xs text-slate-500 font-medium text-center mb-3">Demo Login Credentials (Click to copy):</p>
             <div className="grid grid-cols-2 gap-2">
                <button onClick={() => setLoginCode('ADM-88123')} className="bg-slate-800/50 hover:bg-slate-800 p-2 rounded text-[10px] font-mono text-slate-300 border border-slate-700 flex items-center gap-2 transition"><Shield size={10} className="text-red-400"/> Admin: ADM-88123</button>
                <button onClick={() => setLoginCode('PRN-55001')} className="bg-slate-800/50 hover:bg-slate-800 p-2 rounded text-[10px] font-mono text-slate-300 border border-slate-700 flex items-center gap-2 transition"><Crown size={10} className="text-amber-400"/> Principal: PRN-55001</button>
                <button onClick={() => setLoginCode('TCH-99201')} className="bg-slate-800/50 hover:bg-slate-800 p-2 rounded text-[10px] font-mono text-slate-300 border border-slate-700 flex items-center gap-2 transition"><GraduationCap size={10} className="text-emerald-400"/> Teacher: TCH-99201</button>
                <button onClick={() => setLoginCode('SCH-33001')} className="bg-slate-800/50 hover:bg-slate-800 p-2 rounded text-[10px] font-mono text-slate-300 border border-slate-700 flex items-center gap-2 transition"><Calendar size={10} className="text-blue-400"/> Scheduler: SCH-33001</button>
             </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-darker text-slate-100 font-sans selection:bg-primary/30">
      {/* Top Navigation Bar */}
      <nav className="glass-panel sticky top-0 z-40 border-b border-slate-700/50 px-6 py-4 shadow-lg shadow-black/10 transition-all duration-300">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-3 group cursor-default">
            <div className="bg-gradient-to-tr from-primaryDark to-primary text-white p-2 rounded-lg shadow-lg shadow-primary/20 group-hover:scale-105 transition-transform">
              <Clock size={22} strokeWidth={2.5} />
            </div>
            <span className="font-extrabold text-xl text-white tracking-tight group-hover:text-primary transition-colors">
              TeachTime <span className="text-primary">Pro</span>
            </span>
          </div>
          <div className="flex items-center gap-6">
            <div className="text-right hidden sm:block">
               <p className="text-sm font-bold text-slate-200">{currentUser.name}</p>
               <div className="flex justify-end">
                 <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-800 text-primary px-2.5 py-0.5 rounded-full border border-primary/20 shadow-sm">
                   {currentUser.role.replace('_', ' ')}
                 </span>
               </div>
            </div>
            <button 
              onClick={handleLogout}
              className="bg-slate-800 hover:bg-red-950/30 hover:text-red-400 text-slate-400 p-2.5 rounded-xl transition-all border border-slate-700 hover:border-red-900/50 shadow-sm"
              title="Logout"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </nav>

      {/* Role Based Content */}
      <main className="relative z-0 pb-12">
        {/* Dynamic Background */}
        <div className="absolute top-0 inset-x-0 h-96 bg-gradient-to-b from-primary/5 to-transparent -z-10 pointer-events-none"></div>
        
        {(currentUser.role === UserRole.ADMIN || currentUser.role === UserRole.BRANCH_MANAGER) && (
          <AdminPanel 
            users={users} 
            classes={classes} 
            schedule={schedule}
            subjects={subjects}
            hrRecommendations={hrRecommendations}
            hrLogs={hrLogs}
            setUsers={setUsers} 
            setClasses={setClasses} 
            setSchedule={setSchedule} 
            setSubjects={setSubjects}
            setHrRecommendations={setHrRecommendations}
            setHrLogs={setHrLogs}
          />
        )}

        {currentUser.role === UserRole.PRINCIPAL && (
          <PrincipalPanel
            users={users}
            classes={classes}
            schedule={schedule}
            hrRecommendations={hrRecommendations}
            hrLogs={hrLogs}
            hrDateRange={hrDateRange}
            setClasses={setClasses}
            setHrRecommendations={setHrRecommendations}
            setHrLogs={setHrLogs}
            setHrDateRange={setHrDateRange}
            setSchedule={setSchedule}
          />
        )}
        
        {currentUser.role === UserRole.SCHEDULER && (
          <SchedulerPanel
            users={users}
            classes={classes}
            schedule={schedule}
            subjects={subjects}
            setSchedule={setSchedule}
          />
        )}
        
        {currentUser.role === UserRole.TEACHER && (
          <TeacherPanel 
            currentUser={currentUser}
            schedule={schedule}
            classes={classes}
            setSchedule={setSchedule}
            setUsers={setUsers}
            allUsers={users}
          />
        )}
        
        {currentUser.role === UserRole.CLASS_TEACHER && (
          <ClassTeacherPanel 
            currentUser={currentUser}
            schedule={schedule}
            classes={classes}
            users={users}
            setSchedule={setSchedule}
            hrRecommendations={hrRecommendations}
            setHrRecommendations={setHrRecommendations}
          />
        )}
      </main>
    </div>
  );
}

export default App;