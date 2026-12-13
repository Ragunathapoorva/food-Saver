
import { supabase } from "./supabase";

export type UserRole = "donor" | "receiver";

export async function signUp(
  fullName: string,
  email: string,
  password: string,
  role: UserRole
) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        role
      }
    }
  });

  if (error) throw error;

  return data;
}

export async function signIn(
  email: string,
  password: string
) {
  const { data, error } =
    await supabase.auth.signInWithPassword({
      email,
      password
    });

  if (error) throw error;

  const { data: profile, error: profileError } =
    await supabase
      .from("profiles")
      .select("id, full_name, role")
      .eq("id", data.user.id)
      .single();

  if (profileError) throw profileError;

  return {
    user: data.user,
    profile
  };
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();

  if (error) throw error;
}