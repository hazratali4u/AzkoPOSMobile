import React, { useEffect, useMemo, useRef, useState } from 'react';
import { API_BASE_URL, apiFetch } from '../api';
import { useUser } from '../UserContext';
import '../css/rptDocumentWisePage.css';
import '../css/rptExpensePage.css';

function formatLedgerAmount(value) {
  return Number(value).toFixed(2);
}

function isLedgerNumber(value) {
  return value !== null
    && value !== undefined
    && value !== ''
    && Number.isFinite(Number(value));
}

function formatLedgerDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${String(date.getDate()).padStart(2, '0')}-${monthNames[date.getMonth()]}-${date.getFullYear()}`;
}

function downloadCsv(rows, filename) {
  const csvContent = rows
    .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(','))
    .join('\r\n');
  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function SupplierSelect({ options, value, loading, error, onChange, onRetry }) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const selectedOption = options.find((option) => String(option.partyID) === value);
  const filteredOptions = useMemo(() => {
    const query = search.trim().toLowerCase();
    return options.filter((option) => option.name.toLowerCase().includes(query));
  }, [options, search]);

  function selectOption(option) {
    onChange(String(option.partyID));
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
      <label htmlFor="supplier-ledger-supplier">Supplier</label>
      <div className="expense-report-head-select">
        <input
          id="supplier-ledger-supplier"
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-controls="supplier-ledger-supplier-options"
          aria-expanded={isOpen}
          autoComplete="off"
          placeholder={loading ? 'Loading suppliers...' : 'Select Supplier'}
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
          <ul id="supplier-ledger-supplier-options" role="listbox">
            {filteredOptions.length ? filteredOptions.map((option, index) => (
              <li
                id={`supplier-ledger-supplier-option-${option.partyID}`}
                key={option.partyID}
                role="option"
                aria-selected={String(option.partyID) === value}
                className={index === activeIndex ? 'is-active' : ''}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => selectOption(option)}
              >
                {option.name}
              </li>
            )) : (
              <li className="expense-report-head-empty">No matching suppliers.</li>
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

function RptSupplierLedgerPage() {
  const user = useUser();
  const connString = user && user.connString;
  const [reportType, setReportType] = useState('3');
  const [suppliers, setSuppliers] = useState([]);
  const [supplierID, setSupplierID] = useState('');
  const [isLoadingSuppliers, setIsLoadingSuppliers] = useState(Boolean(connString));
  const [supplierError, setSupplierError] = useState('');
  const [reloadSuppliersKey, setReloadSuppliersKey] = useState(0);
  const [reportRows, setReportRows] = useState([]);
  const [reportError, setReportError] = useState('');
  const [isLoadingReport, setIsLoadingReport] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewReportType, setPreviewReportType] = useState('3');
  const [excelError, setExcelError] = useState('');
  const [pdfError, setPdfError] = useState('');
  const [isSavingPdf, setIsSavingPdf] = useState(false);
  const [shopData, setShopData] = useState(null);
  const [shopError, setShopError] = useState('');
  const previewPrintAreaRef = useRef(null);
  const reportRequestRef = useRef(0);
  const isSummary = previewReportType === '3';
  const supplierOptions = useMemo(
    () => (reportType === '4' ? suppliers.filter((supplier) => supplier.partyID !== 0) : suppliers),
    [suppliers, reportType],
  );

  useEffect(() => {
    let isActive = true;

    async function loadSuppliers() {
      setSupplierError('');
      if (typeof connString !== 'string' || !connString.trim()) {
        setSupplierError('Unable to load suppliers. Please sign in again.');
        setIsLoadingSuppliers(false);
        return;
      }

      setIsLoadingSuppliers(true);
      try {
        const response = await apiFetch(`${API_BASE_URL}/Party/GetPartyData?TypeID=5`, {
          method: 'GET',
          headers: { ConnectionString: connString },
        });
        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}.`);
        }

        const data = await response.json();
        if (!Array.isArray(data) || data.some((item) => (
          !item
          || !Number.isFinite(item.partyID)
          || typeof item.name !== 'string'
        ))) {
          throw new Error('The supplier response was invalid.');
        }

        if (isActive) {
          setSuppliers([
            { partyID: 0, name: 'All Suppliers' },
            ...data.filter((item) => item.partyID !== 0),
          ]);
          setSupplierID('0');
        }
      } catch (error) {
        if (isActive) {
          setSupplierError(error instanceof Error
            ? `Unable to load suppliers: ${error.message}`
            : 'Unable to load suppliers.');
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
  }, [connString, reloadSuppliersKey]);

  useEffect(() => {
    if (reportType === '4') {
      const firstSupplier = suppliers.find((supplier) => supplier.partyID !== 0);
      setSupplierID(firstSupplier ? String(firstSupplier.partyID) : '');
    } else {
      setSupplierID('0');
    }
  }, [suppliers, reportType]);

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

  async function handleViewReport() {
    const requestId = reportRequestRef.current + 1;
    const requestedReportType = reportType;
    const requestedSupplierID = Number(supplierID);
    reportRequestRef.current = requestId;
    setReportError('');
    setIsPreviewOpen(false);
    setReportRows([]);

    if (typeof connString !== 'string' || !connString.trim()) {
      setReportError('Unable to load the supplier ledger. Please sign in again.');
      return;
    }
    if (!Number.isInteger(requestedSupplierID) || requestedSupplierID < 0) {
      setReportError('Select a valid supplier to view the ledger.');
      return;
    }

    setIsLoadingReport(true);
    try {
      const params = new URLSearchParams({
        TypeID: requestedReportType,
        PartyID: String(requestedSupplierID),
      });
      const response = await apiFetch(`${API_BASE_URL}/Ledger/GetLedger?${params.toString()}`, {
        method: 'GET',
        headers: { ConnectionString: connString },
      });
      if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}.`);
      }

      const data = await response.json();
      if (!Array.isArray(data)) {
        throw new Error('The supplier ledger response was invalid.');
      }

      let rows;
      if (requestedReportType === '3') {
        if (data.some((item) => (
          !item
          || !isLedgerNumber(item.balance)
          || !Number.isFinite(item.partyID)
          || typeof item.partyName !== 'string'
        ))) {
          throw new Error('The supplier ledger summary response was invalid.');
        }
        rows = data.map((item) => ({
          balance: Number(item.balance),
          partyID: item.partyID,
          partyName: item.partyName,
        }));
      } else {
        if (data.some((item) => (
          !item
          || typeof item.ledgerDate !== 'string'
          || Number.isNaN(new Date(item.ledgerDate).getTime())
          || !isLedgerNumber(item.debit)
          || !isLedgerNumber(item.credit)
          || (item.remarks != null && typeof item.remarks !== 'string')
          || !Number.isFinite(item.partyID)
          || typeof item.partyName !== 'string'
        ))) {
          throw new Error('The supplier ledger detail response was invalid.');
        }

        const balances = new Map();
        rows = data.map((item) => {
          const debit = Number(item.debit);
          const credit = Number(item.credit);
          const balance = (balances.get(item.partyID) || 0) + debit - credit;
          balances.set(item.partyID, balance);
          return {
            ledgerDate: item.ledgerDate,
            debit,
            credit,
            remarks: item.remarks || '',
            partyID: item.partyID,
            partyName: item.partyName,
            balance,
          };
        });
      }

      if (requestId === reportRequestRef.current) {
        setPreviewReportType(requestedReportType);
        setReportRows(rows);
        setIsPreviewOpen(true);
      }
    } catch (error) {
      if (requestId === reportRequestRef.current) {
        setReportError(error instanceof Error
          ? `Unable to load the supplier ledger: ${error.message}`
          : 'Unable to load the supplier ledger.');
      }
    } finally {
      if (requestId === reportRequestRef.current) {
        setIsLoadingReport(false);
      }
    }
  }

  function closePreview() {
    setIsPreviewOpen(false);
    setExcelError('');
    setPdfError('');
  }

  function handleDownloadExcel() {
    const reportLabel = isSummary ? 'Summary' : 'Detail';
    const supplierName = suppliers.find((supplier) => String(supplier.partyID) === supplierID)?.name
      || 'All Suppliers';
    const rows = [
      ['Shop Name', shopData?.name || ''],
      ['Address', shopData?.address || ''],
      ['Contact No', shopData?.conactNumber || ''],
      ['Contact Person', shopData?.conactPerson || ''],
      ['Supplier', supplierName],
      [],
      [`Supplier Ledger ${reportLabel}`],
      [],
      isSummary ? ['#', 'Supplier', 'Balance'] : ['Ledger Date', 'Debit', 'Credit', 'Remarks', 'Balance'],
      ...reportRows.map((row, index) => (
        isSummary
          ? [index + 1, row.partyName, row.balance.toFixed(2)]
          : [
            formatLedgerDate(row.ledgerDate),
            row.debit.toFixed(2),
            row.credit.toFixed(2),
            row.remarks,
            row.balance.toFixed(2),
          ]
      )),
      ...(reportRows.length === 0 ? [['No ledger entries to display.']] : []),
      ...(isSummary
        ? [[], ['', 'Grand Total:', reportRows.reduce((total, row) => total + row.balance, 0).toFixed(2)]]
        : []),
    ];

    setExcelError('');
    try {
      downloadCsv(rows, `supplier-ledger-${reportLabel.toLowerCase()}.csv`);
    } catch (error) {
      setExcelError(error instanceof Error
        ? `Unable to download Excel: ${error.message}`
        : 'Unable to download Excel.');
    }
  }

  async function handleSavePdf() {
    if (!previewPrintAreaRef.current) {
      setPdfError('Unable to generate the PDF because the supplier ledger preview is unavailable.');
      return;
    }

    setPdfError('');
    setIsSavingPdf(true);
    const reportLabel = isSummary ? 'summary' : 'detail';
    try {
      const { default: html2pdf } = await import('html2pdf.js/dist/html2pdf.bundle.min.js');
      await html2pdf()
        .set({
          margin: 10,
          filename: `supplier-ledger-${reportLabel}.pdf`,
          image: { type: 'jpeg', quality: 0.98 },
          html2canvas: { scale: 2, useCORS: true, scrollY: 0 },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' },
          pagebreak: { mode: ['css', 'legacy'] },
        })
        .from(previewPrintAreaRef.current)
        .save();
    } catch (error) {
      setPdfError(error instanceof Error
        ? `Unable to save PDF: ${error.message}`
        : 'Unable to save PDF.');
    } finally {
      setIsSavingPdf(false);
    }
  }

  return (
    <div
      className={`section-page document-report-page expense-report-page${isPreviewOpen ? ' document-report-page--preview-open' : ''}`}
      data-testid="supplier-ledger-page"
    >
      <h1>Reports / Supplier Ledger</h1>

      <section className="document-report-card" aria-label="Supplier ledger filters">
        <div className="document-report-filters">
          <fieldset className="document-report-type">
            <legend>Report Type</legend>
            <label>
              <input
                type="radio"
                name="supplier-ledger-report-type"
                value="3"
                checked={reportType === '3'}
                onChange={() => setReportType('3')}
              />
              Summary
            </label>
            <label>
              <input
                type="radio"
                name="supplier-ledger-report-type"
                value="4"
                checked={reportType === '4'}
                onChange={() => setReportType('4')}
              />
              Detail
            </label>
          </fieldset>

          <div className="expense-report-fields">
            <SupplierSelect
              options={supplierOptions}
              value={supplierID}
              loading={isLoadingSuppliers}
              error={supplierError}
              onChange={setSupplierID}
              onRetry={() => setReloadSuppliersKey((key) => key + 1)}
            />
            <button
              className="document-report-get-button"
              type="button"
              onClick={handleViewReport}
              disabled={isLoadingReport || isLoadingSuppliers || Boolean(supplierError)}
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
            aria-labelledby="supplier-ledger-preview-title"
          >
            <header className="document-report-preview-header">
              <h2 id="supplier-ledger-preview-title">
                Supplier Ledger {isSummary ? 'Summary' : 'Detail'}
              </h2>
              <div className="document-report-preview-actions">
                <button
                  className="document-report-export-button"
                  type="button"
                  onClick={handleDownloadExcel}
                >
                  Download Excel (.csv)
                </button>
                <button
                  className="document-report-export-button document-report-pdf-button"
                  type="button"
                  onClick={handleSavePdf}
                  disabled={isSavingPdf}
                >
                  {isSavingPdf ? 'Saving PDF...' : 'Download PDF'}
                </button>
                <button type="button" onClick={closePreview}>Close</button>
              </div>
            </header>

            {excelError && <p className="document-report-error" role="alert">{excelError}</p>}
            {pdfError && <p className="document-report-error" role="alert">{pdfError}</p>}

            <div className="document-report-preview-print-area" ref={previewPrintAreaRef}>
              <div className="document-report-preview-shop">
                <h2>{shopData?.name || ''}</h2>
                <p>
                  {[
                    shopData?.address,
                    shopData?.conactNumber,
                    shopData?.conactPerson,
                  ].filter(Boolean).join(' | ')}
                </p>
                <hr />
                <h3>Supplier Ledger {isSummary ? 'Summary' : 'Detail'}</h3>
              </div>

              {shopError && <p className="document-report-error" role="alert">{shopError}</p>}
              <div className="document-report-preview-sale-info">
                <div>
                  <p>
                    <strong>Supplier:</strong>
                    <span>
                      {suppliers.find((supplier) => String(supplier.partyID) === supplierID)?.name || 'All Suppliers'}
                    </span>
                  </p>
                </div>
              </div>

              <div className="document-report-preview-table-wrap">
                <table className="document-report-preview-table">
                  <thead>
                    {isSummary ? (
                      <tr>
                        <th scope="col">#</th>
                        <th scope="col">Supplier</th>
                        <th scope="col">Balance</th>
                      </tr>
                    ) : (
                      <tr>
                        <th scope="col">Ledger Date</th>
                        <th scope="col">Debit</th>
                        <th scope="col">Credit</th>
                        <th scope="col">Remarks</th>
                        <th scope="col">Balance</th>
                      </tr>
                    )}
                  </thead>
                  <tbody>
                    {isSummary ? reportRows.map((row, index) => (
                      <tr key={`${row.partyID}-${index}`}>
                        <td data-label="#">{index + 1}</td>
                        <td data-label="Supplier">{row.partyName}</td>
                        <td data-label="Balance" className="document-report-preview-price">
                          {formatLedgerAmount(row.balance)}
                        </td>
                      </tr>
                    )) : reportRows.map((row, index) => (
                      <tr key={`${row.partyID}-${index}`}>
                        <td data-label="Ledger Date">{formatLedgerDate(row.ledgerDate)}</td>
                        <td data-label="Debit" className="document-report-preview-price">
                          {formatLedgerAmount(row.debit)}
                        </td>
                        <td data-label="Credit" className="document-report-preview-price">
                          {formatLedgerAmount(row.credit)}
                        </td>
                        <td data-label="Remarks">{row.remarks}</td>
                        <td data-label="Balance" className="document-report-preview-price">
                          {formatLedgerAmount(row.balance)}
                        </td>
                      </tr>
                    ))}
                    {reportRows.length === 0 && (
                      <tr>
                        <td
                          colSpan={isSummary ? 3 : 5}
                          className="document-report-preview-empty"
                        >
                          No ledger entries to display.
                        </td>
                      </tr>
                    )}
                  </tbody>
                  {isSummary && (
                    <tfoot>
                      <tr>
                        <td colSpan="2">Grand Total:</td>
                        <td className="document-report-preview-price">
                          {formatLedgerAmount(reportRows.reduce((total, row) => total + row.balance, 0))}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default RptSupplierLedgerPage;
