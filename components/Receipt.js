import { SCHOOL_NAME } from '../lib/schoolConfig';
import { formatCurrency, formatDate } from '../lib/format';

// Renders one payment as a small printable-looking receipt.
// Expects a row shaped like the `payment_ledger` view.
export default function Receipt({ payment }) {
  return (
    <div className="receipt-card">
      <div className="receipt-header">
        <strong>{SCHOOL_NAME}</strong>
        <span className="receipt-no">{payment.receipt_no}</span>
      </div>
      {payment.student_name && (
        <div className="receipt-row">
          <span>Student</span>
          <span>{payment.student_name}</span>
        </div>
      )}
      <div className="receipt-row">
        <span>Fee Head</span>
        <span>{payment.head_name}</span>
      </div>
      <div className="receipt-row">
        <span>Term</span>
        <span>{payment.term}</span>
      </div>
      <div className="receipt-row">
        <span>Mode</span>
        <span>{payment.mode}</span>
      </div>
      <div className="receipt-row">
        <span>Date</span>
        <span>{formatDate(payment.paid_at)}</span>
      </div>
      <div className="receipt-amount">{formatCurrency(payment.amount)}</div>
    </div>
  );
}
