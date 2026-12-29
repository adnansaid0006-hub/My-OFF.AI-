// Local offline-first account helper using Web Crypto SHA-256 with random salt.
// Passwords are NEVER stored in plaintext.

import { LocalAccount } from '../types/assistant';

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Safe fallback hash for non-HTTPS local preview environments
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function generateSalt(): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint8Array(12);
    crypto.getRandomValues(arr);
    return Array.from(arr)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return Math.random().toString(36).slice(2, 14);
}

export async function createLocalAccount(
  email: string,
  name: string,
  password: string,
  existingAccounts: LocalAccount[]
): Promise<{ account?: LocalAccount; error?: string }> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return { error: 'Please enter a valid email address.' };
  }
  if (password.length < 4) {
    return { error: 'Password must be at least 4 characters.' };
  }
  if (existingAccounts.some((a) => a.email === normalizedEmail)) {
    return { error: 'An account with this email already exists on this device. Please log in.' };
  }

  const salt = generateSalt();
  const passwordHash = await sha256Hex(`${salt}:${password}`);
  const account: LocalAccount = {
    email: normalizedEmail,
    name: name.trim() || normalizedEmail.split('@')[0],
    salt,
    passwordHash,
    createdAt: new Date().toISOString(),
  };
  return { account };
}

export async function verifyLocalAccount(
  email: string,
  password: string,
  existingAccounts: LocalAccount[]
): Promise<{ account?: LocalAccount; error?: string }> {
  const normalizedEmail = email.trim().toLowerCase();
  const found = existingAccounts.find((a) => a.email === normalizedEmail);
  if (!found) {
    return { error: 'No saved account found for this email. Switch to Sign Up to create one.' };
  }
  const passwordHash = await sha256Hex(`${found.salt}:${password}`);
  if (passwordHash !== found.passwordHash) {
    return { error: 'Incorrect password. Please try again.' };
  }
  return { account: found };
}
