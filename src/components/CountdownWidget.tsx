import { useState, useEffect, useRef } from 'react';
import { GoogleCalendarEvent } from '../types';
import { Play, Square, Plus, Minimize2, Settings, Wifi, Volume2, VolumeX, AlertCircle, Sparkles, Clock, ArrowLeft } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface CountdownWidgetProps {
  event: GoogleCalendarEvent;
  calendarName: string;
  calendarId: string;
  onExtend: (addMinutes: number) => Promise<void>;
  onBackToDashboard: () => void;
}

export default function CountdownWidget({
  event,
  calendarName,
  calendarId,
  onExtend,
  onBackToDashboard,
}: CountdownWidgetProps) {
  const [timeLeftMs, setTimeLeftMs] = useState<number>(0);
  const [totalDurationMs, setTotalDurationMs] = useState<number>(1);
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  
  // Extension confirmation states
  const [extMinutes, setExtMinutes] = useState<number | null>(null);
  const [isSubmittingExt, setIsSubmittingExt] = useState<boolean>(false);
  const [extSuccess, setExtSuccess] = useState<boolean>(false);
  const [extError, setExtError] = useState<string | null>(null);

  const audioContextRef = useRef<AudioContext | null>(null);
  const hasAlertedRef = useRef<boolean>(false);

  // Parse start / end dates
  const startStr = event.start.dateTime || event.start.date || '';
  const endStr = event.end.dateTime || event.end.date || '';
  const startDate = new Date(startStr);
  const endDate = new Date(endStr);

  // Initialize total duration once event changes
  useEffect(() => {
    const total = endDate.getTime() - startDate.getTime();
    setTotalDurationMs(total > 0 ? total : 1);
    hasAlertedRef.value = false; // Reset alert trigger on event change
  }, [event]);

  // High precision ticker interval (runs every 500ms to stay responsive)
  useEffect(() => {
    const tick = () => {
      const now = Date.now();
      const endMs = endDate.getTime();
      const startMs = startDate.getTime();
      const remaining = endMs - now;

      if (remaining <= 0) {
        setTimeLeftMs(0);
        setProgressPercent(100);
      } else {
        setTimeLeftMs(remaining);
        
        // Calculate progress percentage
        const elapsed = now - startMs;
        const percent = Math.min(100, Math.max(0, (elapsed / totalDurationMs) * 100));
        setProgressPercent(percent);

        // Sound alert system: trigger a subtle double beep at 1 minute (60,000ms) left
        if (remaining <= 60000 && remaining > 58000 && !hasAlertedRef.current) {
          triggerSubtleBeep();
          hasAlertedRef.current = true;
        }
      }
    };

    tick(); // Run immediately
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [endDate, startDate, totalDurationMs]);

  // Synthesis of subtle audio chime using high-precision Web Audio API
  const triggerSubtleBeep = () => {
    if (!soundEnabled) return;
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      
      const ctx = audioContextRef.current || new AudioContextClass();
      audioContextRef.current = ctx;

      // First beep
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(880, ctx.currentTime); // Pitch (A5 note)
      gain1.gain.setValueAtTime(0, ctx.currentTime);
      gain1.gain.linearRampToValueAtTime(0.15, ctx.currentTime + 0.05);
      gain1.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start();
      osc1.stop(ctx.currentTime + 0.26);

      // Second beep slightly offset
      setTimeout(() => {
        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(880, ctx.currentTime);
        gain2.gain.setValueAtTime(0, ctx.currentTime);
        gain2.gain.linearRampToValueAtTime(0.15, ctx.currentTime + 0.05);
        gain2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
        osc2.connect(gain2);
        gain2.connect(ctx.destination);
        osc2.start();
        osc2.stop(ctx.currentTime + 0.26);
      }, 300);

    } catch (err) {
      console.warn('Audio play block or unsupported browser:', err);
    }
  };

  // Human countdown translator
  const formatTimeRemaining = (ms: number) => {
    if (ms <= 0) return '00:00';
    const totalSecs = Math.floor(ms / 1000);
    const hours = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;

    const pad = (num: number) => num.toString().padStart(2, '0');

    if (hours > 0) {
      return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
    }
    return `${pad(mins)}:${pad(secs)}`;
  };

  const handleConfimExtension = async () => {
    if (!extMinutes) return;
    setIsSubmittingExt(true);
    setExtError(null);
    try {
      await onExtend(extMinutes);
      setExtSuccess(true);
      setTimeout(() => {
        setExtSuccess(false);
        setExtMinutes(null);
      }, 3000);
    } catch (err: any) {
      setExtError(err?.message || 'Unable to update. Please authenticate or check calendar lock.');
    } finally {
      setIsSubmittingExt(false);
    }
  };

  const isNearlyFinished = timeLeftMs > 0 && timeLeftMs < 120000; // Less than 2 minutes left
  
  return (
    <div className="flex flex-col items-center justify-between h-full w-full min-h-[360px] p-4 text-slate-800 bg-white border border-slate-200/80 rounded-2xl shadow-lg transition-all duration-300">
      
      {/* Header Info */}
      <div className="w-full flex justify-between items-center pb-2 border-b border-slate-100">
        <button 
          onClick={onBackToDashboard}
          id="btn-back-dashboard"
          className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 px-2 py-1 rounded-md hover:bg-slate-50 transition-colors"
        >
          <ArrowLeft size={13} />
          <span>Dashboard</span>
        </button>
        
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 text-[11px] font-medium text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-100 max-w-[120px] truncate">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
            <span className="truncate">{calendarName}</span>
          </div>

          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            id="btn-toggle-sound"
            className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-colors"
            title={soundEnabled ? 'Mute alert chime' : 'Enable alert chime'}
          >
            {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
          </button>
        </div>
      </div>

      {/* Main Core Meter View */}
      <div className="flex flex-col items-center justify-center py-6 w-full relative">
        {/* Dynamic Warning Alert for Looming Expiration */}
        <AnimatePresence>
          {isNearlyFinished && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="absolute top-1 text-[11px] font-semibold text-rose-600 bg-rose-50 border border-rose-100 rounded-md px-2.5 py-1 flex items-center gap-1.5"
            >
              <AlertCircle size={12} className="animate-bounce" />
              <span>Finishing soon! Extend event below.</span>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="text-center max-w-full px-2 mt-2">
          <h2 className="text-base font-bold text-slate-900 line-clamp-1 select-all" title={event.summary}>
            {event.summary || 'Focus Event'}
          </h2>
          <span className="text-[11px] text-slate-500 font-mono">
            {startDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
            {' - '}
            {endDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
          </span>
        </div>

        {/* Countdown Number Meter */}
        <div className="mt-4 flex flex-col items-center">
          <span className={`text-[46px] font-extrabold tracking-tighter font-mono select-all transition-all duration-300 ${isNearlyFinished ? 'text-rose-600 font-bold scale-105' : 'text-slate-900'}`}>
            {formatTimeRemaining(timeLeftMs)}
          </span>
          
          {/* Progress bar container */}
          <div className="w-60 h-2 bg-slate-100 rounded-full mt-2 overflow-hidden relative border border-slate-100">
            <div 
              style={{ width: `${progressPercent}%` }}
              className={`h-full transition-all duration-1000 ${isNearlyFinished ? 'bg-rose-500' : 'bg-slate-800'}`}
            />
          </div>
          
          <span className="text-[10px] text-slate-400 font-mono mt-1.5">
            {formatTimeRemaining(totalDurationMs - timeLeftMs)} elapsed ({Math.round(progressPercent)}%)
          </span>
        </div>
      </div>

      {/* Quick Actions Footer Panel: Extend +10 / +20 / +30 */}
      <div className="w-full bg-slate-50 p-2.5 rounded-xl border border-slate-100 flex flex-col items-center gap-2">
        {extMinutes === null ? (
          <div className="w-full">
            <div className="text-[11px] font-medium text-slate-500 text-center mb-1.5 flex items-center justify-center gap-1">
              <Clock size={11} />
              <span>Need more time? Extend in Google Calendar:</span>
            </div>
            
            <div className="grid grid-cols-3 gap-1.5">
              {[10, 20, 30].map((mins) => (
                <button
                  key={mins}
                  id={`btn-extend-${mins}`}
                  onClick={() => setExtMinutes(mins)}
                  disabled={timeLeftMs <= 0}
                  className="flex items-center justify-center gap-1 text-xs font-semibold py-1.5 px-2 bg-white hover:bg-slate-800 border border-slate-200 hover:border-slate-800 text-slate-700 hover:text-white rounded-lg shadow-xs hover:shadow-sm active:scale-95 disabled:opacity-50 disabled:pointer-events-none transition-all duration-150 cursor-pointer"
                >
                  <Plus size={12} />
                  <span>+{mins}m</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div 
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="w-full text-center py-1 flex flex-col gap-2"
            >
              {extSuccess ? (
                <div className="flex flex-col items-center justify-center p-1.5">
                  <div className="w-6 h-6 rounded-full bg-emerald-100 flex items-center justify-center mb-1">
                    <Sparkles size={12} className="text-emerald-600" />
                  </div>
                  <span className="text-xs font-semibold text-emerald-700">Extended successfully!</span>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-bold text-slate-800">
                    Extend Google Calendar event by {extMinutes} mins?
                  </span>
                  
                  {extError && (
                    <div className="text-[10px] text-rose-600 bg-rose-50 border border-rose-100 rounded px-2 py-1 max-h-12 overflow-y-auto">
                      {extError}
                    </div>
                  )}

                  <div className="flex justify-center gap-2">
                    <button
                      id="btn-cancel-ext"
                      onClick={() => setExtMinutes(null)}
                      disabled={isSubmittingExt}
                      className="px-3 py-1 bg-white hover:bg-slate-100 text-slate-600 text-xs font-medium border border-slate-200 rounded-md transition-colors disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      id="btn-confirm-ext"
                      onClick={handleConfimExtension}
                      disabled={isSubmittingExt}
                      className="px-3.5 py-1 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-md transition-colors shadow-xs active:scale-95 disabled:opacity-75 flex items-center gap-1.5"
                    >
                      {isSubmittingExt ? (
                        <span className="w-3 h-3 border-2 border-white/35 border-t-white rounded-full animate-spin"></span>
                      ) : null}
                      <span>Confirm Extend</span>
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </div>

    </div>
  );
}
