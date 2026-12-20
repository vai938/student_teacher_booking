import { statusLabel } from "../lib/schedule";

export default function StatusChip({ status }) {
  const label = statusLabel(status);
  return <span className={`status-chip status-${label.toLowerCase()}`}>{label}</span>;
}
