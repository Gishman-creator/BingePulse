"use client";

import { useState, useEffect, useRef } from "react";
import { MediaWithWatchState } from "@/lib/types";
import { MediaCard } from "@/app/components/ui/media-card";

interface DraggableCategoryGridProps {
  items: MediaWithWatchState[];
  isLoggedIn: boolean;
  categoryKey: string;
  hoverTextClass?: string;
}

export function DraggableCategoryGrid({
  items,
  isLoggedIn,
  categoryKey,
  hoverTextClass = "group-hover:text-primary",
}: DraggableCategoryGridProps) {
  const [orderedItems, setOrderedItems] = useState<MediaWithWatchState[]>(items);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const lastSwapTimeRef = useRef<number>(0);

  // Synchronize and restore saved custom order from localStorage
  useEffect(() => {
    try {
      const storageKey = `bingepulse_order_${categoryKey}`;
      const savedOrderRaw = localStorage.getItem(storageKey);
      if (savedOrderRaw) {
        const savedIds: number[] = JSON.parse(savedOrderRaw);
        const itemMap = new Map(items.map((item) => [item.id, item]));

        const sorted: MediaWithWatchState[] = [];
        // Add items in saved order
        for (const id of savedIds) {
          const item = itemMap.get(id);
          if (item) {
            sorted.push(item);
            itemMap.delete(id);
          }
        }
        // Append any new items not in saved order
        itemMap.forEach((item) => sorted.push(item));
        setOrderedItems(sorted);
      } else {
        setOrderedItems(items);
      }
    } catch (e) {
      setOrderedItems(items);
    }
  }, [items, categoryKey]);

  const saveOrder = (newItems: MediaWithWatchState[]) => {
    try {
      const storageKey = `bingepulse_order_${categoryKey}`;
      const ids = newItems.map((item) => item.id);
      localStorage.setItem(storageKey, JSON.stringify(ids));
    } catch (e) {
      console.error("Failed to save order to localStorage", e);
    }
  };

  const handleDragStart = (index: number) => (e: React.DragEvent) => {
    if (!isLoggedIn) return;
    setDraggedIndex(index);
    lastSwapTimeRef.current = Date.now();
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", index.toString());
  };

  const handleDragOver = (index: number) => (e: React.DragEvent) => {
    if (!isLoggedIn) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";

    const now = Date.now();
    // Prevent boundary oscillation & rapid flashing by throttling swaps (min 220ms)
    if (draggedIndex !== null && draggedIndex !== index && now - lastSwapTimeRef.current > 220) {
      lastSwapTimeRef.current = now;
      setOrderedItems((prev) => {
        const updated = [...prev];
        const [movedItem] = updated.splice(draggedIndex, 1);
        updated.splice(index, 0, movedItem);
        return updated;
      });
      setDraggedIndex(index);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    if (!isLoggedIn) return;
    e.preventDefault();
    saveOrder(orderedItems);
    setDraggedIndex(null);
  };

  const handleDragEnd = () => {
    saveOrder(orderedItems);
    setDraggedIndex(null);
  };

  if (orderedItems.length === 0) return null;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5">
      {orderedItems.map((item, index) => (
        <div
          key={item.id}
          className="w-full transition-all duration-300 ease-out transform"
        >
          <MediaCard
            item={item}
            hoverTextClass={hoverTextClass}
            showDragHandle={isLoggedIn}
            isDraggable={isLoggedIn}
            onDragStart={handleDragStart(index)}
            onDragOver={handleDragOver(index)}
            onDrop={handleDrop}
            onDragEnd={handleDragEnd}
            isDragging={draggedIndex === index}
          />
        </div>
      ))}
    </div>
  );
}

