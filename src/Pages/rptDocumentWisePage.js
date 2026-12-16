import React, { useEffect, useRef, useState } from 'react';
import { API_BASE_URL } from '../api';
import { useUser } from '../UserContext';
import '../css/rptDocumentWisePage.css';

const salesColumns = [
  'Customer Type',
  'Customer Name',
  'Sale Date',
  'Item',
  'IMEI',
  'View',
];

const purchaseColumns = [
  'Purchase Type',
  'Party Type',
  'Party Name',
  'Purchase Date',
  'Item',
  'IMEI',
  'View',
];

function formatReportDate(value) {
  if (!value) {
    return '';
  }

  const [year, month, day] = value.split('-').map(Number);
  const monthName = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][month - 1];
  return monthName ? `${String(day).padStart(2, '0')}-${monthName}-${year}` : '';
}

function formatSaleDate(value) {
  if (!value) {
    return '';
  }

  const datePart = value.split(/[ T]/)[0];
  let month;
  let day;
  let year;
  if (datePart.includes('/')) {
    [month, day, year] = datePart.split('/').map(Number);
  } else {
    [year, month, day] = datePart.split('-').map(Number);
  }
  const monthName = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][month - 1];
  const parsedDate = new Date(year, month - 1, day);

  if (
    !monthName
    || parsedDate.getFullYear() !== year
    || parsedDate.getMonth() !== month - 1
    || parsedDate.getDate() !== day
  ) {
    return value;
  }

  return `${String(day).padStart(2, '0')}-${monthName}-${year}`;
}

