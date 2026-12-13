import React, { useRef, useState } from 'react';
import '../css/rptDocumentWisePage.css';

const salesColumns = [
  'Customer Type',
  'Customer Name',
  'Contact',
  'Sale Date',
  'Item',
  'IMEI',
  'View',
];

const purchaseColumns = [
  'Purchase Type',
  'Party Type',
  'Party Name',
  'CNIC',
  'Contact No',
  'Purchase Date',
  'Item',
  'IMEI',
  'View',
];

function formatReportDate(value) {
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

function RptDocumentWisePage() {
  const [documentType, setDocumentType] = useState('sales');
  const [fromDate, setFromDate] = useState(getCurrentDateValue);
  const [toDate, setToDate] = useState(getCurrentDateValue);
  const fromDatePickerRef = useRef(null);
  const toDatePickerRef = useRef(null);
  const columns = documentType === 'sales' ? salesColumns : purchaseColumns;
  const documentLabel = documentType === 'sales' ? 'sale' : 'purchase';

  return (
    <div className="section-page document-report-page" data-testid="document-wise-report-page">
      <h1>Reports / Document Wise Report</h1>

      <section className="document-report-card" aria-label="Document wise report">
        <div className="document-report-filters">
          <fieldset className="document-report-type">
            <legend>Document Type</legend>
            <label>
              <input
                type="radio"
                name="document-report-type"
                value="sales"
                checked={documentType === 'sales'}
                onChange={() => setDocumentType('sales')}
              />
              Sales
            </label>
            <label>
              <input
                type="radio"
                name="document-report-type"
                value="purchase"
                checked={documentType === 'purchase'}
                onChange={() => setDocumentType('purchase')}
              />
              Purchase
            </label>
          </fieldset>

          <div className="document-report-date-fields">
            <div className="document-report-field">
              <label htmlFor="document-report-from-date">From Date</label>
              <div className="document-report-date-picker">
                <input
                  id="document-report-from-date"
                  type="text"
                  value={formatReportDate(fromDate)}
                  placeholder="DD-MMM-YYYY"
                  readOnly
                />
                <button
                  className="document-report-date-picker-button"
                  type="button"
                  aria-label="Open from date calendar"
                  onClick={() => {
                    const datePicker = fromDatePickerRef.current;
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
                  ref={fromDatePickerRef}
                  className="document-report-date-native-input"
                  type="date"
                  value={fromDate}
                  onChange={(event) => setFromDate(event.target.value)}
                  tabIndex="-1"
                  aria-hidden="true"
                />
              </div>
            </div>
            <div className="document-report-field">
              <label htmlFor="document-report-to-date">To Date</label>
              <div className="document-report-date-picker">
                <input
                  id="document-report-to-date"
                  type="text"
                  value={formatReportDate(toDate)}
                  placeholder="DD-MMM-YYYY"
                  readOnly
                />
                <button
                  className="document-report-date-picker-button"
                  type="button"
                  aria-label="Open to date calendar"
                  onClick={() => {
                    const datePicker = toDatePickerRef.current;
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
                  ref={toDatePickerRef}
                  className="document-report-date-native-input"
                  type="date"
                  value={toDate}
                  onChange={(event) => setToDate(event.target.value)}
                  tabIndex="-1"
                  aria-hidden="true"
                />
              </div>
            </div>
            <button className="document-report-get-button" type="button">Get Data</button>
          </div>
        </div>

        <div className="document-report-results">
          <label className="document-report-search page-search-wrap">
            <span className="page-search-icon" aria-hidden="true">⌕</span>
            <input
              className="page-search-input"
              type="search"
              placeholder="Search Customer Name, Contact, Item, IMEI"
              aria-label={`Search ${documentLabel} documents`}
            />
          </label>

          <div className="document-report-table-wrap">
            <table className="document-report-table">
              <thead>
                <tr>
                  {columns.map((column) => <th scope="col" key={column}>{column}</th>)}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td colSpan={columns.length} className="document-report-empty">
                    No {documentLabel} documents to display.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}

export default RptDocumentWisePage;
