"use client";
import { useState } from "react";
import type { Product } from "@/lib/types";
import ProductVisual from "./ProductVisual";

export default function ProductGallery({ product: p }: { product: Product }) {
  const images = p.images ?? [];
  const [i, setI] = useState(0);
  return (
    <div>
      <div className="grid aspect-[4/3] place-items-center overflow-hidden rounded-xl bg-white ring-1 ring-gray-100">
        <ProductVisual image={images[i]} art={p.art} color={p.color} alt={p.name} className="h-full w-full" pad="p-6" />
      </div>
      {images.length > 1 && (
        <div className="mt-2 flex gap-2 overflow-x-auto no-scrollbar">
          {images.map((src, n) => (
            <button key={src} onClick={() => setI(n)} aria-label={`Photo ${n + 1}`} className={`h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-white ring-2 ${n === i ? "ring-brand" : "ring-gray-100"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" className="h-full w-full object-contain" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