function getCurrentDateValue() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getSafeFileNamePart(value) {
  return String(value || 'details').replace(/[^a-zA-Z0-9._-]+/g, '-') || 'details';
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

function downloadSaleDetailsCsv(sale, details, shopData, grandTotal) {
  const rows = [
    ['Shop Name', shopData?.name || ''],
    ['Address', shopData?.address || ''],
    ['Contact No', shopData?.conactNumber || ''],
    ['Contact Person', shopData?.conactPerson || ''],
    [],
    ['Sale Document'],
    ['Customer Name', sale['Customer Name'] || '—', 'Contact No', sale.Contact || '—'],
    ['Sale Date', formatSaleDate(sale['Sale Date']) || '—', 'Bill Book No', sale['Bill Book No'] || '—'],
    [],
    ['#', 'Company', 'Model', 'RamRom', 'IMEI', 'Sale Price'],
    ...details.map((detail, index) => {
      const salePrice = Number(detail.salePrice);
      return [
        index + 1,
        detail.companyName || '',
        detail.modelName || '',
        detail.ramRomName || '',
        detail.imei || '',
        (Number.isFinite(salePrice) ? salePrice : 0).toFixed(2),
      ];
    }),
    ...(details.length === 0 ? [['No sale details available.']] : []),
    [],
    ['', '', '', '', 'Grand Total', grandTotal.toFixed(2)],
  ];

  downloadCsv(rows, `sale-${getSafeFileNamePart(sale['Bill Book No'] || sale.id)}.csv`);
}

function downloadPurchaseDetailsCsv(purchase, details, shopData, grandTotal) {
  const rows = [
    ['Shop Name', shopData?.name || ''],
    ['Address', shopData?.address || ''],
    ['Contact No', shopData?.conactNumber || ''],
    ['Contact Person', shopData?.conactPerson || ''],
    [],
    ['Purchase Document'],
    ['Party Name', purchase['Party Name'] || '—', 'Invoice No', purchase['Invoice No'] || '—'],
    ['Purchase Date', formatSaleDate(purchase['Purchase Date']) || '—', 'Bill Book No', purchase.Remarks || '—'],
    [],
    ['#', 'Company', 'Model', 'RamRom', 'IMEI', 'Purchase Price'],
    ...details.map((detail, index) => {
      const purchasePrice = Number(detail.purchasePrice);
      return [
        index + 1,
        detail.companyName || '',
        detail.modelName || '',
        detail.ramRomName || '',
        detail.imei || '',
        (Number.isFinite(purchasePrice) ? purchasePrice : 0).toFixed(2),
      ];
    }),
    ...(details.length === 0 ? [['No purchase details available.']] : []),
    [],
    ['', '', '', '', 'Grand Total', grandTotal.toFixed(2)],
  ];

  downloadCsv(
    rows,
    `purchase-${getSafeFileNamePart(purchase['Invoice No'] || purchase.Remarks || purchase.id)}.csv`,
  );
}

function RptDocumentWisePage() {
  const user = useUser();
  const connString = user && user.connString;
  const [shopData, setShopData] = useState(null);
  const [documentType, setDocumentType] = useState('sales');
  const [fromDate, setFromDate] = useState(getCurrentDateValue);
  const [toDate, setToDate] = useState(getCurrentDateValue);
  const [searchQuery, setSearchQuery] = useState('');
  const [reportRows, setReportRows] = useState([]);
  const [reportError, setReportError] = useState('');
  const [isLoadingReport, setIsLoadingReport] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState(null);
  const [selectedDocumentType, setSelectedDocumentType] = useState(null);
  const [documentDetails, setDocumentDetails] = useState([]);
  const [documentDetailError, setDocumentDetailError] = useState('');
  const [isLoadingDocumentDetails, setIsLoadingDocumentDetails] = useState(false);
  const [isSavingPdf, setIsSavingPdf] = useState(false);
  const [excelError, setExcelError] = useState('');
  const [pdfError, setPdfError] = useState('');
  const fromDatePickerRef = useRef(null);
  const toDatePickerRef = useRef(null);
  const previewPrintAreaRef = useRef(null);
  const reportRequestRef = useRef(0);
  const documentDetailRequestRef = useRef(0);
  const columns = documentType === 'sales' ? salesColumns : purchaseColumns;
  const documentLabel = documentType === 'sales' ? 'sale' : 'purchase';
  const filteredRows = reportRows.filter((row) => (
    Object.values(row).some((value) => String(value ?? '').toLowerCase().includes(searchQuery.trim().toLowerCase()))
  ));

  useEffect(() => {
    let isActive = true;

    async function loadShopData() {
      if (typeof connString !== 'string' || !connString.trim()) {
        return;
      }

      try {
        const response = await fetch(API_BASE_URL + '/AzkoAPI/GetShopData', {
          method: 'GET',
          headers: {
            ConnectionString: connString,
          },
        });

        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}.`);
        }

        const data = await response.json();
        if (
          !data
          || !Number.isFinite(data.shopID)
          || typeof data.name !== 'string'
          || typeof data.address !== 'string'
          || typeof data.conactPerson !== 'string'
          || typeof data.conactNumber !== 'string'
        ) {
          throw new Error('The shop response was invalid.');
        }

        if (isActive) {
          setShopData(data);
        }
      } catch (error) {
        if (isActive) {
          setReportError(error instanceof Error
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
    if (!selectedDocument) {
      return undefined;
    }

    function handlePreviewKeyDown(event) {
      if (event.key === 'Escape') {
        documentDetailRequestRef.current += 1;
        setSelectedDocument(null);
        setSelectedDocumentType(null);
        setDocumentDetails([]);
        setDocumentDetailError('');
        setIsLoadingDocumentDetails(false);
      }
    }

    window.addEventListener('keydown', handlePreviewKeyDown);
    return () => window.removeEventListener('keydown', handlePreviewKeyDown);
  }, [selectedDocument]);

  async function handleGetData() {
    const requestId = reportRequestRef.current + 1;
    reportRequestRef.current = requestId;
    setReportError('');
    if (fromDate && toDate && fromDate > toDate) {
      setReportRows([]);
      setReportError('From Date must be on or before To Date.');
      return;
    }

    setReportRows([]);
    if (typeof connString !== 'string' || !connString.trim()) {
      setReportError(`Unable to load ${documentLabel}s. Please sign in again.`);
      return;
    }

    setIsLoadingReport(true);
    try {
      const params = new URLSearchParams({
        TypeID: documentType === 'sales' ? '1' : '2',
        FromDate: fromDate,
        ToDate: toDate,
      });
      const response = await fetch(
        `${API_BASE_URL}/DocumentWise/GetDocumentWiseSalesData?${params.toString()}`,
        {
          method: 'GET',
          headers: {
            ConnectionString: connString,
          },
        },
      );

      if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}.`);
      }

      const data = await response.json();
      if (!Array.isArray(data)) {
        throw new Error(`The ${documentLabel} report response was invalid.`);
      }

      if (requestId === reportRequestRef.current) {
        setReportRows(documentType === 'sales'
          ? data.map((sale) => ({
            id: sale.saleID,
            'Customer Type': sale.customerType,
            'Customer Name': sale.customerName,
            Contact: sale.customerContact,
            'Sale Date': sale.saleDate,
            Item: sale.modelNames,
            IMEI: sale.imeIs,
            'Bill Book No': sale.billBookNo,
          }))
          : data.map((purchase) => ({
            id: purchase.purchaseID,
            'Purchase Type': purchase.purchaseType,
            'Party Type': purchase.partyType,
            'Party Name': purchase.partyName,
            'Purchase Date': purchase.purchaseDate,
            'Invoice No': purchase.invoiceNo,
            Remarks: purchase.remarks,
            Item: purchase.modelNames,
            IMEI: purchase.imeIs,
          })));
      }
    } catch (error) {
      if (requestId === reportRequestRef.current) {
        setReportError(error instanceof Error
          ? `Unable to load ${documentLabel}s: ${error.message}`
          : `Unable to load ${documentLabel}s.`);
      }
    } finally {
      if (requestId === reportRequestRef.current) {
        setIsLoadingReport(false);
      }
    }
  }

  async function handleViewDocument(document) {
    const requestId = documentDetailRequestRef.current + 1;
    const selectedType = documentType;
    documentDetailRequestRef.current = requestId;
    setSelectedDocument(document);
    setSelectedDocumentType(selectedType);
    setDocumentDetails([]);
    setDocumentDetailError('');
    setExcelError('');
    setPdfError('');

    const documentID = Number(document.id);
    if (!Number.isSafeInteger(documentID) || documentID <= 0) {
      setDocumentDetailError(`Unable to load ${selectedType} details because the document ID is invalid.`);
      setIsLoadingDocumentDetails(false);
      return;
    }

    if (typeof connString !== 'string' || !connString.trim()) {
      setDocumentDetailError(`Unable to load ${selectedType} details. Please sign in again.`);
      setIsLoadingDocumentDetails(false);
      return;
    }

    setIsLoadingDocumentDetails(true);
    try {
      const params = new URLSearchParams({
        DocumentID: String(documentID),
        TypeID: selectedType === 'sales' ? '1' : '2',
      });
      const response = await fetch(
        `${API_BASE_URL}/DocumentWise/GetDocumentSaleDetailData?${params.toString()}`,
        {
          method: 'GET',
          headers: {
            ConnectionString: connString,
          },
        },
      );

      if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}.`);
      }

      const data = await response.json();
      if (!Array.isArray(data)) {
        throw new Error(`The ${selectedType} detail response was invalid.`);
      }

      if (requestId === documentDetailRequestRef.current) {
        setDocumentDetails(data);
      }
    } catch (error) {
      if (requestId === documentDetailRequestRef.current) {
        setDocumentDetailError(error instanceof Error
          ? `Unable to load ${selectedType} details: ${error.message}`
          : `Unable to load ${selectedType} details.`);
      }
    } finally {
      if (requestId === documentDetailRequestRef.current) {
        setIsLoadingDocumentDetails(false);
      }
    }
  }

  function closeDocumentPreview() {
    documentDetailRequestRef.current += 1;
    setSelectedDocument(null);
    setSelectedDocumentType(null);
    setDocumentDetails([]);
    setDocumentDetailError('');
    setIsLoadingDocumentDetails(false);
    setExcelError('');
    setPdfError('');
  }

  function handleDownloadExcel() {
    if (
      !selectedDocument
      || isLoadingDocumentDetails
      || documentDetailError
    ) {
      setExcelError(`${previewDocumentLabel} details must be loaded before downloading the spreadsheet.`);
      return;
    }

    setExcelError('');
    try {
      if (isPurchasePreview) {
        downloadPurchaseDetailsCsv(selectedDocument, documentDetails, shopData, documentGrandTotal);
      } else {
        downloadSaleDetailsCsv(selectedDocument, documentDetails, shopData, documentGrandTotal);
      }
    } catch (error) {
      setExcelError(error instanceof Error
        ? `Unable to download Excel: ${error.message}`
        : 'Unable to download Excel.');
    }
  }

  async function handleSavePdf() {
    const preview = previewPrintAreaRef.current;
    if (!preview || !selectedDocument) {
      setPdfError(`Unable to generate the PDF because the ${previewDocumentLabel.toLowerCase()} preview is unavailable.`);
      return;
    }

    setPdfError('');
    setIsSavingPdf(true);
    const fileIdentifier = isPurchasePreview
      ? selectedDocument['Invoice No'] || selectedDocument.Remarks || selectedDocument.id
      : selectedDocument['Bill Book No'] || selectedDocument.id;

    try {
      const { default: html2pdf } = await import('html2pdf.js/dist/html2pdf.bundle.min.js');
      await html2pdf()
        .set({
          margin: 10,
          filename: `${selectedDocumentType === 'purchase' ? 'purchase' : 'sale'}-${getSafeFileNamePart(fileIdentifier)}.pdf`,
          image: { type: 'jpeg', quality: 0.98 },
          html2canvas: { scale: 2, useCORS: true, scrollY: 0 },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' },
          pagebreak: { mode: ['css', 'legacy'] },
        })
        .from(preview)
        .save();
    } catch (error) {
      setPdfError(error instanceof Error
        ? `Unable to save PDF: ${error.message}`
        : 'Unable to save PDF.');
    } finally {
      setIsSavingPdf(false);
    }
  }

  const documentGrandTotal = documentDetails.reduce((total, detail) => {
    const price = Number(detail[selectedDocumentType === 'purchase' ? 'purchasePrice' : 'salePrice']);
    return total + (Number.isFinite(price) ? price : 0);
  }, 0);
  const isPurchasePreview = selectedDocumentType === 'purchase';
  const previewDocumentLabel = isPurchasePreview ? 'Purchase' : 'Sale';
  const detailPriceField = isPurchasePreview ? 'purchasePrice' : 'salePrice';

  return (
    <div
      className={`section-page document-report-page${selectedDocument ? ' document-report-page--preview-open' : ''}`}
      data-testid="document-wise-report-page"
    >
      <input type="hidden" name="shopData" value={shopData ? JSON.stringify(shopData) : ''} />
      <h1>Reports / Document Wise Report</h1>

      <section className="document-report-card" aria-label="Document wise report">
        <div className="document-report-filters">
          <fieldset className="document-report-type">
            <legend>Document Type</legend>
            <label>
              <input
                type="radio"
                name="document-report-type"
                value="sales"
                checked={documentType === 'sales'}
                onChange={() => {
                  reportRequestRef.current += 1;
                  setIsLoadingReport(false);
                  setReportRows([]);
                  setReportError('');
                  setDocumentType('sales');
                }}
              />
              Sales
            </label>
            <label>
              <input
                type="radio"
                name="document-report-type"
                value="purchase"
                checked={documentType === 'purchase'}
                onChange={() => {
                  reportRequestRef.current += 1;
                  setIsLoadingReport(false);
                  setReportRows([]);
                  setReportError('');
                  setDocumentType('purchase');
                }}
              />
              Purchase
            </label>
          </fieldset>

          <div className="document-report-date-fields">
            <div className="document-report-field">
              <label htmlFor="document-report-from-date">From Date</label>
              <div className="document-report-date-picker">
                <input
                  id="document-report-from-date"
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
              <label htmlFor="document-report-to-date">To Date</label>
              <div className="document-report-date-picker">
                <input
                  id="document-report-to-date"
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
              onClick={handleGetData}
              disabled={isLoadingReport}
            >
              {isLoadingReport ? 'Loading...' : 'Get Data'}
            </button>
          </div>
        </div>

        <div className="document-report-results">
          <div className="document-report-list-toolbar">
            <label className="document-report-search page-search-wrap">
              <span className="page-search-icon" aria-hidden="true">⌕</span>
              <input
                className="page-search-input"
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder={`Search ${documentLabel} documents`}
                aria-label={`Search ${documentLabel} documents`}
              />
            </label>
          </div>

          {reportError && <p className="document-report-error" role="alert">{reportError}</p>}
          <div className="document-report-table-wrap">
            <table className="document-report-table">
              <thead>
                <tr>
                  {columns.map((column) => <th scope="col" key={column}>{column}</th>)}
                </tr>
              </thead>
              <tbody>
                {filteredRows.length > 0 ? filteredRows.map((row, rowIndex) => (
                  <tr key={row.id ?? rowIndex}>
                    {columns.map((column) => (
                      <td data-label={column} key={column}>
                        {column === 'View' ? (
                          <button
                            className="document-report-get-button"
                            type="button"
                            aria-label={`View ${documentLabel} document`}
                            onClick={() => handleViewDocument(row)}
                          >
                            View
                          </button>
                        ) : (
                          (column === 'Sale Date' || column === 'Purchase Date'
                            ? formatSaleDate(row[column])
                            : row[column]) ?? '—'
                        )}
                      </td>
                    ))}
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={columns.length} className="document-report-empty">
                      No {documentLabel} documents to display.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {selectedDocument && (
        <div
          className="document-report-preview-modal"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeDocumentPreview();
            }
          }}
        >
          <section
            className="document-report-preview-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="document-report-preview-title"
          >
            <header className="document-report-preview-header">
              <h2 id="document-report-preview-title">{previewDocumentLabel} Detail Preview</h2>
              <div className="document-report-preview-actions">
                {isPurchasePreview && (
                  <button
                    className="document-report-export-button"
                    type="button"
                    onClick={() => window.print()}
                    disabled={isLoadingDocumentDetails || Boolean(documentDetailError)}
                  >
                    Print
                  </button>
                )}
                <button
                  className="document-report-export-button"
                  type="button"
                  onClick={handleDownloadExcel}
                  disabled={isLoadingDocumentDetails || Boolean(documentDetailError)}
                >
                  Download Excel (.csv)
                </button>
                <button
                  className="document-report-export-button document-report-pdf-button"
                  type="button"
                  onClick={handleSavePdf}
                  disabled={isLoadingDocumentDetails || Boolean(documentDetailError) || isSavingPdf}
                >
                  {isSavingPdf ? 'Saving PDF...' : 'Download PDF'}
                </button>
                <button type="button" onClick={closeDocumentPreview}>
                  Close
                </button>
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
                <h3>{previewDocumentLabel} Document</h3>
              </div>

              <div className="document-report-preview-sale-info">
                {isPurchasePreview ? (
                  <>
                    <div>
                      <p><strong>Party Name:</strong><span>{selectedDocument['Party Name'] || '—'}</span></p>
                      <p><strong>Invoice No:</strong><span>{selectedDocument['Invoice No'] || '—'}</span></p>
                    </div>
                    <div>
                      <p><strong>Purchase Date:</strong><span>{formatSaleDate(selectedDocument['Purchase Date']) || '—'}</span></p>
                      <p><strong>Bill Book No:</strong><span>{selectedDocument.Remarks || '—'}</span></p>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <p><strong>Customer Name:</strong><span>{selectedDocument['Customer Name'] || '—'}</span></p>
                      <p><strong>Contact No:</strong><span>{selectedDocument.Contact || '—'}</span></p>
                    </div>
                    <div>
                      <p><strong>Sale Date:</strong><span>{formatSaleDate(selectedDocument['Sale Date']) || '—'}</span></p>
                      <p><strong>Bill Book No:</strong><span>{selectedDocument['Bill Book No'] || '—'}</span></p>
                    </div>
                  </>
                )}
              </div>

              {isLoadingDocumentDetails && (
                <p className="document-report-preview-status">Loading {selectedDocumentType} details...</p>
              )}
              {documentDetailError && <p className="document-report-error" role="alert">{documentDetailError}</p>}

              {!isLoadingDocumentDetails && !documentDetailError && (
                <div className="document-report-preview-table-wrap">
                  <table className="document-report-preview-table">
                    <thead>
                      <tr>
                        <th scope="col">#</th>
                        <th scope="col">Company</th>
                        <th scope="col">Model</th>
                        <th scope="col">RamRom</th>
                        <th scope="col">IMEI</th>
                        <th scope="col">{previewDocumentLabel} Price</th>
                      </tr>
                    </thead>
                    <tbody>
                      {documentDetails.map((detail, index) => {
                        const itemPrice = Number(detail[detailPriceField]);
                        return (
                          <tr key={`${detail.imei || 'sale-item'}-${index}`}>
                            <td data-label="#">{index + 1}</td>
                            <td data-label="Company">{detail.companyName || ''}</td>
                            <td data-label="Model">{detail.modelName || ''}</td>
                            <td data-label="RamRom">{detail.ramRomName || ''}</td>
                            <td data-label="IMEI">{detail.imei || ''}</td>
                            <td data-label={`${previewDocumentLabel} Price`} className="document-report-preview-price">
                              {(Number.isFinite(itemPrice) ? itemPrice : 0).toFixed(2)}
                            </td>
                          </tr>
                        );
                      })}
                      {documentDetails.length === 0 && (
                        <tr>
                          <td colSpan="6" className="document-report-preview-empty">
                            No {selectedDocumentType} details available.
                          </td>
                        </tr>
                      )}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td colSpan="5">Grand Total:</td>
                        <td className="document-report-preview-price">{documentGrandTotal.toFixed(2)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default RptDocumentWisePage;
