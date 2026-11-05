import { useCallback, useRef } from "react";

const NEAR = 80; // this close to the bottom (px) still counts as reading the newest message

/**
 * Keeps a chat's message list on its newest message. Put `ref` on the box that scrolls: it opens at the bottom and
 * follows every new message or typing bubble, except while the reader has scrolled up to read older messages
 * (scrolling back down picks it up again). Only that box moves, never the page around it.
 * Call `toBottom()` when this person sends, so their own message always shows.
 */
export function useStickToBottom<T extends HTMLElement = HTMLDivElement>() {
  const box = useRef<T | null>(null);
  const pinned = useRef(true);

  const toBottom = useCallback(() => {
    pinned.current = true;
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, []);

  const ref = useCallback((el: T | null) => {
    box.current = el;
    if (!el) return;
    pinned.current = true;
    const follow = () => { if (pinned.current) el.scrollTop = el.scrollHeight; };
    const onScroll = () => { pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR; };
    follow();
    const changes = new MutationObserver(follow); // a message, answer or typing bubble was added or changed
    changes.observe(el, { childList: true, subtree: true, characterData: true });
    const resize = new ResizeObserver(follow); // the box got shorter, e.g. a phone keyboard opened
    resize.observe(el);
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => { changes.disconnect(); resize.disconnect(); el.removeEventListener("scroll", onScroll); box.current = null; };
  }, []);

  return { ref, toBottom };
}
