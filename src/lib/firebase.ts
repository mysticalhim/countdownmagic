import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
  signOut
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize Firebase App
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// Configure Google OAuth Provider
const provider = new GoogleAuthProvider();
// Required Scopes for reading and modifying calendar events
provider.addScope('https://www.googleapis.com/auth/calendar.readonly');
provider.addScope('https://www.googleapis.com/auth/calendar.events');

// In-memory token storage (Do not store in localStorage for security compliance)
let cachedAccessToken: string | null = null;
let isSigningIn = false;

// Custom callbacks for state synchronization
type AuthSuccessCallback = (user: User, token: string) => void;
type AuthFailureCallback = () => void;

let successHandler: AuthSuccessCallback | null = null;
let failureHandler: AuthFailureCallback | null = null;

// Initialize Auth listener
export const initAuth = (
  onAuthSuccess: AuthSuccessCallback,
  onAuthFailure: AuthFailureCallback
) => {
  successHandler = onAuthSuccess;
  failureHandler = onAuthFailure;

  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        successHandler(user, cachedAccessToken);
      } else {
        // If user is logged in but token was lost (e.g. page refresh),
        // we'll need them to sign in again to obtain a fresh access token,
        // unless it's managed via isSigningIn
        if (!isSigningIn) {
          cachedAccessToken = null;
          failureHandler();
        }
      }
    } else {
      cachedAccessToken = null;
      failureHandler();
    }
  });
};

// Sign in with Google Popup
export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    
    if (!credential?.accessToken) {
      throw new Error('Failed to retrieve access token from Google Sign-In.');
    }

    cachedAccessToken = credential.accessToken;
    
    if (successHandler) {
      successHandler(result.user, cachedAccessToken);
    }
    
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.error('Google Sign-In Error:', error);
    if (failureHandler) {
      failureHandler();
    }
    throw error;
  } finally {
    isSigningIn = false;
  }
};

// Retrieve token in-memory helper
export const getAccessToken = (): string | null => {
  return cachedAccessToken;
};

// Log Out
export const logout = async (): Promise<void> => {
  try {
    await signOut(auth);
    cachedAccessToken = null;
    if (failureHandler) {
      failureHandler();
    }
  } catch (error) {
    console.error('Logout error:', error);
  }
};
