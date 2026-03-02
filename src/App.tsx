import React, { useState, useEffect, useMemo } from 'react';
import { 
  Clock, 
  CheckCircle2, 
  Circle, 
  Bell, 
  BellOff, 
  MapPin, 
  ChevronRight,
  TrendingUp,
  Calendar as CalendarIcon,
  BarChart3,
  History,
  Flame,
  Trophy
} from 'lucide-react';
import { 
  Coordinates, 
  CalculationMethod, 
  PrayerTimes, 
  Prayer
} from 'adhan';
import { format, subDays, isSameDay, startOfDay, eachDayOfInterval } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell
} from 'recharts';

// --- Utilities ---
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const PRAYER_NAMES = {
  [Prayer.Fajr]: 'Fajr',
  [Prayer.Sunrise]: 'Sunrise',
  [Prayer.Dhuhr]: 'Dhuhr',
  [Prayer.Asr]: 'Asr',
  [Prayer.Maghrib]: 'Maghrib',
  [Prayer.Isha]: 'Isha',
};

const PRAYER_ORDER = [
  Prayer.Fajr,
  Prayer.Dhuhr,
  Prayer.Asr,
  Prayer.Maghrib,
  Prayer.Isha
];

type View = 'today' | 'stats' | 'history';

// --- Components ---

