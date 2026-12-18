import React, { useEffect, useMemo, useRef, useState } from 'react';
import { API_BASE_URL, apiFetch } from '../api';
import { useUser } from '../UserContext';
import '../css/rptDocumentWisePage.css';
import '../css/rptExpensePage.css';

function normalizeExpenseDate(value) {
  if (typeof value !== 'string') {
    return '';
  }

  const isoMatch = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  const apiMatch = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  const dateParts = isoMatch
    ? [Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3])]
    : apiMatch
      ? [Number(apiMatch[3]), Number(apiMatch[1]), Number(apiMatch[2])]
      : null;

  if (!dateParts) {
    return '';
  }

  const [year, month, day] = dateParts;
  const parsedDate = new Date(Date.UTC(year, month - 1, day));
  if (
    parsedDate.getUTCFullYear() !== year
    || parsedDate.getUTCMonth() !== month - 1
    || parsedDate.getUTCDate() !== day
  ) {
    return '';
  }

  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatExpenseDate(value) {
  if (!value) {
    return '';
  }

  const [year, month, day] = value.split('-').map(Number);
  const monthName = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][month - 1];
  return monthName ? `${String(day).padStart(2, '0')}-${monthName}-${year}` : '';
}

function getCurrentDateValue() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function ExpenseHeadSelect({ options, value, loading, error, onChange, onRetry }) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const selectedOption = options.find((option) => String(option.id) === value);
  const filteredOptions = useMemo(() => {
    const query = search.trim().toLowerCase();
    return options.filter((option) => option.name.toLowerCase().includes(query));
  }, [options, search]);

  function selectOption(option) {
    onChange(String(option.id));
    setSearch('');
    setIsOpen(false);
  }

  function handleKeyDown(event) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((index) => (filteredOptions.length ? (index + 1) % filteredOptions.length : 0));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((index) => (
        filteredOptions.length ? (index - 1 + filteredOptions.length) % filteredOptions.length : 0
      ));
    } else if (event.key === 'Enter' && isOpen && filteredOptions[activeIndex]) {
      event.preventDefault();
      selectOption(filteredOptions[activeIndex]);
    } else if (event.key === 'Escape') {
      setSearch('');
      setIsOpen(false);
    }
  }

  return (
    <div className="document-report-field expense-report-head-field">
      <label htmlFor="expense-report-head">Expense Head</label>
      <div className="expense-report-head-select">
        <input
          id="expense-report-head"
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-controls="expense-report-head-options"
          aria-expanded={isOpen}
          autoComplete="off"
          placeholder={loading ? 'Loading...' : 'Select Expense Head'}
          value={isOpen ? search : selectedOption?.name || ''}
          disabled={loading || Boolean(error)}
          onFocus={() => {
            setSearch('');
            setActiveIndex(0);
            setIsOpen(true);
          }}
          onChange={(event) => {
            setSearch(event.target.value);
            setActiveIndex(0);
            setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          onBlur={() => window.setTimeout(() => setIsOpen(false), 100)}
        />
        {isOpen && !loading && !error && (
          <ul id="expense-report-head-options" role="listbox">
            {filteredOptions.length ? filteredOptions.map((option, index) => (
              <li
                id={`expense-report-head-option-${option.id || 'all'}`}
                key={option.id || 'all'}
                role="option"
                aria-selected={String(option.id) === value}
                className={index === activeIndex ? 'is-active' : ''}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => selectOption(option)}
              >
                {option.name}
              </li>
            )) : (
              <li className="expense-report-head-empty">No matching options.</li>
            )}
          </ul>
        )}
      </div>
      {error && (
        <p className="document-report-error expense-report-option-error" role="alert">
          {error}{' '}
          <button type="button" onClick={onRetry}>Retry</button>
        </p>
      )}
    </div>
  );
}

