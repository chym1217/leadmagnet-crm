export type Channel = "INSTAGRAM" | "X" | "YOUTUBE" | "THREADS";

export const CHANNELS: { value: Channel; label: string }[] = [
  { value: "INSTAGRAM", label: "인스타그램" },
  { value: "X", label: "X" },
  { value: "YOUTUBE", label: "유튜브" },
  { value: "THREADS", label: "스레드" },
];

const ICONS: Record<Channel, React.ReactNode> = {
  INSTAGRAM: (
    <>
      <rect x="2.5" y="2.5" width="13" height="13" rx="4" />
      <circle cx="9" cy="9" r="3" />
      <path d="M12.6 5.4h.01" />
    </>
  ),
  X: <path d="m3.5 3.5 11 11M14.5 3.5l-11 11" />,
  YOUTUBE: (
    <>
      <rect x="1.8" y="4" width="14.4" height="10" rx="3" />
      <path d="m7.7 7 3.4 2-3.4 2z" fill="currentColor" />
    </>
  ),
  THREADS: (
    <>
      <circle cx="9" cy="9" r="2.8" />
      <path d="M11.8 6.2v3.6c0 2.6 3.7 2.2 3.7-.9A6.5 6.5 0 1 0 12.8 14.2" />
    </>
  ),
};

export function ChannelIcon({ channel, className }: { channel: Channel; className?: string }) {
  return (
    <svg
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      {ICONS[channel]}
    </svg>
  );
}
