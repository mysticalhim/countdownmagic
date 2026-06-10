import { useState, useEffect, FormEvent } from 'react';
import { GoogleCalendarEvent, CalendarListEntry } from '../types';
import { fetchCalendarList, fetchEvents } from '../lib/calendarApi';
import { ArrowRight, RefreshCw, Calendar, Loader, Plus, Sparkles, AlertTriangle, ShieldCheck, Mail, Clock, HelpCircle, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface CalendarListProps {
  accessToken: string;
  onSelectEvent: (event: GoogleCalendarEvent, calendarId: string, calendarName: string) => void;
  onLogout: () => void;
  userEmail: string | null;
}

export default function CalendarList({
  accessToken,
  onSelectEvent,
  onLogout,
  userEmail,
}: CalendarListProps) {
  const [calendars, setCalendars] = useState<any[]>([]);
  const [selectedCalendarId, setSelectedCalendarId] = useState<string>('primary');
  const [customCalendarId, setCustomCalendarId] = useState<string>('');
  const [showCustomInput, setShowCustomInput] = useState<boolean>(false);
  
  const [events, setEvents] = useState<GoogleCalendarEvent[]>([]);
  
  // Loading & Error States
  const [loadingCal, setLoadingCal] = useState<boolean>(true);
  const [loadingEvents, setLoadingEvents] = useState<boolean>(false);
  const [errorCal, setErrorCal] = useState<string | null>(null);
  const [errorEvents, setErrorEvents] = useState<string | null>(null);

  // Quick Event Builder States
  const [showQuickCreator, setShowQuickCreator] = useState<boolean>(false);
  const [quickTitle, setQuickTitle] = useState<string>('');
  const [quickDuration, setQuickDuration] = useState<number>(30);
  const [isCreatingEvents, setIsCreatingEvents] = useState<boolean>(false);
  const [confirmingCreation, setConfirmingCreation] = useState<boolean>(false);

  // Load interactive calendar list on mount
  useEffect(() => {
    async function loadCalendars() {
      setLoadingCal(true);
      setErrorCal(null);
      try {
        const list = await fetchCalendarList(accessToken);
        setCalendars(list);
        
        // Find if a primary calendar exists or fallback to 'primary'
        const primaryCal = list.find(c => c.primary);
        if (primaryCal) {
          setSelectedCalendarId(primaryCal.id);
        }
      } catch (err: any) {
        console.error(err);
        setErrorCal(err?.message || 'Failed to pull Google Calendar list. Try refreshing or logging back in.');
      } finally {
        setLoadingCal(false);
      }
    }
    loadCalendars();
  }, [accessToken]);

  // Load events when calendar source changes
  const loadEvents = async (targetId: string) => {
    setLoadingEvents(true);
    setErrorEvents(null);
    try {
      const fetched = await fetchEvents(accessToken, targetId);
      setEvents(fetched);
    } catch (err: any) {
      console.error(err);
      setErrorEvents(`Unable to access calendar "${targetId}". Check if the calendar is shared with write/read privileges.`);
    } finally {
      setLoadingEvents(false);
    }
  };

  useEffect(() => {
    if (selectedCalendarId) {
      loadEvents(selectedCalendarId);
    }
  }, [selectedCalendarId, accessToken]);

  // Handle custom calendar manual submission
  const handleCustomCalendarSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!customCalendarId.trim()) return;
    setSelectedCalendarId(customCalendarId.trim());
  };

  // Get current active calendar name
  const getActiveCalendarName = () => {
    if (selectedCalendarId === 'primary') return 'Primary Calendar';
    const match = calendars.find(c => c.id === selectedCalendarId);
    return match ? match.summary : selectedCalendarId;
  };

  // Safe Workspace operation: Trigger quick event builder in calendar
  const handleQuickEventCreate = async () => {
    setConfirmingCreation(true);
  };

  const executeQuickEventCreate = async () => {
    setIsCreatingEvents(true);
    setConfirmingCreation(false);
    const summary = quickTitle.trim() || 'Focus Session';
    const now = new Date();
    const end = new Date(now.getTime() + quickDuration * 60 * 1000);

    try {
      const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(selectedCalendarId)}/events`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          summary,
          description: 'Quick focus block created via Google Calendar Countdown Widget.',
          start: {
            dateTime: now.toISOString(),
          },
          end: {
            dateTime: end.toISOString(),
          }
        })
      });

      if (!res.ok) {
        const txt = await res.text();
        throw new Error(`Google creation failed: ${txt}`);
      }

      const newEvent = await res.json();
      
      // Reset form
      setQuickTitle('');
      setShowQuickCreator(false);
      
      // Auto countdown the newly created event!
      onSelectEvent(newEvent, selectedCalendarId, getActiveCalendarName());
    } catch (err: any) {
      console.error(err);
      setErrorEvents(err?.message || 'Error occurred while creating your focus session block.');
    } finally {
      setIsCreatingEvents(false);
    }
  };

  // Filter events: find currently active ones or upcoming ones
  const activeEvents = events.filter(e => {
    const now = Date.now();
    const startStr = e.start.dateTime || e.start.date || '';
    const endStr = e.end.dateTime || e.end.date || '';
    if (!startStr || !endStr) return false;
    return new Date(startStr).getTime() <= now && new Date(endStr).getTime() > now;
  });

  const upcomingEvents = events.filter(e => {
    const now = Date.now();
    const startStr = e.start.dateTime || e.start.date || '';
    if (!startStr) return false;
    return new Date(startStr).getTime() > now;
  });

  return (
    <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-2xl shadow-xl p-6 transition-all duration-300">
      
      {/* Account Sub-Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-sm">
            {userEmail ? userEmail.charAt(0).toUpperCase() : '?'}
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wider">Sync Active</span>
            <span className="text-xs font-semibold text-slate-700 truncate max-w-[200px]" title={userEmail || ''}>
              {userEmail || 'Google Drive Sync'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => loadEvents(selectedCalendarId)}
            id="btn-refresh-events"
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-50 px-2.5 py-1.5 border border-slate-200 rounded-lg transition-colors cursor-pointer"
            title="Reload Calendar Data"
          >
            <RefreshCw size={12} className={loadingEvents ? 'animate-spin' : ''} />
            <span>Sync Live</span>
          </button>
          
          <button
            onClick={onLogout}
            id="btn-logout-gcal"
            className="text-xs font-semibold text-rose-600 hover:text-rose-950 px-2.5 py-1.5 transition-colors cursor-pointer"
          >
            Disconnect
          </button>
        </div>
      </div>

      {/* Main Form Fields for Selecting Calendar Sources */}
      <div className="space-y-4 mb-6">
        <div>
          <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5">
            Select Calendar Source
          </label>

          {loadingCal ? (
            <div className="flex items-center gap-2 py-2 text-xs text-slate-500 font-medium">
              <Loader size={12} className="animate-spin" />
              <span>Fetching calendars listed for your email...</span>
            </div>
          ) : errorCal ? (
            <div className="text-xs text-rose-600 bg-rose-50 border border-rose-100 rounded-lg p-2 flex items-center gap-2">
              <AlertTriangle size={12} className="shrink-0" />
              <span>{errorCal}</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {/* Loaded list cards */}
              {calendars.filter(c => c.id).slice(0, 4).map((cal) => (
                <button
                  key={cal.id}
                  id={`btn-select-cal-${cal.id}`}
                  onClick={() => {
                    setSelectedCalendarId(cal.id);
                    setShowCustomInput(false);
                  }}
                  className={`flex flex-col items-start p-2.5 rounded-xl border text-left transition-all ${
                    selectedCalendarId === cal.id && !showCustomInput
                      ? 'border-slate-800 bg-slate-900 text-white'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-1.5 w-full">
                    <span 
                      className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/20" 
                      style={{ backgroundColor: cal.backgroundColor || '#cbd5e1' }}
                    />
                    <span className="text-xs font-bold truncate max-w-[200px]">{cal.summary || 'Shared Calendar'}</span>
                    {cal.primary && (
                      <span className="ml-auto text-[8px] uppercase font-mono px-1 rounded bg-slate-100 text-slate-800 select-none">
                        Main
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-400 mt-1 truncate max-w-[240px]">
                    {cal.id}
                  </span>
                </button>
              ))}

              {/* Manual Custom Calendar Target */}
              <button
                id="btn-toggle-custom-cal"
                onClick={() => setShowCustomInput(!showCustomInput)}
                className={`flex flex-col items-start p-2.5 rounded-xl border text-left transition-all ${
                  showCustomInput
                    ? 'border-slate-800 bg-slate-900 text-white'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <Mail size={12} className="text-slate-400" />
                  <span className="text-xs font-bold">Custom Calendar Email</span>
                </div>
                <span className="text-[10px] text-slate-400 mt-1">
                  Type alternate calendar ID
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Custom Calendar Email Submit Panel */}
        <AnimatePresence>
          {showCustomInput && (
            <motion.form
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              onSubmit={handleCustomCalendarSubmit}
              className="overflow-hidden"
            >
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 flex gap-2">
                <input
                  type="email"
                  id="input-custom-cal"
                  value={customCalendarId}
                  onChange={(e) => setCustomCalendarId(e.target.value)}
                  placeholder="e.g. deepak@heartfulness.org"
                  className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs w-full focus:outline-hidden focus:ring-1 focus:ring-slate-400"
                />
                <button
                  type="submit"
                  id="btn-submit-custom-cal"
                  className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold py-1.5 px-3 rounded-lg flex items-center gap-1 cursor-pointer"
                >
                  Apply
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </div>

      {/* Primary Actions or Active Events Container */}
      <div className="space-y-4">
        {loadingEvents ? (
          <div className="p-10 border border-slate-100 rounded-xl bg-slate-50 flex flex-col items-center justify-center gap-2">
            <span className="w-5 h-5 border-2 border-slate-350 border-t-slate-900 rounded-full animate-spin"></span>
            <span className="text-xs font-semibold text-slate-500">Syncing database events calendar...</span>
          </div>
        ) : errorEvents ? (
          <div className="p-6 border border-rose-100 rounded-xl bg-rose-50 text-rose-800 space-y-2">
            <div className="flex items-center gap-2 font-bold text-xs">
              <AlertTriangle className="text-rose-600 shrink-0" size={14} />
              <span>Authentication or Access Barrier</span>
            </div>
            <p className="text-[11px] text-rose-700/90 leading-normal">
              {errorEvents}
            </p>
            <div className="text-[10px] text-slate-500 leading-normal pt-1.5 border-t border-rose-100 bg-white/40 p-2 rounded">
              💡 **Fix checklist**: Ensure your Google account has permission to read/write events on `{selectedCalendarId}`. If it's a separate email accounts' primary calendar, they must go to **Calendar Settings &gt; Share with specific people/groups** and grant you "Make changes to events" permissions!
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            
            {/* 1. Active Ongoing Event Panel */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  Active Countdown Source
                </span>
                
                <span className="text-[10px] font-mono text-slate-400">
                  Target: {selectedCalendarId}
                </span>
              </div>

              {activeEvents.length > 0 ? (
                <div className="space-y-2">
                  {activeEvents.map((event) => (
                    <div
                      key={event.id}
                      className="p-4 rounded-xl border border-emerald-100 bg-emerald-50/50 hover:bg-emerald-50 hover:border-emerald-200 transition-colors flex items-center justify-between"
                    >
                      <div className="max-w-[70%]">
                        <span className="inline-block text-[9px] uppercase font-extrabold tracking-widest text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded mb-1.5">
                          In Progress
                        </span>
                        <h4 className="text-xs font-bold text-slate-950 truncate line-clamp-1">{event.summary || 'Untitled Session'}</h4>
                        <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                          Ends: {new Date(event.end.dateTime || event.end.date || '').toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                        </p>
                      </div>
                      
                      <button
                        onClick={() => onSelectEvent(event, selectedCalendarId, getActiveCalendarName())}
                        id={`btn-countdown-active-${event.id}`}
                        className="flex items-center gap-1 text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white py-1.5 px-3 rounded-lg border border-slate-900 hover:border-slate-800 transition-all cursor-pointer"
                      >
                        <span>Start Countdown</span>
                        <ArrowRight size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50 flex flex-col items-center gap-1">
                  <span className="text-xs font-medium text-slate-600">No active events are scheduled on Google Calendar currently.</span>
                  
                  {/* Option to create dynamic mock/custom event immediately */}
                  <button
                    onClick={() => setShowQuickCreator(true)}
                    id="btn-trigger-quick-creator"
                    className="mt-1.5 flex items-center gap-1.5 text-[11px] font-bold text-slate-800 hover:text-black bg-white hover:bg-slate-50 border border-slate-200 px-3 py-1 rounded-md transition-all cursor-pointer"
                  >
                    <Plus size={12} />
                    <span>Create Live Focus Block</span>
                  </button>
                </div>
              )}
            </div>

            {/* Quick Session Creator (Form overlay inline) */}
            <AnimatePresence>
              {showQuickCreator && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="bg-slate-50 p-4 border border-slate-100 rounded-xl relative space-y-3"
                >
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1">
                      <Sparkles size={12} className="text-amber-500 font-bold" />
                      Add Quick Focus Block to GCal
                    </span>
                    <button
                      onClick={() => setShowQuickCreator(false)}
                      id="btn-close-quick-creator"
                      className="text-[10px] font-semibold text-slate-400 hover:text-slate-600"
                    >
                      Dismiss
                    </button>
                  </div>

                  <div className="space-y-2">
                    <div>
                      <input
                        type="text"
                        id="quick-focus-title"
                        value={quickTitle}
                        onChange={(e) => setQuickTitle(e.target.value)}
                        placeholder="e.g. Call Client Feedback / Task focus"
                        className="bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs w-full placeholder:text-slate-400"
                      />
                    </div>

                    <div>
                      <span className="block text-[10px] text-slate-400 font-bold mb-1">Session Duration:</span>
                      <div className="flex gap-2">
                        {[15, 30, 45, 60, 90].map((mins) => (
                          <button
                            key={mins}
                            type="button"
                            id={`btn-duration-sel-${mins}`}
                            onClick={() => setQuickDuration(mins)}
                            className={`px-2 py-1 rounded text-[10px] font-bold border transition-all ${
                              quickDuration === mins
                                ? 'bg-slate-900 border-slate-900 text-white'
                                : 'bg-white border-slate-200 text-slate-700'
                            }`}
                          >
                            {mins}m
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={handleQuickEventCreate}
                    id="btn-create-gcal-block"
                    className="w-full flex items-center justify-center gap-1 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs py-1.5 rounded-lg cursor-pointer transition-colors"
                  >
                    <span>Create and Start Countdown</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Confirmation dialog for Workspace mutations */}
            <AnimatePresence>
              {confirmingCreation && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
                  <motion.div 
                    initial={{ scale: 0.95, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.95, opacity: 0 }}
                    className="bg-white border border-slate-200 rounded-2xl max-w-sm w-full p-4 shadow-2xl text-center space-y-3"
                  >
                    <div className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center mx-auto text-slate-900">
                      <Calendar size={18} />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900">Create Event in Google Calendar?</h4>
                      <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                        This will register a new event <strong>"{quickTitle || 'Focus Session'}"</strong> for <strong>{quickDuration} minutes</strong> on your calendar <strong>{selectedCalendarId}</strong>.
                      </p>
                    </div>
                    <div className="flex gap-2 pt-2">
                      <button
                        onClick={() => setConfirmingCreation(false)}
                        className="w-full py-1.5 border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-600 rounded-lg"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={executeQuickEventCreate}
                        className="w-full py-1.5 bg-slate-900 hover:bg-slate-800 text-xs font-bold text-white rounded-lg flex items-center justify-center gap-1.5"
                      >
                        Confirm Sync
                      </button>
                    </div>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>

            {/* 2. Upcoming Scheduled Events List */}
            <div>
              <span className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-2.5">
                Upcoming Events Today / Tomorrow
              </span>

              {upcomingEvents.length > 0 ? (
                <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-xl bg-slate-50/20 pr-1 select-all">
                  {upcomingEvents.map((event) => {
                    const dt = new Date(event.start.dateTime || event.start.date || '');
                    return (
                      <div
                        key={event.id}
                        className="py-2.5 px-3 hover:bg-slate-50 transition-colors flex items-center justify-between"
                      >
                        <div className="max-w-[70%]">
                          <h4 className="text-xs font-bold text-slate-800 truncate" title={event.summary}>
                            {event.summary || 'Meeting block'}
                          </h4>
                          <span className="text-[10px] text-slate-500 font-mono block mt-0.5">
                            {dt.toLocaleDateString([], { month: 'short', day: 'numeric' })}
                            {' @ '}
                            {dt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                          </span>
                        </div>
                        
                        <button
                          onClick={() => onSelectEvent(event, selectedCalendarId, getActiveCalendarName())}
                          id={`btn-countdown-upcoming-${event.id}`}
                          className="flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-slate-900 hover:bg-white border border-slate-200 hover:border-slate-300 py-1 px-2.5 rounded-md transition-all cursor-pointer"
                        >
                          <span>Countdown</span>
                          <ChevronRight size={11} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-4 text-center border border-slate-100 rounded-xl bg-slate-50/50 text-xs font-medium text-slate-400">
                  No upcoming events scheduled.
                </div>
              )}
            </div>

          </div>
        )}
      </div>

    </div>
  );
}
