import { BRAND } from "@match-maker/brand";

/** The Bridge mark: an arch joining two people. */
export function BridgeMark() {
  return <svg className="bridge-mark" viewBox="0 0 48 30" aria-hidden="true">
    <path d="M6 23a18 18 0 0 1 36 0" fill="none" stroke="var(--bridge)" strokeWidth="6" strokeLinecap="round" />
    <circle cx="6" cy="24" r="6" fill="currentColor" /><circle cx="42" cy="24" r="6" fill="currentColor" />
  </svg>;
}

export default function Brand() {
  return <span className="brand"><BridgeMark />{BRAND.name}</span>;
}
