// status: 'paid' | 'due' | 'partial'
export default function Badge({ status, children }) {
  return <span className={`badge badge-${status}`}>{children}</span>;
}
