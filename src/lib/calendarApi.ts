import { GoogleCalendarEvent } from '../types';

export interface CalendarListEntry {
  id: string;
  summary: string;
  primary?: boolean;
  description?: string;
  backgroundColor?: string;
  foregroundColor?: string;
}

/**
 * Fetch list of calendars available to the authenticated user
 */
export async function fetchCalendarList(accessToken: string): Promise<CalendarListEntry[]> {
  const url = 'https://www.googleapis.com/calendar/v3/users/me/calendarList';
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
  });

  if (!res.ok) {
    const errorDetails = await res.text();
    console.error('Fetch calendars failed:', errorDetails);
    throw new Error(`Failed to fetch calendars: ${res.statusText}`);
  }

  const data = await res.json();
  return data.items || [];
}

/**
 * Fetch events for a specific calendar ID in a given window of time
 */
export async function fetchEvents(
  accessToken: string,
  calendarId: string
): Promise<GoogleCalendarEvent[]> {
  // Pull events from 4 hours ago to 20 hours in the future to capture ongoing and today's tasks
  const timeMin = new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString();
  const timeMax = new Date(Date.now() + 20 * 60 * 60 * 1000).toISOString();

  const params = new URLSearchParams({
    timeMin,
    timeMax,
    singleEvents: 'true',
    orderBy: 'startTime',
  });

  const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
    calendarId
  )}/events?${params.toString()}`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!res.ok) {
    const errorDetails = await res.text();
    console.error(`Fetch events failed for calendar ${calendarId}:`, errorDetails);
    throw new Error(`Failed to fetch events: ${res.statusText}`);
  }

  const data = await res.json();
  return data.items || [];
}

/**
 * Extend an active calendar event's end time by a given duration of minutes
 */
export async function extendEventEndTime(
  accessToken: string,
  calendarId: string,
  eventId: string,
  addMinutes: number,
  currentEndTimeIso: string
): Promise<GoogleCalendarEvent> {
  const currentEndMs = new Date(currentEndTimeIso).getTime();
  // If the current system time is *already* past the original end time,
  // we base the extension from the current actual time to avoid extending into the past!
  const baseTimeMs = Math.max(currentEndMs, Date.now());
  const extendedEndTime = new Date(baseTimeMs + addMinutes * 60 * 1000);

  const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
    calendarId
  )}/events/${eventId}`;

  const res = await fetch(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      end: {
        dateTime: extendedEndTime.toISOString(),
      },
    }),
  });

  if (!res.ok) {
    const errorDetails = await res.text();
    console.error('Extend event end time failed:', errorDetails);
    throw new Error(`Failed to extend event end time: ${res.statusText}`);
  }

  return await res.json();
}
