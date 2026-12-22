"use client";

import { useLinkStatus } from "next/link";

/** Small pulse inside a Link while its page is loading. Out of flow so labels stay centred; the Link must be `relative`. */
export default function LinkPending() {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden
      className={`absolute right-1 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-current ${
        pending ? "animate-pulse opacity-100" : "opacity-0"
      }`}
    />
  );
}
