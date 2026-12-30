const GAMBA =
  "M12.4 16 C11.2 12 11.3 7.2 13.2 3.6 C14.1 1.9 16.1 1.5 17.6 2.7 C20.2 4.8 22.3 6.4 24.5 7.5 L28 7.2 C29.2 7.1 29.7 8.5 28.8 9.3 L25.4 12.4 C24.7 13 23.8 13.1 23 12.7 C20.8 11.6 19 10.3 17.4 8.9 C17.1 11.2 17.8 13.4 19.4 16 Z";

/** Segno del sito: una trinacria stilizzata, tre gambe in corsa attorno a una moneta. Non è lo stemma della Regione. Lo stesso disegno è in src/app/icon.svg. */
export function Marchio({ className, lato }: { className?: string; lato?: number }) {
  return (
    <svg className={className} width={lato} height={lato} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="7" fill="#ffd02e" />
      <g fill="#b01c10" transform="translate(1.6 1.5) scale(0.9)">
        <path d={GAMBA} />
        <path d={GAMBA} transform="rotate(120 16 16)" />
        <path d={GAMBA} transform="rotate(240 16 16)" />
        <circle cx="16" cy="16" r="5.2" />
      </g>
      <circle cx="16" cy="15.9" r="2.9" fill="#ffd02e" />
    </svg>
  );
}
