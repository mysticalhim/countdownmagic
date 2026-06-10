import { useState, useEffect } from 'react';
import { initAuth, googleSignIn, logout, getAccessToken } from './lib/firebase';
import { extendEventEndTime } from './lib/calendarApi';
import { GoogleCalendarEvent } from './types';
import CalendarList from './components/CalendarList';
import CountdownWidget from './components/CountdownWidget';
import { 
  Clock, 
  ExternalLink, 
  Info, 
  Layers, 
  Maximize2, 
  Minimize2, 
  Sparkles, 
  HelpCircle,
  TrendingUp,
  Cpu,
  Tv,
  CheckCircle2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [user, setUser] = useState<any | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState<boolean>(true);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Focus and countdown state
  const [selectedEvent, setSelectedEvent] = useState<GoogleCalendarEvent | null>(null);
  const [activeCalendarId, setActiveCalendarId] = useState<string>('primary');
  const [activeCalendarName, setActiveCalendarName] = useState<string>('Primary');
  
  // Widget Modes
  const [compactMode, setCompactMode] = useState<boolean>(false);
  const [showInstructions, setShowInstructions] = useState<boolean>(false);

  // Initialize auth state
  useEffect(() => {
    const unsubscribe = initAuth(
      (firebaseUser, accessToken) => {
        setUser(firebaseUser);
        setToken(accessToken);
        setNeedsAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
      }
    );

    return () => unsubscribe();
  }, []);

  // Log in with Google
  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthError(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setToken(result.accessToken);
        setUser(result.user);
        setNeedsAuth(false);
      }
    } catch (err: any) {
      console.error(err);
      setAuthError(err?.message || 'Access request was aborted or block by browser popup settings.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Sign out
  const handleLogout = async () => {
    await logout();
    setSelectedEvent(null);
    setCompactMode(false);
  };

  // Select event to trigger active countdown
  const handleSelectEvent = (event: GoogleCalendarEvent, calId: string, calName: string) => {
    setSelectedEvent(event);
    setActiveCalendarId(calId);
    setActiveCalendarName(calName);
  };

  // Safe Google Workspace API update execution
  const handleExtendEvent = async (minutesToAdd: number) => {
    if (!token || !selectedEvent) {
      throw new Error('No valid authentication token or event active.');
    }

    const currentEndIso = selectedEvent.end.dateTime || selectedEvent.end.date || '';
    
    // Call the calendar API endpoint to patch the event end time
    const updatedEvent = await extendEventEndTime(
      token,
      activeCalendarId,
      selectedEvent.id,
      minutesToAdd,
      currentEndIso
    );

    // Live update local event reference in the widget to recalculate timing instantly
    setSelectedEvent(updatedEvent);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center font-sans">
      
      {/* Floating Instructions Banner Tooltip */}
      <AnimatePresence>
        {showInstructions && (
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl relative"
            >
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-3">
                <Info size={16} className="text-slate-800" />
                <span>How to keep this Widget On Top</span>
              </h3>
              
              <div className="space-y-4 text-xs text-slate-600 leading-relaxed">
                <p>
                  Because web browsers run in a secure sandbox, pages cannot force themselves to float over desktop files or other programs natively. 
                  However, you can achieve a **perfect floating mini widget** on your laptop using these standard OS shortcuts:
                </p>
                <div className="space-y-2 border-l-2 border-slate-200 pl-3.5">
                  <div>
                    <span className="font-bold text-slate-800">1. Create a Pop-out Window:</span>
                    <p className="mt-0.5">Open this app inside AI Studio by clicking the <strong className="text-slate-950">"Open in a new tab"</strong> button, then size your web browser window down to its micro card-size.</p>
                  </div>
                  <div>
                    <span className="font-bold text-slate-800">2. Windows OS (Always on Top):</span>
                    <p className="mt-0.5">Press <kbd className="bg-slate-100 border border-slate-300 px-1 py-0.5 rounded text-[10px] font-mono">Win + G</kbd> to open Xbox Game Bar, pin this small browser window, and make it transparent! Alternatively, use Microsoft PowerToys' <strong className="text-slate-950">"Always on Top"</strong> utility (<kbd className="bg-slate-100 border border-slate-300 px-1 py-0.5 rounded text-[10px] font-mono">Win + Ctrl + T</kbd>).</p>
                  </div>
                  <div>
                    <span className="font-bold text-slate-800">3. Mac OS Pinning:</span>
                    <p className="mt-0.5">Use third-party free tools like <strong className="text-slate-950">Afloat</strong>, or open the widget in a Safari picture-in-picture session to snap it securely over your coding tools.</p>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setShowInstructions(false)}
                className="mt-5 w-full py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl"
              >
                Got it
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className={`w-full transition-all duration-300 ${compactMode ? 'max-w-[360px]' : 'max-w-2xl'} p-4 flex flex-col items-center justify-center`}>
        
        {/* Compact Mode Instructions Overlay Hint */}
        {selectedEvent && compactMode && (
          <div className="w-full flex justify-between items-center bg-slate-900/5 hover:bg-slate-900/10 transition-colors border border-slate-200 rounded-xl px-3 py-1.5 mb-2 text-[10px] text-slate-600">
            <span className="flex items-center gap-1">
              💡 <span className="font-medium">Scale browser down for desktop overlay!</span>
            </span>
            <button 
              onClick={() => setShowInstructions(true)}
              className="font-bold underline text-slate-700 hover:text-black cursor-pointer"
            >
              Get Floating Tips
            </button>
          </div>
        )}

        {/* Brand Header */}
        {!compactMode && (
          <div className="text-center mb-6">
            <div className="w-12 h-12 bg-slate-950 text-white rounded-2xl flex items-center justify-center mx-auto shadow-md mb-3.5">
              <Clock size={24} className="font-light" />
            </div>
            
            <h1 className="text-2xl font-black font-display text-slate-900 tracking-tight">
              Google Calendar Countdown
            </h1>
            
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto leading-normal">
              A high-precision, desktop-flexible productivity widget that displays real-time countdown clocks for scheduled calendar tasks. Update and extend sessions in one tap.
            </p>
          </div>
        )}

        {/* Conditional Stage Rendering */}
        <div className="w-full">
          {needsAuth ? (
            /* 1. Splendid Clean Splash Welcome Sign-In */
            <div className="w-full max-w-sm mx-auto bg-white border border-slate-200 rounded-2xl shadow-xl p-8 text-center space-y-6">
              <div className="space-y-2">
                <div className="inline-flex items-center justify-center px-2.5 py-1 text-[11px] font-bold text-slate-700 bg-slate-100 rounded-full">
                  <Sparkles size={11} className="mr-1 text-slate-900" />
                  <span>Secure Workspace Handshake</span>
                </div>
                <h3 className="text-base font-bold text-slate-900">Sign in with Google API</h3>
                <p className="text-xs text-slate-500 leading-normal">
                  To stream and sync your active calendar times, authorize access. Tokens are retained strictly in-memory.
                </p>
              </div>

              {authError && (
                <div className="text-xs text-rose-600 bg-rose-50 border border-rose-100 rounded-lg p-2.5 text-left leading-normal">
                  {authError}
                </div>
              )}

              {/* GSI Compliant Premium Button */}
              <button
                onClick={handleLogin}
                disabled={isLoggingIn}
                id="btn-google-sign-in"
                className="w-full flex items-center justify-center gap-3 bg-white hover:bg-slate-50 text-slate-700 font-semibold border border-slate-350 hover:border-slate-400 py-2.5 px-4 rounded-xl shadow-xs hover:shadow-sm active:scale-[0.98] transition-all disabled:opacity-75 disabled:pointer-events-none cursor-pointer"
              >
                {isLoggingIn ? (
                  <span className="w-4 h-4 border-2 border-slate-350 border-t-slate-800 rounded-full animate-spin"></span>
                ) : (
                  <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-4 h-4 shrink-0">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                  </svg>
                )}
                <span>Sign in with Google Session</span>
              </button>
            </div>
          ) : selectedEvent ? (
            /* 2. Active Countdown Timer Panel Screen */
            <div className="space-y-3">
              {/* Widget Layout Sizer Trigger bar */}
              <div className="flex justify-between items-center px-2 text-xs">
                <button
                  onClick={() => setShowInstructions(true)}
                  className="text-slate-500 hover:text-slate-800 font-semibold flex items-center gap-1"
                >
                  <HelpCircle size={13} />
                  <span>Pinning Tips</span>
                </button>

                <button
                  id="btn-toggle-compact"
                  onClick={() => setCompactMode(!compactMode)}
                  className="flex items-center gap-1.5 text-slate-600 hover:text-slate-900 font-semibold px-2.5 py-1 hover:bg-slate-200/50 rounded-lg transition-all border border-slate-200 bg-white"
                >
                  {compactMode ? (
                    <>
                      <Maximize2 size={12} />
                      <span>Regular Canvas</span>
                    </>
                  ) : (
                    <>
                      <Minimize2 size={12} />
                      <span>Compact Widget Size</span>
                    </>
                  )}
                </button>
              </div>

              <CountdownWidget
                event={selectedEvent}
                calendarId={activeCalendarId}
                calendarName={activeCalendarName}
                onExtend={handleExtendEvent}
                onBackToDashboard={() => setSelectedEvent(null)}
              />
            </div>
          ) : (
            /* 3. Core Dashboard for listing and source configuration */
            <div className="flex flex-col items-center">
              <CalendarList
                accessToken={token!}
                onSelectEvent={handleSelectEvent}
                onLogout={handleLogout}
                userEmail={user?.email || 'Authenticated GCal Session'}
              />
            </div>
          )}
        </div>

        {/* Minimal Compact footer copyright for spacing balance */}
        {!compactMode && (
          <div className="text-center mt-8 text-[11px] text-slate-400 font-medium">
            <span>Synchronized directly with standard Google Calendar V3 APIs</span>
          </div>
        )}

      </div>
    </div>
  );
}
