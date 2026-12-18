import React, { useEffect, useMemo, useRef, useState } from 'react';
import { API_BASE_URL, apiFetch } from '../api';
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

function getReceiptRecordID() {
  const date = new Date();
  const year = String(date.getFullYear());
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${year}${month}${day}${hours}${minutes}${seconds}`;
}

function convertToInt32(value) {
  if (!Number.isFinite(value) || value < -2147483648 || value > 2147483647) {
    throw new Error('Credit invoice amount is invalid.');
  }

  const lower = Math.floor(value);
  const fraction = value - lower;
  if (fraction === 0.5) {
    return lower % 2 === 0 ? lower : lower + 1;
  }
  return Math.round(value);
}

function CustomerReceiptPage() {
  const user = useUser();
  const connString = user && user.connString;
  const userID = user && user.userID;
  const [isAddingReceipt, setIsAddingReceipt] = useState(false);
  const [receiptDate, setReceiptDate] = useState(getCurrentDateValue);
  const [amountReceived, setAmountReceived] = useState('');
  const [paymentMode, setPaymentMode] = useState('1');
  const [referenceNo, setReferenceNo] = useState('');
  const [remarks, setRemarks] = useState('');
  const [selectedSaleIDs, setSelectedSaleIDs] = useState([]);
  const [isSavingReceipt, setIsSavingReceipt] = useState(false);
  const [receiptSaveError, setReceiptSaveError] = useState('');
  const [receiptSaveMessage, setReceiptSaveMessage] = useState('');
  const [isDeletingReceiptID, setIsDeletingReceiptID] = useState(null);
  const [receiptDeleteError, setReceiptDeleteError] = useState('');
  const [receiptDeleteMessage, setReceiptDeleteMessage] = useState('');
  const [receipts, setReceipts] = useState([]);
  const [isLoadingReceipts, setIsLoadingReceipts] = useState(false);
  const [receiptLoadError, setReceiptLoadError] = useState('');
  const [reloadReceiptsKey, setReloadReceiptsKey] = useState(0);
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
    let isActive = true;

    async function loadReceipts() {
      setReceipts([]);
      setReceiptLoadError('');

      if (typeof connString !== 'string' || !connString.trim()) {
        setIsLoadingReceipts(false);
        setReceiptLoadError('Unable to load receipts.');
        return;
      }

      setIsLoadingReceipts(true);
      try {
        const response = await apiFetch(API_BASE_URL + '/CustomerReceipt/GetReceipt_Payment?TypeID=1', {
          method: 'GET',
          headers: {
            ConnectionString: connString,
          },
        });

        if (!response.ok) {
          throw new Error('Receipt request failed.');
        }

        const data = await response.json();
        if (!Array.isArray(data) || data.some((item) => (
          !item
          || typeof item.partyName !== 'string'
          || typeof item.paymentDate !== 'string'
          || !Number.isFinite(item.amount)
          || typeof item.recordID !== 'string'
          || typeof item.paymentMode !== 'string'
        ))) {
          throw new Error('Receipt response is invalid.');
        }

        if (isActive) {
          setReceipts(data);
        }
      } catch {
        if (isActive) {
          setReceiptLoadError('Unable to load receipts. Please try again.');
        }
      } finally {
        if (isActive) {
          setIsLoadingReceipts(false);
        }
      }
    }

    loadReceipts();
    return () => {
      isActive = false;
    };
  }, [connString, reloadReceiptsKey]);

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
        const response = await apiFetch(API_BASE_URL + '/Party/GetPartyData?TypeID=4', {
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
    setSelectedSaleIDs([]);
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
        const response = await apiFetch(
          `${API_BASE_URL}/CustomerReceipt/GetCreditInvoices?${params.toString()}`,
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
          setSelectedSaleIDs(data.map((invoice) => String(invoice.documentID)));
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

  const saveReceipt = async () => {
    setReceiptSaveError('');
    setReceiptSaveMessage('');

    if (typeof connString !== 'string' || !connString.trim() || !Number.isFinite(userID)) {
      setReceiptSaveError('Unable to save receipt. Please sign in again.');
      return;
    }

    const customerID = Number(customer);
    if (!Number.isSafeInteger(customerID) || customerID <= 0) {
      setReceiptSaveError('Select a customer before saving.');
      return;
    }

    const selectedInvoices = creditInvoices.filter(
      (invoice) => selectedSaleIDs.includes(String(invoice.documentID)),
    );
    if (selectedInvoices.length === 0) {
      setReceiptSaveError('Select at least one sale before saving.');
      return;
    }

    const amount = Number(amountReceived);
    if (!receiptDate || !Number.isSafeInteger(amount) || amount <= 0 || amount > 2147483647) {
      setReceiptSaveError('Enter a receipt date and a whole-number amount greater than zero.');
      return;
    }

    setIsSavingReceipt(true);
    let remainingOffer = amount;
    let realizedAmount = 0;
    let savedReceiptCount = 0;
    try {
      const recordID = getReceiptRecordID();
      for (const invoice of selectedInvoices) {
        if (remainingOffer <= 0) {
          break;
        }

        const saleID = Number(invoice.documentID);
        const remainingCredit = convertToInt32(invoice.remainingAmount);
        if (!Number.isSafeInteger(saleID) || saleID <= 0 || remainingCredit < 0) {
          throw new Error('Selected credit invoice data is invalid.');
        }

        const paymentAmount = Math.min(remainingCredit, remainingOffer);
        if (paymentAmount <= 0) {
          continue;
        }

        const receipt = {
          RecordID: recordID,
          SaleID: saleID,
          CustomerID: customerID,
          PaymentMode: Number(paymentMode),
          PaymentDate: receiptDate,
          Amount: paymentAmount,
          Remarks: remarks.trim(),
          ReferenceNo: referenceNo.trim(),
        };
        const response = await apiFetch(API_BASE_URL + '/CustomerReceipt/InsertUpdateReceipt', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ConnectionString: connString,
          },
          body: JSON.stringify({
            UserID: userID,
            TypeID: 1,
            JsonString: JSON.stringify(receipt),
          }),
        });

        if (!response.ok) {
          throw new Error(`Receipt save request failed for sale ${saleID}.`);
        }

        const result = await response.json();
        if (!result || typeof result.status !== 'boolean') {
          throw new Error('Receipt response is invalid. Please try again.');
        }

        if (!result.status) {
          throw new Error(
            typeof result.message === 'string' && result.message
              ? result.message
              : `Unable to save receipt for sale ${saleID}.`,
          );
        }

        savedReceiptCount += 1;
        realizedAmount += paymentAmount;
        remainingOffer -= paymentAmount;
      }

      if (savedReceiptCount === 0) {
        setReceiptSaveError('No receipt was saved because the selected sales have no outstanding balance.');
        return;
      }

      setReceiptSaveMessage(
        `Receipt saved successfully. Applied ${realizedAmount} across ${savedReceiptCount} sale(s).`,
      );
      setReloadReceiptsKey((key) => key + 1);
      setIsAddingReceipt(false);
    } catch (error) {
      const errorMessage = error instanceof Error
        ? error.message
        : 'Unable to save receipt. Please try again.';
      setReceiptSaveError(
        savedReceiptCount > 0
          ? `${errorMessage} ${savedReceiptCount} payment(s) were already saved; review the receipts before retrying.`
          : errorMessage,
      );
      if (savedReceiptCount > 0) {
        setReloadReceiptsKey((key) => key + 1);
        setReloadCreditInvoicesKey((key) => key + 1);
      }
    } finally {
      setIsSavingReceipt(false);
    }
  };

  const deleteReceipt = async (receipt) => {
    if (isDeletingReceiptID !== null) {
      return;
    }

    if (!window.confirm('Are you sure you want to Delete?')) {
      return;
    }

    setReceiptDeleteError('');
    setReceiptDeleteMessage('');

    if (
      typeof connString !== 'string'
      || !connString.trim()
      || !Number.isFinite(userID)
    ) {
      setReceiptDeleteError('Unable to delete receipt. Please sign in again.');
      return;
    }

    if (
      typeof receipt.recordID !== 'string'
      || !receipt.recordID.trim()
      || typeof receipt.paymentDate !== 'string'
      || !receipt.paymentDate.trim()
    ) {
      setReceiptDeleteError('Unable to delete receipt. Record ID and payment date are required.');
      return;
    }

    setIsDeletingReceiptID(receipt.recordID);
    try {
      const response = await apiFetch(API_BASE_URL + '/CustomerReceipt/InsertUpdateReceipt', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ConnectionString: connString,
        },
        body: JSON.stringify({
          UserID: userID,
          TypeID: 2,
          JsonString: JSON.stringify({
            RecordID: receipt.recordID,
            SaleID: 0,
            CustomerID: 0,
            PaymentMode: 0,
            PaymentDate: receipt.paymentDate.slice(0, 10),
            Amount: 0,
            Remarks: '',
            ReferenceNo: '',
          }),
        }),
      });

      if (!response.ok) {
        throw new Error('Receipt delete request failed.');
      }

      const result = await response.json();
      if (!result || typeof result.status !== 'boolean') {
        throw new Error('Receipt delete response is invalid.');
      }

      if (!result.status) {
        throw new Error(
          typeof result.message === 'string' && result.message
            ? result.message
            : 'Unable to delete receipt.',
        );
      }

      setReceiptDeleteMessage(result.message || 'Receipt deleted successfully.');
      setReceipts((currentReceipts) => currentReceipts.filter(
        (currentReceipt) => currentReceipt.recordID !== receipt.recordID,
      ));
    } catch (error) {
      setReceiptDeleteError(
        error instanceof Error ? error.message : 'Unable to delete receipt. Please try again.',
      );
    } finally {
      setIsDeletingReceiptID(null);
    }
  };

  return (
    <div
      className={`section-page customer-receipt-page${isAddingReceipt ? ' is-adding-receipt' : ''}`}
      data-testid="customer-receipt-page"
    >
      <h1>Accounts / Customer Receipt</h1>
      {receiptSaveMessage && <p role="status">{receiptSaveMessage}</p>}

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
                setPaymentMode('1');
                setReferenceNo('');
                setRemarks('');
                setSelectedSaleIDs([]);
                setReceiptSaveError('');
                setReceiptSaveMessage('');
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
            {receiptDeleteError && <p role="alert">{receiptDeleteError}</p>}
            {receiptDeleteMessage && <p role="status">{receiptDeleteMessage}</p>}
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
                {receiptLoadError ? (
                  <tr>
                    <td colSpan="5" className="customer-receipt-empty-state" role="alert">
                      {receiptLoadError}{' '}
                      <button type="button" onClick={() => setReloadReceiptsKey((key) => key + 1)}>
                        Retry
                      </button>
                    </td>
                  </tr>
                ) : isLoadingReceipts ? (
                  <tr>
                    <td colSpan="5" className="customer-receipt-empty-state">Loading receipts...</td>
                  </tr>
                ) : receipts.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="customer-receipt-empty-state">
                      <span className="customer-receipt-empty-icon" aria-hidden="true">▤</span>
                      <strong>No receipts yet</strong>
                      <span>Customer receipts will appear here.</span>
                    </td>
                  </tr>
                ) : receipts.map((receipt, index) => (
                  <tr key={receipt.recordID || `${receipt.partyName}-${receipt.paymentDate}-${index}`}>
                    <td data-label="Customer Name">{receipt.partyName}</td>
                    <td data-label="Amount">{receipt.amount.toFixed(2)}</td>
                    <td data-label="Payment Date">{formatReceiptDate(receipt.paymentDate.slice(0, 10))}</td>
                    <td data-label="Payment Mode">{receipt.paymentMode}</td>
                    <td data-label="Delete">
                      <button
                        className="customer-receipt-action-button customer-receipt-delete-button"
                        type="button"
                        aria-label={
                          isDeletingReceiptID === receipt.recordID
                            ? `Deleting receipt ${receipt.recordID}`
                            : `Delete receipt ${receipt.recordID || 'without record ID'}`
                        }
                        title={
                          receipt.recordID && receipt.paymentDate
                            ? 'Delete receipt'
                            : 'Receipt record ID and payment date are required to delete'
                        }
                        disabled={
                          isDeletingReceiptID !== null
                          || !receipt.recordID
                          || !receipt.paymentDate
                        }
                        onClick={() => deleteReceipt(receipt)}
                      >
                        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6l-1 14H6L5 6" />
                          <path d="M10 11v6M14 11v6" />
                          <path d="M9 6V4h6v2" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="customer-receipt-card customer-receipt-form-card" aria-label="Add customer receipt">
          <div className="customer-receipt-form-layout">
            <aside
              className="customer-receipt-credit-panel"
              aria-labelledby="customer-receipt-credit-heading"
            >
              <h2 id="customer-receipt-credit-heading" className="customer-receipt-section-heading">
                Pending Invoices
              </h2>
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
                        <td data-label="Sale ID">
                          <label>
                            <input
                              type="checkbox"
                              aria-label={`Select sale ${invoice.documentID}`}
                              checked={selectedSaleIDs.includes(String(invoice.documentID))}
                              onChange={(event) => {
                                const isChecked = event.target.checked;
                                const saleID = String(invoice.documentID);
                                setSelectedSaleIDs((currentSaleIDs) => (
                                  isChecked
                                    ? currentSaleIDs.includes(saleID)
                                      ? currentSaleIDs
                                      : [...currentSaleIDs, saleID]
                                    : currentSaleIDs.filter((currentSaleID) => currentSaleID !== saleID)
                                ));
                              }}
                            />
                            {invoice.documentID}
                          </label>
                        </td>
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

            <div className="customer-receipt-fields">
              <h2 className="customer-receipt-section-heading">Receipt Detail</h2>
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
                <select
                  id="receipt-payment-mode"
                  value={paymentMode}
                  onChange={(event) => setPaymentMode(event.target.value)}
                >
                  <option value="1">Cash</option>
                  <option value="2">Online Transfer</option>
                </select>
              </div>

              <div className="customer-receipt-field">
                <label htmlFor="receipt-reference">Reference #</label>
                <input
                  id="receipt-reference"
                  type="text"
                  placeholder="Reference #"
                  value={referenceNo}
                  onChange={(event) => setReferenceNo(event.target.value)}
                />
              </div>

              <div className="customer-receipt-field">
                <label htmlFor="receipt-remarks">Remarks</label>
                <input
                  id="receipt-remarks"
                  type="text"
                  placeholder="Remarks"
                  value={remarks}
                  onChange={(event) => setRemarks(event.target.value)}
                />
              </div>
              {receiptSaveError && <p role="alert">{receiptSaveError}</p>}
              <div className="customer-receipt-form-actions">
                <button
                  className="customer-receipt-save-button"
                  type="button"
                  onClick={saveReceipt}
                  disabled={isSavingReceipt || isLoadingCreditInvoices}
                >
                  {isSavingReceipt ? 'Saving...' : 'Save'}
                </button>
                <button
                  className="customer-receipt-cancel-button"
                  type="button"
                  onClick={() => {
                    setReceiptSaveError('');
                    setIsAddingReceipt(false);
                  }}
                  disabled={isSavingReceipt}
                >
                  Cancel
                </button>
              </div>
            </div>

          </div>

        </section>
      )}
    </div>
  );
}

export default CustomerReceiptPage;
