"use server";

import { revalidatePath } from "next/cache";
import {
  getUserByEmail,
  createUser,
  getUsers,
  deleteUser,
} from "@/lib/db";
import {
  getSessionUser,
  setSessionUser,
  clearSessionUser,
} from "@/lib/auth-utils";

export async function loginWithGoogleAction(idToken: string) {
  try {
    const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${idToken}`);
    if (!res.ok) {
      return { success: false, message: "Failed to verify Google Token with Google APIs." };
    }
    const tokenInfo = await res.json();
    const email = tokenInfo.email?.toLowerCase().trim();

    if (!email) {
      return { success: false, message: "No email returned from Google identity provider." };
    }

    // Check whitelist in database
    const user = await getUserByEmail(email);
    if (!user) {
      // If the email is the admin yvanmigisha@gmail.com, create it (failsafe)
      if (email === "yvanmigisha@gmail.com") {
        await createUser(email, "admin123", "admin");
        await setSessionUser(email, "admin");
        revalidatePath("/");
        return { success: true, user: { email, role: "admin" } };
      }
      return {
        success: false,
        message: `The account "${email}" is not whitelisted. Please contact the administrator.`,
      };
    }

    await setSessionUser(user.email, user.role);
    revalidatePath("/");
    return { success: true, user: { email: user.email, role: user.role } };
  } catch (e) {
    console.error("Google Auth Action Error:", e);
    return { success: false, message: "Server error occurred during Google sign-in." };
  }
}

export async function loginWithCredentialsAction(emailInput: string, passwordInput: string) {
  try {
    const email = emailInput.toLowerCase().trim();
    const user = await getUserByEmail(email);

    if (!user) {
      return { success: false, message: "Invalid email or credentials." };
    }

    if (user.password_hash !== passwordInput) {
      return { success: false, message: "Invalid email or credentials." };
    }

    await setSessionUser(user.email, user.role);
    revalidatePath("/");
    return { success: true, user: { email: user.email, role: user.role } };
  } catch (e) {
    console.error("Credentials Auth Action Error:", e);
    return { success: false, message: "Server error occurred during credentials sign-in." };
  }
}

export async function logoutAction() {
  await clearSessionUser();
  revalidatePath("/");
  return { success: true };
}

export async function getCurrentUserAction() {
  return await getSessionUser();
}

// ADMIN ACTIONS
export async function adminAddUserAction(emailInput: string, role: "admin" | "user", passwordInput?: string) {
  try {
    const admin = await getSessionUser();
    if (!admin || admin.role !== "admin") {
      return { success: false, message: "Unauthorized. Admin privileges required." };
    }

    const email = emailInput.toLowerCase().trim();
    if (!email) {
      return { success: false, message: "Email is required." };
    }

    const existing = await getUserByEmail(email);
    if (existing) {
      return { success: false, message: "User email already whitelisted." };
    }

    const password = passwordInput || "password123";
    await createUser(email, password, role);
    revalidatePath("/admin");
    return { success: true, message: `Successfully whitelisted "${email}" as a ${role}!` };
  } catch (e) {
    console.error("Admin Add User Error:", e);
    return { success: false, message: "Server error occurred while adding user." };
  }
}

export async function adminDeleteUserAction(id: number) {
  try {
    const admin = await getSessionUser();
    if (!admin || admin.role !== "admin") {
      return { success: false, message: "Unauthorized. Admin privileges required." };
    }

    // Get the user first to make sure we don't delete the main admin
    const usersList = await getUsers();
    const targetUser = usersList.find((u) => u.id === id);

    if (!targetUser) {
      return { success: false, message: "User not found." };
    }

    if (targetUser.email === "yvanmigisha@gmail.com") {
      return { success: false, message: "Critical admin account cannot be deleted!" };
    }

    await deleteUser(id);
    revalidatePath("/admin");
    return { success: true, message: `Successfully removed "${targetUser.email}" from whitelist!` };
  } catch (e) {
    console.error("Admin Delete User Error:", e);
    return { success: false, message: "Server error occurred while deleting user." };
  }
}

export async function adminGetUsersAction() {
  const admin = await getSessionUser();
  if (!admin || admin.role !== "admin") {
    throw new Error("Unauthorized. Admin privileges required.");
  }
  return await getUsers();
}
