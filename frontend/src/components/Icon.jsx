const paths = {
  search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4.5 4.5" /></>,
  menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
  close: <path d="m6 6 12 12M6 18 18 6" />,
  phone: <><rect x="6" y="2" width="12" height="20" rx="2" /><path d="M10 5h4M11 19h2" /></>,
  laptop: <><rect x="4" y="4" width="16" height="12" rx="1" /><path d="m4 16-2 4h20l-2-4M9 20h6" /></>,
  audio: <><path d="M4 14v-3a8 8 0 0 1 16 0v3" /><rect x="3" y="12" width="4" height="8" rx="2" /><rect x="17" y="12" width="4" height="8" rx="2" /></>,
  gaming: <><path d="M7 7h10c3 0 4 4 4 9 0 3-2 4-4 1l-1-1H8l-1 1c-2 3-4 2-4-1 0-5 1-9 4-9Z" /><path d="M6 11h4M8 9v4M16 11h.01M18 13h.01" /></>,
  tools: <><path d="m14 6-2 2 4 4 2-2a6 6 0 0 1-7 7l-5 5-4-4 5-5a6 6 0 0 1 7-7Z" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  chevron: <path d="m6 9 6 6 6-6" />,
};

export default function Icon({ name, size = 22, ...props }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{paths[name]}</svg>;
}
