export interface GoogleCalendarEvent {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  start: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  end: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  htmlLink?: string;
}

export interface UserSession {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

export interface CalendarListEntry {
  id: string;
  summary: string;
  primary?: boolean;
  description?: string;
  backgroundColor?: string;
  foregroundColor?: string;
}

export interface AppSettings {
  calendarId: string;
  theme: 'light' | 'dark';
}
