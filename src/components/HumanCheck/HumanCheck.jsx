import { useEffect, useRef } from "react";
import i18n from "../../i18n";

/**
 * Cloudflare Turnstile "verify you are human" box, for forms bots abuse (forgot password, sign-up codes).
 * Usually it ticks itself; sometimes it asks for one click.
 *
 * Pass a ref as `checkRef`; `await checkRef.current.getToken()` gives a fresh one-time token
 * (waits for the check to finish) and starts a new check for the next request.
 * `onReadyChange(true|false)` says when the check has passed, so the form can keep its button
 * off until then. If the check can't load at all (blocked network), it reports ready so nobody is
 * stuck; the server then refuses the request.
 */
const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || "0x4AAAAAAGsS5E_HvzwkfZCx";
const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const WAIT_MS = 15000;

let scriptPromise = null;
const loadScript = () => {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = SCRIPT_SRC;
      s.async = true;
      s.onload = () => resolve(window.turnstile);
      s.onerror = () => {
        scriptPromise = null;
        reject(new Error("Could not load the human check"));
      };
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
};

const HumanCheck = ({ checkRef, onReadyChange, className = "" }) => {
  const boxRef = useRef(null);
  const readyRef = useRef(onReadyChange);
  useEffect(() => {
    readyRef.current = onReadyChange;
  }, [onReadyChange]);
  const state = useRef({ widgetId: null, token: "", waiters: [], failed: false });

  useEffect(() => {
    const st = state.current;
    let cancelled = false;

    const settle = (token) => {
      st.token = token;
      readyRef.current?.(Boolean(token));
      if (token) {
        st.waiters.forEach((w) => w.resolve(token));
        st.waiters = [];
      }
    };

    loadScript()
      .then((turnstile) => {
        if (cancelled || !boxRef.current) return;
        st.widgetId = turnstile.render(boxRef.current, {
          sitekey: TURNSTILE_SITE_KEY,
          theme: "auto",
          language: i18n.language === "fr" ? "fr" : "en",
          callback: (token) => settle(token),
          "expired-callback": () => settle(""),
          "error-callback": () => {
            settle("");
            return false; // let Turnstile retry by itself
          },
        });
      })
      .catch(() => {
        // Blocked by the network or an ad blocker: send without a token, the server decides
        st.failed = true;
        readyRef.current?.(true);
        st.waiters.forEach((w) => w.resolve(""));
        st.waiters = [];
      });

    return () => {
      cancelled = true;
      if (st.widgetId != null && window.turnstile) {
        try { window.turnstile.remove(st.widgetId); } catch { /* already gone */ }
      }
      st.widgetId = null;
    };
  }, []);

  useEffect(() => {
    if (!checkRef) return;
    const st = state.current;
    checkRef.current = {
      /** A fresh token (waits for the check); "" if the check couldn't load or took too long */
      getToken: () => {
        const take = (token) => {
          // Tokens work once: start a new check for the next request
          st.token = "";
          readyRef.current?.(false);
          if (st.widgetId != null && window.turnstile) window.turnstile.reset(st.widgetId);
          return token;
        };
        if (st.token) return Promise.resolve(take(st.token));
        if (st.failed) return Promise.resolve("");
        return new Promise((resolve) => {
          const waiter = { resolve: (t) => { clearTimeout(timer); resolve(take(t)); } };
          const timer = setTimeout(() => {
            st.waiters = st.waiters.filter((w) => w !== waiter);
            resolve("");
          }, WAIT_MS);
          st.waiters.push(waiter);
        });
      },
    };
  }, [checkRef]);

  return <div ref={boxRef} className={`human-check ${className}`} style={{ display: "flex", justifyContent: "center", minHeight: 65, margin: "12px 0" }} />;
};

export default HumanCheck;
