import React, { useEffect, useMemo, useRef, useState } from 'react';
import { API_BASE_URL, apiFetch } from '../api';
import { useUser } from '../UserContext';
import '../css/ExpenseEntryPage.css';

function formatExpenseDate(value) {
  if (!value) {
    return '';
  }

  const [year, month, day] = value.split('-').map(Number);
  const monthName = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][month - 1];
  return monthName ? `${String(day).padStart(2, '0')}-${monthName}-${year}` : '';
}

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

function getCurrentDateValue() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function ExpenseEntryPage() {
  const user = useUser();
  const connString = user && user.connString;
  const userID = user && user.userID;
  const [isAddingExpense, setIsAddingExpense] = useState(false);
  const [editingExpenseID, setEditingExpenseID] = useState(null);
  const [expenseDate, setExpenseDate] = useState(getCurrentDateValue);
  const [amount, setAmount] = useState('');
  const [remarks, setRemarks] = useState('');
  const [isSavingExpense, setIsSavingExpense] = useState(false);
  const [expenseSaveError, setExpenseSaveError] = useState('');
  const [expenseSaveMessage, setExpenseSaveMessage] = useState('');
  const [expenses, setExpenses] = useState([]);
  const [isLoadingExpenses, setIsLoadingExpenses] = useState(true);
  const [expenseLoadError, setExpenseLoadError] = useState('');
  const [reloadExpensesKey, setReloadExpensesKey] = useState(0);
  const [isDeletingExpenseID, setIsDeletingExpenseID] = useState(null);
  const [expenseDeleteError, setExpenseDeleteError] = useState('');
  const [expenseDeleteMessage, setExpenseDeleteMessage] = useState('');
  const [expenseSearch, setExpenseSearch] = useState('');
  const expenseDatePickerRef = useRef(null);
  const [expenseHeads, setExpenseHeads] = useState([]);
  const [isLoadingExpenseHeads, setIsLoadingExpenseHeads] = useState(false);
  const [expenseHeadLoadError, setExpenseHeadLoadError] = useState('');
  const [reloadExpenseHeadsKey, setReloadExpenseHeadsKey] = useState(0);
  const [expenseHeadSearch, setExpenseHeadSearch] = useState('');
  const [isExpenseHeadDropdownOpen, setIsExpenseHeadDropdownOpen] = useState(false);
  const [activeExpenseHeadIndex, setActiveExpenseHeadIndex] = useState(0);
  const [expenseHead, setExpenseHead] = useState('');

  useEffect(() => {
    let isActive = true;

    async function loadExpenses() {
      setExpenses([]);
      setExpenseLoadError('');

      if (
        typeof connString !== 'string'
        || !connString.trim()
        || !Number.isFinite(userID)
      ) {
        setIsLoadingExpenses(false);
        setExpenseLoadError('Unable to load expenses. Please sign in again.');
        return;
      }

      setIsLoadingExpenses(true);
      try {
        const response = await apiFetch(
          `${API_BASE_URL}/Expense/GetExpenseData?UserID=${encodeURIComponent(userID)}&TypeID=1`,
          {
            method: 'GET',
            headers: {
              ConnectionString: connString,
            },
          },
        );

        if (!response.ok) {
          throw new Error('Expense request failed.');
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
          throw new Error('Expense response is invalid.');
        }

        if (isActive) {
          setExpenses(data.map((item) => ({
            id: item.expenseID,
            expenseHeadID: item.expenseHeadID,
            expenseDate: normalizeExpenseDate(item.expenseDate),
            expenseHeadName: item.expenseName,
            amount: item.amount,
            remarks: item.remarks,
          })));
        }
      } catch {
        if (isActive) {
          setExpenseLoadError('Unable to load expenses. Please try again.');
        }
      } finally {
        if (isActive) {
          setIsLoadingExpenses(false);
        }
      }
    }

    loadExpenses();
    return () => {
      isActive = false;
    };
  }, [connString, userID, reloadExpensesKey]);

  useEffect(() => {
    if (!isAddingExpense) {
      return undefined;
    }

    let isActive = true;

    async function loadExpenseHeads() {
      setExpenseHeads([]);
      setExpenseHeadLoadError('');

      if (typeof connString !== 'string' || !connString.trim()) {
        setIsLoadingExpenseHeads(false);
        setExpenseHeadLoadError('Unable to load expense heads.');
        return;
      }

      setIsLoadingExpenseHeads(true);
      try {
        const response = await apiFetch(API_BASE_URL + '/ExpenseHead/GetAllExpenseHeadData?TypeID=2', {
          method: 'GET',
          headers: {
            ConnectionString: connString,
          },
        });

        if (!response.ok) {
          throw new Error('Expense Head request failed.');
        }

        const data = await response.json();
        if (!Array.isArray(data) || data.some((item) => (
          !item
          || !Number.isFinite(item.expenseHeadID)
          || typeof item.name !== 'string'
        ))) {
          throw new Error('Expense Head response is invalid.');
        }

        if (isActive) {
          setExpenseHeads(data);
        }
      } catch {
        if (isActive) {
          setExpenseHeadLoadError('Unable to load expense heads. Please try again.');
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
  }, [connString, isAddingExpense, reloadExpenseHeadsKey]);

  const filteredExpenseHeads = useMemo(() => {
    const query = expenseHeadSearch.trim().toLowerCase();
    return expenseHeads.filter((expenseHeadOption) => expenseHeadOption.name.toLowerCase().includes(query));
  }, [expenseHeads, expenseHeadSearch]);

  const selectedExpenseHeadName = expenseHeads.find(
    (expenseHeadOption) => String(expenseHeadOption.expenseHeadID) === expenseHead,
  )?.name || '';

  const filteredExpenses = useMemo(() => {
    const query = expenseSearch.trim().toLowerCase();
    return expenses.filter((expense) => (
      `${expense.expenseDate} ${expense.expenseHeadName} ${expense.amount} ${expense.remarks}`
        .toLowerCase()
        .includes(query)
    ));
  }, [expenses, expenseSearch]);

  const saveExpense = async () => {
    setExpenseSaveError('');
    setExpenseSaveMessage('');

    if (typeof connString !== 'string' || !connString.trim() || !Number.isFinite(userID)) {
      setExpenseSaveError('Unable to save expense. Please sign in again.');
      return;
    }

    if (editingExpenseID !== null && !Number.isFinite(editingExpenseID)) {
      setExpenseSaveError('Unable to update expense.');
      return;
    }

    const expenseHeadID = Number(expenseHead);
    if (!Number.isFinite(expenseHeadID) || expenseHeadID <= 0) {
      setExpenseSaveError('Select an Expense Head before saving.');
      return;
    }

    if (!expenseDate) {
      setExpenseSaveError('Expense date is required.');
      return;
    }

    const expenseAmount = Number(amount);
    if (!amount.trim() || !Number.isSafeInteger(expenseAmount) || expenseAmount <= 0) {
      setExpenseSaveError('Enter a whole-number Expense Amount greater than zero.');
      return;
    }

    const expense = {
      ExpenseID: editingExpenseID ?? 0,
      ExpenseHeadID: expenseHeadID,
      ExpenseDate: expenseDate,
      Amount: expenseAmount,
      Remarks: remarks.trim(),
    };

    setIsSavingExpense(true);
    try {
      const response = await apiFetch(API_BASE_URL + '/Expense/InsertUpdateExpense', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ConnectionString: connString,
        },
        body: JSON.stringify({
          UserID: userID,
          TypeID: editingExpenseID === null ? 1 : 2,
          JsonString: JSON.stringify(expense),
        }),
      });

      if (!response.ok) {
        throw new Error('Expense save request failed. Please try again.');
      }

      const result = await response.json();
      if (!result || typeof result.status !== 'boolean') {
        throw new Error('Expense response is invalid. Please try again.');
      }

      if (!result.status) {
        setExpenseSaveError(
          typeof result.message === 'string' && result.message
            ? result.message
            : 'Unable to save expense.',
        );
        return;
      }

      setExpenseSaveMessage(
        result.message || (editingExpenseID === null ? 'Expense saved successfully.' : 'Expense updated successfully.'),
      );
      setReloadExpensesKey((key) => key + 1);
      setEditingExpenseID(null);
      setExpenseDate(getCurrentDateValue());
      setExpenseHead('');
      setExpenseHeadSearch('');
      setAmount('');
      setRemarks('');
      setExpenseSearch('');
      setIsAddingExpense(false);
    } catch (error) {
      setExpenseSaveError(
        error instanceof Error ? error.message : 'Unable to save expense. Please try again.',
      );
    } finally {
      setIsSavingExpense(false);
    }
  };

  const editExpense = (expense) => {
    setEditingExpenseID(expense.id);
    setExpenseDate(expense.expenseDate);
    setExpenseHead(String(expense.expenseHeadID));
    setExpenseHeadSearch('');
    setIsExpenseHeadDropdownOpen(false);
    setAmount(String(expense.amount));
    setRemarks(expense.remarks);
    setExpenseSaveError('');
    setExpenseSaveMessage('');
    setIsAddingExpense(true);
  };

  const deleteExpense = async (expense) => {
    if (isDeletingExpenseID !== null) {
      return;
    }

    if (!window.confirm('Are you sure you want to Delete?')) {
      return;
    }

    setExpenseDeleteError('');
    setExpenseDeleteMessage('');

    if (
      typeof connString !== 'string'
      || !connString.trim()
      || !Number.isFinite(userID)
    ) {
      setExpenseDeleteError('Unable to delete expense. Please sign in again.');
      return;
    }

    if (!Number.isFinite(expense.id) || expense.id <= 0) {
      setExpenseDeleteError('Unable to delete expense. Invalid expense ID.');
      return;
    }

    setIsDeletingExpenseID(expense.id);
    try {
      const params = new URLSearchParams({
        ExpenseID: String(expense.id),
        UserID: String(userID),
      });
      const response = await apiFetch(
        `${API_BASE_URL}/Expense/DeleteExpense?${params.toString()}`,
        {
          method: 'POST',
          headers: {
            ConnectionString: connString,
          },
        },
      );

      if (!response.ok) {
        throw new Error('Expense delete request failed.');
      }

      const result = await response.json();
      if (!result || typeof result.status !== 'boolean') {
        throw new Error('Expense delete response is invalid.');
      }

      if (!result.status) {
        throw new Error(
          typeof result.message === 'string' && result.message
            ? result.message
            : 'Unable to delete expense.',
        );
      }

      setExpenseDeleteMessage(result.message || 'Expense deleted successfully.');
      setExpenses((currentExpenses) => currentExpenses.filter(
        (currentExpense) => currentExpense.id !== expense.id,
      ));
    } catch (error) {
      setExpenseDeleteError(
        error instanceof Error ? error.message : 'Unable to delete expense. Please try again.',
      );
    } finally {
      setIsDeletingExpenseID(null);
    }
  };

  return (
    <div className="section-page expense-entry-page" data-testid="expense-entry-page">
      <h1>Accounts / Expense Entry</h1>

      {!isAddingExpense ? (
        <section className="expense-entry-card" aria-label="Expense list">
          <div className="expense-entry-toolbar">
            <label className="page-search-wrap">
              <span className="page-search-icon" aria-hidden="true">⌕</span>
              <input
                className="page-search-input"
                type="search"
                placeholder="Search Expense"
                aria-label="Search expenses"
                value={expenseSearch}
                onChange={(event) => setExpenseSearch(event.target.value)}
              />
            </label>
            <button
              className="expense-entry-add-button"
              type="button"
              onClick={() => {
                setEditingExpenseID(null);
                setExpenseHead('');
                setExpenseHeadSearch('');
                setIsExpenseHeadDropdownOpen(false);
                setAmount('');
                setRemarks('');
                setExpenseSaveError('');
                setExpenseSaveMessage('');
                setExpenseDate(getCurrentDateValue());
                setIsAddingExpense(true);
              }}
            >
              <span aria-hidden="true">＋</span> Add Expense
            </button>
          </div>

          {expenseSaveMessage && <div className="expense-entry-save-message" role="status">{expenseSaveMessage}</div>}
          {expenseDeleteError && <div className="expense-entry-save-error" role="alert">{expenseDeleteError}</div>}
          {expenseDeleteMessage && <div className="expense-entry-save-message" role="status">{expenseDeleteMessage}</div>}
          <div className="expense-entry-table-wrap">
            <table className="expense-entry-table">
              <thead>
                <tr>
                  <th scope="col">Expense Date</th>
                  <th scope="col">Expense Name</th>
                  <th scope="col">Amount</th>
                  <th scope="col">Remarks</th>
                  <th scope="col">Edit</th>
                  <th scope="col">Delete</th>
                </tr>
              </thead>
              <tbody>
                {isLoadingExpenses ? (
                  <tr>
                    <td colSpan="6" className="expense-entry-empty-state">Loading expenses...</td>
                  </tr>
                ) : expenseLoadError ? (
                  <tr>
                    <td colSpan="6" className="expense-entry-empty-state" role="alert">
                      <strong>Unable to load expenses</strong>
                      <span>{expenseLoadError}</span>
                      <button type="button" onClick={() => setReloadExpensesKey((key) => key + 1)}>
                        Retry
                      </button>
                    </td>
                  </tr>
                ) : filteredExpenses.length > 0 ? filteredExpenses.map((expense) => (
                  <tr key={expense.id}>
                    <td data-label="Expense Date">{formatExpenseDate(expense.expenseDate)}</td>
                    <td data-label="Expense Name">{expense.expenseHeadName}</td>
                    <td data-label="Amount">{expense.amount}</td>
                    <td data-label="Remarks">{expense.remarks || '—'}</td>
                    <td data-label="Edit">
                      <button
                        className="expense-entry-action-button expense-entry-edit-button"
                        type="button"
                        aria-label={`Edit expense ${expense.id}`}
                        disabled={isDeletingExpenseID !== null}
                        onClick={() => editExpense(expense)}
                      >
                        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                        </svg>
                      </button>
                    </td>
                    <td data-label="Delete">
                      <button
                        className="expense-entry-action-button expense-entry-delete-button"
                        type="button"
                        aria-label={
                          isDeletingExpenseID === expense.id
                            ? `Deleting expense ${expense.id}`
                            : `Delete expense ${expense.id}`
                        }
                        disabled={isDeletingExpenseID !== null}
                        onClick={() => deleteExpense(expense)}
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
                    <td colSpan="6" className="expense-entry-empty-state">
                      <span className="expense-entry-empty-icon" aria-hidden="true">▤</span>
                      <strong>{expenses.length > 0 ? 'No matching expenses' : 'No expenses yet'}</strong>
                      <span>
                        {expenses.length > 0
                          ? 'No recorded expenses match your search.'
                          : 'Recorded expenses will appear here.'}
                      </span>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section
          className="expense-entry-card expense-entry-form-card"
          aria-label={editingExpenseID === null ? 'Add expense' : 'Edit expense'}
        >
          <div className="expense-entry-form-grid">
            <div className="expense-entry-field">
              <label htmlFor="expense-entry-date">Expense Date</label>
              <div className="expense-entry-date-picker">
                <input
                  id="expense-entry-date"
                  type="text"
                  value={formatExpenseDate(expenseDate)}
                  placeholder="DD-MMM-YYYY"
                  readOnly
                />
                <button
                  className="expense-entry-date-picker-button"
                  type="button"
                  aria-label="Open expense date calendar"
                  onClick={() => {
                    const datePicker = expenseDatePickerRef.current;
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
                  ref={expenseDatePickerRef}
                  className="expense-entry-date-native-input"
                  type="date"
                  value={expenseDate}
                  onChange={(event) => {
                    setExpenseDate(event.target.value);
                    setExpenseSaveError('');
                    setExpenseSaveMessage('');
                  }}
                  tabIndex="-1"
                  aria-hidden="true"
                />
              </div>
            </div>

            <div className="expense-entry-field">
              <label htmlFor="expense-entry-head">Expense Head <span aria-hidden="true">*</span></label>
              <div className="expense-entry-head-combobox">
                <input
                  id="expense-entry-head"
                  type="text"
                  role="combobox"
                  required
                  autoComplete="off"
                  placeholder={isLoadingExpenseHeads ? 'Loading expense heads...' : 'Select Expense Head'}
                  value={isExpenseHeadDropdownOpen ? expenseHeadSearch : selectedExpenseHeadName}
                  aria-autocomplete="list"
                  aria-controls="expense-entry-head-options"
                  aria-expanded={isExpenseHeadDropdownOpen}
                  aria-activedescendant={
                    isExpenseHeadDropdownOpen && filteredExpenseHeads[activeExpenseHeadIndex]
                      ? `expense-entry-head-option-${filteredExpenseHeads[activeExpenseHeadIndex].expenseHeadID}`
                      : undefined
                  }
                  onFocus={() => {
                    setExpenseHeadSearch('');
                    setActiveExpenseHeadIndex(0);
                    setIsExpenseHeadDropdownOpen(true);
                  }}
                  onBlur={() => setIsExpenseHeadDropdownOpen(false)}
                  onChange={(event) => {
                    setExpenseHead('');
                    setExpenseHeadSearch(event.target.value);
                    setActiveExpenseHeadIndex(0);
                    setIsExpenseHeadDropdownOpen(true);
                    setExpenseSaveError('');
                    setExpenseSaveMessage('');
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowDown') {
                      event.preventDefault();
                      setIsExpenseHeadDropdownOpen(true);
                      setActiveExpenseHeadIndex((index) => (
                        filteredExpenseHeads.length ? Math.min(index + 1, filteredExpenseHeads.length - 1) : 0
                      ));
                    } else if (event.key === 'ArrowUp') {
                      event.preventDefault();
                      setIsExpenseHeadDropdownOpen(true);
                      setActiveExpenseHeadIndex((index) => Math.max(index - 1, 0));
                    } else if (
                      event.key === 'Enter'
                      && isExpenseHeadDropdownOpen
                      && filteredExpenseHeads[activeExpenseHeadIndex]
                    ) {
                      event.preventDefault();
                      const selectedExpenseHeadOption = filteredExpenseHeads[activeExpenseHeadIndex];
                      setExpenseHead(String(selectedExpenseHeadOption.expenseHeadID));
                      setExpenseHeadSearch('');
                      setIsExpenseHeadDropdownOpen(false);
                      setExpenseSaveError('');
                      setExpenseSaveMessage('');
                    } else if (event.key === 'Escape') {
                      setIsExpenseHeadDropdownOpen(false);
                      setExpenseHeadSearch('');
                    }
                  }}
                  disabled={isLoadingExpenseHeads}
                />
                {isExpenseHeadDropdownOpen && (
                  <div
                    id="expense-entry-head-options"
                    className="expense-entry-head-options"
                    role="listbox"
                    aria-label="Expense Heads"
                    onMouseDown={(event) => event.preventDefault()}
                  >
                    {filteredExpenseHeads.length > 0 ? filteredExpenseHeads.map((expenseHeadOption, index) => (
                      <div
                        id={`expense-entry-head-option-${expenseHeadOption.expenseHeadID}`}
                        key={expenseHeadOption.expenseHeadID}
                        className={`expense-entry-head-option${index === activeExpenseHeadIndex ? ' is-active' : ''}`}
                        role="option"
                        aria-selected={String(expenseHeadOption.expenseHeadID) === expenseHead}
                        onMouseEnter={() => setActiveExpenseHeadIndex(index)}
                        onClick={() => {
                          setExpenseHead(String(expenseHeadOption.expenseHeadID));
                          setExpenseHeadSearch('');
                          setIsExpenseHeadDropdownOpen(false);
                          setExpenseSaveError('');
                          setExpenseSaveMessage('');
                        }}
                      >
                        {expenseHeadOption.name}
                      </div>
                    )) : (
                      <div className="expense-entry-head-no-options" role="status">
                        {isLoadingExpenseHeads ? 'Loading expense heads...' : 'No expense heads found.'}
                      </div>
                    )}
                  </div>
                )}
              </div>
              {expenseHeadLoadError && (
                <span role="alert">
                  {expenseHeadLoadError}{' '}
                  <button type="button" onClick={() => setReloadExpenseHeadsKey((key) => key + 1)}>
                    Retry
                  </button>
                </span>
              )}
            </div>

            <div className="expense-entry-field">
              <label htmlFor="expense-entry-amount">Expense Amount <span aria-hidden="true">*</span></label>
              <div className="expense-entry-amount-input">
                <span aria-hidden="true">PKR</span>
                <input
                  id="expense-entry-amount"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  step="1"
                  value={amount}
                  onChange={(event) => {
                    if (/^\d*$/.test(event.target.value)) {
                      setAmount(event.target.value);
                    }
                    setExpenseSaveError('');
                    setExpenseSaveMessage('');
                  }}
                />
              </div>
            </div>

            <div className="expense-entry-field">
              <label htmlFor="expense-entry-remarks">Remarks</label>
              <input
                id="expense-entry-remarks"
                type="text"
                placeholder="Remarks"
                value={remarks}
                onChange={(event) => {
                  setRemarks(event.target.value);
                  setExpenseSaveError('');
                  setExpenseSaveMessage('');
                }}
              />
            </div>
          </div>

          {expenseSaveError && <div className="expense-entry-save-error" role="alert">{expenseSaveError}</div>}
          {expenseSaveMessage && <div className="expense-entry-save-message" role="status">{expenseSaveMessage}</div>}
          <div className="expense-entry-form-actions">
            <button
              className="expense-entry-save-button"
              type="button"
              onClick={saveExpense}
              disabled={isSavingExpense || isLoadingExpenseHeads}
            >
              {isSavingExpense ? 'Saving...' : editingExpenseID === null ? 'Save Expense' : 'Update Expense'}
            </button>
            <button
              className="expense-entry-cancel-button"
              type="button"
              onClick={() => {
                setExpenseSaveError('');
                setExpenseSaveMessage('');
                setEditingExpenseID(null);
                setIsAddingExpense(false);
              }}
              disabled={isSavingExpense}
            >
              Cancel
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

export default ExpenseEntryPage;
