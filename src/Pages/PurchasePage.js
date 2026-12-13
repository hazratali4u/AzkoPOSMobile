import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useUser } from '../UserContext';
import '../css/PurchasePage.css';

function formatCurrencyAmount(value) {
  const formattedValue = value.toFixed(2);
  return formattedValue.endsWith('.00') ? formattedValue.slice(0, -3) : formattedValue;
}

function formatPurchaseDate(value) {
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

function PurchasePage() {
  const user = useUser();
  const connString = user && user.connString;
  const userID = user && user.userID;
  const roleID = user && user.roleID;
  const purchaseDatePickerRef = useRef(null);
  const purchaseDetailRequestRef = useRef(0);
  const modelInputRef = useRef(null);
  const ramRomInputRef = useRef(null);
  const imeiInputRef = useRef(null);
  const purchasePriceInputRef = useRef(null);
  const [isAddingPurchase, setIsAddingPurchase] = useState(false);
  const [purchaseDate, setPurchaseDate] = useState(getCurrentDateValue);
  const [invoiceNo, setInvoiceNo] = useState('');
  const [remarks, setRemarks] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [customerCnic, setCustomerCnic] = useState('');
  const [contactNo, setContactNo] = useState('');
  const [editingPurchaseID, setEditingPurchaseID] = useState(null);
  const [editingPartyID, setEditingPartyID] = useState(null);
  const [isSavingPurchase, setIsSavingPurchase] = useState(false);
  const [purchaseSaveError, setPurchaseSaveError] = useState('');
  const [purchaseSaveMessage, setPurchaseSaveMessage] = useState('');
  const [isLoadingPurchaseDetails, setIsLoadingPurchaseDetails] = useState(false);
  const [purchaseDetailLoadError, setPurchaseDetailLoadError] = useState('');
  const [itemImei, setItemImei] = useState('');
  const [itemPurchasePrice, setItemPurchasePrice] = useState('');
  const [itemSalePrice, setItemSalePrice] = useState('');
  const [purchaseItems, setPurchaseItems] = useState([]);
  const [editingPurchaseItemIndex, setEditingPurchaseItemIndex] = useState(null);
  const [itemEntryError, setItemEntryError] = useState('');
  const [purchaseType, setPurchaseType] = useState(2);
  const [partyType, setPartyType] = useState('walking');
  const [isCreditPurchase, setIsCreditPurchase] = useState(false);
  const [cashAmount, setCashAmount] = useState('0');
  const [onlineAmount, setOnlineAmount] = useState('0');
  const [suppliers, setSuppliers] = useState([]);
  const [isLoadingSuppliers, setIsLoadingSuppliers] = useState(false);
  const [supplierLoadError, setSupplierLoadError] = useState('');
  const [reloadSuppliersKey, setReloadSuppliersKey] = useState(0);
  const [supplierSearch, setSupplierSearch] = useState('');
  const [isSupplierDropdownOpen, setIsSupplierDropdownOpen] = useState(false);
  const [activeSupplierIndex, setActiveSupplierIndex] = useState(0);
  const [supplier, setSupplier] = useState('');
  const [models, setModels] = useState([]);
  const [isLoadingModels, setIsLoadingModels] = useState(false);
  const [modelLoadError, setModelLoadError] = useState('');
  const [reloadModelsKey, setReloadModelsKey] = useState(0);
  const [modelSearch, setModelSearch] = useState('');
  const [isModelDropdownOpen, setIsModelDropdownOpen] = useState(false);
  const [activeModelIndex, setActiveModelIndex] = useState(0);
  const [model, setModel] = useState('');
  const [ramRoms, setRamRoms] = useState([]);
  const [isLoadingRamRoms, setIsLoadingRamRoms] = useState(false);
  const [ramRomLoadError, setRamRomLoadError] = useState('');
  const [reloadRamRomsKey, setReloadRamRomsKey] = useState(0);
  const [ramRom, setRamRom] = useState('');
  const [ramRomSearch, setRamRomSearch] = useState('');
  const [isRamRomDropdownOpen, setIsRamRomDropdownOpen] = useState(false);
  const [activeRamRomIndex, setActiveRamRomIndex] = useState(0);
  const [purchases, setPurchases] = useState([]);
  const [purchaseSearch, setPurchaseSearch] = useState('');
  const [isLoadingPurchases, setIsLoadingPurchases] = useState(Boolean(connString));
  const [purchaseLoadError, setPurchaseLoadError] = useState('');
  const [reloadPurchasesKey, setReloadPurchasesKey] = useState(0);
  const [isDeletingPurchaseID, setIsDeletingPurchaseID] = useState(null);
  const [purchaseDeleteError, setPurchaseDeleteError] = useState('');
  const [purchaseDeleteMessage, setPurchaseDeleteMessage] = useState('');

  useEffect(() => {
    let isActive = true;

    async function loadPurchases() {
      setPurchases([]);
      setPurchaseLoadError('');

      if (
        typeof connString !== 'string'
        || !connString.trim()
        || !Number.isFinite(userID)
        || !Number.isFinite(roleID)
      ) {
        setIsLoadingPurchases(false);
        setPurchaseLoadError('Unable to load purchases. Please sign in again.');
        return;
      }

      setIsLoadingPurchases(true);
      try {
        const typeID = roleID === 1 ? 1 : 2;
        const params = new URLSearchParams({
          UserID: String(userID),
          TypeID: String(typeID),
          PurchaseTypeID: String(purchaseType),
        });
        const response = await fetch(
          `https://api.azkopos.com/Purchase/GetPurchaseData?${params.toString()}`,
          {
            method: 'GET',
            headers: {
              ConnectionString: connString,
            },
          },
        );

        if (!response.ok) {
          throw new Error('Purchase request failed.');
        }

        const data = await response.json();
        if (!Array.isArray(data) || data.some((purchase) => (
          !purchase
          || !Number.isFinite(purchase.purchaseID)
          || ![1, 2].includes(purchase.purchaseTypeID ?? purchase.PurchaseTypeID)
          || typeof purchase.purchaseType !== 'string'
          || typeof purchase.partyName !== 'string'
          || typeof purchase.modelNames !== 'string'
          || typeof purchase.purchaseDate !== 'string'
          || typeof purchase.invoiceNo !== 'string'
          || !Number.isFinite(purchase.remainingAmount)
        ))) {
          throw new Error('Purchase response is invalid.');
        }

        if (isActive) {
          setPurchases(data);
        }
      } catch {
        if (isActive) {
          setPurchaseLoadError('Unable to load purchases. Please try again.');
        }
      } finally {
        if (isActive) {
          setIsLoadingPurchases(false);
        }
      }
    }

    loadPurchases();
    return () => {
      isActive = false;
    };
  }, [connString, userID, roleID, purchaseType, reloadPurchasesKey]);

  useEffect(() => {
    if (!isAddingPurchase) {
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
        const response = await fetch('https://api.azkopos.com/Party/GetPartyData?TypeID=1', {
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
  }, [connString, isAddingPurchase, reloadSuppliersKey]);

  useEffect(() => {
    if (!isAddingPurchase) {
      return undefined;
    }

    let isActive = true;

    async function loadModels() {
      setModels([]);
      setModelLoadError('');

      if (typeof connString !== 'string' || !connString.trim()) {
        setIsLoadingModels(false);
        setModelLoadError('Unable to load models.');
        return;
      }

      setIsLoadingModels(true);
      try {
        const response = await fetch('https://api.azkopos.com/Model/GetModelData?TypeID=2&CompanyID=0', {
          method: 'GET',
          headers: {
            ConnectionString: connString,
          },
        });

        if (!response.ok) {
          throw new Error('Model request failed.');
        }

        const data = await response.json();
        if (!Array.isArray(data) || data.some((item) => (
          !item
          || !Number.isFinite(item.modelID)
          || typeof item.name !== 'string'
          || (item.companyName !== undefined && typeof item.companyName !== 'string')
        ))) {
          throw new Error('Model response is invalid.');
        }

        if (isActive) {
          setModels(data);
        }
      } catch {
        if (isActive) {
          setModelLoadError('Unable to load models. Please try again.');
        }
      } finally {
        if (isActive) {
          setIsLoadingModels(false);
        }
      }
    }

    loadModels();
    return () => {
      isActive = false;
    };
  }, [connString, isAddingPurchase, reloadModelsKey]);

  useEffect(() => {
    if (!isAddingPurchase) {
      return undefined;
    }

    let isActive = true;

    async function loadRamRoms() {
      setRamRoms([]);
      setRamRomLoadError('');

      if (typeof connString !== 'string' || !connString.trim()) {
        setIsLoadingRamRoms(false);
        setRamRomLoadError('Unable to load RamRom entries.');
        return;
      }

      setIsLoadingRamRoms(true);
      try {
        const response = await fetch('https://api.azkopos.com/RamRom/GetRamRomData?TypeID=2', {
          method: 'GET',
          headers: {
            ConnectionString: connString,
          },
        });

        if (!response.ok) {
          throw new Error('RamRom request failed.');
        }

        const data = await response.json();
        if (!Array.isArray(data) || data.some((item) => (
          !item
          || !Number.isFinite(item.ramRomID)
          || typeof item.name !== 'string'
        ))) {
          throw new Error('RamRom response is invalid.');
        }

        if (isActive) {
          setRamRoms(data);
        }
      } catch {
        if (isActive) {
          setRamRomLoadError('Unable to load RamRom entries. Please try again.');
        }
      } finally {
        if (isActive) {
          setIsLoadingRamRoms(false);
        }
      }
    }

    loadRamRoms();
    return () => {
      isActive = false;
    };
  }, [connString, isAddingPurchase, reloadRamRomsKey]);

  const filteredSuppliers = useMemo(() => {
    const query = supplierSearch.trim().toLowerCase();
    return suppliers.filter((supplierOption) => supplierOption.name.toLowerCase().includes(query));
  }, [suppliers, supplierSearch]);

  const filteredModels = useMemo(() => {
    const query = modelSearch.trim().toLowerCase();
    return models.filter((modelOption) => (
      modelOption.name.toLowerCase().includes(query)
      || (modelOption.companyName || '').toLowerCase().includes(query)
    ));
  }, [models, modelSearch]);

  const filteredRamRoms = useMemo(() => {
    const query = ramRomSearch.trim().toLowerCase();
    return ramRoms.filter((ramRomOption) => ramRomOption.name.toLowerCase().includes(query));
  }, [ramRoms, ramRomSearch]);

  const filteredPurchases = useMemo(() => {
    const query = purchaseSearch.trim().toLowerCase();
    return purchases.filter((purchase) => (
      `${purchase.purchaseID} ${purchase.purchaseType} ${purchase.partyName} ${purchase.modelNames} ${purchase.invoiceNo} ${purchase.remarks || ''}`
        .toLowerCase()
        .includes(query)
    ));
  }, [purchases, purchaseSearch]);

  const selectedSupplierName = suppliers.find(
    (supplierOption) => String(supplierOption.partyID) === supplier,
  )?.name || '';
  const selectedModelName = models.find(
    (modelOption) => String(modelOption.modelID) === model,
  )?.name || '';
  const selectedRamRomName = ramRoms.find(
    (ramRomOption) => String(ramRomOption.ramRomID) === ramRom,
  )?.name || '';

  const clearItemEntry = () => {
    setModel('');
    setModelSearch('');
    setIsModelDropdownOpen(false);
    setRamRom('');
    setRamRomSearch('');
    setIsRamRomDropdownOpen(false);
    setItemImei('');
    setItemPurchasePrice('');
    setItemSalePrice('');
    setEditingPurchaseItemIndex(null);
  };

  const resetPurchaseForm = () => {
    setEditingPurchaseID(null);
    setEditingPartyID(null);
    setPurchaseDate(getCurrentDateValue());
    setInvoiceNo('');
    setRemarks('');
    setCustomerName('');
    setFatherName('');
    setCustomerCnic('');
    setContactNo('');
    setPurchaseType(2);
    setPartyType('walking');
    setSupplier('');
    setSupplierSearch('');
    setIsCreditPurchase(false);
    setPurchaseItems([]);
    setIsLoadingPurchaseDetails(false);
    setPurchaseDetailLoadError('');
    setItemEntryError('');
    clearItemEntry();
    setCashAmount('0');
    setOnlineAmount('0');
  };

  const editPurchase = async (purchase) => {
    const requestID = ++purchaseDetailRequestRef.current;
    const purchasePartyID = purchase.partyID ?? purchase.PartyID;
    const isSupplierPurchase = purchase.purchaseType.toLowerCase() === 'supplier'
      || purchase.partyType === 1;
    const cashValue = Number(purchase.cashAmount ?? purchase.CashAmount);
    const onlineValue = Number(purchase.onlineAmount ?? purchase.OnlineAmount);
    const cash = Number.isFinite(cashValue) ? cashValue : 0;
    const online = Number.isFinite(onlineValue) ? onlineValue : 0;

    resetPurchaseForm();
    setEditingPurchaseID(purchase.purchaseID);
    setEditingPartyID(purchasePartyID);
    setPurchaseDate(purchase.purchaseDate.slice(0, 10));
    setInvoiceNo(purchase.invoiceNo);
    setRemarks(purchase.remarks || '');
    setPurchaseType(purchase.purchaseTypeID ?? purchase.PurchaseTypeID);
    setPartyType(isSupplierPurchase ? 'supplier' : 'walking');
    setSupplier(isSupplierPurchase ? String(purchasePartyID) : '');
    setCustomerName(isSupplierPurchase ? '' : purchase.partyName);
    const purchaseFatherName = purchase.fName ?? purchase.FName ?? purchase.fatherName;
    const purchaseCnic = purchase.cnic ?? purchase.CNIC;
    const purchaseContactNo = purchase.contactNo ?? purchase.ContactNo;
    setFatherName(isSupplierPurchase || typeof purchaseFatherName !== 'string' ? '' : purchaseFatherName);
    setCustomerCnic(isSupplierPurchase || typeof purchaseCnic !== 'string' ? '' : purchaseCnic);
    setContactNo(isSupplierPurchase || typeof purchaseContactNo !== 'string' ? '' : purchaseContactNo);
    setIsCreditPurchase(purchase.remainingAmount > 0 && cash === 0 && online === 0);
    setCashAmount(formatCurrencyAmount(cash));
    setOnlineAmount(formatCurrencyAmount(online));
    setPurchaseSaveError('');
    setPurchaseSaveMessage('');
    setIsLoadingPurchaseDetails(true);
    setPurchaseDetailLoadError('');
    setIsAddingPurchase(true);

    try {
      if (typeof connString !== 'string' || !connString.trim()) {
        throw new Error('Unable to load purchase items. Please sign in again.');
      }

      const params = new URLSearchParams({ PurchaseID: String(purchase.purchaseID) });
      const response = await fetch(
        `https://api.azkopos.com/Purchase/GetPurchaseDetail?${params.toString()}`,
        {
          method: 'GET',
          headers: {
            ConnectionString: connString,
          },
        },
      );

      if (!response.ok) {
        throw new Error('Purchase detail request failed.');
      }

      const data = await response.json();
      if (!Array.isArray(data) || data.some((item) => (
        !item
        || !Number.isFinite(item.purchaseDetailID)
        || !Number.isFinite(item.itemID)
        || !Number.isFinite(item.ramRomID)
        || typeof item.modelName !== 'string'
        || !Number.isFinite(item.purchasePrice)
        || !Number.isFinite(item.salePrice)
        || typeof item.imei !== 'string'
      ))) {
        throw new Error('Purchase detail response is invalid.');
      }

      if (requestID === purchaseDetailRequestRef.current) {
        setPurchaseItems(data.map((item) => ({
          purchaseDetailID: item.purchaseDetailID,
          modelID: String(item.itemID),
          modelName: item.modelName,
          ramRomID: String(item.ramRomID),
          ramRomName: '',
          purchasePrice: item.purchasePrice,
          salePrice: item.salePrice,
          imei: item.imei,
        })));
      }
    } catch (error) {
      if (requestID === purchaseDetailRequestRef.current) {
        setPurchaseDetailLoadError(
          error instanceof Error ? error.message : 'Unable to load purchase items. Please try again.',
        );
      }
    } finally {
      if (requestID === purchaseDetailRequestRef.current) {
        setIsLoadingPurchaseDetails(false);
      }
    }
  };

  const updateCashAmount = (items, isCredit = isCreditPurchase) => {
    const total = items.reduce((sum, item) => sum + item.purchasePrice, 0);
    const parsedOnlineAmount = Number(onlineAmount);
    setCashAmount(isCredit
      ? '0'
      : formatCurrencyAmount(total - (Number.isFinite(parsedOnlineAmount) ? parsedOnlineAmount : 0)));
  };

  const updateCashAmountFromItems = (items) => {
    const total = items.reduce((sum, item) => sum + item.purchasePrice, 0);
    setOnlineAmount('0');
    setCashAmount(isCreditPurchase ? '0' : formatCurrencyAmount(total));
  };

  const updateOnlineAmountFromCash = (value) => {
    setCashAmount(value);
    const parsedCashAmount = Number(value);
    if (Number.isFinite(parsedCashAmount)) {
      const total = purchaseItems.reduce((sum, item) => sum + item.purchasePrice, 0);
      setOnlineAmount(formatCurrencyAmount(total - parsedCashAmount));
    }
  };

  const updateCashAmountFromOnline = (value) => {
    setOnlineAmount(value);
    const parsedOnlineAmount = Number(value);
    if (Number.isFinite(parsedOnlineAmount)) {
      const total = purchaseItems.reduce((sum, item) => sum + item.purchasePrice, 0);
      setCashAmount(isCreditPurchase ? '0' : formatCurrencyAmount(total - parsedOnlineAmount));
    }
  };

  const addPurchaseItem = () => {
    setItemEntryError('');

    if (!model) {
      setItemEntryError('Item is required.');
      modelInputRef.current?.focus();
      return;
    }

    if (!ramRom) {
      setItemEntryError('RamRom is required.');
      ramRomInputRef.current?.focus();
      return;
    }

    if (!itemImei.trim()) {
      setItemEntryError('IMEI is required.');
      imeiInputRef.current?.focus();
      return;
    }

    if (!itemPurchasePrice.trim()) {
      setItemEntryError('Purchase Price is required.');
      purchasePriceInputRef.current?.focus();
      return;
    }

    const parsedPurchasePrice = Number(itemPurchasePrice);
    if (!Number.isFinite(parsedPurchasePrice)) {
      setItemEntryError('Enter a valid Purchase Price.');
      purchasePriceInputRef.current?.focus();
      return;
    }

    const parsedSalePrice = itemSalePrice.trim() ? Number(itemSalePrice) : 0;
    if (!Number.isFinite(parsedSalePrice)) {
      setItemEntryError('Enter a valid Sale Price.');
      return;
    }

    const isDuplicate = purchaseItems.some((item, index) => (
      index !== editingPurchaseItemIndex
      && item.modelID === model
      && item.ramRomID === ramRom
      && item.imei === itemImei.trim()
    ));
    if (isDuplicate) {
      setItemEntryError('This Item, RamRom, and IMEI already exist.');
      return;
    }

    const selectedModel = models.find((item) => String(item.modelID) === model);
    const selectedRamRom = ramRoms.find((item) => String(item.ramRomID) === ramRom);
    const nextItem = {
      modelID: model,
      modelName: selectedModel ? selectedModel.name : selectedModelName,
      ramRomID: ramRom,
      ramRomName: selectedRamRom ? selectedRamRom.name : selectedRamRomName,
      purchasePrice: parsedPurchasePrice,
      salePrice: parsedSalePrice,
      imei: itemImei.trim(),
    };
    const nextItems = editingPurchaseItemIndex === null
      ? [...purchaseItems, nextItem]
      : purchaseItems.map((item, index) => (
        index === editingPurchaseItemIndex ? nextItem : item
      ));

    setPurchaseItems(nextItems);
    updateCashAmountFromItems(nextItems);
    clearItemEntry();
  };

  const editPurchaseItem = (index) => {
    const item = purchaseItems[index];
    setModel(item.modelID);
    setRamRom(item.ramRomID);
    setItemImei(item.imei);
    setItemPurchasePrice(String(item.purchasePrice));
    setItemSalePrice(item.salePrice ? String(item.salePrice) : '');
    setEditingPurchaseItemIndex(index);
    setItemEntryError('');
  };

  const deletePurchaseItem = (index) => {
    const nextItems = purchaseItems.filter((_, itemIndex) => itemIndex !== index);
    setPurchaseItems(nextItems);
    updateCashAmountFromItems(nextItems);
    if (editingPurchaseItemIndex === index) {
      clearItemEntry();
    } else if (editingPurchaseItemIndex !== null && editingPurchaseItemIndex > index) {
      setEditingPurchaseItemIndex(editingPurchaseItemIndex - 1);
    }
    setItemEntryError('');
  };

  const savePurchase = async () => {
    setPurchaseSaveError('');
    setPurchaseSaveMessage('');

    const partyID = partyType === 'supplier'
      ? Number(supplier)
      : editingPurchaseID === null
        ? 0
        : Number(editingPartyID);
    const totalAmount = purchaseItems.reduce((sum, item) => sum + item.purchasePrice, 0);
    const parsedCashAmount = Number(cashAmount);
    const parsedOnlineAmount = Number(onlineAmount);

    if (typeof connString !== 'string' || !connString.trim() || !Number.isFinite(userID)) {
      setPurchaseSaveError('Unable to save purchase. Please sign in again.');
      return;
    }

    if (partyType === 'supplier' && (!Number.isFinite(partyID) || partyID <= 0)) {
      setPurchaseSaveError('Select a supplier before saving.');
      return;
    }

    if (partyType === 'walking' && editingPurchaseID !== null && (!Number.isFinite(partyID) || partyID <= 0)) {
      setPurchaseSaveError('Unable to save this purchase because its party ID is invalid.');
      return;
    }

    if (partyType === 'walking' && !customerName.trim()) {
      setPurchaseSaveError('Customer name is required for a walking party.');
      return;
    }

    if (partyType === 'walking' && !customerCnic.trim()) {
      setPurchaseSaveError('CNIC is required for a walking party.');
      return;
    }

    if (!purchaseDate) {
      setPurchaseSaveError('Purchase date is required.');
      return;
    }

    if (purchaseItems.length === 0) {
      setPurchaseSaveError('Add at least one item before saving.');
      return;
    }

    if (
      !Number.isFinite(parsedCashAmount)
      || !Number.isFinite(parsedOnlineAmount)
      || parsedCashAmount < 0
      || parsedOnlineAmount < 0
    ) {
      setPurchaseSaveError('Enter valid cash and online transfer amounts.');
      return;
    }

    const enteredPaidAmount = parsedCashAmount + parsedOnlineAmount;
    const isUnpaidCreditPurchase = isCreditPurchase && enteredPaidAmount === 0;
    if (
      !isUnpaidCreditPurchase
      && Math.round(enteredPaidAmount * 100) !== Math.round(totalAmount * 100)
    ) {
      setPurchaseSaveError(
        'Cash and online transfer amounts must equal the total purchase price, or be zero for a credit purchase.',
      );
      return;
    }

    const paidAmount = isUnpaidCreditPurchase ? 0 : enteredPaidAmount;
    const purchase = {
      PurchaseID: editingPurchaseID ?? 0,
      PurchaseType: purchaseType,
      PurchaseDate: purchaseDate,
      PartyType: partyType === 'supplier' ? 1 : 2,
      PartyID: partyID,
      CustomerName: partyType === 'walking' ? customerName.trim() : '',
      FatherName: partyType === 'walking' ? fatherName.trim() : '',
      CNIC: partyType === 'walking' ? customerCnic.trim() : '',
      ContactNo: partyType === 'walking' ? contactNo.trim() : '',
      InvoiceNo: invoiceNo.trim(),
      Remarks: remarks.trim(),
      TotalAmount: totalAmount,
      PaidAmount: paidAmount,
      RemainingAmount: totalAmount - paidAmount,
      CashAmount: parsedCashAmount,
      OnlineAmount: parsedOnlineAmount,
      Items: purchaseItems.map((item) => ({
        ItemID: Number(item.modelID),
        RamRomID: Number(item.ramRomID),
        IMEI: item.imei,
        PurchasePrice: item.purchasePrice,
        SalePrice: item.salePrice,
        IsSold: 0,
      })),
    };

    setIsSavingPurchase(true);
    try {
      const response = await fetch('https://api.azkopos.com/Purchase/InsertUpdatePurchase', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ConnectionString: connString,
        },
        body: JSON.stringify({
          UserID: userID,
          TypeID: editingPurchaseID === null ? 1 : 2,
          JsonString: JSON.stringify(purchase),
        }),
      });

      if (!response.ok) {
        throw new Error('Purchase save request failed. Please try again.');
      }

      const result = await response.json();
      if (!result || typeof result.status !== 'boolean') {
        throw new Error('Purchase response is invalid. Please try again.');
      }

      if (!result.status) {
        setPurchaseSaveError(
          typeof result.message === 'string' && result.message
            ? result.message
            : 'Unable to save purchase.',
        );
        return;
      }

      if (!Number.isFinite(result.purchaseID)) {
        throw new Error('Purchase response is invalid. Please try again.');
      }

      setPurchaseSaveMessage(
        result.message || `Purchase ${result.purchaseID} saved successfully.`,
      );
      setReloadPurchasesKey((key) => key + 1);
      setIsAddingPurchase(false);
    } catch (error) {
      setPurchaseSaveError(
        error instanceof Error ? error.message : 'Unable to save purchase. Please try again.',
      );
    } finally {
      setIsSavingPurchase(false);
    }
  };

  const deletePurchase = async (purchase) => {
    if (isDeletingPurchaseID !== null) {
      return;
    }

    if (!window.confirm('Are you sure you want to Delete?')) {
      return;
    }

    setPurchaseDeleteError('');
    setPurchaseDeleteMessage('');

    if (
      typeof connString !== 'string'
      || !connString.trim()
      || !Number.isFinite(userID)
    ) {
      setPurchaseDeleteError('Unable to delete purchase. Please sign in again.');
      return;
    }

    setIsDeletingPurchaseID(purchase.purchaseID);
    try {
      const params = new URLSearchParams({
        PurchaseID: String(purchase.purchaseID),
        UserID: String(userID),
      });
      const response = await fetch(
        `https://api.azkopos.com/Purchase/DeletePurchase?${params.toString()}`,
        {
          method: 'POST',
          headers: {
            ConnectionString: connString,
          },
        },
      );

      if (!response.ok) {
        throw new Error('Purchase delete request failed.');
      }

      const result = await response.json();
      if (!result || typeof result.status !== 'boolean') {
        throw new Error('Purchase delete response is invalid.');
      }

      if (!result.status) {
        throw new Error(
          typeof result.message === 'string' && result.message
            ? result.message
            : 'Unable to delete purchase.',
        );
      }

      setPurchases((currentPurchases) => currentPurchases.filter(
        (currentPurchase) => currentPurchase.purchaseID !== purchase.purchaseID,
      ));
      setPurchaseDeleteMessage(result.message || 'Purchase deleted successfully.');
    } catch (error) {
      setPurchaseDeleteError(
        error instanceof Error ? error.message : 'Unable to delete purchase. Please try again.',
      );
    } finally {
      setIsDeletingPurchaseID(null);
    }
  };

  return (
    <div className={`section-page purchase-page${isAddingPurchase ? ' is-adding-purchase' : ''}`} data-testid="purchase-page">
      <h1>Transactions / Purchase</h1>
      {purchaseSaveMessage && <p role="status">{purchaseSaveMessage}</p>}

      {!isAddingPurchase ? (
        <section className="purchase-card" aria-labelledby="purchase-list-title">        
        <div className="purchase-list-toolbar">
          <label className="purchase-search-wrap">
            <span className="purchase-search-icon" aria-hidden="true">⌕</span>
            <input
              type="search"
              placeholder="Search Purchase"
              aria-label="Search purchases"
              value={purchaseSearch}
              onChange={(event) => setPurchaseSearch(event.target.value)}
            />
          </label>
          <button
            className="purchase-primary-button"
            type="button"
            onClick={() => {
              purchaseDetailRequestRef.current += 1;
              resetPurchaseForm();
              setPurchaseSaveError('');
              setPurchaseSaveMessage('');
              setIsAddingPurchase(true);
            }}
          >
            <span aria-hidden="true">＋</span> Add Purchase
          </button>
        </div>
        {purchaseDeleteError && (
          <p className="purchase-item-error" role="alert">{purchaseDeleteError}</p>
        )}
        {purchaseDeleteMessage && (
          <p role="status">{purchaseDeleteMessage}</p>
        )}
        {purchaseLoadError && (
          <p className="purchase-item-error" role="alert">
            {purchaseLoadError}{' '}
            <button type="button" onClick={() => setReloadPurchasesKey((key) => key + 1)}>
              Retry
            </button>
          </p>
        )}
        <div className="purchase-table-wrap">
          <table className="purchase-table">
            <thead>
              <tr>
                <th scope="col">Purchase ID</th>
                <th scope="col">Purchase Type</th>
                <th scope="col">Supplier</th>
                <th scope="col">Item</th>
                <th scope="col">Purchase Date</th>
                <th scope="col">Invoice No</th>
                <th scope="col">Remaining Amount</th>
                <th scope="col">Edit</th>
                <th scope="col">Delete</th>
              </tr>
            </thead>
            <tbody>
              {isLoadingPurchases ? (
                <tr>
                  <td colSpan="9" className="purchase-empty-state" role="status">Loading purchases...</td>
                </tr>
              ) : filteredPurchases.length > 0 ? filteredPurchases.map((purchase) => (
                <tr key={purchase.purchaseID}>
                  <td data-label="Purchase ID">{purchase.purchaseID}</td>
                  <td data-label="Purchase Type">{purchase.purchaseType}</td>
                  <td data-label="Supplier">{purchase.partyName}</td>
                  <td data-label="Item">{purchase.modelNames || '—'}</td>
                  <td data-label="Purchase Date">{formatPurchaseDate(purchase.purchaseDate.slice(0, 10))}</td>
                  <td data-label="Invoice No">{purchase.invoiceNo || '—'}</td>
                  <td data-label="Remaining Amount">PKR {purchase.remainingAmount.toFixed(2)}</td>
                  <td data-label="Edit">
                    <button
                      className="purchase-detail-icon-button purchase-detail-edit-button"
                      type="button"
                      aria-label={`Edit purchase ${purchase.purchaseID}`}
                      onClick={() => editPurchase(purchase)}
                    >
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                      </svg>
                    </button>
                  </td>
                  <td data-label="Delete">
                    <button
                      className="purchase-detail-icon-button purchase-detail-delete-button"
                      type="button"
                      aria-label={
                        isDeletingPurchaseID === purchase.purchaseID
                          ? `Deleting purchase ${purchase.purchaseID}`
                          : `Delete purchase ${purchase.purchaseID}`
                      }
                      disabled={isDeletingPurchaseID !== null}
                      onClick={() => deletePurchase(purchase)}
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
                  <td colSpan="9" className="purchase-empty-state">
                    <span className="purchase-empty-icon" aria-hidden="true">▤</span>
                    <strong>{purchaseSearch.trim() ? 'No matching purchases' : 'No purchases yet'}</strong>
                    <span>
                      {purchaseSearch.trim()
                        ? 'Try another search.'
                        : 'Your recorded purchases will appear here.'}
                    </span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        </section>
      ) : (

        <section className="purchase-card purchase-entry-card" aria-labelledby="purchase-entry-title">
        <div className="purchase-form-section">
          <div className="purchase-form-grid purchase-info-grid">
            <fieldset className="purchase-field purchase-choice-field">
              <legend>Purchase Type</legend>
              <label>
                <input
                  type="radio"
                  name="purchase-type"
                  value="1"
                  checked={purchaseType === 1}
                  onChange={() => setPurchaseType(1)}
                />
                New
              </label>
              <label>
                <input
                  type="radio"
                  name="purchase-type"
                  value="2"
                  checked={purchaseType === 2}
                  onChange={() => setPurchaseType(2)}
                />
                Used
              </label>
            </fieldset>
            <fieldset className="purchase-field purchase-choice-field">
              <legend>Party Type</legend>
              <label>
                <input
                  type="radio"
                  name="party-type"
                  value="supplier"
                  checked={partyType === 'supplier'}
                  disabled={editingPurchaseID !== null}
                  onChange={() => setPartyType('supplier')}
                />
                Supplier
              </label>
              <label>
                <input
                  type="radio"
                  name="party-type"
                  value="walking"
                  checked={partyType === 'walking'}
                  disabled={editingPurchaseID !== null}
                  onChange={() => setPartyType('walking')}
                />
                Walking
              </label>
            </fieldset>
            {partyType === 'supplier' && (
              <>
                <div className="purchase-field">
                  <label htmlFor="purchase-supplier">Supplier <span aria-hidden="true">*</span></label>
                  <div className="purchase-supplier-combobox">
                <input
                  id="purchase-supplier"
                  type="text"
                  role="combobox"
                  required
                  autoComplete="off"
                  placeholder={isLoadingSuppliers ? 'Loading suppliers...' : 'Select Supplier'}
                  value={isSupplierDropdownOpen ? supplierSearch : selectedSupplierName}
                  aria-autocomplete="list"
                  aria-controls="purchase-supplier-options"
                  aria-expanded={isSupplierDropdownOpen}
                  aria-activedescendant={
                    isSupplierDropdownOpen && filteredSuppliers[activeSupplierIndex]
                      ? `purchase-supplier-option-${filteredSuppliers[activeSupplierIndex].partyID}`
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
                    id="purchase-supplier-options"
                    className="purchase-supplier-options"
                    role="listbox"
                    aria-label="Suppliers"
                    onMouseDown={(event) => event.preventDefault()}
                  >
                    {filteredSuppliers.length > 0 ? filteredSuppliers.map((supplierOption, index) => (
                      <div
                        id={`purchase-supplier-option-${supplierOption.partyID}`}
                        key={supplierOption.partyID}
                        className={`purchase-supplier-option${index === activeSupplierIndex ? ' is-active' : ''}`}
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
                      <div className="purchase-supplier-no-options" role="status">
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
                <label className="purchase-credit-option">
                  <input
                    type="checkbox"
                    checked={isCreditPurchase}
                    onChange={(event) => {
                      const isCredit = event.target.checked;
                      setIsCreditPurchase(isCredit);
                      updateCashAmount(purchaseItems, isCredit);
                    }}
                  />
                  <span>Credit purchase</span>
                </label>
              </>
            )}
          </div>

          {partyType === 'walking' && (
            <div className="purchase-walking-fields">
              <div className="purchase-field">
                <label htmlFor="purchase-customer">Customer Name <span aria-hidden="true">*</span></label>
                <input
                  id="purchase-customer"
                  type="text"
                  placeholder="Customer Name"
                  value={customerName}
                  onChange={(event) => setCustomerName(event.target.value)}
                  required
                />
              </div>
              <div className="purchase-field">
                <label htmlFor="purchase-father">Father Name</label>
                <input
                  id="purchase-father"
                  type="text"
                  placeholder="Father Name"
                  value={fatherName}
                  onChange={(event) => setFatherName(event.target.value)}
                />
              </div>
              <div className="purchase-field">
                <label htmlFor="purchase-cnic">CNIC <span aria-hidden="true">*</span></label>
                <input
                  id="purchase-cnic"
                  type="text"
                  placeholder="CNIC"
                  value={customerCnic}
                  onChange={(event) => setCustomerCnic(event.target.value)}
                  required
                />
              </div>
              <div className="purchase-field">
                <label htmlFor="purchase-contact">Contact No</label>
                <input
                  id="purchase-contact"
                  type="tel"
                  placeholder="Contact No"
                  value={contactNo}
                  onChange={(event) => setContactNo(event.target.value)}
                />
              </div>
            </div>
          )}

          <div className="purchase-form-grid purchase-meta-grid">
            <div className="purchase-field">
              <label htmlFor="purchase-date">Purchase Date</label>
              <div className="purchase-date-picker">
                <input
                  id="purchase-date"
                  type="text"
                  value={formatPurchaseDate(purchaseDate)}
                  placeholder="DD-MMM-YYYY"
                  readOnly
                />
                <button
                  className="purchase-date-picker-button"
                  type="button"
                  aria-label="Open purchase date calendar"
                  onClick={() => {
                    const datePicker = purchaseDatePickerRef.current;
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
                  ref={purchaseDatePickerRef}
                  className="purchase-date-native-input"
                  type="date"
                  value={purchaseDate}
                  onChange={(event) => setPurchaseDate(event.target.value)}
                  tabIndex="-1"
                  aria-hidden="true"
                />
              </div>
            </div>
            <div className="purchase-field">
              <label htmlFor="purchase-invoice">Invoice No</label>
              <input
                id="purchase-invoice"
                type="text"
                placeholder="Invoice No"
                value={invoiceNo}
                onChange={(event) => setInvoiceNo(event.target.value)}
              />
            </div>
            <div className="purchase-field">
              <label htmlFor="purchase-remarks">Remarks</label>
              <input
                id="purchase-remarks"
                type="text"
                placeholder="Remarks"
                value={remarks}
                onChange={(event) => setRemarks(event.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="purchase-form-section purchase-items-section">
          <div className="purchase-item-entry-grid">
            <div className="purchase-field purchase-item-search">
              <label htmlFor="purchase-item">Item</label>
              <div className="purchase-model-combobox">
                <span className="purchase-search-icon" aria-hidden="true">⌕</span>
                <input
                  ref={modelInputRef}
                  id="purchase-item"
                  type="text"
                  role="combobox"
                  autoComplete="off"
                  placeholder={isLoadingModels ? 'Loading models...' : 'Search Model, Company'}
                  value={isModelDropdownOpen ? modelSearch : selectedModelName}
                  aria-autocomplete="list"
                  aria-controls="purchase-model-options"
                  aria-expanded={isModelDropdownOpen}
                  aria-activedescendant={
                    isModelDropdownOpen && filteredModels[activeModelIndex]
                      ? `purchase-model-option-${filteredModels[activeModelIndex].modelID}`
                      : undefined
                  }
                  onFocus={() => {
                    setModelSearch('');
                    setActiveModelIndex(0);
                    setIsModelDropdownOpen(true);
                  }}
                  onBlur={() => setIsModelDropdownOpen(false)}
                  onChange={(event) => {
                    setModel('');
                    setModelSearch(event.target.value);
                    setActiveModelIndex(0);
                    setIsModelDropdownOpen(true);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowDown') {
                      event.preventDefault();
                      setIsModelDropdownOpen(true);
                      setActiveModelIndex((index) => (
                        filteredModels.length ? Math.min(index + 1, filteredModels.length - 1) : 0
                      ));
                    } else if (event.key === 'ArrowUp') {
                      event.preventDefault();
                      setIsModelDropdownOpen(true);
                      setActiveModelIndex((index) => Math.max(index - 1, 0));
                    } else if (event.key === 'Enter' && isModelDropdownOpen && filteredModels[activeModelIndex]) {
                      event.preventDefault();
                      const selectedModel = filteredModels[activeModelIndex];
                      setModel(String(selectedModel.modelID));
                      setModelSearch('');
                      setIsModelDropdownOpen(false);
                    } else if (event.key === 'Escape') {
                      setIsModelDropdownOpen(false);
                      setModelSearch('');
                    }
                  }}
                  disabled={isLoadingModels}
                />
                {isModelDropdownOpen && (
                  <div
                    id="purchase-model-options"
                    className="purchase-model-options"
                    role="listbox"
                    aria-label="Models"
                    onMouseDown={(event) => event.preventDefault()}
                  >
                    {filteredModels.length > 0 ? filteredModels.map((modelOption, index) => (
                      <div
                        id={`purchase-model-option-${modelOption.modelID}`}
                        key={modelOption.modelID}
                        className={`purchase-model-option${index === activeModelIndex ? ' is-active' : ''}`}
                        role="option"
                        aria-selected={String(modelOption.modelID) === model}
                        onMouseEnter={() => setActiveModelIndex(index)}
                        onClick={() => {
                          setModel(String(modelOption.modelID));
                          setModelSearch('');
                          setIsModelDropdownOpen(false);
                        }}
                      >
                        {modelOption.name}{modelOption.companyName ? ` — ${modelOption.companyName}` : ''}
                      </div>
                    )) : (
                      <div className="purchase-model-no-options" role="status">
                        {isLoadingModels ? 'Loading models...' : 'No models found.'}
                      </div>
                    )}
                  </div>
                )}
              </div>
              {modelLoadError && (
                <span role="alert">
                  {modelLoadError}{' '}
                  <button type="button" onClick={() => setReloadModelsKey((key) => key + 1)}>
                    Retry
                  </button>
                </span>
              )}
            </div>
            <div className="purchase-field">
              <label htmlFor="purchase-ramrom">RamRom</label>
              <div className="purchase-ramrom-combobox">
                <input
                  ref={ramRomInputRef}
                  id="purchase-ramrom"
                  type="text"
                  role="combobox"
                  autoComplete="off"
                  placeholder={isLoadingRamRoms ? 'Loading RamRom...' : 'Search RamRom'}
                  value={isRamRomDropdownOpen ? ramRomSearch : selectedRamRomName}
                  aria-autocomplete="list"
                  aria-controls="purchase-ramrom-options"
                  aria-expanded={isRamRomDropdownOpen}
                  aria-activedescendant={
                    isRamRomDropdownOpen && filteredRamRoms[activeRamRomIndex]
                      ? `purchase-ramrom-option-${filteredRamRoms[activeRamRomIndex].ramRomID}`
                      : undefined
                  }
                  onFocus={() => {
                    setRamRomSearch('');
                    setActiveRamRomIndex(0);
                    setIsRamRomDropdownOpen(true);
                  }}
                  onBlur={() => setIsRamRomDropdownOpen(false)}
                  onChange={(event) => {
                    setRamRom('');
                    setRamRomSearch(event.target.value);
                    setActiveRamRomIndex(0);
                    setIsRamRomDropdownOpen(true);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowDown') {
                      event.preventDefault();
                      setIsRamRomDropdownOpen(true);
                      setActiveRamRomIndex((index) => (
                        filteredRamRoms.length ? Math.min(index + 1, filteredRamRoms.length - 1) : 0
                      ));
                    } else if (event.key === 'ArrowUp') {
                      event.preventDefault();
                      setIsRamRomDropdownOpen(true);
                      setActiveRamRomIndex((index) => Math.max(index - 1, 0));
                    } else if (
                      event.key === 'Enter'
                      && isRamRomDropdownOpen
                      && filteredRamRoms[activeRamRomIndex]
                    ) {
                      event.preventDefault();
                      const selectedRamRom = filteredRamRoms[activeRamRomIndex];
                      setRamRom(String(selectedRamRom.ramRomID));
                      setRamRomSearch('');
                      setIsRamRomDropdownOpen(false);
                    } else if (event.key === 'Escape') {
                      setIsRamRomDropdownOpen(false);
                      setRamRomSearch('');
                    }
                  }}
                  disabled={isLoadingRamRoms}
                />
                {isRamRomDropdownOpen && (
                  <div
                    id="purchase-ramrom-options"
                    className="purchase-ramrom-options"
                    role="listbox"
                    aria-label="RamRom options"
                    onMouseDown={(event) => event.preventDefault()}
                  >
                    {filteredRamRoms.length > 0 ? filteredRamRoms.map((ramRomOption, index) => (
                      <div
                        id={`purchase-ramrom-option-${ramRomOption.ramRomID}`}
                        key={ramRomOption.ramRomID}
                        className={`purchase-ramrom-option${index === activeRamRomIndex ? ' is-active' : ''}`}
                        role="option"
                        aria-selected={String(ramRomOption.ramRomID) === ramRom}
                        onMouseEnter={() => setActiveRamRomIndex(index)}
                        onClick={() => {
                          setRamRom(String(ramRomOption.ramRomID));
                          setRamRomSearch('');
                          setIsRamRomDropdownOpen(false);
                        }}
                      >
                        {ramRomOption.name}
                      </div>
                    )) : (
                      <div className="purchase-ramrom-no-options" role="status">
                        {isLoadingRamRoms ? 'Loading RamRom...' : 'No RamRom options found.'}
                      </div>
                    )}
                  </div>
                )}
              </div>
              {ramRomLoadError && (
                <span role="alert">
                  {ramRomLoadError}{' '}
                  <button type="button" onClick={() => setReloadRamRomsKey((key) => key + 1)}>
                    Retry
                  </button>
                </span>
              )}
            </div>
            <div className="purchase-field">
              <label htmlFor="purchase-imei">IMEI <span aria-hidden="true">*</span></label>
              <input
                ref={imeiInputRef}
                id="purchase-imei"
                type="text"
                placeholder="IMEI"
                value={itemImei}
                onChange={(event) => setItemImei(event.target.value)}
              />
            </div>
            <div className="purchase-field">
              <label htmlFor="purchase-price">Purchase Price <span aria-hidden="true">*</span></label>
              <input
                ref={purchasePriceInputRef}
                id="purchase-price"
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={itemPurchasePrice}
                onChange={(event) => setItemPurchasePrice(event.target.value)}
              />
            </div>
            <div className="purchase-field">
              <label htmlFor="purchase-sale-price">Sale Price</label>
              <input
                id="purchase-sale-price"
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={itemSalePrice}
                onChange={(event) => setItemSalePrice(event.target.value)}
              />
            </div>
            <button className="purchase-add-item-button" type="button" onClick={addPurchaseItem}>
              <span aria-hidden="true">{editingPurchaseItemIndex === null ? '＋' : '✓'}</span>
              {editingPurchaseItemIndex === null ? 'Add Item' : 'Update Item'}
            </button>
          </div>
          {itemEntryError && <p className="purchase-item-error" role="alert">{itemEntryError}</p>}

          <div className="purchase-table-wrap purchase-detail-wrap">
            {purchaseDetailLoadError && (
              <p className="purchase-item-error" role="alert">{purchaseDetailLoadError}</p>
            )}
            <table className="purchase-table purchase-detail-table">
              <thead>
                <tr>
                  <th scope="col">Item</th>
                  <th scope="col">Purchase Price</th>
                  <th scope="col">Sale Price</th>
                  <th scope="col">IMEI</th>
                  <th scope="col">Edit</th>
                  <th scope="col">Delete</th>
                </tr>
              </thead>
              <tbody>
                {isLoadingPurchaseDetails ? (
                  <tr>
                    <td colSpan="6" className="purchase-detail-empty" role="status">
                      Loading purchase items...
                    </td>
                  </tr>
                ) : purchaseItems.length > 0 ? purchaseItems.map((item, index) => (
                  <tr key={`${item.modelID}-${item.ramRomID}-${item.imei}-${index}`}>
                    <td data-label="Item">
                      {item.modelName}{item.ramRomName ? ` (${item.ramRomName})` : ''}
                    </td>
                    <td data-label="Purchase Price">{item.purchasePrice.toFixed(2)}</td>
                    <td data-label="Sale Price">{item.salePrice.toFixed(2)}</td>
                    <td data-label="IMEI">{item.imei}</td>
                    <td data-label="Edit">
                      <button
                        className="purchase-detail-icon-button purchase-detail-edit-button"
                        type="button"
                        aria-label={`Edit ${item.modelName}`}
                        onClick={() => editPurchaseItem(index)}
                      >
                        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                        </svg>
                      </button>
                    </td>
                    <td data-label="Delete">
                      <button
                        className="purchase-detail-icon-button purchase-detail-delete-button"
                        type="button"
                        aria-label={`Delete ${item.modelName}`}
                        onClick={() => deletePurchaseItem(index)}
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
                    <td colSpan="6" className="purchase-detail-empty">Items added to this purchase will appear here.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="purchase-total-fields">
          <div className="purchase-total-row">
            <label htmlFor="purchase-cash">Cash Amount</label>
            <div className="purchase-amount-input"><span>PKR</span><input id="purchase-cash" type="number" inputMode="decimal" min="0" step="any" value={cashAmount} onChange={(event) => updateOnlineAmountFromCash(event.target.value)} disabled={isCreditPurchase} /></div>
          </div>
          <div className="purchase-total-row">
            <label htmlFor="purchase-online">Online Transfer Amount</label>
            <div className="purchase-amount-input"><span>PKR</span><input id="purchase-online" type="number" inputMode="decimal" min="0" step="any" value={onlineAmount} onChange={(event) => updateCashAmountFromOnline(event.target.value)} disabled={isCreditPurchase} /></div>
          </div>
        </div>

        <div className="purchase-form-actions">
          {purchaseSaveError && <p className="purchase-item-error" role="alert">{purchaseSaveError}</p>}
          <button
            className="purchase-save-button"
            type="button"
            onClick={savePurchase}
            disabled={isSavingPurchase}
          >
            {isSavingPurchase ? 'Saving...' : editingPurchaseID !== null ? 'Update Purchase' : 'Save Purchase'}
          </button>
          <button
            className="purchase-cancel-button"
            type="button"
            onClick={() => {
              purchaseDetailRequestRef.current += 1;
              setPurchaseSaveError('');
              resetPurchaseForm();
              setIsAddingPurchase(false);
            }}
            disabled={isSavingPurchase}
          >
            Cancel
          </button>
        </div>
        </section>
      )}
    </div>
  );
}

export default PurchasePage;
