
import { AppState } from './types';

class ApiService {
  private storageKey = 'upohar_luxe_state';

  async fetchState(): Promise<AppState | null> {
    try {
      // Prioritize fetching from the server (Global Truth)
      const res = await fetch('/api/state').catch(() => null);
      if (res && res.ok) {
        const remoteData = await res.json();
        this.saveToLocal(remoteData); // Update local cache
        return remoteData;
      }

      // Fallback to local storage if server is offline/unreachable
      console.warn("Server unreachable, falling back to local storage.");
      const localData = localStorage.getItem(this.storageKey);
      if (localData) {
        return JSON.parse(localData);
      }

      return null;
    } catch (error) {
      console.warn("API Fetch Attempt Failed:", error);
      // Final fallback attempt
      const localData = localStorage.getItem(this.storageKey);
      if (localData) {
        return JSON.parse(localData);
      }
      return null;
    }
  }

  async syncFullState(state: AppState): Promise<void> {
    try {
      // Persist to local storage immediately
      this.saveToLocal(state);

      // Attempt to sync with backend in the background
      fetch('/api/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state)
      }).catch(err => console.debug("Background sync skipped (offline)"));
    } catch (error) {
      console.error("State Sync Error:", error);
    }
  }

  private saveToLocal(state: AppState) {
    localStorage.setItem(this.storageKey, JSON.stringify(state));
  }
}

export const api = new ApiService();
