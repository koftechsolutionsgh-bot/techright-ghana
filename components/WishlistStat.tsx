"use client";
import { useEffect, useState } from "react";
import { useStore } from "./Providers";

export default function WishlistStat() {
  const { wishlist } = useStore();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return <>{mounted ? wishlist.length : 0}</>;
}
