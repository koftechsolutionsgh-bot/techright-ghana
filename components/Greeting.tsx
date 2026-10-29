"use client";
import { useEffect, useState } from "react";
import { useT } from "./I18n";

/** "Good morning/afternoon/evening, Ama", based on the visitor's own clock. */
export default function Greeting({ name }: { name: string }) {
  const t = useT();
  const [key, setKey] = useState("welcomeUser");
  useEffect(() => {
    const h = new Date().getHours();
    setKey(h < 12 ? "goodMorning" : h < 17 ? "goodAfternoon" : "goodEvening");
  }, []);
  return <>{t(key, { name })}</>;
}
