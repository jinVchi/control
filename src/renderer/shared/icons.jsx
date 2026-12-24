// Small icons for buttons, drawn in the button's own text color.
const Icon = ({ children }) => (
  <svg className="icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

export const PlayIcon = () => (
  <Icon>
    <path d="M4.5 3v10l8-5z" fill="currentColor" />
  </Icon>
);

export const PlusCircleIcon = () => (
  <Icon>
    <circle cx="8" cy="8" r="6.5" />
    <path d="M8 5v6M5 8h6" />
  </Icon>
);

export const CheckCircleIcon = () => (
  <Icon>
    <circle cx="8" cy="8" r="6.5" />
    <path d="M5 8.2l2.1 2.1L11 6.2" />
  </Icon>
);