function RptExpensePage() {
  const user = useUser();
  const connString = user && user.connString;
  const userID = user && user.userID;
  const [reportType, setReportType] = useState('1');
  const [fromDate, setFromDate] = useState(getCurrentDateValue);
  const [toDate, setToDate] = useState(getCurrentDateValue);
  const [expenseHeads, setExpenseHeads] = useState([]);
  const [expenseHeadID, setExpenseHeadID] = useState('');
  const [isLoadingExpenseHeads, setIsLoadingExpenseHeads] = useState(Boolean(connString));
  const [expenseHeadError, setExpenseHeadError] = useState('');
  const [reloadExpenseHeadsKey, setReloadExpenseHeadsKey] = useState(0);
  const [shopData, setShopData] = useState(null);
  const [shopError, setShopError] = useState('');
  const [reportRows, setReportRows] = useState([]);
  const [reportError, setReportError] = useState('');
  const [isLoadingReport, setIsLoadingReport] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewReportType, setPreviewReportType] = useState('1');
  const [previewFromDate, setPreviewFromDate] = useState(fromDate);
  const [previewToDate, setPreviewToDate] = useState(toDate);
  const [previewExpenseHeadName, setPreviewExpenseHeadName] = useState('All Expense Heads');
  const fromDatePickerRef = useRef(null);
  const toDatePickerRef = useRef(null);
  const reportRequestRef = useRef(0);
  const isSummary = previewReportType === '1';

  useEffect(() => {
    let isActive = true;

    async function loadExpenseHeads() {
      setExpenseHeadError('');
      if (typeof connString !== 'string' || !connString.trim()) {
        setExpenseHeadError('Unable to load expense heads. Please sign in again.');
        setIsLoadingExpenseHeads(false);
        return;
      }

      setIsLoadingExpenseHeads(true);
      try {
        const response = await apiFetch(`${API_BASE_URL}/ExpenseHead/GetAllExpenseHeadData?TypeID=2`, {
          method: 'GET',
          headers: { ConnectionString: connString },
        });
        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}.`);
        }

        const data = await response.json();
        if (!Array.isArray(data) || data.some((item) => (
          !item
          || !Number.isFinite(item.expenseHeadID)
          || typeof item.name !== 'string'
        ))) {
          throw new Error('The expense head response was invalid.');
        }

        if (isActive) {
          setExpenseHeads(data.map((item) => ({ id: item.expenseHeadID, name: item.name })));
        }
      } catch (error) {
        if (isActive) {
          setExpenseHeadError(error instanceof Error
            ? `Unable to load expense heads: ${error.message}`
            : 'Unable to load expense heads.');
        }
      } finally {
        if (isActive) {
          setIsLoadingExpenseHeads(false);
        }
      }
    }

    loadExpenseHeads();
    return () => {
      isActive = false;
    };
  }, [connString, reloadExpenseHeadsKey]);

  useEffect(() => {
    let isActive = true;

    async function loadShopData() {
      if (typeof connString !== 'string' || !connString.trim()) {
        return;
      }

      try {
        const response = await apiFetch(`${API_BASE_URL}/AzkoAPI/GetShopData`, {
          method: 'GET',
          headers: { ConnectionString: connString },
        });
        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}.`);
        }

        const data = await response.json();
        if (
          !data
          || typeof data.name !== 'string'
          || typeof data.address !== 'string'
          || typeof data.conactNumber !== 'string'
          || typeof data.conactPerson !== 'string'
        ) {
          throw new Error('The shop response was invalid.');
        }

        if (isActive) {
          setShopData(data);
          setShopError('');
        }
      } catch (error) {
        if (isActive) {
          setShopError(error instanceof Error
            ? `Unable to load shop details: ${error.message}`
            : 'Unable to load shop details.');
        }
      }
    }

    loadShopData();
    return () => {
      isActive = false;
    };
  }, [connString]);

  useEffect(() => {
    if (!isPreviewOpen) {
      return undefined;
    }

    function handlePreviewKeyDown(event) {
      if (event.key === 'Escape') {
        setIsPreviewOpen(false);
      }
    }

    window.addEventListener('keydown', handlePreviewKeyDown);
    return () => window.removeEventListener('keydown', handlePreviewKeyDown);
  }, [isPreviewOpen]);

  const expenseHeadOptions = useMemo(
    () => [{ id: '', name: 'All Expense Heads' }, ...expenseHeads],
    [expenseHeads],
  );
  const summaryRows = useMemo(() => {
    const totalsByHead = new Map();
    reportRows.forEach((expense) => {
      const current = totalsByHead.get(expense.expenseHeadID) || {
        expenseHeadID: expense.expenseHeadID,
        expenseHeadName: expense.expenseHeadName,
        amount: 0,
      };
      current.amount += expense.amount;
      totalsByHead.set(expense.expenseHeadID, current);
    });
    return Array.from(totalsByHead.values());
  }, [reportRows]);
  const grandTotal = reportRows.reduce((total, expense) => total + expense.amount, 0);

  async function handleViewReport() {
    const requestId = reportRequestRef.current + 1;
    const requestedReportType = reportType;
    const requestedFromDate = fromDate;
    const requestedToDate = toDate;
    const requestedExpenseHeadID = expenseHeadID;
    const requestedExpenseHeadName = expenseHeadOptions.find(
      (option) => String(option.id) === requestedExpenseHeadID,
    )?.name || 'All Expense Heads';
    reportRequestRef.current = requestId;
    setReportError('');
    setIsPreviewOpen(false);
    setReportRows([]);

    if (requestedFromDate && requestedToDate && requestedFromDate > requestedToDate) {
      setReportError('From Date must be on or before To Date.');
      return;
    }
    if (typeof connString !== 'string' || !connString.trim() || !Number.isFinite(userID)) {
      setReportError('Unable to load expenses. Please sign in again.');
      return;
    }

    setIsLoadingReport(true);
    try {
      const response = await apiFetch(
        `${API_BASE_URL}/Expense/GetExpenseData?UserID=${encodeURIComponent(userID)}&TypeID=1`,
        {
          method: 'GET',
          headers: { ConnectionString: connString },
        },
      );
      if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}.`);
      }

      const data = await response.json();
      if (!Array.isArray(data) || data.some((item) => (
        !item
        || !Number.isFinite(item.expenseID)
        || !Number.isFinite(item.expenseHeadID)
        || !normalizeExpenseDate(item.expenseDate)
        || !Number.isFinite(item.amount)
        || typeof item.remarks !== 'string'
        || typeof item.expenseName !== 'string'
      ))) {
        throw new Error('The expense report response was invalid.');
      }

      const filteredExpenses = data
        .map((item) => ({
          id: item.expenseID,
          expenseHeadID: item.expenseHeadID,
          expenseHeadName: item.expenseName,
          expenseDate: normalizeExpenseDate(item.expenseDate),
          amount: item.amount,
          remarks: item.remarks,
        }))
        .filter((expense) => (
          (!requestedFromDate || expense.expenseDate >= requestedFromDate)
          && (!requestedToDate || expense.expenseDate <= requestedToDate)
          && (!requestedExpenseHeadID || String(expense.expenseHeadID) === requestedExpenseHeadID)
        ));

      if (requestId === reportRequestRef.current) {
        setPreviewReportType(requestedReportType);
        setPreviewFromDate(requestedFromDate);
        setPreviewToDate(requestedToDate);
        setPreviewExpenseHeadName(requestedExpenseHeadName);
        setReportRows(filteredExpenses);
        setIsPreviewOpen(true);
      }
    } catch (error) {
      if (requestId === reportRequestRef.current) {
        setReportError(error instanceof Error
          ? `Unable to load the expense report: ${error.message}`
          : 'Unable to load the expense report.');
      }
    } finally {
      if (requestId === reportRequestRef.current) {
        setIsLoadingReport(false);
      }
    }
  }

  function closePreview() {
    setIsPreviewOpen(false);
  }

  return (
    <div
      className={`section-page document-report-page expense-report-page${isPreviewOpen ? ' expense-report-page--preview-open' : ''}`}
      data-testid="expense-report-page"
    >
      <h1>Reports / Expense Report</h1>

      <section className="document-report-card" aria-label="Expense report filters">
        <div className="document-report-filters">
          <fieldset className="document-report-type">
            <legend>Report Type</legend>
            <label>
              <input
                type="radio"
                name="expense-report-type"
                value="1"
                checked={reportType === '1'}
                onChange={() => setReportType('1')}
              />
              Summary
            </label>
            <label>
              <input
                type="radio"
                name="expense-report-type"
                value="2"
                checked={reportType === '2'}
                onChange={() => setReportType('2')}
              />
              Detail
            </label>
          </fieldset>

          <div className="expense-report-fields">
            <ExpenseHeadSelect
              options={expenseHeadOptions}
              value={expenseHeadID}
              loading={isLoadingExpenseHeads}
              error={expenseHeadError}
              onChange={setExpenseHeadID}
              onRetry={() => setReloadExpenseHeadsKey((key) => key + 1)}
            />

            <div className="document-report-field">
              <label htmlFor="expense-report-from-date">From Date</label>
              <div className="document-report-date-picker">
                <input
                  id="expense-report-from-date"
                  type="text"
                  value={formatExpenseDate(fromDate)}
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
                      datePicker?.click();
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
              <label htmlFor="expense-report-to-date">To Date</label>
              <div className="document-report-date-picker">
                <input
                  id="expense-report-to-date"
                  type="text"
                  value={formatExpenseDate(toDate)}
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
                      datePicker?.click();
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

            <button
              className="document-report-get-button"
              type="button"
              onClick={handleViewReport}
              disabled={isLoadingReport}
            >
              {isLoadingReport ? 'Loading...' : 'View Report'}
            </button>
          </div>
        </div>
        {reportError && <p className="document-report-error" role="alert">{reportError}</p>}
      </section>

      {isPreviewOpen && (
        <div
          className="document-report-preview-modal"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closePreview();
            }
          }}
        >
          <section
            className="document-report-preview-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="expense-report-preview-title"
          >
            <header className="document-report-preview-header">
              <h2 id="expense-report-preview-title">
                Expense Report {isSummary ? 'Summary' : 'Detail'}
              </h2>
              <div className="document-report-preview-actions">
                <button type="button" onClick={closePreview}>Close</button>
              </div>
            </header>

            <div className="document-report-preview-print-area">
              <div className="document-report-preview-shop">
                <h2>{shopData?.name || ''}</h2>
                <p>
                  {shopData?.address || ''}
                  {shopData?.conactNumber ? ` | ${shopData.conactNumber}` : ''}
                  {shopData?.conactPerson ? ` | ${shopData.conactPerson}` : ''}
                </p>
                <hr />
                <h3>Expense Report {isSummary ? 'Summary' : 'Detail'}</h3>
              </div>

              {shopError && <p className="document-report-error" role="alert">{shopError}</p>}

              <div className="expense-report-period">
                <span><strong>From Date:</strong> {formatExpenseDate(previewFromDate)}</span>
                <span><strong>To Date:</strong> {formatExpenseDate(previewToDate)}</span>
                <span><strong>Expense Head:</strong> {previewExpenseHeadName}</span>
              </div>

              <div className="document-report-preview-table-wrap">
                <table className="document-report-preview-table">
                  <thead>
                    <tr>
                      <th scope="col">#</th>
                      {isSummary ? (
                        <>
                          <th scope="col">Expense Head</th>
                          <th scope="col">Total Amount</th>
                        </>
                      ) : (
                        <>
                          <th scope="col">Expense Date</th>
                          <th scope="col">Expense Head</th>
                          <th scope="col">Amount</th>
                          <th scope="col">Remarks</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {(isSummary ? summaryRows : reportRows).map((expense, index) => (
                      <tr key={isSummary ? expense.expenseHeadID : expense.id}>
                        <td data-label="#">{index + 1}</td>
                        {isSummary ? (
                          <>
                            <td data-label="Expense Head">{expense.expenseHeadName}</td>
                            <td data-label="Total Amount" className="expense-report-amount">
                              {expense.amount.toFixed(2)}
                            </td>
                          </>
                        ) : (
                          <>
                            <td data-label="Expense Date">{formatExpenseDate(expense.expenseDate)}</td>
                            <td data-label="Expense Head">{expense.expenseHeadName}</td>
                            <td data-label="Amount" className="expense-report-amount">
                              {expense.amount.toFixed(2)}
                            </td>
                            <td data-label="Remarks">{expense.remarks || '—'}</td>
                          </>
                        )}
                      </tr>
                    ))}
                    {(isSummary ? summaryRows : reportRows).length === 0 && (
                      <tr>
                        <td colSpan={isSummary ? 3 : 5} className="document-report-preview-empty">
                          No expenses to display.
                        </td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={isSummary ? 2 : 3}>Grand Total:</td>
                      <td className="expense-report-amount">{grandTotal.toFixed(2)}</td>
                      {!isSummary && <td />}
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default RptExpensePage;
