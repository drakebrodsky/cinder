import { useState, useEffect } from "react";

const CLIENT_ID_KEY = "cinder-presence-client-id";

function getClientId() {
  try {
    let id = localStorage.getItem(CLIENT_ID_KEY);
    if (!id || !/^[a-zA-Z0-9_-]{6,64}$/.test(id)) {
      id =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `cinder-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(CLIENT_ID_KEY, id);
    }
    return id;
  } catch {
    return `cinder-${Date.now()}`;
  }
}

export function usePresence() {
  const [state, setState] = useState({ online: 1, peak: 1, connected: false });

  useEffect(() => {
    let closed = false;
    const clientId = getClientId();
    const url = `/api/presence/stream?clientId=${encodeURIComponent(clientId)}`;
    const es = new EventSource(url);

    es.onopen = () => {
      if (!closed) setState((prev) => ({ ...prev, connected: true }));
    };

    es.onmessage = (event) => {
      if (closed) return;
      try {
        const data = JSON.parse(event.data);
        if (typeof data.online === "number") {
          setState({
            online: Math.max(1, data.online),
            peak: Math.max(1, data.peak || data.online),
            connected: true,
          });
        }
      } catch {}
    };

    es.onerror = () => {
      if (!closed) setState((prev) => ({ ...prev, connected: false }));
    };

    return () => {
      closed = true;
      es.close();
    };
  }, []);

  return state;
}
