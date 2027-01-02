const paths = {
  feedback: "M3 4h18v13H8l-5 4zM7 9h10M7 13h6",
  comparison: "M3 5h7v14H3zM14 5h7v14h-7z",
  exports: "M3 14v7h18v-7M12 3v13l5-5m-5 5-5-5",
  analytics: "M3 3v18h18M6 16l4-5 4 2 6-8",
  graph: "M4 6h5v5H4zM15 3h5v5h-5zM12 16h5v5h-5zM9 8l6-3M7 11l5 6M17 8l-2 8",
  investigate: "M3 4h18v16H3zM12 4v16",
  explain: "M4 5h16M4 12h10M4 19h14",
  dashboard: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  analysis: "M3 3h18v18H3zM3 12h5l2-5 4 10 2-5h5",
  history: "M2 12l8-2 6-7 3 1-4 7 6 3-1 2-7-1-4 6-2-1 1-6-6-2z",
  recurring:
    "M3 11V8a3 3 0 0 1 3-3h15l-4-3m4 3-4 4M21 13v3a3 3 0 0 1-3 3H3l4 3m-4-3 4-4",
  fleet: "M4 20V9m8 11V3m8 17v-7M2 20h20",
  review: "M5 22V3c5-4 9 4 15 0v11c-6 4-10-4-15 0",
  reports: "M5 2h10l5 5v15H5zM14 2v6h6M9 12h7m-7 5h7",
  settings: "M3 6h4m4 0h10M3 18h10m4 0h4M7 3h4v6H7zM13 15h4v6h-4z",
  up: "M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6",
  down: "M12 3v13m-5-5 5 5 5-5M4 15v6h16v-6",
  calendar: "M3 5h18v16H3zM7 3v5m10-5v5M3 11h18",
  next: "M9 5l7 7-7 7",
  arrow: "M3 12h17m-6-6 6 6-6 6",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6",
  plus: "M12 4v16M4 12h16",
  menu: "M3 5h18M3 12h18M3 19h18",
  close: "M5 5l14 14M5 19 19 5",
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7v.3",
};

export function Icon({
  name,
  size = 18,
}: {
  name: keyof typeof paths;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
