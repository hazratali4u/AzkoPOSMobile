import React, { useEffect, useRef, useState } from 'react';
import { API_BASE_URL, apiFetch } from '../api';
import { useUser } from '../UserContext';
import '../css/rptDocumentWisePage.css';
import '../css/rptExpensePage.css';

const EMPTY_TOTALS = {
  totalSale: 0,
  totalPurchase: 0,
  totalExpense: 0,
};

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

function RptProfitLossPage() {
  const user = useUser();
  const connString = user && user.connString;
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const previewPrintAreaRef = useRef(null);
  const [fromDate, setFromDate] = useState(getCurrentDateValue);
  const [toDate, setToDate] = useState(getCurrentDateValue);
  const [shopData, setShopData] = useState(null);
  const [shopError, setShopError] = useState('');
  const [reportTotals, setReportTotals] = useState(EMPTY_TOTALS);
  const [reportFromDate, setReportFromDate] = useState(fromDate);
  const [reportToDate, setReportToDate] = useState(toDate);
  const [reportError, setReportError] = useState('');
  const [isLoadingReport, setIsLoadingReport] = useState(false);
  const [excelError, setExcelError] = useState('');
  const [pdfError, setPdfError] = useState('');
  const [isSavingPdf, setIsSavingPdf] = useState(false);
  const fromDatePickerRef = useRef(null);
  const toDatePickerRef = useRef(null);
  const reportRequestRef = useRef(0);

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
    const requestedFromDate = fromDate;
    const requestedToDate = toDate;
    reportRequestRef.current = requestId;
    setReportError('');
    setIsPreviewOpen(false);

    if (requestedFromDate && requestedToDate && requestedFromDate > requestedToDate) {
      setReportError('From Date must be on or before To Date.');
      return;
    }
    if (typeof connString !== 'string' || !connString.trim()) {
      setReportError('Unable to load the profit and loss report. Please sign in again.');
      return;
    }

    setIsLoadingReport(true);
    try {
      const params = new URLSearchParams({
        FromDate: requestedFromDate,
        ToDate: requestedToDate,
        TypeID: '1',
      });
      const response = await apiFetch(
        `${API_BASE_URL}/ProfitLoss/GetProfitLossReport?${params.toString()}`,
        {
          method: 'GET',
          headers: { ConnectionString: connString },
        },
      );
      if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}.`);
      }

      const data = await response.json();
      if (!Array.isArray(data) || data.some((row) => (
        !row
        || ['totalSale', 'totalPurchase', 'totalExpense'].some((field) => (
          !Object.prototype.hasOwnProperty.call(row, field)
          || (row[field] != null && row[field] !== '' && !Number.isFinite(Number(row[field])))
        ))
      ))) {
        throw new Error('The profit and loss response was invalid.');
      }

      const totals = data.reduce((result, row) => ({
        totalSale: result.totalSale + Number(row.totalSale || 0),
        totalPurchase: result.totalPurchase + Number(row.totalPurchase || 0),
        totalExpense: result.totalExpense + Number(row.totalExpense || 0),
      }), { ...EMPTY_TOTALS });

      if (requestId === reportRequestRef.current) {
        setReportTotals(totals);
        setReportFromDate(requestedFromDate);
        setReportToDate(requestedToDate);
        setIsPreviewOpen(true);
      }
    } catch (error) {
      if (requestId === reportRequestRef.current) {
        setReportError(error instanceof Error
          ? `Unable to load the profit and loss report: ${error.message}`
          : 'Unable to load the profit and loss report.');
      }
    } finally {
      if (requestId === reportRequestRef.current) {
        setIsLoadingReport(false);
      }
    }
  }

  const totalProfit = reportTotals.totalSale - reportTotals.totalPurchase - reportTotals.totalExpense;
  const formatAmount = (value) => value.toLocaleString();

  function closePreview() {
    setIsPreviewOpen(false);
    setExcelError('');
    setPdfError('');
  }

  function handleDownloadExcel() {
    const rows = [
      ['Shop Name', shopData?.name || ''],
      ['Address', shopData?.address || ''],
      ['Contact No', shopData?.conactNumber || ''],
      ['Contact Person', shopData?.conactPerson || ''],
      ['From Date', reportFromDate],
      ['To Date', reportToDate],
      [],
      ['Profit & Loss Report'],
      ['Description', 'Amount'],
      ['Total Sale', reportTotals.totalSale.toFixed(2)],
      ['Total Cost', reportTotals.totalPurchase.toFixed(2)],
      ['Total Expense', reportTotals.totalExpense.toFixed(2)],
      ['Net Profit', totalProfit.toFixed(2)],
    ];

    setExcelError('');
    try {
      downloadCsv(rows, 'profit-loss.csv');
    } catch (error) {
      setExcelError(error instanceof Error
        ? `Unable to download Excel: ${error.message}`
        : 'Unable to download Excel.');
    }
  }

  async function handleSavePdf() {
    if (!previewPrintAreaRef.current) {
      setPdfError('Unable to generate the PDF because the profit and loss preview is unavailable.');
      return;
    }

    setPdfError('');
    setIsSavingPdf(true);
    try {
      const { default: html2pdf } = await import('html2pdf.js/dist/html2pdf.bundle.min.js');
      await html2pdf()
        .set({
          margin: 10,
          filename: 'profit-loss.pdf',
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
      className={`section-page document-report-page${isPreviewOpen ? ' document-report-page--preview-open' : ''}`}
      data-testid="profit-loss-page"
    >
      <h1>Reports / Profit &amp; Loss Report</h1>

      <section className="document-report-card" aria-label="Profit and loss report">
        <div className="document-report-date-fields">
          <div className="document-report-field">
            <label htmlFor="profit-loss-from-date">From Date</label>
            <div className="document-report-date-picker">
              <input
                id="profit-loss-from-date"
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
            <label htmlFor="profit-loss-to-date">To Date</label>
            <div className="document-report-date-picker">
              <input
                id="profit-loss-to-date"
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
          <button
            className="document-report-get-button"
            type="button"
            onClick={handleViewReport}
            disabled={isLoadingReport}
          >
            {isLoadingReport ? 'Loading...' : 'View Report'}
          </button>
        </div>
        {reportError && <p className="document-report-error" role="alert">{reportError}</p>}
      </section>

      {isPreviewOpen && (
        <div
          className="document-report-preview-modal"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setIsPreviewOpen(false);
            }
          }}
        >
          <section
            className="document-report-preview-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="profit-loss-preview-title"
          >
            <header className="document-report-preview-header">
              <h2 id="profit-loss-preview-title">Profit &amp; Loss Report</h2>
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
                  {shopData?.address || ''}
                  {shopData?.conactNumber ? ` | ${shopData.conactNumber}` : ''}
                  {shopData?.conactPerson ? ` | ${shopData.conactPerson}` : ''}
                </p>
                <hr />
                <h3>Profit &amp; Loss Report</h3>
              </div>

              {shopError && <p className="document-report-error" role="alert">{shopError}</p>}

              <div className="expense-report-period">
                <span><strong>From Date:</strong> {formatReportDate(reportFromDate)}</span>
                <span><strong>To Date:</strong> {formatReportDate(reportToDate)}</span>
              </div>

              <div className="document-report-preview-table-wrap">
                <table className="document-report-preview-table">
                  <tbody>
                    <tr>
                      <td>Total Sale:</td>
                      <td className="document-report-preview-price">{formatAmount(reportTotals.totalSale)}</td>
                    </tr>
                    <tr>
                      <td>Total Cost:</td>
                      <td className="document-report-preview-price">{formatAmount(reportTotals.totalPurchase)}</td>
                    </tr>
                    <tr>
                      <td>Total Expense:</td>
                      <td className="document-report-preview-price">{formatAmount(reportTotals.totalExpense)}</td>
                    </tr>
                  </tbody>
                  <tfoot>
                    <tr>
                      <td>Net Profit:</td>
                      <td className="document-report-preview-price">{formatAmount(totalProfit)}</td>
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

export default RptProfitLossPage;
