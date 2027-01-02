export default function Brand() {
  return (
    <a
      href="#dashboard"
      aria-label="Vult-Exi home"
      className="inline-flex items-center gap-2 text-2xl font-bold tracking-tight text-white"
    >
      <svg aria-hidden="true" width="36" height="26" viewBox="0 0 48 32">
        <path fill="var(--sky)" d="M0 1h13l18 30H18z" />
        <path fill="var(--faint)" d="M0 1h13l6 10z" />
        <path fill="var(--blue)" d="m18 31 6-11 7 11z" />
        <path fill="var(--copper)" d="M35 1h13L31 30l-6-11z" />
        <path fill="var(--orange)" d="M25 19 48 1 31 30z" />
      </svg>
      Vult-Exi
    </a>
  );
}