export default function App() {
  const [currentView, setCurrentView] = useState<View>('today');
  const [currentTime, setCurrentTime] = useState(new Date());
  const [coords, setCoords] = useState<Coordinates | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [progress, setProgress] = useState<Record<string, boolean>>(() => {
    const saved = localStorage.getItem('salah_progress');
    return saved ? JSON.parse(saved) : {};
  });

  // Update clock every second
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Get location
  useEffect(() => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setCoords(new Coordinates(position.coords.latitude, position.coords.longitude));
        },
        (error) => {
          console.error('Error getting location:', error);
          setLocationError('Using default location (Jakarta)');
          setCoords(new Coordinates(-6.2088, 106.8456));
        }
      );
    } else {
      setLocationError('Geolocation not supported. Using default (Jakarta)');
      setCoords(new Coordinates(-6.2088, 106.8456));
    }
  }, []);

  // Calculate prayer times
  const prayerTimes = useMemo(() => {
    if (!coords) return null;
    const date = new Date();
    const params = CalculationMethod.MuslimWorldLeague();
    return new PrayerTimes(coords, date, params);
  }, [coords]);

  const nextPrayer = prayerTimes?.nextPrayer();
  const nextPrayerTime = nextPrayer ? prayerTimes?.timeForPrayer(nextPrayer) : null;

  // Persist progress
  useEffect(() => {
    localStorage.setItem('salah_progress', JSON.stringify(progress));
  }, [progress]);

  const togglePrayer = (prayerName: string) => {
    const today = format(new Date(), 'yyyy-MM-dd');
    const key = `${today}_${prayerName}`;
    setProgress(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const isCompleted = (prayerName: string, date: Date = new Date()) => {
    const dateStr = format(date, 'yyyy-MM-dd');
    return !!progress[`${dateStr}_${prayerName}`];
  };

  const getDailyCompletionCount = (date: Date) => {
    return PRAYER_ORDER.filter(p => isCompleted(PRAYER_NAMES[p], date)).length;
  };

  // Stats Data
  const statsData = useMemo(() => {
    const last7Days = eachDayOfInterval({
      start: subDays(new Date(), 6),
      end: new Date()
    });

    return last7Days.map(date => ({
      name: format(date, 'EEE'),
      fullDate: format(date, 'yyyy-MM-dd'),
      count: getDailyCompletionCount(date)
    }));
  }, [progress]);

  const currentStreak = useMemo(() => {
    let streak = 0;
    let date = new Date();
    while (true) {
      const count = getDailyCompletionCount(date);
      if (count > 0) {
        streak++;
        date = subDays(date, 1);
      } else {
        // If it's today and count is 0, check yesterday
        if (isSameDay(date, new Date())) {
          date = subDays(date, 1);
          continue;
        }
        break;
      }
    }
    return streak;
  }, [progress]);

  const totalCompleted = Object.values(progress).filter(Boolean).length;

  const requestNotifications = async () => {
    if ('Notification' in window) {
      const permission = await Notification.requestPermission();
      setNotificationsEnabled(permission === 'granted');
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F5F5] text-[#1A1A1A] font-sans selection:bg-emerald-100 pb-24">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-white/80 backdrop-blur-md border-b border-black/5 px-6 py-4 flex justify-between items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Nurul Salah</h1>
          <p className="text-xs text-neutral-500 flex items-center gap-1">
            <MapPin size={10} />
            {locationError ? 'Jakarta, ID' : 'Current Location'}
          </p>
        </div>
        <button 
          onClick={requestNotifications}
          className={cn(
            "p-2 rounded-full transition-colors",
            notificationsEnabled ? "bg-emerald-50 text-emerald-600" : "bg-neutral-100 text-neutral-400"
          )}
        >
          {notificationsEnabled ? <Bell size={20} /> : <BellOff size={20} />}
        </button>
      </header>

      <main className="max-w-md mx-auto p-6">
        <AnimatePresence mode="wait">
          {currentView === 'today' && (
            <motion.div 
              key="today"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-6"
            >
              {/* Time Card */}
              <div className="bg-white rounded-3xl p-8 shadow-sm border border-black/5 relative overflow-hidden">
                <div className="relative z-10">
                  <div className="flex justify-between items-start mb-4">
                    <span className="text-xs font-semibold uppercase tracking-widest text-neutral-400">Current Time</span>
                    <Clock size={16} className="text-neutral-300" />
                  </div>
                  <div className="text-5xl font-light tracking-tighter mb-2">
                    {format(currentTime, 'HH:mm')}
                    <span className="text-xl ml-1 text-neutral-400 font-normal">{format(currentTime, 'ss')}</span>
                  </div>
                  <div className="text-sm text-neutral-500">
                    {format(currentTime, 'EEEE, d MMMM yyyy')}
                  </div>
                </div>
                
                {nextPrayer && (
                  <div className="mt-8 pt-6 border-t border-neutral-100 flex justify-between items-center">
                    <div>
                      <p className="text-xs text-neutral-400 uppercase tracking-wider mb-1">Next Prayer</p>
                      <p className="text-lg font-semibold text-emerald-600">{PRAYER_NAMES[nextPrayer]}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-neutral-400 uppercase tracking-wider mb-1">At</p>
                      <p className="text-lg font-medium">{nextPrayerTime ? format(nextPrayerTime, 'HH:mm') : '--:--'}</p>
                    </div>
                  </div>
                )}
                <div className="absolute -right-10 -top-10 w-40 h-40 bg-emerald-50 rounded-full blur-3xl opacity-50" />
              </div>

              {/* Progress Summary */}
              <div className="bg-white rounded-3xl p-6 shadow-sm border border-black/5">
                <div className="flex justify-between items-center mb-4">
                  <div className="flex items-center gap-2">
                    <TrendingUp size={18} className="text-emerald-500" />
                    <h2 className="font-semibold">Today's Progress</h2>
                  </div>
                  <span className="text-sm font-medium text-neutral-500">{getDailyCompletionCount(new Date())}/5</span>
                </div>
                <div className="w-full bg-neutral-100 h-2 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${(getDailyCompletionCount(new Date()) / 5) * 100}%` }}
                    className="h-full bg-emerald-500"
                  />
                </div>
              </div>

              {/* Prayer List */}
              <div className="space-y-3">
                <h2 className="font-semibold text-neutral-500 text-sm uppercase tracking-wider px-2">Prayer Times</h2>
                <div className="space-y-2">
                  {prayerTimes && PRAYER_ORDER.map((p, idx) => {
                    const name = PRAYER_NAMES[p];
                    const time = prayerTimes.timeForPrayer(p);
                    const completed = isCompleted(name);
                    const isNext = nextPrayer === p;

                    return (
                      <motion.div
                        key={name}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.05 }}
                        onClick={() => togglePrayer(name)}
                        className={cn(
                          "group flex items-center justify-between p-4 rounded-2xl cursor-pointer transition-all border",
                          completed 
                            ? "bg-emerald-50/50 border-emerald-100" 
                            : isNext 
                              ? "bg-white border-emerald-500 shadow-md scale-[1.02]" 
                              : "bg-white border-black/5 hover:border-neutral-200"
                        )}
                      >
                        <div className="flex items-center gap-4">
                          <div className={cn(
                            "w-10 h-10 rounded-xl flex items-center justify-center transition-colors",
                            completed ? "bg-emerald-500 text-white" : "bg-neutral-100 text-neutral-400 group-hover:bg-neutral-200"
                          )}>
                            {completed ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                          </div>
                          <div>
                            <p className={cn("font-semibold", completed && "text-emerald-700")}>{name}</p>
                            <p className="text-xs text-neutral-400">{format(time, 'hh:mm a')}</p>
                          </div>
                        </div>
                        <ChevronRight size={16} className="text-neutral-300" />
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}

          {currentView === 'stats' && (
            <motion.div 
              key="stats"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-6"
            >
              <h2 className="text-2xl font-bold tracking-tight mb-2">Performance</h2>
              
              {/* Stats Grid */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white p-6 rounded-3xl border border-black/5 shadow-sm">
                  <div className="flex items-center gap-2 text-orange-500 mb-2">
                    <Flame size={18} />
                    <span className="text-xs font-bold uppercase tracking-wider">Streak</span>
                  </div>
                  <div className="text-3xl font-bold">{currentStreak}</div>
                  <div className="text-xs text-neutral-400 mt-1">Days active</div>
                </div>
                <div className="bg-white p-6 rounded-3xl border border-black/5 shadow-sm">
                  <div className="flex items-center gap-2 text-emerald-500 mb-2">
                    <Trophy size={18} />
                    <span className="text-xs font-bold uppercase tracking-wider">Total</span>
                  </div>
                  <div className="text-3xl font-bold">{totalCompleted}</div>
                  <div className="text-xs text-neutral-400 mt-1">Prayers done</div>
                </div>
              </div>

              {/* Chart Card */}
              <div className="bg-white rounded-3xl p-6 shadow-sm border border-black/5">
                <h3 className="font-semibold mb-6 flex items-center gap-2">
                  <BarChart3 size={18} className="text-neutral-400" />
                  Weekly Activity
                </h3>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={statsData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                      <XAxis 
                        dataKey="name" 
                        axisLine={false} 
                        tickLine={false} 
                        tick={{ fontSize: 12, fill: '#A3A3A3' }} 
                        dy={10}
                      />
                      <YAxis hide domain={[0, 5]} />
                      <Tooltip 
                        cursor={{ fill: 'transparent' }}
                        content={({ active, payload }) => {
                          if (active && payload && payload.length) {
                            return (
                              <div className="bg-black text-white px-3 py-2 rounded-lg text-xs font-medium">
                                {payload[0].value} Prayers
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                      <Bar dataKey="count" radius={[6, 6, 0, 0]} barSize={32}>
                        {statsData.map((entry, index) => (
                          <Cell 
                            key={`cell-${index}`} 
                            fill={entry.count === 5 ? '#10B981' : entry.count > 0 ? '#34D399' : '#E5E5E5'} 
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Insights */}
              <div className="bg-emerald-600 rounded-3xl p-6 text-white relative overflow-hidden">
                <div className="relative z-10">
                  <h3 className="font-bold mb-2">Keep it up!</h3>
                  <p className="text-sm text-emerald-100 opacity-90">
                    You've completed {totalCompleted} prayers since you started. Consistency is the key to spiritual growth.
                  </p>
                </div>
                <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-white/10 rounded-full blur-2xl" />
              </div>
            </motion.div>
          )}

          {currentView === 'history' && (
            <motion.div 
              key="history"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-6"
            >
              <h2 className="text-2xl font-bold tracking-tight mb-2">History</h2>
              
              <div className="space-y-3">
                {eachDayOfInterval({
                  start: subDays(new Date(), 14),
                  end: new Date()
                }).reverse().map((date, idx) => {
                  const count = getDailyCompletionCount(date);
                  const isToday = isSameDay(date, new Date());

                  return (
                    <motion.div 
                      key={date.toISOString()}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.03 }}
                      className="bg-white p-4 rounded-2xl border border-black/5 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-4">
                        <div className={cn(
                          "w-12 h-12 rounded-xl flex flex-col items-center justify-center",
                          isToday ? "bg-emerald-500 text-white" : "bg-neutral-100 text-neutral-500"
                        )}>
                          <span className="text-[10px] font-bold uppercase">{format(date, 'MMM')}</span>
                          <span className="text-lg font-bold leading-none">{format(date, 'd')}</span>
                        </div>
                        <div>
                          <p className="font-bold text-sm">{format(date, 'EEEE')}</p>
                          <div className="flex gap-1 mt-1">
                            {PRAYER_ORDER.map(p => (
                              <div 
                                key={PRAYER_NAMES[p]}
                                className={cn(
                                  "w-1.5 h-1.5 rounded-full",
                                  isCompleted(PRAYER_NAMES[p], date) ? "bg-emerald-500" : "bg-neutral-200"
                                )}
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className={cn(
                          "text-xs font-bold px-2 py-1 rounded-full",
                          count === 5 ? "bg-emerald-100 text-emerald-700" : "bg-neutral-100 text-neutral-500"
                        )}>
                          {count}/5
                        </span>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white/90 backdrop-blur-lg border-t border-black/5 px-8 py-4 flex justify-around items-center z-20">
        <button 
          onClick={() => setCurrentView('today')}
          className={cn(
            "flex flex-col items-center gap-1 transition-all",
            currentView === 'today' ? "text-emerald-600 scale-110" : "text-neutral-400 hover:text-neutral-600"
          )}
        >
          <Clock size={22} strokeWidth={currentView === 'today' ? 2.5 : 2} />
          <span className="text-[10px] font-bold uppercase tracking-tighter">Today</span>
        </button>
        <button 
          onClick={() => setCurrentView('stats')}
          className={cn(
            "flex flex-col items-center gap-1 transition-all",
            currentView === 'stats' ? "text-emerald-600 scale-110" : "text-neutral-400 hover:text-neutral-600"
          )}
        >
          <TrendingUp size={22} strokeWidth={currentView === 'stats' ? 2.5 : 2} />
          <span className="text-[10px] font-bold uppercase tracking-tighter">Stats</span>
        </button>
        <button 
          onClick={() => setCurrentView('history')}
          className={cn(
            "flex flex-col items-center gap-1 transition-all",
            currentView === 'history' ? "text-emerald-600 scale-110" : "text-neutral-400 hover:text-neutral-600"
          )}
        >
          <History size={22} strokeWidth={currentView === 'history' ? 2.5 : 2} />
          <span className="text-[10px] font-bold uppercase tracking-tighter">History</span>
        </button>
      </nav>
    </div>
  );
}
