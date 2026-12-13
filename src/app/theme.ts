const KEY = "cs-theme";

// Storage can be blocked (private mode, sandboxed frames); the theme still switches.
function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function toggleTheme(): void {
  const dark = document.documentElement.classList.toggle("dark");
  try {
    localStorage.setItem(KEY, dark ? "dark" : "light");
  } catch {
    // Not remembered for next time.
  }
}

// Dark is the default; only an explicit earlier choice changes it.
document.documentElement.classList.toggle("dark", read() !== "light");
