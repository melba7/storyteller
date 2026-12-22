// LOFI-FORK: failures of a download or an import in plain words (see FORK.md).

/** Expo puts the name of the native function that failed in front of what went wrong. */
export function plainReason(failure: string) {
  return failure.replace(
    /Calling the '\w+' function has failed\s*→ Caused by: /g,
    "",
  )
}
