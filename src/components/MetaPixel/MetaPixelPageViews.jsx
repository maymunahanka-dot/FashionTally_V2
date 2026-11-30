import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

/**
 * Meta Pixel: the app changes pages without reloading, so index.html only counts the
 * first page. This sends a PageView each time the page (path) changes after that.
 */
export default function MetaPixelPageViews() {
  const { pathname } = useLocation();
  // The first page is already counted by index.html
  const lastTracked = useRef(pathname);

  useEffect(() => {
    if (pathname === lastTracked.current) return;
    lastTracked.current = pathname;
    if (typeof window.fbq === "function") window.fbq("track", "PageView");
  }, [pathname]);

  return null;
}
