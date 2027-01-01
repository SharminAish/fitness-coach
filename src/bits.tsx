export const shortDate = (t: number) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(new Date(t).getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) });
/** The small arrow on anything that opens in place. It flips when the button around it is open. */
export const Chevron = ({ size = 16 }: { size?: number }) => <svg className="chev" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>;
