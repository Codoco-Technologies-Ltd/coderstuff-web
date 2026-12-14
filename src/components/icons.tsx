const paths = {
  home: "M3 11l9-8 9 8v8a2 2 0 01-2 2h-4v-6H9v6H5a2 2 0 01-2-2z",
  people:
    "M9 4a4 4 0 110 8 4 4 0 010-8zM2 21c0-5 3-7 7-7s7 2 7 7zM16 4a4 4 0 010 8zM17 14c4 0 5 3 5 7h-4c0-3 0-5-1-7z",
  clock: "M12 2a10 10 0 100 20 10 10 0 000-20zm-1 4h2v5.6l3.5 2.1-1 1.7-4.5-2.7z",
  wallet:
    "M5 5h13a3 3 0 013 3v9a3 3 0 01-3 3H6a3 3 0 01-3-3V7a2 2 0 012-2zm10 7a1.5 1.5 0 100 3h3v-3z",
  chart: "M3 11h4v10H3zM10 3h4v18h-4zM17 8h4v13h-4z",
  menu: "M3 5h18v2.5H3zM3 10.75h18v2.5H3zM3 16.5h18V19H3z",
  close:
    "M6.4 4.6L12 10.2l5.6-5.6 1.8 1.8L13.8 12l5.6 5.6-1.8 1.8L12 13.8l-5.6 5.6-1.8-1.8L10.2 12 4.6 6.4z",
  shield: "M12 2l8 3v6c0 5-3.500 9-8 11-4.500-2-8-6-8-11V5z",
  list: "M4 4h3v3H4zM9 4h11v3H9zM4 10.500h3v3H4zM9 10.500h11v3H9zM4 17h3v3H4zM9 17h11v3H9z",
  check: "M12 2a10 10 0 100 20 10 10 0 000-20zm-1.3 14.3L6.4 12l1.8-1.8 2.5 2.5 5.1-5.1 1.8 1.8z",
  form: "M6 2h9l5 5v13a2 2 0 01-2 2H6a2 2 0 01-2-2V4a2 2 0 012-2zm2 9v2h8v-2zm0 5v2h8v-2z",
  flow: "M3 3h8v6H8v3h8v3h5v6h-8v-6h1v-1H6V9H3z",
  theme: "M12 3a9 9 0 100 18 9 9 0 000-18zm0 2a7 7 0 010 14z",
};

export type IconName = keyof typeof paths;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      fillRule="evenodd"
      aria-hidden
      className="size-4 shrink-0"
    >
      <path d={paths[name]} />
    </svg>
  );
}
