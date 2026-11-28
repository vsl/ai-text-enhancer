import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { en } from "./i18n/en"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Returns a user-friendly error message based on the error code.
 * Falls back to a generic message if the error code is not recognized.
 */
export function getErrorMessage(
  errorCode: string | undefined,
  messages: Readonly<Partial<Record<string, string>>> & { UNKNOWN_ERROR: string } = en.errors,
): string {
  return errorCode && Object.hasOwn(messages, errorCode)
    ? messages[errorCode] ?? messages.UNKNOWN_ERROR
    : messages.UNKNOWN_ERROR;
}
