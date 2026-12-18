import React, { useEffect, useMemo, useRef, useState } from 'react';
import { API_BASE_URL, apiFetch } from '../api';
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

function getPaymentRecordID() {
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

function SupplierPaymentPage() {
  const user = useUser();
  const connString = user && user.connString;
  const userID = user && user.userID;
  const [isAddingPayment, setIsAddingPayment] = useState(false);
  const [paymentDate, setPaymentDate] = useState(getCurrentDateValue);
  const [amountPaid, setAmountPaid] = useState('');
  const [paymentMode, setPaymentMode] = useState('1');
  const [referenceNo, setReferenceNo] = useState('');
  const [remarks, setRemarks] = useState('');
  const [selectedPurchaseIDs, setSelectedPurchaseIDs] = useState([]);
  const [isSavingPayment, setIsSavingPayment] = useState(false);
  const [paymentSaveError, setPaymentSaveError] = useState('');
  const [paymentSaveMessage, setPaymentSaveMessage] = useState('');
  const [isDeletingPaymentID, setIsDeletingPaymentID] = useState(null);
  const [paymentDeleteError, setPaymentDeleteError] = useState('');
  const [paymentDeleteMessage, setPaymentDeleteMessage] = useState('');
  const [payments, setPayments] = useState([]);
  const [isLoadingPayments, setIsLoadingPayments] = useState(false);
  const [paymentLoadError, setPaymentLoadError] = useState('');
  const [reloadPaymentsKey, setReloadPaymentsKey] = useState(0);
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
    let isActive = true;

    async function loadPayments() {
      setPayments([]);
      setPaymentLoadError('');

      if (typeof connString !== 'string' || !connString.trim()) {
        setIsLoadingPayments(false);
        setPaymentLoadError('Unable to load payments.');
        return;
      }

      setIsLoadingPayments(true);
      try {
        const response = await apiFetch(API_BASE_URL + '/CustomerReceipt/GetReceipt_Payment?TypeID=2', {
          method: 'GET',
          headers: {
            ConnectionString: connString,
          },
        });

        if (!response.ok) {
          throw new Error('Payment request failed.');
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
          throw new Error('Payment response is invalid.');
        }

        if (isActive) {
          setPayments(data);
        }
      } catch {
        if (isActive) {
          setPaymentLoadError('Unable to load payments. Please try again.');
        }
      } finally {
        if (isActive) {
          setIsLoadingPayments(false);
        }
      }
    }

    loadPayments();
    return () => {
      isActive = false;
    };
  }, [connString, reloadPaymentsKey]);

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
        const response = await apiFetch(API_BASE_URL + '/Party/GetPartyData?TypeID=5', {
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
    setSelectedPurchaseIDs([]);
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
          setSelectedPurchaseIDs(data.map((invoice) => String(invoice.documentID)));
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

  const savePayment = async () => {
    setPaymentSaveError('');
    setPaymentSaveMessage('');

    if (typeof connString !== 'string' || !connString.trim() || !Number.isFinite(userID)) {
      setPaymentSaveError('Unable to save payment. Please sign in again.');
      return;
    }

    const supplierID = Number(supplier);
    if (!Number.isSafeInteger(supplierID) || supplierID <= 0) {
      setPaymentSaveError('Select a supplier before saving.');
      return;
    }

    const selectedInvoices = creditInvoices.filter(
      (invoice) => selectedPurchaseIDs.includes(String(invoice.documentID)),
    );
    if (selectedInvoices.length === 0) {
      setPaymentSaveError('Select at least one purchase before saving.');
      return;
    }

    const amount = Number(amountPaid);
    if (!paymentDate || !Number.isSafeInteger(amount) || amount <= 0 || amount > 2147483647) {
      setPaymentSaveError('Enter a payment date and a whole-number amount greater than zero.');
      return;
    }

    setIsSavingPayment(true);
    let remainingOffer = amount;
    let realizedAmount = 0;
    let savedPaymentCount = 0;
    try {
      const recordID = getPaymentRecordID();
      for (const invoice of selectedInvoices) {
        if (remainingOffer <= 0) {
          break;
        }

        const purchaseID = Number(invoice.documentID);
        const remainingCredit = convertToInt32(invoice.remainingAmount);
        if (!Number.isSafeInteger(purchaseID) || purchaseID <= 0 || remainingCredit < 0) {
          throw new Error('Selected credit invoice data is invalid.');
        }

        const paymentAmount = Math.min(remainingCredit, remainingOffer);
        if (paymentAmount <= 0) {
          continue;
        }

        const payment = {
          RecordID: recordID,
          PurchaseID: purchaseID,
          SupplierID: supplierID,
          PaymentMode: Number(paymentMode),
          PaymentDate: paymentDate,
          Amount: paymentAmount,
          Remarks: remarks.trim(),
          ReferenceNo: referenceNo.trim(),
        };
        const response = await apiFetch(API_BASE_URL + '/SupplierPayment/InsertUpdatePayment', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ConnectionString: connString,
          },
          body: JSON.stringify({
            UserID: userID,
            TypeID: 1,
            JsonString: JSON.stringify(payment),
          }),
        });

        if (!response.ok) {
          throw new Error(`Payment save request failed for purchase ${purchaseID}.`);
        }

        const result = await response.json();
        if (!result || typeof result.status !== 'boolean') {
          throw new Error('Payment response is invalid. Please try again.');
        }

        if (!result.status) {
          throw new Error(
            typeof result.message === 'string' && result.message
              ? result.message
              : `Unable to save payment for purchase ${purchaseID}.`,
          );
        }

        savedPaymentCount += 1;
        realizedAmount += paymentAmount;
        remainingOffer -= paymentAmount;
      }

      if (savedPaymentCount === 0) {
        setPaymentSaveError('No payment was saved because the selected purchases have no outstanding balance.');
        return;
      }

      setPaymentSaveMessage(
        `Payment saved successfully. Applied ${realizedAmount} across ${savedPaymentCount} purchase(s).`,
      );
      setReloadPaymentsKey((key) => key + 1);
      setReloadCreditInvoicesKey((key) => key + 1);
      setIsAddingPayment(false);
    } catch (error) {
      const errorMessage = error instanceof Error
        ? error.message
        : 'Unable to save payment. Please try again.';
      setPaymentSaveError(
        savedPaymentCount > 0
          ? `${errorMessage} ${savedPaymentCount} payment(s) were already saved; review the payments before retrying.`
          : errorMessage,
      );
      if (savedPaymentCount > 0) {
        setReloadPaymentsKey((key) => key + 1);
        setReloadCreditInvoicesKey((key) => key + 1);
      }
    } finally {
      setIsSavingPayment(false);
    }
  };

  const deletePayment = async (payment) => {
    if (isDeletingPaymentID !== null) {
      return;
    }

    if (!window.confirm('Are you sure you want to Delete?')) {
      return;
    }

    setPaymentDeleteError('');
    setPaymentDeleteMessage('');

    if (typeof connString !== 'string' || !connString.trim() || !Number.isFinite(userID)) {
      setPaymentDeleteError('Unable to delete payment. Please sign in again.');
      return;
    }

    if (
      typeof payment.recordID !== 'string'
      || !payment.recordID.trim()
      || typeof payment.paymentDate !== 'string'
      || !payment.paymentDate.trim()
    ) {
      setPaymentDeleteError('Unable to delete payment. Record ID and payment date are required.');
      return;
    }

    const paymentDateValue = payment.paymentDate.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(paymentDateValue)) {
      setPaymentDeleteError('Unable to delete payment. Payment date is invalid.');
      return;
    }

    setIsDeletingPaymentID(payment.recordID);
    try {
      const deleteRequest = {
        RecordID: payment.recordID,
        PurchaseID: Number.isSafeInteger(Number(payment.purchaseID))
          ? Number(payment.purchaseID)
          : 0,
        SupplierID: 0,
        PaymentMode: 0,
        PaymentDate: paymentDateValue,
        Amount: 0,
        Remarks: '',
        ReferenceNo: '',
      };
      const response = await apiFetch(API_BASE_URL + '/SupplierPayment/InsertUpdatePayment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ConnectionString: connString,
        },
        body: JSON.stringify({
          UserID: userID,
          TypeID: 2,
          JsonString: JSON.stringify(deleteRequest),
        }),
      });

      if (!response.ok) {
        throw new Error('Payment delete request failed. Please try again.');
      }

      const result = await response.json();
      if (!result || typeof result !== 'object') {
        throw new Error('Payment delete response is invalid.');
      }

      if (result.status === false) {
        throw new Error(
          typeof result.message === 'string' && result.message
            ? result.message
            : 'Unable to delete payment.',
        );
      }

      if (
        result.status !== true
        && (result.UserID !== userID
          || result.TypeID !== 1
          || result.JsonString !== JSON.stringify(deleteRequest))
      ) {
        throw new Error('Payment delete response is invalid.');
      }

      setPaymentDeleteMessage(
        typeof result.message === 'string' && result.message
          ? result.message
          : 'Payment deleted successfully.',
      );
      setPayments((currentPayments) => currentPayments.filter(
        (currentPayment) => currentPayment.recordID !== payment.recordID,
      ));
      setReloadPaymentsKey((key) => key + 1);
    } catch (error) {
      setPaymentDeleteError(
        error instanceof Error ? error.message : 'Unable to delete payment. Please try again.',
      );
    } finally {
      setIsDeletingPaymentID(null);
    }
  };

  return (
    <div
      className={`section-page supplier-payment-page${isAddingPayment ? ' is-adding-payment' : ''}`}
      data-testid="supplier-payment-page"
    >
      <h1>Accounts / Supplier Payment</h1>
      {paymentSaveMessage && <p role="status">{paymentSaveMessage}</p>}

      {!isAddingPayment ? (
        <section className="supplier-payment-card" aria-label="Supplier payment list">
          {paymentDeleteError && <p role="alert">{paymentDeleteError}</p>}
          {paymentDeleteMessage && <p role="status">{paymentDeleteMessage}</p>}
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
                setPaymentMode('1');
                setReferenceNo('');
                setRemarks('');
                setSelectedPurchaseIDs([]);
                setPaymentSaveError('');
                setPaymentSaveMessage('');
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
                {paymentLoadError ? (
                  <tr>
                    <td colSpan="5" className="supplier-payment-empty-state" role="alert">
                      {paymentLoadError}{' '}
                      <button type="button" onClick={() => setReloadPaymentsKey((key) => key + 1)}>
                        Retry
                      </button>
                    </td>
                  </tr>
                ) : isLoadingPayments ? (
                  <tr>
                    <td colSpan="5" className="supplier-payment-empty-state">Loading payments...</td>
                  </tr>
                ) : payments.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="supplier-payment-empty-state">
                      <span className="supplier-payment-empty-icon" aria-hidden="true">▤</span>
                      <strong>No payments yet</strong>
                      <span>Supplier payments will appear here.</span>
                    </td>
                  </tr>
                ) : payments.map((payment, index) => (
                  <tr key={payment.recordID || `${payment.partyName}-${payment.paymentDate}-${index}`}>
                    <td data-label="Supplier Name">{payment.partyName}</td>
                    <td data-label="Amount">{payment.amount.toFixed(2)}</td>
                    <td data-label="Payment Date">{formatPaymentDate(payment.paymentDate.slice(0, 10))}</td>
                    <td data-label="Payment Mode">{payment.paymentMode}</td>
                    <td data-label="Delete">
                      <button
                        className="supplier-payment-action-button supplier-payment-delete-button"
                        type="button"
                        aria-label={`Delete payment ${payment.recordID || ''}`}
                        title="Delete payment"
                        disabled={isDeletingPaymentID !== null}
                        onClick={() => deletePayment(payment)}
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
        <section className="supplier-payment-card supplier-payment-form-card" aria-label="Add supplier payment">
          <div className="supplier-payment-form-layout">
            <aside className="supplier-payment-credit-panel" aria-labelledby="supplier-payment-credit-heading">
              <h2 id="supplier-payment-credit-heading" className="supplier-payment-section-heading">
                Pending Invoices
              </h2>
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
                        <td data-label="Purchase ID">
                          <label>
                            <input
                              type="checkbox"
                              aria-label={`Select purchase ${invoice.documentID}`}
                              checked={selectedPurchaseIDs.includes(String(invoice.documentID))}
                              onChange={(event) => {
                                const isChecked = event.target.checked;
                                const purchaseID = String(invoice.documentID);
                                setSelectedPurchaseIDs((currentPurchaseIDs) => (
                                  isChecked
                                    ? currentPurchaseIDs.includes(purchaseID)
                                      ? currentPurchaseIDs
                                      : [...currentPurchaseIDs, purchaseID]
                                    : currentPurchaseIDs.filter(
                                      (currentPurchaseID) => currentPurchaseID !== purchaseID,
                                    )
                                ));
                              }}
                            />
                            {invoice.documentID}
                          </label>
                        </td>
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

            <div className="supplier-payment-fields">
              <h2 className="supplier-payment-section-heading">Payment Detail</h2>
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
                <select
                  id="supplier-payment-mode"
                  value={paymentMode}
                  onChange={(event) => setPaymentMode(event.target.value)}
                >
                  <option value="1">Cash</option>
                  <option value="2">Online Transfer</option>
                </select>
              </div>

              <div className="supplier-payment-field">
                <label htmlFor="supplier-payment-reference">Reference #</label>
                <input
                  id="supplier-payment-reference"
                  type="text"
                  placeholder="Reference #"
                  value={referenceNo}
                  onChange={(event) => setReferenceNo(event.target.value)}
                />
              </div>

              <div className="supplier-payment-field">
                <label htmlFor="supplier-payment-remarks">Remarks</label>
                <input
                  id="supplier-payment-remarks"
                  type="text"
                  placeholder="Remarks"
                  value={remarks}
                  onChange={(event) => setRemarks(event.target.value)}
                />
              </div>
              {paymentSaveError && <p role="alert">{paymentSaveError}</p>}
              <div className="supplier-payment-form-actions">
                <button
                  className="supplier-payment-save-button"
                  type="button"
                  onClick={savePayment}
                  disabled={isSavingPayment || isLoadingCreditInvoices}
                >
                  {isSavingPayment ? 'Saving...' : 'Save'}
                </button>
                <button
                  className="supplier-payment-cancel-button"
                  type="button"
                  onClick={() => {
                    setPaymentSaveError('');
                    setIsAddingPayment(false);
                  }}
                  disabled={isSavingPayment}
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

export default SupplierPaymentPage;
