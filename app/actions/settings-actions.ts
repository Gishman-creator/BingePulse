"use server";

import { revalidatePath } from "next/cache";
import { getUserSettings, updateUserSettings, resetDatabase } from "@/lib/db";
import { UserSettings } from "@/lib/types";

export async function getUserSettingsAction(): Promise<UserSettings> {
  return getUserSettings();
}

export async function updateUserSettingsAction(data: Partial<UserSettings>) {
  const updated = updateUserSettings(data);
  revalidatePath("/");
  revalidatePath("/up-next");
  revalidatePath("/tracked-series");
  revalidatePath("/completed");
  revalidatePath("/radar");
  return { success: true, settings: updated };
}

export async function resetDatabaseAction() {
  resetDatabase();
  revalidatePath("/");
  revalidatePath("/up-next");
  revalidatePath("/tracked-series");
  revalidatePath("/completed");
  revalidatePath("/radar");
  return { success: true, message: "Watch history and tracked media have been reset." };
}
