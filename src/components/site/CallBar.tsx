import { PhoneIcon, PHONE_DISPLAY, PHONE_HREF } from "./Icons";

export function CallBar() {
  return (
    <a href={PHONE_HREF} className="call-bar">
      <PhoneIcon /> Call {PHONE_DISPLAY}
    </a>
  );
}
