const paths = {
  mic: <><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8" /></>,
  volume: <><path d="m11 5-6 4H2v6h3l6 4V5Z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /></>,
  settings: <><path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z" /><path d="m19.4 15 .1.1-2.8 2.8a7 7 0 0 1-2.4 1.2l-.3 3.9h-4l-.3-3.9a7 7 0 0 1-2.4-1.2L4.5 15l.1-.1 3.9-.3a7 7 0 0 0 1.2-2.4L5.8 12v-4l3.9-.3a7 7 0 0 0 1.2-2.4L8.6 1.4h4l.3 3.9a7 7 0 0 0 2.4 1.2l2.8 2.8" transform="translate(0 3) scale(1 .9)" /></>,
  back: <path d="m15 18-6-6 6-6" />,
  trash: <><path d="M3 6h18M8 6V4h8v2M19 6l-1 15H6L5 6M10 11v6M14 11v6" /></>,
  edit: <><path d="m16 3 5 5L8 21H3v-5L16 3Z" /><path d="m14 5 5 5" /></>,
  check: <path d="m5 12 4 4L19 6" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  sale: <><path d="M4 19V9M10 19V5M16 19v-7M22 19H2" /></>,
  credit: <><path d="M3 7h18v12H3zM3 11h18" /><path d="M7 15h3" /></>,
  payment: <><path d="M20 12V7H4a2 2 0 0 1 0-4h14v4" /><path d="M20 12a2 2 0 0 1-2 2H4a2 2 0 0 1 0-4h14v4Z" /></>,
  expense: <><path d="M6 2h12v20l-3-2-3 2-3-2-3 2V2Z" /><path d="M9 7h6M9 11h6M9 15h3" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  shop: <><path d="M3 10h18l-2-7H5l-2 7Z" /><path d="M5 10v11h14V10M9 21v-7h6v7" /><path d="M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" /></>,
  arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
};

export default function Icon({ name, size = 20, className = '' }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name] || paths.sale}
    </svg>
  );
}
