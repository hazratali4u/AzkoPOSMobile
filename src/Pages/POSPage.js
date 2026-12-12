import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useUser } from '../UserContext';
import '../css/POSPage.css';

function formatSaleDate(value) {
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

function POSPage() {
  const user = useUser();
  const connString = user && user.connString;
  const saleDatePickerRef = useRef(null);
  const [isAddingSale, setIsAddingSale] = useState(false);
  const [saleDate, setSaleDate] = useState(getCurrentDateValue);
  const [saleSearch, setSaleSearch] = useState('');
  const [customers, setCustomers] = useState([]);
  const [isLoadingCustomers, setIsLoadingCustomers] = useState(false);
  const [customerLoadError, setCustomerLoadError] = useState('');
  const [reloadCustomersKey, setReloadCustomersKey] = useState(0);
  const [customerSearch, setCustomerSearch] = useState('');
  const [isCustomerDropdownOpen, setIsCustomerDropdownOpen] = useState(false);
  const [activeCustomerIndex, setActiveCustomerIndex] = useState(0);
  const [selectedCustomer, setSelectedCustomer] = useState('');
  const [isCreditSale, setIsCreditSale] = useState(false);
  const [cashAmount, setCashAmount] = useState('0');
  const [onlineAmount, setOnlineAmount] = useState('0');

  useEffect(() => {
    if (!isAddingSale) {
      return undefined;
    }

    let isActive = true;

    async function loadCustomers() {
      setCustomers([]);
      setCustomerLoadError('');

      if (typeof connString !== 'string' || !connString.trim()) {
        setIsLoadingCustomers(false);
        setCustomerLoadError('Unable to load customers. Please sign in again.');
        return;
      }

      setIsLoadingCustomers(true);
      try {
        const response = await fetch('https://api.azkopos.com/Party/GetPartyData?TypeID=3', {
          method: 'GET',
          headers: {
            ConnectionString: connString,
          },
        });

        if (!response.ok) {
          throw new Error('Customer request failed.');
        }

        const data = await response.json();
        if (!Array.isArray(data) || data.some((customer) => (
          !customer
          || !Number.isFinite(customer.partyID)
          || typeof customer.name !== 'string'
        ))) {
          throw new Error('Customer response is invalid.');
        }

        if (isActive) {
          setCustomers(data);
          if (data.some((customer) => customer.partyID === 1)) {
            setSelectedCustomer((currentCustomer) => currentCustomer || '1');
          }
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
  }, [connString, isAddingSale, reloadCustomersKey]);

  const customerOptions = useMemo(() => [
    ...customers.map((customer) => ({ id: String(customer.partyID), name: customer.name })),
  ], [customers]);
  const filteredCustomers = useMemo(() => {
    const query = customerSearch.trim().toLowerCase();
    return customerOptions.filter((customer) => customer.name.toLowerCase().includes(query));
  }, [customerOptions, customerSearch]);
  const selectedCustomerName = customerOptions.find(
    (customer) => customer.id === selectedCustomer,
  )?.name || '';
  const isCustomerWithDetails = selectedCustomer === '1';

  function selectCustomer(customerID) {
    setSelectedCustomer(customerID);
    if (customerID === '1') {
      setIsCreditSale(false);
      if (isCreditSale) {
        setCashAmount('');
        setOnlineAmount('');
      }
    }
  }

  function handleCreditSaleChange(event) {
    const isCredit = event.target.checked;
    setIsCreditSale(isCredit);
    setCashAmount(isCredit ? '0' : '');
    setOnlineAmount(isCredit ? '0' : '');
  }

  return (
    <div className={`section-page pos-page${isAddingSale ? ' is-adding-sale' : ''}`} data-testid="pos-page">
      <h1>Transactions / POS</h1>

      {!isAddingSale ? (
        <section className="pos-card" aria-label="Sales list">
          <div className="pos-toolbar">
            <label className="pos-search-wrap">
              <span className="pos-search-icon" aria-hidden="true">⌕</span>
              <input
                type="search"
                placeholder="Search Sale"
                aria-label="Search sales"
                value={saleSearch}
                onChange={(event) => setSaleSearch(event.target.value)}
              />
            </label>
            <button className="pos-add-button" type="button" onClick={() => setIsAddingSale(true)}>
              <span aria-hidden="true">＋</span> Add Sale
            </button>
          </div>

          <div className="pos-table-wrap">
            <table className="pos-table">
              <thead>
                <tr>
                  <th scope="col">Sale ID</th>
                  <th scope="col">Party Type</th>
                  <th scope="col">Customer Name</th>
                  <th scope="col">Total Amount</th>
                  <th scope="col">Item</th>
                  <th scope="col">Edit</th>
                  <th scope="col">Delete</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td colSpan="7" className="pos-empty-state" role="status">
                    <span className="pos-empty-icon" aria-hidden="true">▤</span>
                    <strong>{saleSearch.trim() ? 'No matching sales' : 'No sales yet'}</strong>
                    <span>{saleSearch.trim() ? 'Try another search.' : 'Recorded sales will appear here.'}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="pos-card pos-entry-card" aria-label="Add sale">
          <div className="pos-form-section">
            <div className="pos-info-grid">
              <div className="pos-field">
                <label htmlFor="pos-customer">Customer <span aria-hidden="true">*</span></label>
                <div className="pos-customer-combobox">
                  <input
                    id="pos-customer"
                    type="text"
                    role="combobox"
                    autoComplete="off"
                    placeholder={isLoadingCustomers ? 'Loading customers...' : 'Select Customer'}
                    value={isCustomerDropdownOpen ? customerSearch : selectedCustomerName}
                    aria-autocomplete="list"
                    aria-controls="pos-customer-options"
                    aria-expanded={isCustomerDropdownOpen}
                    aria-activedescendant={
                      isCustomerDropdownOpen && filteredCustomers[activeCustomerIndex]
                        ? `pos-customer-option-${filteredCustomers[activeCustomerIndex].id}`
                        : undefined
                    }
                    onFocus={() => {
                      setCustomerSearch('');
                      setActiveCustomerIndex(0);
                      setIsCustomerDropdownOpen(true);
                    }}
                    onBlur={() => setIsCustomerDropdownOpen(false)}
                    onChange={(event) => {
                      setSelectedCustomer('');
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
                      } else if (
                        event.key === 'Enter'
                        && isCustomerDropdownOpen
                        && filteredCustomers[activeCustomerIndex]
                      ) {
                        event.preventDefault();
                        selectCustomer(filteredCustomers[activeCustomerIndex].id);
                        setCustomerSearch('');
                        setIsCustomerDropdownOpen(false);
                      } else if (event.key === 'Escape') {
                        setIsCustomerDropdownOpen(false);
                        setCustomerSearch('');
                      }
                    }}
                  />
                  {isCustomerDropdownOpen && (
                    <div
                      id="pos-customer-options"
                      className="pos-customer-options"
                      role="listbox"
                      aria-label="Customers"
                      onMouseDown={(event) => event.preventDefault()}
                    >
                      {filteredCustomers.length > 0 ? filteredCustomers.map((customer, index) => (
                        <div
                          id={`pos-customer-option-${customer.id}`}
                          key={customer.id}
                          className={`pos-customer-option${index === activeCustomerIndex ? ' is-active' : ''}`}
                          role="option"
                          aria-selected={customer.id === selectedCustomer}
                          onMouseEnter={() => setActiveCustomerIndex(index)}
                          onClick={() => {
                            selectCustomer(customer.id);
                            setCustomerSearch('');
                            setIsCustomerDropdownOpen(false);
                          }}
                        >
                          {customer.name}
                        </div>
                      )) : (
                        <div className="pos-customer-no-options" role="status">
                          {isLoadingCustomers ? 'Loading customers...' : 'No customers found.'}
                        </div>
                      )}
                    </div>
                  )}
                  {customerLoadError && (
                    <span className="pos-customer-load-error" role="alert">
                      {customerLoadError}{' '}
                      <button type="button" onClick={() => setReloadCustomersKey((key) => key + 1)}>
                        Retry
                      </button>
                    </span>
                  )}
                </div>
              </div>
              {isCustomerWithDetails && (
                <>
                  <div className="pos-field">
                    <label htmlFor="pos-customer-name">Customer Name</label>
                    <input id="pos-customer-name" type="text" placeholder="Walking Customer Name" />
                  </div>
                  <div className="pos-field">
                    <label htmlFor="pos-customer-contact">Customer Contact No</label>
                    <input id="pos-customer-contact" type="tel" placeholder="Walking Customer Contact No" />
                  </div>
                  <div className="pos-field">
                    <label htmlFor="pos-bill-book">Bill Book No</label>
                    <input id="pos-bill-book" type="text" placeholder="Bill Book No" />
                  </div>
                </>
              )}
              <div className="pos-field">
                <label htmlFor="pos-sale-date">Sale Date</label>
                <div className="pos-date-picker">
                  <input
                    id="pos-sale-date"
                    type="text"
                    value={formatSaleDate(saleDate)}
                    placeholder="DD-MMM-YYYY"
                    readOnly
                  />
                  <button
                    className="pos-date-picker-button"
                    type="button"
                    aria-label="Open sale date calendar"
                    onClick={() => {
                      const datePicker = saleDatePickerRef.current;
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
                    ref={saleDatePickerRef}
                    className="pos-date-native-input"
                    type="date"
                    value={saleDate}
                    onChange={(event) => setSaleDate(event.target.value)}
                    tabIndex="-1"
                    aria-hidden="true"
                  />
                </div>
              </div>
              {!isCustomerWithDetails && (
                <div className="pos-credit-field">
                  <label htmlFor="pos-credit">Credit</label>
                  <input
                    id="pos-credit"
                    type="checkbox"
                    checked={isCreditSale}
                    onChange={handleCreditSaleChange}
                  />
                </div>
              )}
            </div>
          </div>

          <div className="pos-form-section pos-items-section">
            <div className="pos-item-entry-grid">
              <div className="pos-field">
                <label htmlFor="pos-search-item">Item</label>
                <div className="pos-search-wrap">
                  <span className="pos-search-icon" aria-hidden="true">⌕</span>
                  <input
                    id="pos-search-item"
                    type="search"
                    placeholder="Search Model, RamRom, IMEI"
                  />
                </div>
              </div>
            </div>

            <div className="pos-table-wrap pos-detail-wrap">
              <table className="pos-table pos-detail-table">
                <thead>
                  <tr>
                    <th scope="col">Item</th>
                    <th scope="col">IMEI</th>
                    <th scope="col">Sale Price</th>
                    <th scope="col">Delete</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan="4" className="pos-detail-empty" role="status">
                      Items added to this sale will appear here.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="pos-total-fields">
            <div className="pos-total-row">
              <label htmlFor="pos-cash-amount">Cash Amount</label>
              <div className="pos-amount-input">
                <span>PKR</span>
                <input
                  id="pos-cash-amount"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={cashAmount}
                  onChange={(event) => setCashAmount(event.target.value)}
                  disabled={isCreditSale}
                />
              </div>
            </div>
            <div className="pos-total-row">
              <label htmlFor="pos-online-amount">Online Transfer Amount</label>
              <div className="pos-amount-input">
                <span>PKR</span>
                <input
                  id="pos-online-amount"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={onlineAmount}
                  onChange={(event) => setOnlineAmount(event.target.value)}
                  disabled={isCreditSale}
                />
              </div>
            </div>
          </div>

          <div className="pos-form-actions">
            <button className="pos-save-button" type="button">Save Sale</button>
            <button className="pos-cancel-button" type="button" onClick={() => setIsAddingSale(false)}>
              Cancel
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

export default POSPage;
