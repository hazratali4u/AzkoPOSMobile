import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useUser } from '../UserContext';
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
  const user = useUser();
  const connString = user && user.connString;
  const [isAddingPayment, setIsAddingPayment] = useState(false);
  const [paymentDate, setPaymentDate] = useState(getCurrentDateValue);
  const [amountPaid, setAmountPaid] = useState('');
  const [suppliers, setSuppliers] = useState([]);
  const [isLoadingSuppliers, setIsLoadingSuppliers] = useState(false);
  const [supplierLoadError, setSupplierLoadError] = useState('');
  const [reloadSuppliersKey, setReloadSuppliersKey] = useState(0);
  const [supplierSearch, setSupplierSearch] = useState('');
  const [isSupplierDropdownOpen, setIsSupplierDropdownOpen] = useState(false);
  const [activeSupplierIndex, setActiveSupplierIndex] = useState(0);
  const [supplier, setSupplier] = useState('');
  const [creditInvoices, setCreditInvoices] = useState([]);
  const [isLoadingCreditInvoices, setIsLoadingCreditInvoices] = useState(false);
  const [creditInvoiceLoadError, setCreditInvoiceLoadError] = useState('');
  const [reloadCreditInvoicesKey, setReloadCreditInvoicesKey] = useState(0);
  const paymentDatePickerRef = useRef(null);

  useEffect(() => {
    if (!isAddingPayment) {
      return undefined;
    }

    let isActive = true;

    async function loadSuppliers() {
      setSuppliers([]);
      setSupplierLoadError('');

      if (typeof connString !== 'string' || !connString.trim()) {
        setIsLoadingSuppliers(false);
        setSupplierLoadError('Unable to load suppliers.');
        return;
      }

      setIsLoadingSuppliers(true);
      try {
        const response = await fetch('https://api.azkopos.com/Party/GetPartyData?TypeID=5', {
          method: 'GET',
          headers: {
            ConnectionString: connString,
          },
        });

        if (!response.ok) {
          throw new Error('Supplier request failed.');
        }

        const data = await response.json();
        if (!Array.isArray(data) || data.some((item) => (
          !item
          || !Number.isFinite(item.partyID)
          || typeof item.name !== 'string'
        ))) {
          throw new Error('Supplier response is invalid.');
        }

        if (isActive) {
          setSuppliers(data);
          setSupplier(data.length > 0 ? String(data[0].partyID) : '');
        }
      } catch {
        if (isActive) {
          setSupplierLoadError('Unable to load suppliers. Please try again.');
        }
      } finally {
        if (isActive) {
          setIsLoadingSuppliers(false);
        }
      }
    }

    loadSuppliers();
    return () => {
      isActive = false;
    };
  }, [connString, isAddingPayment, reloadSuppliersKey]);

  useEffect(() => {
    if (!isAddingPayment) {
      return undefined;
    }

    let isActive = true;
    setCreditInvoices([]);
    setCreditInvoiceLoadError('');

    if (!supplier) {
      setIsLoadingCreditInvoices(false);
      return () => {
        isActive = false;
      };
    }

    async function loadCreditInvoices() {
      if (typeof connString !== 'string' || !connString.trim()) {
        setIsLoadingCreditInvoices(false);
        setCreditInvoiceLoadError('Unable to load credit invoices.');
        return;
      }

      setIsLoadingCreditInvoices(true);
      try {
        const params = new URLSearchParams({
          PartyID: supplier,
          TypeID: '2',
        });
        const response = await fetch(
          `https://api.azkopos.com/CustomerReceipt/GetCreditInvoices?${params.toString()}`,
          {
            method: 'GET',
            headers: {
              ConnectionString: connString,
            },
          },
        );

        if (!response.ok) {
          throw new Error('Credit invoice request failed.');
        }

        const data = await response.json();
        if (!Array.isArray(data) || data.some((item) => (
          !item
          || !Number.isFinite(item.documentID)
          || typeof item.documentDate !== 'string'
          || !Number.isFinite(item.remainingAmount)
        ))) {
          throw new Error('Credit invoice response is invalid.');
        }

        if (isActive) {
          setCreditInvoices(data);
        }
      } catch {
        if (isActive) {
          setCreditInvoiceLoadError('Unable to load credit invoices. Please try again.');
        }
      } finally {
        if (isActive) {
          setIsLoadingCreditInvoices(false);
        }
      }
    }

    loadCreditInvoices();
    return () => {
      isActive = false;
    };
  }, [connString, supplier, isAddingPayment, reloadCreditInvoicesKey]);

  const filteredSuppliers = useMemo(() => {
    const query = supplierSearch.trim().toLowerCase();
    return suppliers.filter((supplierOption) => supplierOption.name.toLowerCase().includes(query));
  }, [suppliers, supplierSearch]);

  const totalCredit = creditInvoices.reduce((total, invoice) => total + invoice.remainingAmount, 0);

  const selectedSupplierName = suppliers.find(
    (supplierOption) => String(supplierOption.partyID) === supplier,
  )?.name || '';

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
                setSupplier('');
                setSupplierSearch('');
                setIsSupplierDropdownOpen(false);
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
                <div className="supplier-payment-supplier-combobox">
                  <input
                    id="supplier-payment-supplier"
                    type="text"
                    role="combobox"
                    autoComplete="off"
                    placeholder={isLoadingSuppliers ? 'Loading suppliers...' : 'Select Supplier'}
                    value={isSupplierDropdownOpen ? supplierSearch : selectedSupplierName}
                    aria-autocomplete="list"
                    aria-controls="supplier-payment-supplier-options"
                    aria-expanded={isSupplierDropdownOpen}
                    aria-activedescendant={
                      isSupplierDropdownOpen && filteredSuppliers[activeSupplierIndex]
                        ? `supplier-payment-supplier-option-${filteredSuppliers[activeSupplierIndex].partyID}`
                        : undefined
                    }
                    onFocus={() => {
                      setSupplierSearch('');
                      setActiveSupplierIndex(0);
                      setIsSupplierDropdownOpen(true);
                    }}
                    onBlur={() => setIsSupplierDropdownOpen(false)}
                    onChange={(event) => {
                      setSupplier('');
                      setSupplierSearch(event.target.value);
                      setActiveSupplierIndex(0);
                      setIsSupplierDropdownOpen(true);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'ArrowDown') {
                        event.preventDefault();
                        setIsSupplierDropdownOpen(true);
                        setActiveSupplierIndex((index) => (
                          filteredSuppliers.length ? Math.min(index + 1, filteredSuppliers.length - 1) : 0
                        ));
                      } else if (event.key === 'ArrowUp') {
                        event.preventDefault();
                        setIsSupplierDropdownOpen(true);
                        setActiveSupplierIndex((index) => Math.max(index - 1, 0));
                      } else if (event.key === 'Enter' && isSupplierDropdownOpen && filteredSuppliers[activeSupplierIndex]) {
                        event.preventDefault();
                        const selectedSupplierOption = filteredSuppliers[activeSupplierIndex];
                        setSupplier(String(selectedSupplierOption.partyID));
                        setSupplierSearch('');
                        setIsSupplierDropdownOpen(false);
                      } else if (event.key === 'Escape') {
                        setIsSupplierDropdownOpen(false);
                        setSupplierSearch('');
                      }
                    }}
                    disabled={isLoadingSuppliers}
                  />
                  {isSupplierDropdownOpen && (
                    <div
                      id="supplier-payment-supplier-options"
                      className="supplier-payment-supplier-options"
                      role="listbox"
                      aria-label="Suppliers"
                      onMouseDown={(event) => event.preventDefault()}
                    >
                      {filteredSuppliers.length > 0 ? filteredSuppliers.map((supplierOption, index) => (
                        <div
                          id={`supplier-payment-supplier-option-${supplierOption.partyID}`}
                          key={supplierOption.partyID}
                          className={`supplier-payment-supplier-option${index === activeSupplierIndex ? ' is-active' : ''}`}
                          role="option"
                          aria-selected={String(supplierOption.partyID) === supplier}
                          onMouseEnter={() => setActiveSupplierIndex(index)}
                          onClick={() => {
                            setSupplier(String(supplierOption.partyID));
                            setSupplierSearch('');
                            setIsSupplierDropdownOpen(false);
                          }}
                        >
                          {supplierOption.name}
                        </div>
                      )) : (
                        <div className="supplier-payment-supplier-no-options" role="status">
                          {isLoadingSuppliers ? 'Loading suppliers...' : 'No suppliers found.'}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                {supplierLoadError && (
                  <span role="alert">
                    {supplierLoadError}{' '}
                    <button type="button" onClick={() => setReloadSuppliersKey((key) => key + 1)}>
                      Retry
                    </button>
                  </span>
                )}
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
                    {creditInvoiceLoadError ? (
                      <tr>
                        <td colSpan="3" className="supplier-credit-empty" role="alert">
                          {creditInvoiceLoadError}{' '}
                          <button type="button" onClick={() => setReloadCreditInvoicesKey((key) => key + 1)}>
                            Retry
                          </button>
                        </td>
                      </tr>
                    ) : isLoadingCreditInvoices ? (
                      <tr>
                        <td colSpan="3" className="supplier-credit-empty" role="status">
                          Loading credit invoices...
                        </td>
                      </tr>
                    ) : creditInvoices.length > 0 ? creditInvoices.map((invoice) => (
                      <tr key={invoice.documentID}>
                        <td data-label="Purchase ID">{invoice.documentID}</td>
                        <td data-label="Purchase Date">{formatPaymentDate(invoice.documentDate.slice(0, 10))}</td>
                        <td data-label="Amount">{invoice.remainingAmount.toFixed(2)}</td>
                      </tr>
                    )) : (
                      <tr>
                        <td colSpan="3" className="supplier-credit-empty">
                          {supplier ? 'No credit invoices found.' : 'Select a supplier to view credit invoices.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="supplier-payment-credit-total">
                <label htmlFor="supplier-payment-total-credit">Total Credit</label>
                <input id="supplier-payment-total-credit" type="text" value={totalCredit.toFixed(2)} readOnly />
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
