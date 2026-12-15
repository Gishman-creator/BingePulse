"use client";

import { useContext, type ReactNode } from "react";
import { CategoryPreview, CategoryView } from "./category-view";
import { PreviewContext, recallCategory } from "./category-cache";

/**
 * The loading screen of a tab. If the tab was shown recently it shows that again straight away (stale-while-
 * revalidate, like React Query): the page is already there while the server sends the fresh list, which then takes its
 * place. New titles appear and removed ones disappear without the page going blank. Otherwise it is the usual skeleton.
 */
export function CachedCategoryLoading({ title, fallback }: { title: string; fallback: ReactNode }) {
  const cached = recallCategory(title);
  const preview = useContext(PreviewContext);
  if (!cached) return <>{fallback}</>;
  return preview ? <CategoryPreview {...cached} /> : <CategoryView {...cached} />;
}
