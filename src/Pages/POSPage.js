import React, { useEffect, useMemo, useRef, useState } from 'react';
import { API_BASE_URL, apiFetch } from '../api';
import { useUser } from '../UserContext';
import '../css/POSPage.css';

function formatCurrencyAmount(value) {
  const formattedValue = value.toFixed(2);
  return formattedValue.endsWith('.00') ? formattedValue.slice(0, -3) : formattedValue;
}

function formatSaleDate(value) {
  if (!value) {
    return '';
  }

  const [year, month, day] = value.split('T')[0].split('-').map(Number);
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
  const userID = user && user.userID;
  const roleID = user && user.roleID;
  const saleDatePickerRef = useRef(null);
  const salePriceInputRefs = useRef(new Map());
  const saleDetailRequestRef = useRef(0);
  const [isAddingSale, setIsAddingSale] = useState(false);
  const [editingSaleID, setEditingSaleID] = useState(null);
  const [saleDate, setSaleDate] = useState(getCurrentDateValue);
  const [customerName, setCustomerName] = useState('');
  const [customerContact, setCustomerContact] = useState('');
  const [billBookNo, setBillBookNo] = useState('');
  const [remarks, setRemarks] = useState('');
  const [isSavingSale, setIsSavingSale] = useState(false);
  const [saleSaveError, setSaleSaveError] = useState('');
  const [saleSaveMessage, setSaleSaveMessage] = useState('');
  const [saleDetailLoadError, setSaleDetailLoadError] = useState('');
  const [isLoadingSaleDetails, setIsLoadingSaleDetails] = useState(false);
  const [saleSearch, setSaleSearch] = useState('');
  const [sales, setSales] = useState([]);
  const [isLoadingSales, setIsLoadingSales] = useState(false);
  const [saleLoadError, setSaleLoadError] = useState('');
  const [reloadSalesKey, setReloadSalesKey] = useState(0);
  const [isDeletingSaleID, setIsDeletingSaleID] = useState(null);
  const [items, setItems] = useState([]);
  const [isLoadingItems, setIsLoadingItems] = useState(false);
  const [itemLoadError, setItemLoadError] = useState('');
  const [reloadItemsKey, setReloadItemsKey] = useState(0);
  const [itemSearch, setItemSearch] = useState('');
  const [isItemDropdownOpen, setIsItemDropdownOpen] = useState(false);
  const [activeItemIndex, setActiveItemIndex] = useState(0);
  const [saleItems, setSaleItems] = useState([]);
  const [salePriceToFocus, setSalePriceToFocus] = useState(null);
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
  const totalSalePrice = useMemo(() => {
    const total = saleItems.reduce((sum, item) => {
      const salePrice = Number(item.salePrice);
      return Number.isFinite(salePrice) ? sum + salePrice : sum;
    }, 0);
    return Number(total.toFixed(2));
  }, [saleItems]);

  useEffect(() => {
    if (isAddingSale) {
      return undefined;
    }

    let isActive = true;

    async function loadSales() {
      setSales([]);
      setSaleLoadError('');

      if (
        typeof connString !== 'string'
        || !connString.trim()
        || !Number.isFinite(userID)
        || !Number.isFinite(roleID)
      ) {
        setIsLoadingSales(false);
        setSaleLoadError('Unable to load sales. Please sign in again.');
        return;
      }

      setIsLoadingSales(true);
      try {
        const params = new URLSearchParams({
          UserID: String(userID),
          TypeID: String(roleID === 1 ? 1 : 2),
        });
        const response = await apiFetch(
          `${API_BASE_URL}/POS/GetSaleData?${params.toString()}`,
          {
            method: 'GET',
            headers: {
              ConnectionString: connString,
            },
          },
        );

        if (!response.ok) {
          throw new Error('Sale request failed.');
        }

        const data = await response.json();
        if (!Array.isArray(data) || data.some((sale) => (
          !sale
          || !Number.isFinite(sale.saleID)
          || typeof sale.saleDate !== 'string'
          || typeof sale.customerName !== 'string'
          || typeof sale.partyType !== 'string'
          || typeof sale.modelNames !== 'string'
          || !Number.isFinite(sale.totalAmount)
        ))) {
          throw new Error('Sale response is invalid.');
        }

        if (isActive) {
          setSales(data);
        }
      } catch {
        if (isActive) {
          setSaleLoadError('Unable to load sales. Please try again.');
        }
      } finally {
        if (isActive) {
          setIsLoadingSales(false);
        }
      }
    }

    loadSales();
    return () => {
      isActive = false;
    };
  }, [connString, isAddingSale, reloadSalesKey, roleID, userID]);

  useEffect(() => {
    if (!isAddingSale) {
      return undefined;
    }

    let isActive = true;

    async function loadItems() {
      setItems([]);
      setItemLoadError('');

      if (typeof connString !== 'string' || !connString.trim()) {
        setIsLoadingItems(false);
        setItemLoadError('Unable to load items. Please sign in again.');
        return;
      }

      setIsLoadingItems(true);
      try {
        const response = await apiFetch(API_BASE_URL + '/POS/GetItem', {
          method: 'GET',
          headers: {
            ConnectionString: connString,
          },
        });

        if (!response.ok) {
          throw new Error('Item request failed.');
        }

        const data = await response.json();
        if (!Array.isArray(data) || data.some((item) => (
          !item
          || !Number.isFinite(item.purchaseDetailID)
          || typeof item.itemName !== 'string'
          || !Number.isFinite(item.salePrice)
        ))) {
          throw new Error('Item response is invalid.');
        }

        if (isActive) {
          setItems(data);
        }
      } catch {
        if (isActive) {
          setItemLoadError('Unable to load items. Please try again.');
        }
      } finally {
        if (isActive) {
          setIsLoadingItems(false);
        }
      }
    }

    loadItems();
    return () => {
      isActive = false;
    };
  }, [connString, isAddingSale, reloadItemsKey]);

  useEffect(() => {
    if (isLoadingSaleDetails || saleDetailLoadError) {
      return;
    }

    if (isCreditSale) {
      setCashAmount('0');
      setOnlineAmount('0');
      return;
    }

    const parsedOnlineAmount = Number(onlineAmount);
    const nextOnlineAmount = Number.isFinite(parsedOnlineAmount)
      ? Math.min(Math.max(parsedOnlineAmount, 0), totalSalePrice)
      : 0;
    setOnlineAmount(formatCurrencyAmount(nextOnlineAmount));
    setCashAmount(formatCurrencyAmount(totalSalePrice - nextOnlineAmount));
  }, [isCreditSale, isLoadingSaleDetails, onlineAmount, saleDetailLoadError, totalSalePrice]);

  useEffect(() => {
    if (salePriceToFocus === null) {
      return;
    }

    const salePriceInput = salePriceInputRefs.current.get(salePriceToFocus);
    if (salePriceInput) {
      salePriceInput.focus();
      setSalePriceToFocus(null);
    }
  }, [saleItems, salePriceToFocus]);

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
        const response = await apiFetch(API_BASE_URL + '/Party/GetPartyData?TypeID=3', {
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
  const filteredItems = useMemo(() => {
    const query = itemSearch.trim().toLowerCase();
    return items.filter((item) => (
      !saleItems.some((saleItem) => saleItem.purchaseDetailID === item.purchaseDetailID)
      && item.itemName.toLowerCase().includes(query)
    ));
  }, [items, itemSearch, saleItems]);
  const filteredSales = useMemo(() => {
    const query = saleSearch.trim().toLowerCase();
    if (!query) {
      return sales;
    }

    return sales.filter((sale) => (
      [
        sale.saleID,
        sale.saleDate,
        sale.customerName,
        sale.customerContact,
        sale.billBookNo,
        sale.remarks,
        sale.partyType,
        sale.totalAmount,
        sale.modelNames,
        sale.cashAmount,
        sale.onlineAmount,
        sale.remainingAmount,
      ].some((value) => String(value ?? '').toLowerCase().includes(query))
    ));
  }, [sales, saleSearch]);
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

  function addSaleItem(item) {
    setSalePriceToFocus(item.purchaseDetailID);
    setSaleItems((currentItems) => {
      if (currentItems.some((saleItem) => saleItem.purchaseDetailID === item.purchaseDetailID)) {
        return currentItems;
      }

      return [...currentItems, {
        saleDetailID: 0,
        purchaseDetailID: item.purchaseDetailID,
        itemName: item.itemName,
        salePrice: String(item.salePrice),
      }];
    });
    setItemSearch('');
    setActiveItemIndex(0);
    setIsItemDropdownOpen(false);
  }

  function updateSaleItemPrice(purchaseDetailID, salePrice) {
    setSaleItems((currentItems) => currentItems.map((item) => (
      item.purchaseDetailID === purchaseDetailID ? { ...item, salePrice } : item
    )));
  }

  function updateCashAmountFromInput(value) {
    const parsedAmount = Number(value);
    const nextCashAmount = Number.isFinite(parsedAmount)
      ? Math.min(Math.max(parsedAmount, 0), totalSalePrice)
      : 0;
    setCashAmount(formatCurrencyAmount(nextCashAmount));
    setOnlineAmount(formatCurrencyAmount(totalSalePrice - nextCashAmount));
  }

  function updateOnlineAmountFromInput(value) {
    const parsedAmount = Number(value);
    const nextOnlineAmount = Number.isFinite(parsedAmount)
      ? Math.min(Math.max(parsedAmount, 0), totalSalePrice)
      : 0;
    setOnlineAmount(formatCurrencyAmount(nextOnlineAmount));
    setCashAmount(formatCurrencyAmount(totalSalePrice - nextOnlineAmount));
  }

  function handleCreditSaleChange(event) {
    const isCredit = event.target.checked;
    setIsCreditSale(isCredit);
    setCashAmount(isCredit ? '0' : '');
    setOnlineAmount(isCredit ? '0' : '');
  }

  function resetSaleForm() {
    setEditingSaleID(null);
    setSaleDate(getCurrentDateValue());
    setCustomerName('');
    setCustomerContact('');
    setBillBookNo('');
    setRemarks('');
    setSaleItems([]);
    setSelectedCustomer('');
    setIsCreditSale(false);
    setCashAmount('0');
    setOnlineAmount('0');
    setSaleDetailLoadError('');
    setIsLoadingSaleDetails(false);
  }

  async function editSale(sale) {
    const requestID = ++saleDetailRequestRef.current;
    resetSaleForm();
    setEditingSaleID(sale.saleID);
    setSaleDate(sale.saleDate.slice(0, 10));
    setCustomerName(sale.customerName);
    setCustomerContact(sale.customerContact || '');
    setBillBookNo(sale.billBookNo || '');
    setRemarks(sale.remarks || '');
    setSelectedCustomer(String(sale.customerID));
    setCashAmount(formatCurrencyAmount(Number(sale.cashAmount) || 0));
    setOnlineAmount(formatCurrencyAmount(Number(sale.onlineAmount) || 0));
    setIsCreditSale(
      sale.remainingAmount > 0
      && Number(sale.cashAmount) === 0
      && Number(sale.onlineAmount) === 0,
    );
    setSaleSaveError('');
    setSaleSaveMessage('');
    setSaleDetailLoadError('');
    setIsLoadingSaleDetails(true);
    setIsAddingSale(true);

    try {
      if (typeof connString !== 'string' || !connString.trim()) {
        throw new Error('Unable to load sale items. Please sign in again.');
      }

      const params = new URLSearchParams({ SaleID: String(sale.saleID) });
      const response = await apiFetch(
        `${API_BASE_URL}/POS/GetSaleDetail?${params.toString()}`,
        {
          method: 'GET',
          headers: {
            ConnectionString: connString,
          },
        },
      );

      if (!response.ok) {
        throw new Error('Sale detail request failed.');
      }

      const data = await response.json();
      if (!Array.isArray(data) || data.some((item) => (
        !item
        || !Number.isFinite(item.saleDetailID)
        || !Number.isFinite(item.purchaseDetailID)
        || !Number.isFinite(item.salePrice)
      ))) {
        throw new Error('Sale detail response is invalid.');
      }

      if (requestID === saleDetailRequestRef.current) {
        setSaleItems(data.map((item) => ({
          saleDetailID: item.saleDetailID,
          purchaseDetailID: item.purchaseDetailID,
          itemName: item.itemName || item.modelName || '',
          salePrice: String(item.salePrice),
        })));
      }
    } catch (error) {
      if (requestID === saleDetailRequestRef.current) {
        setSaleDetailLoadError(
          error instanceof Error ? error.message : 'Unable to load sale items. Please try again.',
        );
      }
    } finally {
      if (requestID === saleDetailRequestRef.current) {
        setIsLoadingSaleDetails(false);
      }
    }
  }

  async function handleSaveSale() {
    setSaleSaveError('');
    setSaleSaveMessage('');

    if (
      typeof connString !== 'string'
      || !connString.trim()
      || !Number.isFinite(userID)
    ) {
      setSaleSaveError('Unable to save sale. Please sign in again.');
      return;
    }

    const customerID = Number(selectedCustomer);
    if (!Number.isFinite(customerID) || !saleDate || saleItems.length === 0) {
      setSaleSaveError('Select a customer, sale date, and at least one item.');
      return;
    }

    const saleItemPayload = saleItems.map((item) => ({
      SaleDetailID: item.saleDetailID,
      PurchaseDetailID: item.purchaseDetailID,
      SalePrice: Number(item.salePrice),
    }));
    if (saleItemPayload.some((item) => !Number.isFinite(item.SalePrice) || item.SalePrice < 0)) {
      setSaleSaveError('Enter a valid sale price for each item.');
      return;
    }

    const totalAmount = Number(saleItemPayload.reduce((sum, item) => sum + item.SalePrice, 0).toFixed(2));
    const parsedCashAmount = Number(cashAmount);
    const parsedOnlineAmount = Number(onlineAmount);
    if (
      !Number.isFinite(parsedCashAmount)
      || !Number.isFinite(parsedOnlineAmount)
      || parsedCashAmount < 0
      || parsedOnlineAmount < 0
    ) {
      setSaleSaveError('Enter valid cash and online transfer amounts.');
      return;
    }

    const paidAmount = parsedCashAmount + parsedOnlineAmount;
    if (
      Math.round(paidAmount * 100) !== Math.round(totalAmount * 100)
      && !(isCreditSale && paidAmount === 0)
    ) {
      setSaleSaveError('Cash and online transfer amounts must equal the total sale price, or be zero for a credit sale.');
      return;
    }

    const sale = {
      SaleID: editingSaleID || 0,
      CustomerID: customerID,
      SaleDate: saleDate,
      CashAmount: parsedCashAmount,
      OnlineAmount: parsedOnlineAmount,
      Remarks: remarks.trim(),
      CustomerName: isCustomerWithDetails ? customerName.trim() : selectedCustomerName,
      CustomerContact: isCustomerWithDetails ? customerContact.trim() : '',
      BillBookNo: isCustomerWithDetails ? billBookNo.trim() : '',
      TotalAmount: totalAmount,
      PaidAmount: paidAmount,
      RemainingAmount: totalAmount - paidAmount,
      Items: saleItemPayload,
    };

    setIsSavingSale(true);
    try {
      const response = await apiFetch(API_BASE_URL + '/POS/InsertUpdateSale', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ConnectionString: connString,
        },
        body: JSON.stringify({
          UserID: userID,
          TypeID: editingSaleID === null ? 1 : 2,
          JsonString: JSON.stringify(sale),
        }),
      });

      if (!response.ok) {
        throw new Error('Sale save request failed. Please try again.');
      }

      const result = await response.json();
      if (!result || typeof result.status !== 'boolean') {
        throw new Error('Sale response is invalid. Please try again.');
      }

      if (!result.status) {
        setSaleSaveError(
          typeof result.message === 'string' && result.message
            ? result.message
            : 'Unable to save sale.',
        );
        return;
      }

      setSaleSaveMessage(result.message || 'Sale saved successfully.');
      setSaleItems([]);
      setSaleDate(getCurrentDateValue());
      setSelectedCustomer('');
      setCustomerName('');
      setCustomerContact('');
      setBillBookNo('');
      setRemarks('');
      setIsCreditSale(false);
      setCashAmount('0');
      setOnlineAmount('0');
      setEditingSaleID(null);
      setIsAddingSale(false);
      setReloadSalesKey((currentKey) => currentKey + 1);
    } catch (error) {
      setSaleSaveError(
        error instanceof Error ? error.message : 'Unable to save sale. Please try again.',
      );
    } finally {
      setIsSavingSale(false);
    }
  }

  async function deleteSale(sale) {
    if (!window.confirm('Are you sure you want to Delete?')) {
      return;
    }

    setSaleSaveError('');
    setSaleSaveMessage('');

    if (isDeletingSaleID !== null) {
      return;
    }

    if (
      typeof connString !== 'string'
      || !connString.trim()
      || !Number.isFinite(userID)
    ) {
      setSaleSaveError('Unable to delete sale. Please sign in again.');
      return;
    }

    setIsDeletingSaleID(sale.saleID);
    try {
      const params = new URLSearchParams({
        SaleID: String(sale.saleID),
        UserID: String(userID),
      });
      const response = await apiFetch(
        `${API_BASE_URL}/POS/DeleteSale?${params.toString()}`,
        {
          method: 'POST',
          headers: {
            ConnectionString: connString,
          },
        },
      );

      if (!response.ok) {
        throw new Error('Sale delete request failed.');
      }

      const result = await response.json();
      if (!result || typeof result.status !== 'boolean') {
        throw new Error('Sale delete response is invalid.');
      }

      if (!result.status) {
        throw new Error(
          typeof result.message === 'string' && result.message
            ? result.message
            : 'Unable to delete sale.',
        );
      }

      setSales((currentSales) => currentSales.filter(
        (currentSale) => currentSale.saleID !== sale.saleID,
      ));
      setSaleSaveMessage(result.message || 'Sale deleted successfully.');
    } catch (error) {
      setSaleSaveError(
        error instanceof Error ? error.message : 'Unable to delete sale. Please try again.',
      );
    } finally {
      setIsDeletingSaleID(null);
    }
  }

  return (
    <div className={`section-page pos-page${isAddingSale ? ' is-adding-sale' : ''}`} data-testid="pos-page">
      <h1>Transactions / POS</h1>
      {saleSaveMessage && <p role="status">{saleSaveMessage}</p>}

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
            <button
              className="pos-add-button"
              type="button"
              onClick={() => {
                saleDetailRequestRef.current += 1;
                resetSaleForm();
                setSaleSaveMessage('');
                setSaleSaveError('');
                setIsAddingSale(true);
              }}
              disabled={isDeletingSaleID !== null}
            >
              <span aria-hidden="true">＋</span> Add Sale
            </button>
          </div>

          {saleSaveError && <p className="pos-customer-load-error" role="alert">{saleSaveError}</p>}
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
                {isLoadingSales ? (
                  <tr>
                    <td colSpan="7" className="pos-empty-state" role="status">Loading sales...</td>
                  </tr>
                ) : saleLoadError ? (
                  <tr>
                    <td colSpan="7" className="pos-empty-state" role="alert">{saleLoadError}</td>
                  </tr>
                ) : filteredSales.length > 0 ? filteredSales.map((sale) => (
                  <tr key={sale.saleID}>
                    <td data-label="Sale ID">{sale.saleID}</td>
                    <td data-label="Party Type">{sale.partyType}</td>
                    <td data-label="Customer Name">{sale.customerName}</td>
                    <td data-label="Total Amount">{formatCurrencyAmount(sale.totalAmount)}</td>
                    <td data-label="Item">{sale.modelNames}</td>
                    <td data-label="Edit">
                      <button
                        className="pos-detail-icon-button pos-detail-edit-button"
                        type="button"
                        aria-label={`Edit sale ${sale.saleID}`}
                        disabled={isDeletingSaleID !== null}
                        onClick={() => editSale(sale)}
                      >
                        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                        </svg>
                      </button>
                    </td>
                    <td data-label="Delete">
                      <button
                        className="pos-detail-icon-button pos-detail-delete-button"
                        type="button"
                        aria-label={
                          isDeletingSaleID === sale.saleID
                            ? `Deleting sale ${sale.saleID}`
                            : `Delete sale ${sale.saleID}`
                        }
                        disabled={isDeletingSaleID !== null}
                        onClick={() => deleteSale(sale)}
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
                )) : (
                  <tr>
                    <td colSpan="7" className="pos-empty-state" role="status">
                      <span className="pos-empty-icon" aria-hidden="true">▤</span>
                      <strong>{saleSearch.trim() ? 'No matching sales' : 'No sales yet'}</strong>
                      <span>{saleSearch.trim() ? 'Try another search.' : 'Recorded sales will appear here.'}</span>
                    </td>
                  </tr>
                )}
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
                    <input
                      id="pos-customer-name"
                      type="text"
                      placeholder="Walking Customer Name"
                      value={customerName}
                      onChange={(event) => setCustomerName(event.target.value)}
                    />
                  </div>
                  <div className="pos-field">
                    <label htmlFor="pos-customer-contact">Customer Contact No</label>
                    <input
                      id="pos-customer-contact"
                      type="tel"
                      placeholder="Walking Customer Contact No"
                      value={customerContact}
                      onChange={(event) => setCustomerContact(event.target.value)}
                    />
                  </div>
                  <div className="pos-field">
                    <label htmlFor="pos-bill-book">Bill Book No</label>
                    <input
                      id="pos-bill-book"
                      type="text"
                      placeholder="Bill Book No"
                      value={billBookNo}
                      onChange={(event) => setBillBookNo(event.target.value)}
                    />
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
              <div className="pos-field">
                <label htmlFor="pos-sale-remarks">Remarks</label>
                <input
                  id="pos-sale-remarks"
                  type="text"
                  value={remarks}
                  onChange={(event) => setRemarks(event.target.value)}
                />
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
                <div className="pos-item-combobox">
                  <span className="pos-search-icon" aria-hidden="true">⌕</span>
                  <input
                    id="pos-search-item"
                    type="text"
                    role="combobox"
                    autoComplete="off"
                    placeholder={isLoadingItems ? 'Loading items...' : 'Search Model, RamRom, IMEI'}
                    value={itemSearch}
                    aria-autocomplete="list"
                    aria-controls="pos-item-options"
                    aria-expanded={isItemDropdownOpen}
                    aria-activedescendant={
                      isItemDropdownOpen && filteredItems[activeItemIndex]
                        ? `pos-item-option-${filteredItems[activeItemIndex].purchaseDetailID}`
                        : undefined
                    }
                    onFocus={() => {
                      setItemSearch('');
                      setActiveItemIndex(0);
                      setIsItemDropdownOpen(true);
                    }}
                    onBlur={() => setIsItemDropdownOpen(false)}
                    onChange={(event) => {
                      setItemSearch(event.target.value);
                      setActiveItemIndex(0);
                      setIsItemDropdownOpen(true);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'ArrowDown') {
                        event.preventDefault();
                        setIsItemDropdownOpen(true);
                        setActiveItemIndex((index) => (
                          filteredItems.length ? Math.min(index + 1, filteredItems.length - 1) : 0
                        ));
                      } else if (event.key === 'ArrowUp') {
                        event.preventDefault();
                        setIsItemDropdownOpen(true);
                        setActiveItemIndex((index) => Math.max(index - 1, 0));
                      } else if (
                        event.key === 'Enter'
                        && isItemDropdownOpen
                        && filteredItems[activeItemIndex]
                      ) {
                        event.preventDefault();
                        addSaleItem(filteredItems[activeItemIndex]);
                      } else if (event.key === 'Escape') {
                        setIsItemDropdownOpen(false);
                        setItemSearch('');
                      }
                    }}
                    disabled={isLoadingItems}
                  />
                  {isItemDropdownOpen && (
                    <div
                      id="pos-item-options"
                      className="pos-item-options"
                      role="listbox"
                      aria-label="Items"
                      onMouseDown={(event) => event.preventDefault()}
                    >
                      {filteredItems.length > 0 ? filteredItems.map((item, index) => (
                        <div
                          id={`pos-item-option-${item.purchaseDetailID}`}
                          key={item.purchaseDetailID}
                          className={`pos-item-option${index === activeItemIndex ? ' is-active' : ''}`}
                          role="option"
                          aria-selected="false"
                          onMouseEnter={() => setActiveItemIndex(index)}
                          onClick={() => addSaleItem(item)}
                        >
                          {item.itemName}
                        </div>
                      )) : (
                        <div className="pos-item-no-options" role="status">
                          {isLoadingItems ? 'Loading items...' : 'No items found.'}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                {itemLoadError && (
                  <span className="pos-customer-load-error" role="alert">
                    {itemLoadError}{' '}
                    <button type="button" onClick={() => setReloadItemsKey((key) => key + 1)}>
                      Retry
                    </button>
                  </span>
                )}
              </div>
            </div>

            <div className="pos-table-wrap pos-detail-wrap">
              <table className="pos-table pos-detail-table">
                <thead>
                  <tr>
                    <th scope="col">Item</th>
                    <th scope="col">Sale Price</th>
                    <th scope="col">Delete</th>
                  </tr>
                </thead>
                <tbody>
                  {saleItems.length > 0 ? saleItems.map((item) => (
                    <tr key={item.purchaseDetailID}>
                      <td data-label="Item">{item.itemName}</td>
                      <td data-label="Sale Price">
                        <input
                          ref={(element) => {
                            if (element) {
                              salePriceInputRefs.current.set(item.purchaseDetailID, element);
                            } else {
                              salePriceInputRefs.current.delete(item.purchaseDetailID);
                            }
                          }}
                          className="pos-detail-price-input"
                          type="text"
                          inputMode="decimal"
                          placeholder="0.00"
                          aria-label={`Sale Price for ${item.itemName}`}
                          value={item.salePrice}
                          onFocus={(event) => event.currentTarget.select()}
                          onChange={(event) => {
                            const { value } = event.target;
                            if (/^\d*\.?\d*$/.test(value)) {
                              updateSaleItemPrice(item.purchaseDetailID, value);
                            }
                          }}
                        />
                      </td>
                      <td data-label="Delete">
                        <button
                          className="pos-detail-icon-button pos-detail-delete-button"
                          type="button"
                          aria-label={`Delete ${item.itemName}`}
                          onClick={() => setSaleItems((currentItems) => (
                            currentItems.filter((saleItem) => (
                              saleItem.purchaseDetailID !== item.purchaseDetailID
                            ))
                          ))}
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
                  )) : (
                    <tr>
                      <td colSpan="3" className="pos-detail-empty" role="status">
                        Items added to this sale will appear here.
                      </td>
                    </tr>
                  )}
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
                  max={totalSalePrice}
                  step="any"
                  value={cashAmount}
                  onChange={(event) => updateCashAmountFromInput(event.target.value)}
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
                  max={totalSalePrice}
                  step="any"
                  value={onlineAmount}
                  onChange={(event) => updateOnlineAmountFromInput(event.target.value)}
                  disabled={isCreditSale}
                />
              </div>
            </div>
          </div>

          {saleDetailLoadError && <p className="pos-customer-load-error" role="alert">{saleDetailLoadError}</p>}
          {isLoadingSaleDetails && <p role="status">Loading sale items...</p>}
          {saleSaveError && <p className="pos-customer-load-error" role="alert">{saleSaveError}</p>}
          <div className="pos-form-actions">
            <button
              className="pos-save-button"
              type="button"
              onClick={handleSaveSale}
              disabled={isSavingSale || isLoadingSaleDetails || Boolean(saleDetailLoadError)}
            >
              {isSavingSale ? 'Saving...' : editingSaleID === null ? 'Save Sale' : 'Update Sale'}
            </button>
            <button
              className="pos-cancel-button"
              type="button"
              onClick={() => {
                saleDetailRequestRef.current += 1;
                resetSaleForm();
                setIsAddingSale(false);
              }}
              disabled={isSavingSale}
            >
              Cancel
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

export default POSPage;
