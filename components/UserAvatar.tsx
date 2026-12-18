"use client";
import { useState } from "react";

/**
 * The customer's Google profile photo (copied at each Google sign-in), or the first letter of their name when there is
 * none or it doesn't load. `className` sets size, shape and the letter's colours.
 */
export default function UserAvatar({ name, avatarUrl, className = "" }: { name: string; avatarUrl?: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (avatarUrl && !failed) {
    // Google's photo host can refuse requests that carry another site as referrer.
    return <img src={avatarUrl} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} className={`block object-cover ${className}`} />;
  }
  return <span className={`grid place-items-center ${className}`}>{name.charAt(0).toUpperCase()}</span>;
}
