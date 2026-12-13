// Line icons drawn on a 24 px grid with the stroke of the current text color.

function Icon({ d }: { d: string }) {
  return (
    <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export const Undo = () => <Icon d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />;
export const Redo = () => <Icon d="m15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />;
export const Sun = () => (
  <Icon d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
);
export const Moon = () => <Icon d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5" />;
export const Columns = () => <Icon d="M4 5h16v14H4zM12 5v14" />;
export const Globe = () => (
  <Icon d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3" />
);
export const LinkIcon = () => (
  <Icon d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
);
export const Check = () => <Icon d="m5 12.5 4.5 4.5L19 7.5" />;
export const Alert = () => <Icon d="M12 8v5M12 16.5v.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18" />;
export const Close = () => <Icon d="M6 6l12 12M18 6 6 18" />;
export const Mark = () => (
  <svg className="mark" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3 19h18M5 15h14M7 11h10M9 7h6" />
  </svg>
);
export const Search = () => <Icon d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M20 20l-3.5-3.5" />;
export const Warning = () => <Icon d="M12 4 2.8 19.5h18.4L12 4M12 10v4M12 16.8v.01" />;
export const Reset = () => <Icon d="M4 4v5h5M4.6 15a8 8 0 1 0 1.4-8.4L4 9" />;
export const Contrast = () => <Icon d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 3v18" />;
export const Layers = () => <Icon d="m12 3 9 5-9 5-9-5 9-5M3 13l9 5 9-5" />;
export const Eye = () => (
  <Icon d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6" />
);
export const Download = () => <Icon d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />;
export const FileIcon = () => (
  <Icon d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5M14 3v5h5" />
);
export const Copy = () => (
  <Icon d="M9 9h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2V9M15 9V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h4" />
);
export const Lock = () => <Icon d="M6 11h12v10H6V11M8.5 11V7.5a3.5 3.5 0 0 1 7 0V11" />;
export const Plus = () => <Icon d="M12 5v14M5 12h14" />;
export const ArrowUp = () => <Icon d="M12 19V5M6 11l6-6 6 6" />;
export const ArrowDown = () => <Icon d="M12 5v14M6 13l6 6 6-6" />;
export const Trash = () => <Icon d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13" />;
export const Chevron = () => <Icon d="m6 9 6 6 6-6" />;
export const TypeIcon = () => <Icon d="M5 7V5h14v2M12 5v14M9 19h6" />;
