import React, { useRef, useState } from 'react';
import '../css/CustomerReceiptPage.css';

function formatReceiptDate(value) {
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

function CustomerReceiptPage() {
  const [isAddingReceipt, setIsAddingReceipt] = useState(false);
  const [receiptDate, setReceiptDate] = useState(getCurrentDateValue);
  const [amountReceived, setAmountReceived] = useState('');
  const receiptDatePickerRef = useRef(null);

  return (
    <div
      className={`section-page customer-receipt-page${isAddingReceipt ? ' is-adding-receipt' : ''}`}
      data-testid="customer-receipt-page"
    >
      <h1>Accounts / Customer Receipt</h1>

      {!isAddingReceipt ? (
        <section className="customer-receipt-card" aria-label="Customer receipt list">
          <div className="customer-receipt-toolbar">
            <label className="page-search-wrap">
              <span className="page-search-icon" aria-hidden="true">⌕</span>
              <input
                className="page-search-input"
                type="search"
                placeholder="Search Customer"
                aria-label="Search customers"
              />
            </label>
            <button
              className="customer-receipt-add-button"
              type="button"
              onClick={() => {
                setReceiptDate(getCurrentDateValue());
                setAmountReceived('');
                setIsAddingReceipt(true);
              }}
            >
              <span aria-hidden="true">＋</span> Add Receipt
            </button>
          </div>

          <div className="customer-receipt-table-wrap">
            <table className="customer-receipt-table">
              <thead>
                <tr>
                  <th scope="col">Customer Name</th>
                  <th scope="col">Amount</th>
                  <th scope="col">Payment Date</th>
                  <th scope="col">Payment Mode</th>
                  <th scope="col">Delete</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td colSpan="5" className="customer-receipt-empty-state">
                    <span className="customer-receipt-empty-icon" aria-hidden="true">▤</span>
                    <strong>No receipts yet</strong>
                    <span>Customer receipts will appear here.</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="customer-receipt-card customer-receipt-form-card" aria-label="Add customer receipt">
          <div className="customer-receipt-form-layout">
            <div className="customer-receipt-fields">
              <div className="customer-receipt-field">
                <label htmlFor="receipt-date">Receipt Date</label>
                <div className="customer-receipt-date-picker">
                  <input
                    id="receipt-date"
                    type="text"
                    value={formatReceiptDate(receiptDate)}
                    placeholder="DD-MMM-YYYY"
                    readOnly
                  />
                  <button
                    className="customer-receipt-date-picker-button"
                    type="button"
                    aria-label="Open receipt date calendar"
                    onClick={() => {
                      const datePicker = receiptDatePickerRef.current;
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
                    ref={receiptDatePickerRef}
                    className="customer-receipt-date-native-input"
                    type="date"
                    value={receiptDate}
                    onChange={(event) => setReceiptDate(event.target.value)}
                    tabIndex="-1"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <div className="customer-receipt-field">
                <label htmlFor="receipt-customer">Customer</label>
                <select id="receipt-customer" defaultValue="">
                  <option value="" disabled>Select Customer</option>
                </select>
              </div>

              <div className="customer-receipt-field">
                <label htmlFor="receipt-amount">Amount Received <span aria-hidden="true">*</span></label>
                <div className="customer-receipt-amount-input">
                  <span aria-hidden="true">PKR</span>
                  <input
                    id="receipt-amount"
                    type="number"
                    inputMode="numeric"
                    min="1"
                    step="1"
                    value={amountReceived}
                    onChange={(event) => {
                      if (/^\d*$/.test(event.target.value)) {
                        setAmountReceived(event.target.value);
                      }
                    }}
                  />
                </div>
              </div>

              <div className="customer-receipt-field">
                <label htmlFor="receipt-payment-mode">Payment Mode</label>
                <select id="receipt-payment-mode" defaultValue="cash">
                  <option value="cash">Cash</option>
                  <option value="online">Online Transfer</option>
                </select>
              </div>

              <div className="customer-receipt-field">
                <label htmlFor="receipt-reference">Reference #</label>
                <input id="receipt-reference" type="text" placeholder="Reference #" />
              </div>

              <div className="customer-receipt-field">
                <label htmlFor="receipt-remarks">Remarks</label>
                <input id="receipt-remarks" type="text" placeholder="Remarks" />
              </div>
            </div>

            <aside className="customer-receipt-credit-panel" aria-label="Customer credit">
              <div className="customer-receipt-table-wrap">
                <table className="customer-receipt-table customer-credit-table">
                  <thead>
                    <tr>
                      <th scope="col">Sale ID</th>
                      <th scope="col">Sale Date</th>
                      <th scope="col">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td colSpan="3" className="customer-credit-empty">
                        Credit sales will appear here.
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="customer-receipt-credit-total">
                <label htmlFor="receipt-total-credit">Total Credit</label>
                <input id="receipt-total-credit" type="text" value="0.00" readOnly />
              </div>
            </aside>
          </div>

          <div className="customer-receipt-form-actions">
            <button className="customer-receipt-save-button" type="button">Save</button>
            <button
              className="customer-receipt-cancel-button"
              type="button"
              onClick={() => setIsAddingReceipt(false)}
            >
              Cancel
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

export default CustomerReceiptPage;
