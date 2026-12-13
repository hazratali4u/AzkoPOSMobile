import React, { useRef, useState } from 'react';
import '../css/SupplierPaymentPage.css';

function formatPaymentDate(value) {
  if (!value) {
    return '';
  }

  const [year, month, day] = value.split('-').map(Number);
  const monthName = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][month - 1];
  return monthName ? `${String(day).padStart(2, '0')}-${monthName}-${year}` : '';
}

function getCurrentDateValue() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function SupplierPaymentPage() {
  const [isAddingPayment, setIsAddingPayment] = useState(false);
  const [paymentDate, setPaymentDate] = useState(getCurrentDateValue);
  const [amountPaid, setAmountPaid] = useState('');
  const paymentDatePickerRef = useRef(null);

  return (
    <div
      className={`section-page supplier-payment-page${isAddingPayment ? ' is-adding-payment' : ''}`}
      data-testid="supplier-payment-page"
    >
      <h1>Accounts / Supplier Payment</h1>

      {!isAddingPayment ? (
        <section className="supplier-payment-card" aria-label="Supplier payment list">
          <div className="supplier-payment-toolbar">
            <label className="page-search-wrap">
              <span className="page-search-icon" aria-hidden="true">⌕</span>
              <input
                className="page-search-input"
                type="search"
                placeholder="Search Supplier"
                aria-label="Search suppliers"
              />
            </label>
            <button
              className="supplier-payment-add-button"
              type="button"
              onClick={() => {
                setPaymentDate(getCurrentDateValue());
                setAmountPaid('');
                setIsAddingPayment(true);
              }}
            >
              <span aria-hidden="true">＋</span> Add Payment
            </button>
          </div>

          <div className="supplier-payment-table-wrap">
            <table className="supplier-payment-table">
              <thead>
                <tr>
                  <th scope="col">Supplier Name</th>
                  <th scope="col">Amount</th>
                  <th scope="col">Payment Date</th>
                  <th scope="col">Payment Mode</th>
                  <th scope="col">Delete</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td colSpan="5" className="supplier-payment-empty-state">
                    <span className="supplier-payment-empty-icon" aria-hidden="true">▤</span>
                    <strong>No payments yet</strong>
                    <span>Supplier payments will appear here.</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="supplier-payment-card supplier-payment-form-card" aria-label="Add supplier payment">
          <div className="supplier-payment-form-layout">
            <div className="supplier-payment-fields">
              <div className="supplier-payment-field">
                <label htmlFor="supplier-payment-date">Payment Date</label>
                <div className="supplier-payment-date-picker">
                  <input
                    id="supplier-payment-date"
                    type="text"
                    value={formatPaymentDate(paymentDate)}
                    placeholder="DD-MMM-YYYY"
                    readOnly
                  />
                  <button
                    className="supplier-payment-date-picker-button"
                    type="button"
                    aria-label="Open payment date calendar"
                    onClick={() => {
                      const datePicker = paymentDatePickerRef.current;
                      if (datePicker && typeof datePicker.showPicker === 'function') {
                        datePicker.showPicker();
                      } else if (datePicker) {
                        datePicker.click();
                      }
                    }}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                      <path d="M7 2v2H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2H7Zm12 17H5V9h14v10ZM7 11h3v3H7v-3Z" />
                    </svg>
                  </button>
                  <input
                    ref={paymentDatePickerRef}
                    className="supplier-payment-date-native-input"
                    type="date"
                    value={paymentDate}
                    onChange={(event) => setPaymentDate(event.target.value)}
                    tabIndex="-1"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <div className="supplier-payment-field">
                <label htmlFor="supplier-payment-supplier">Supplier</label>
                <select id="supplier-payment-supplier" defaultValue="">
                  <option value="" disabled>Select Supplier</option>
                </select>
              </div>

              <div className="supplier-payment-field">
                <label htmlFor="supplier-payment-amount">Amount Paid <span aria-hidden="true">*</span></label>
                <div className="supplier-payment-amount-input">
                  <span aria-hidden="true">PKR</span>
                  <input
                    id="supplier-payment-amount"
                    type="number"
                    inputMode="numeric"
                    min="1"
                    step="1"
                    value={amountPaid}
                    onChange={(event) => {
                      if (/^\d*$/.test(event.target.value)) {
                        setAmountPaid(event.target.value);
                      }
                    }}
                  />
                </div>
              </div>

              <div className="supplier-payment-field">
                <label htmlFor="supplier-payment-mode">Payment Mode</label>
                <select id="supplier-payment-mode" defaultValue="cash">
                  <option value="cash">Cash</option>
                  <option value="online">Online Transfer</option>
                </select>
              </div>

              <div className="supplier-payment-field">
                <label htmlFor="supplier-payment-reference">Reference #</label>
                <input id="supplier-payment-reference" type="text" placeholder="Reference #" />
              </div>

              <div className="supplier-payment-field">
                <label htmlFor="supplier-payment-remarks">Remarks</label>
                <input id="supplier-payment-remarks" type="text" placeholder="Remarks" />
              </div>
            </div>

            <aside className="supplier-payment-credit-panel" aria-label="Supplier credit">
              <div className="supplier-payment-table-wrap">
                <table className="supplier-payment-table supplier-credit-table">
                  <thead>
                    <tr>
                      <th scope="col">Purchase ID</th>
                      <th scope="col">Purchase Date</th>
                      <th scope="col">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td colSpan="3" className="supplier-credit-empty">
                        Credit purchases will appear here.
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="supplier-payment-credit-total">
                <label htmlFor="supplier-payment-total-credit">Total Credit</label>
                <input id="supplier-payment-total-credit" type="text" value="0.00" readOnly />
              </div>
            </aside>
          </div>

          <div className="supplier-payment-form-actions">
            <button className="supplier-payment-save-button" type="button">Save</button>
            <button
              className="supplier-payment-cancel-button"
              type="button"
              onClick={() => setIsAddingPayment(false)}
            >
              Cancel
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

export default SupplierPaymentPage;
