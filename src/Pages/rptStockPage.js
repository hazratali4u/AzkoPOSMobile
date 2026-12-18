import React, { useEffect, useMemo, useRef, useState } from 'react';
import { API_BASE_URL, apiFetch } from '../api';
import { useUser } from '../UserContext';
import '../css/rptDocumentWisePage.css';
import '../css/rptStockPage.css';

function SearchableSelect({
  id,
  label,
  options,
  value,
  loading,
  error,
  onChange,
  onRetry,
}) {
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
    <div className="stock-report-field">
      <label htmlFor={id}>{label}</label>
      <div className="stock-report-select">
        <input
          id={id}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-controls={`${id}-options`}
          aria-expanded={isOpen}
          autoComplete="off"
          placeholder={loading ? 'Loading...' : `Select ${label}`}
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
          onBlur={() => {
            window.setTimeout(() => setIsOpen(false), 100);
          }}
        />
        {isOpen && !loading && !error && (
          <ul id={`${id}-options`} className="stock-report-select-options" role="listbox">
            {filteredOptions.length ? filteredOptions.map((option, index) => (
              <li
                id={`${id}-option-${option.id || 'all'}`}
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
              <li className="stock-report-select-empty">No matching options.</li>
            )}
          </ul>
        )}
      </div>
      {error && (
        <p className="stock-report-option-error" role="alert">
          {error}{' '}
          <button type="button" onClick={onRetry}>Retry</button>
        </p>
      )}
    </div>
  );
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

function RptStockPage() {
  const user = useUser();
  const connString = user && user.connString;
  const roleID = user && user.roleID;
  const [reportType, setReportType] = useState('1');
  const [companies, setCompanies] = useState([]);
  const [models, setModels] = useState([]);
  const [ramRoms, setRamRoms] = useState([]);
  const [companyID, setCompanyID] = useState('');
  const [modelID, setModelID] = useState('');
  const [ramRomID, setRamRomID] = useState('');
  const [isLoadingOptions, setIsLoadingOptions] = useState(Boolean(connString));
  const [optionErrors, setOptionErrors] = useState({});
  const [reloadKey, setReloadKey] = useState(0);
  const [shopData, setShopData] = useState(null);
  const [shopError, setShopError] = useState('');
  const [reportRows, setReportRows] = useState([]);
  const [reportError, setReportError] = useState('');
  const [isLoadingReport, setIsLoadingReport] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewReportType, setPreviewReportType] = useState('1');
  const [excelError, setExcelError] = useState('');
  const [pdfError, setPdfError] = useState('');
  const [isSavingPdf, setIsSavingPdf] = useState(false);
  const previewPrintAreaRef = useRef(null);
  const reportRequestRef = useRef(0);
  const isSummary = previewReportType === '1';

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

  useEffect(() => {
    let isActive = true;

    async function loadOptions() {
      setIsLoadingOptions(true);
      setOptionErrors({});
      if (typeof connString !== 'string' || !connString.trim()) {
        setOptionErrors({
          companies: 'Unable to load companies.',
          models: 'Unable to load models.',
          ramRoms: 'Unable to load RamRom entries.',
        });
        setIsLoadingOptions(false);
        return;
      }

      const requests = [
        {
          key: 'companies',
          url: `${API_BASE_URL}/Company/GetCompanyData?TypeID=2`,
          isValid: (item) => item && Number.isFinite(item.companyID) && typeof item.name === 'string',
          setOptions: setCompanies,
          idKey: 'companyID',
          errorMessage: 'Unable to load companies.',
        },
        {
          key: 'models',
          url: `${API_BASE_URL}/Model/GetAllModelData?TypeID=1&CompanyID=0`,
          isValid: (item) => (
            item
            && Number.isFinite(item.modelID)
            && Number.isFinite(item.companyID)
            && typeof item.name === 'string'
          ),
          setOptions: setModels,
          idKey: 'modelID',
          errorMessage: 'Unable to load models.',
        },
        {
          key: 'ramRoms',
          url: `${API_BASE_URL}/RamRom/GetRamRomData?TypeID=2`,
          isValid: (item) => item && Number.isFinite(item.ramRomID) && typeof item.name === 'string',
          setOptions: setRamRoms,
          idKey: 'ramRomID',
          errorMessage: 'Unable to load RamRom entries.',
        },
      ];

      await Promise.all(requests.map(async (request) => {
        try {
          const response = await apiFetch(request.url, {
            method: 'GET',
            headers: { ConnectionString: connString },
          });
          if (!response.ok) {
            throw new Error(`Request failed with status ${response.status}.`);
          }

          const data = await response.json();
          if (!Array.isArray(data) || data.some((item) => !request.isValid(item))) {
            throw new Error('The option response was invalid.');
          }

          if (isActive) {
            request.setOptions(data.map((item) => ({
              id: item[request.idKey],
              name: item.name,
              ...(request.key === 'models' ? { companyID: item.companyID } : {}),
            })));
          }
        } catch (error) {
          if (isActive) {
            setOptionErrors((current) => ({
              ...current,
              [request.key]: `${request.errorMessage} ${error instanceof Error ? error.message : ''}`.trim(),
            }));
          }
        }
      }));

      if (isActive) {
        setIsLoadingOptions(false);
      }
    }

    loadOptions();
    return () => {
      isActive = false;
    };
  }, [connString, reloadKey]);

  const companyOptions = useMemo(
    () => [{ id: '', name: 'All Companies' }, ...companies],
    [companies],
  );
  const modelOptions = useMemo(() => [
    { id: '', name: 'All Models' },
    ...models.filter((model) => !companyID || String(model.companyID) === companyID),
  ], [companyID, models]);
  const ramRomOptions = useMemo(
    () => [{ id: '', name: 'All RamRom' }, ...ramRoms],
    [ramRoms],
  );

  function retryOptions() {
    setIsLoadingOptions(true);
    setReloadKey((key) => key + 1);
  }

  async function handleViewReport() {
    const requestId = reportRequestRef.current + 1;
    const requestedReportType = reportType;
    const isSummaryReport = requestedReportType === '1';
    reportRequestRef.current = requestId;
    setReportError('');
    setIsPreviewOpen(false);
    setReportRows([]);
    setExcelError('');
    setPdfError('');

    if (typeof connString !== 'string' || !connString.trim()) {
      setReportError('Unable to load the stock report. Please sign in again.');
      return;
    }
    if (!Number.isFinite(roleID)) {
      setReportError('Unable to load the stock report because the login role is invalid.');
      return;
    }

    setIsLoadingReport(true);
    try {
      const params = new URLSearchParams({
        TypeID: requestedReportType,
        CompanyID: companyID || '0',
        ItemID: modelID || '0',
        RamRomID: ramRomID || '0',
        RoleID: String(roleID),
      });
      const response = await apiFetch(
        `${API_BASE_URL}/StockReport/GetStockReport?${params.toString()}`,
        {
          method: 'GET',
          headers: { ConnectionString: connString },
        },
      );
      if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}.`);
      }

      const data = await response.json();
      const isValidRow = isSummaryReport
        ? (row) => (
          row
          && typeof row.modelName === 'string'
          && Number.isFinite(row.purchasePrice)
          && Number.isFinite(row.qty)
        )
        : (row) => (
          row
          && typeof row.companyName === 'string'
          && typeof row.modelName === 'string'
          && typeof row.ramRom === 'string'
          && typeof row.imei === 'string'
          && Number.isFinite(row.purchasePrice)
        );
      if (!Array.isArray(data) || data.some((row) => !isValidRow(row))) {
        throw new Error('The stock report response was invalid.');
      }

      if (requestId === reportRequestRef.current) {
        setPreviewReportType(requestedReportType);
        setReportRows(data);
        setIsPreviewOpen(true);
      }
    } catch (error) {
      if (requestId === reportRequestRef.current) {
        setReportError(error instanceof Error
          ? `Unable to load the stock report: ${error.message}`
          : 'Unable to load the stock report.');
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

  const grandQty = reportRows.reduce((total, row) => total + row.qty, 0);
  const grandTotal = reportRows.reduce((total, row) => total + row.purchasePrice, 0);

  function handleDownloadExcel() {
    const reportLabel = isSummary ? 'Summary' : 'Detail';
    const rows = [
      ['Shop Name', shopData?.name || ''],
      ['Address', shopData?.address || ''],
      ['Contact No', shopData?.conactNumber || ''],
      ['Contact Person', shopData?.conactPerson || ''],
      [],
      [`Stock Report ${reportLabel}`],
      [],
      isSummary
        ? ['#', 'Model', 'Quantity', 'Purchase Price']
        : ['#', 'Company', 'Model', 'RamRom', 'IMEI', 'Purchase Price'],
      ...reportRows.map((row, index) => (
        isSummary
          ? [index + 1, row.modelName, row.qty, row.purchasePrice.toFixed(2)]
          : [
            index + 1,
            row.companyName,
            row.modelName,
            row.ramRom,
            row.imei,
            row.purchasePrice.toFixed(2),
          ]
      )),
      ...(reportRows.length === 0 ? [['No stock items to display.']] : []),
      ...(isSummary
        ? [[], ['', 'Grand Total:', grandQty, grandTotal.toFixed(2)]]
        : []),
    ];

    setExcelError('');
    try {
      downloadCsv(rows, `stock-${reportLabel.toLowerCase()}.csv`);
    } catch (error) {
      setExcelError(error instanceof Error
        ? `Unable to download Excel: ${error.message}`
        : 'Unable to download Excel.');
    }
  }

  async function handleSavePdf() {
    const preview = previewPrintAreaRef.current;
    if (!preview) {
      setPdfError('Unable to generate the PDF because the stock report preview is unavailable.');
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
          filename: `stock-${reportLabel}.pdf`,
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

  return (
    <div
      className={`section-page document-report-page stock-report-page${isPreviewOpen ? ' stock-report-page--preview-open' : ''}`}
      data-testid="stock-report-page"
    >
      <h1>Reports / Stock Report</h1>

      <section className="document-report-card" aria-label="Stock report filters">
        <div className="document-report-filters">
          <fieldset className="document-report-type">
            <legend>Report Type</legend>
            <label>
              <input
                type="radio"
                name="stock-report-type"
                value="1"
                checked={reportType === '1'}
                onChange={() => setReportType('1')}
              />
              Summary
            </label>
            <label>
              <input
                type="radio"
                name="stock-report-type"
                value="2"
                checked={reportType === '2'}
                onChange={() => setReportType('2')}
              />
              Detail
            </label>
          </fieldset>

          <div className="stock-report-fields">
            <SearchableSelect
              id="stock-report-company"
              label="Company"
              options={companyOptions}
              value={companyID}
              loading={isLoadingOptions}
              error={optionErrors.companies}
              onChange={(value) => {
                setCompanyID(value);
                setModelID('');
              }}
              onRetry={retryOptions}
            />
            <SearchableSelect
              id="stock-report-model"
              label="Model"
              options={modelOptions}
              value={modelID}
              loading={isLoadingOptions}
              error={optionErrors.models}
              onChange={setModelID}
              onRetry={retryOptions}
            />
            <SearchableSelect
              id="stock-report-ramrom"
              label="RamRom"
              options={ramRomOptions}
              value={ramRomID}
              loading={isLoadingOptions}
              error={optionErrors.ramRoms}
              onChange={setRamRomID}
              onRetry={retryOptions}
            />
          </div>

          <div>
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
            aria-labelledby="stock-report-preview-title"
          >
            <header className="document-report-preview-header">
              <h2 id="stock-report-preview-title">
                Stock Report {isSummary ? 'Summary' : 'Detail'}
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
                  {shopData?.address || ''}
                  {shopData?.conactNumber ? ` | ${shopData.conactNumber}` : ''}
                  {shopData?.conactPerson ? ` | ${shopData.conactPerson}` : ''}
                </p>
                <hr />
                <h3>Stock Report {isSummary ? 'Summary' : 'Detail'}</h3>
              </div>

              {shopError && <p className="document-report-error" role="alert">{shopError}</p>}

              <div className="document-report-preview-table-wrap">
                <table className="document-report-preview-table">
                  <thead>
                    <tr>
                      <th scope="col">#</th>
                      {isSummary ? (
                        <>
                          <th scope="col">Model</th>
                          <th scope="col">Quantity</th>
                          <th scope="col">Purchase Price</th>
                        </>
                      ) : (
                        <>
                          <th scope="col">Company</th>
                          <th scope="col">Model</th>
                          <th scope="col">RamRom</th>
                          <th scope="col">IMEI</th>
                          <th scope="col">Purchase Price</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {reportRows.map((row, index) => (
                      <tr key={`${row.imei || row.modelName}-${index}`}>
                        <td data-label="#">{index + 1}</td>
                        {isSummary ? (
                          <>
                            <td data-label="Model">{row.modelName}</td>
                            <td data-label="Quantity" className="stock-report-number">{row.qty}</td>
                            <td data-label="Purchase Price" className="stock-report-number">
                              {row.purchasePrice.toFixed(2)}
                            </td>
                          </>
                        ) : (
                          <>
                            <td data-label="Company">{row.companyName}</td>
                            <td data-label="Model">{row.modelName}</td>
                            <td data-label="RamRom">{row.ramRom}</td>
                            <td data-label="IMEI">{row.imei}</td>
                            <td data-label="Purchase Price" className="stock-report-number">
                              {row.purchasePrice.toFixed(2)}
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
                    {reportRows.length === 0 && (
                      <tr>
                        <td colSpan={isSummary ? 4 : 6} className="document-report-preview-empty">
                          No stock items to display.
                        </td>
                      </tr>
                    )}
                  </tbody>
                  {isSummary && (
                    <tfoot>
                      <tr>
                        <td colSpan="2">Grand Total:</td>
                        <td className="stock-report-number">{grandQty}</td>
                        <td className="stock-report-number">{grandTotal.toFixed(2)}</td>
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

export default RptStockPage;
