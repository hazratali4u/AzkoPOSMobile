import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useUser } from '../UserContext';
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
  const user = useUser();
  const connString = user && user.connString;
  const [isAddingReceipt, setIsAddingReceipt] = useState(false);
  const [receiptDate, setReceiptDate] = useState(getCurrentDateValue);
  const [amountReceived, setAmountReceived] = useState('');
  const [customers, setCustomers] = useState([]);
  const [isLoadingCustomers, setIsLoadingCustomers] = useState(false);
  const [customerLoadError, setCustomerLoadError] = useState('');
  const [reloadCustomersKey, setReloadCustomersKey] = useState(0);
  const [customerSearch, setCustomerSearch] = useState('');
  const [isCustomerDropdownOpen, setIsCustomerDropdownOpen] = useState(false);
  const [activeCustomerIndex, setActiveCustomerIndex] = useState(0);
  const [customer, setCustomer] = useState('');
  const [creditInvoices, setCreditInvoices] = useState([]);
  const [isLoadingCreditInvoices, setIsLoadingCreditInvoices] = useState(false);
  const [creditInvoiceLoadError, setCreditInvoiceLoadError] = useState('');
  const [reloadCreditInvoicesKey, setReloadCreditInvoicesKey] = useState(0);
  const receiptDatePickerRef = useRef(null);

  useEffect(() => {
    if (!isAddingReceipt) {
      return undefined;
    }

    let isActive = true;

    async function loadCustomers() {
      setCustomers([]);
      setCustomerLoadError('');

      if (typeof connString !== 'string' || !connString.trim()) {
        setIsLoadingCustomers(false);
        setCustomerLoadError('Unable to load customers.');
        return;
      }

      setIsLoadingCustomers(true);
      try {
        const response = await fetch('https://api.azkopos.com/Party/GetPartyData?TypeID=4', {
          method: 'GET',
          headers: {
            ConnectionString: connString,
          },
        });

        if (!response.ok) {
          throw new Error('Customer request failed.');
        }

        const data = await response.json();
        if (!Array.isArray(data) || data.some((item) => (
          !item
          || !Number.isFinite(item.partyID)
          || typeof item.name !== 'string'
        ))) {
          throw new Error('Customer response is invalid.');
        }

        if (isActive) {
          setCustomers(data);
          setCustomer(data.length > 0 ? String(data[0].partyID) : '');
        }
      } catch {
        if (isActive) {
          setCustomerLoadError('Unable to load customers. Please try again.');
        }
      } finally {
        if (isActive) {
          setIsLoadingCustomers(false);
        }
      }
    }

    loadCustomers();
    return () => {
      isActive = false;
    };
  }, [connString, isAddingReceipt, reloadCustomersKey]);

  useEffect(() => {
    if (!isAddingReceipt) {
      return undefined;
    }

    let isActive = true;
    setCreditInvoices([]);
    setCreditInvoiceLoadError('');

    if (!customer) {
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
          PartyID: customer,
          TypeID: '1',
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
  }, [connString, customer, isAddingReceipt, reloadCreditInvoicesKey]);

  const filteredCustomers = useMemo(() => {
    const query = customerSearch.trim().toLowerCase();
    return customers.filter((customerOption) => customerOption.name.toLowerCase().includes(query));
  }, [customers, customerSearch]);

  const totalCredit = creditInvoices.reduce((total, invoice) => total + invoice.remainingAmount, 0);

  const selectedCustomerName = customers.find(
    (customerOption) => String(customerOption.partyID) === customer,
  )?.name || '';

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
                setCustomer('');
                setCustomerSearch('');
                setIsCustomerDropdownOpen(false);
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
                <div className="customer-receipt-customer-combobox">
                  <input
                    id="receipt-customer"
                    type="text"
                    role="combobox"
                    autoComplete="off"
                    placeholder={isLoadingCustomers ? 'Loading customers...' : 'Select Customer'}
                    value={isCustomerDropdownOpen ? customerSearch : selectedCustomerName}
                    aria-autocomplete="list"
                    aria-controls="receipt-customer-options"
                    aria-expanded={isCustomerDropdownOpen}
                    aria-activedescendant={
                      isCustomerDropdownOpen && filteredCustomers[activeCustomerIndex]
                        ? `receipt-customer-option-${filteredCustomers[activeCustomerIndex].partyID}`
                        : undefined
                    }
                    onFocus={() => {
                      setCustomerSearch('');
                      setActiveCustomerIndex(0);
                      setIsCustomerDropdownOpen(true);
                    }}
                    onBlur={() => setIsCustomerDropdownOpen(false)}
                    onChange={(event) => {
                      setCustomer('');
                      setCustomerSearch(event.target.value);
                      setActiveCustomerIndex(0);
                      setIsCustomerDropdownOpen(true);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'ArrowDown') {
                        event.preventDefault();
                        setIsCustomerDropdownOpen(true);
                        setActiveCustomerIndex((index) => (
                          filteredCustomers.length ? Math.min(index + 1, filteredCustomers.length - 1) : 0
                        ));
                      } else if (event.key === 'ArrowUp') {
                        event.preventDefault();
                        setIsCustomerDropdownOpen(true);
                        setActiveCustomerIndex((index) => Math.max(index - 1, 0));
                      } else if (event.key === 'Enter' && isCustomerDropdownOpen && filteredCustomers[activeCustomerIndex]) {
                        event.preventDefault();
                        const selectedCustomerOption = filteredCustomers[activeCustomerIndex];
                        setCustomer(String(selectedCustomerOption.partyID));
                        setCustomerSearch('');
                        setIsCustomerDropdownOpen(false);
                      } else if (event.key === 'Escape') {
                        setIsCustomerDropdownOpen(false);
                        setCustomerSearch('');
                      }
                    }}
                    disabled={isLoadingCustomers}
                  />
                  {isCustomerDropdownOpen && (
                    <div
                      id="receipt-customer-options"
                      className="customer-receipt-customer-options"
                      role="listbox"
                      aria-label="Customers"
                      onMouseDown={(event) => event.preventDefault()}
                    >
                      {filteredCustomers.length > 0 ? filteredCustomers.map((customerOption, index) => (
                        <div
                          id={`receipt-customer-option-${customerOption.partyID}`}
                          key={customerOption.partyID}
                          className={`customer-receipt-customer-option${index === activeCustomerIndex ? ' is-active' : ''}`}
                          role="option"
                          aria-selected={String(customerOption.partyID) === customer}
                          onMouseEnter={() => setActiveCustomerIndex(index)}
                          onClick={() => {
                            setCustomer(String(customerOption.partyID));
                            setCustomerSearch('');
                            setIsCustomerDropdownOpen(false);
                          }}
                        >
                          {customerOption.name}
                        </div>
                      )) : (
                        <div className="customer-receipt-customer-no-options" role="status">
                          {isLoadingCustomers ? 'Loading customers...' : 'No customers found.'}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                {customerLoadError && (
                  <span role="alert">
                    {customerLoadError}{' '}
                    <button type="button" onClick={() => setReloadCustomersKey((key) => key + 1)}>
                      Retry
                    </button>
                  </span>
                )}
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
                    {creditInvoiceLoadError ? (
                      <tr>
                        <td colSpan="3" className="customer-credit-empty" role="alert">
                          {creditInvoiceLoadError}{' '}
                          <button type="button" onClick={() => setReloadCreditInvoicesKey((key) => key + 1)}>
                            Retry
                          </button>
                        </td>
                      </tr>
                    ) : isLoadingCreditInvoices ? (
                      <tr>
                        <td colSpan="3" className="customer-credit-empty" role="status">
                          Loading credit invoices...
                        </td>
                      </tr>
                    ) : creditInvoices.length > 0 ? creditInvoices.map((invoice) => (
                      <tr key={invoice.documentID}>
                        <td data-label="Sale ID">{invoice.documentID}</td>
                        <td data-label="Sale Date">{formatReceiptDate(invoice.documentDate.slice(0, 10))}</td>
                        <td data-label="Amount">{invoice.remainingAmount.toFixed(2)}</td>
                      </tr>
                    )) : (
                      <tr>
                        <td colSpan="3" className="customer-credit-empty">
                          {customer ? 'No credit invoices found.' : 'Select a customer to view credit invoices.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="customer-receipt-credit-total">
                <label htmlFor="receipt-total-credit">Total Credit</label>
                <input id="receipt-total-credit" type="text" value={totalCredit.toFixed(2)} readOnly />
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
