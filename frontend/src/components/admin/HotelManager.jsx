import React, { useState, useEffect } from "react";
import { Plus, Edit, Trash2, Tag, ExternalLink } from "lucide-react";
import { ApiService } from "../../api";
import { useTourStore } from "../../store/tourStore";
import Modal from "../ui/Modal";
import CustomDateInput from "../ui/CustomDateInput";

export default function HotelManager() {
  const { locations, setHotels: setStoreHotels } = useTourStore();
  const [hotels, setHotels] = useState({});
  const [filterStar, setFilterStar] = useState("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("default");

  const [hotelData, setHotelData] = useState({
    id: "",
    name: "",
    city: "HN",
    url: "",
    starRating: 4,
    currency: "USD",
    roomTypes: [],
    promotions: [],
  });

  useEffect(() => {
    ApiService.getHotels().then((data) => {
      setHotels(data);
      if (setStoreHotels) setStoreHotels(data);
    });
  }, []);

  const openModal = (data = null) => {
    if (data) {
      setHotelData({
        ...data,
        starRating: data.starRating ? Number(data.starRating) : 4,
        url: data.url || "",
        roomTypes: data.roomTypes || [],
        promotions: data.promotions || [],
      });
    } else {
      const defaultStar = filterStar !== "all" ? Number(filterStar) : 4;
      setHotelData({
        id: "",
        name: "",
        city: locations[0]?.code || "HN",
        url: "",
        starRating: defaultStar,
        currency: "USD",
        roomTypes: [],
        promotions: [],
      });
    }
    setActiveTab("default");
    setIsModalOpen(true);
  };

  const handleAddRoomType = () => {
    setHotelData({
      ...hotelData,
      roomTypes: [
        ...hotelData.roomTypes,
        {
          id: `rt_temp_${Date.now()}`,
          name: "",
          capacity: 2,
          basePrice: 50,
          rates: { fit: { low: 0, high: 0 }, git: { low: 0, high: 0 } },
          extraBedAllowed: true,
          extraBedRate: 0,
          shareBed: 0,
          flexiblePrice: false,
          flags: [],
          notes: "",
        },
      ],
    });
  };

  const handleRemoveRoomType = (index) => {
    const newRTs = [...hotelData.roomTypes];
    newRTs.splice(index, 1);
    setHotelData({ ...hotelData, roomTypes: newRTs });
  };

  const handleAddPromotion = () => {
    const newPromos = [...(hotelData.promotions || [])];
    newPromos.push({
      id: `promo_${Date.now()}`,
      name: `Promotion ${newPromos.length + 1}`,
      startDate: "",
      endDate: "",
      rates: {},
    });
    setHotelData({ ...hotelData, promotions: newPromos });
    setActiveTab(newPromos.length - 1);
  };

  const handleRemovePromotion = (index) => {
    if (!window.confirm("Xóa chương trình khuyến mãi này?")) return;
    const newPromos = [...hotelData.promotions];
    newPromos.splice(index, 1);
    setHotelData({ ...hotelData, promotions: newPromos });
    setActiveTab("default");
  };

  const handleSaveHotel = async () => {
    const hotelToSave = JSON.parse(JSON.stringify(hotelData));
    hotelToSave.starRating = parseInt(hotelToSave.starRating, 10) || 4;

    if (!hotelToSave.id) {
      const slug = hotelToSave.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      hotelToSave.id = `${hotelToSave.city.toLowerCase()}-${slug}`;
    }

    const rtIdMap = {};
    hotelToSave.roomTypes = hotelToSave.roomTypes.map((rt, idx) => {
      if (!rt.id || rt.id.startsWith("rt_temp_")) {
        const rtSlug = rt.name
          ? rt.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")
          : `room-${idx}`;
        const newId = `${hotelToSave.id}__${rtSlug}`;
        rtIdMap[rt.id] = newId;
        rt.id = newId;
      } else {
        rtIdMap[rt.id] = rt.id;
      }
      return rt;
    });

    if (hotelToSave.promotions) {
      hotelToSave.promotions = hotelToSave.promotions.map((promo) => {
        const updatedRates = {};
        Object.entries(promo.rates || {}).forEach(([oldRtId, rateData]) => {
          const actualRtId = rtIdMap[oldRtId] || oldRtId;
          updatedRates[actualRtId] = rateData;
        });
        promo.rates = updatedRates;
        return promo;
      });
    }

    try {
      await ApiService.saveHotel(hotelToSave);
      alert("Lưu Khách sạn thành công!");
      setIsModalOpen(false);
      ApiService.getHotels().then((data) => {
        setHotels(data);
        if (setStoreHotels) setStoreHotels(data);
      });
    } catch (error) {
      alert("Có lỗi xảy ra khi lưu khách sạn.");
      console.error(error);
    }
  };

  const handleDeleteHotel = async (hotelId) => {
    if (window.confirm("Bạn có chắc chắn muốn xóa khách sạn này?")) {
      try {
        await ApiService.deleteHotel(hotelId);
        alert("Xóa thành công!");
        ApiService.getHotels().then((data) => {
          setHotels(data);
          if (setStoreHotels) setStoreHotels(data);
        });
      } catch (error) {
        alert("Xóa thất bại!");
      }
    }
  };

  const renderRateInputs = (ratesObj, onChange) => (
    <div className="flex gap-2">
      {/* FIT pill */}
      <div className="flex-1 flex items-center border border-border rounded-lg overflow-hidden bg-surface text-xs">
        <span className="px-2 py-2 bg-blue-50 text-blue-700 font-bold text-[10px] shrink-0 border-r border-border">FIT</span>
        <div className="flex items-center gap-1 px-2 flex-1 border-r border-border">
          <span className="text-text-muted font-semibold shrink-0 text-[10px]">Low</span>
          <input
            type="number"
            value={ratesObj?.fit?.low ?? ""}
            onChange={(e) => onChange("fit", "low", e.target.value)}
            className="flex-1 outline-none min-w-0 py-1.5 text-xs"
            placeholder="0"
          />
        </div>
        <div className="flex items-center gap-1 px-2 flex-1">
          <span className="text-text-muted font-semibold shrink-0 text-[10px]">High</span>
          <input
            type="number"
            value={ratesObj?.fit?.high ?? ""}
            onChange={(e) => onChange("fit", "high", e.target.value)}
            className="flex-1 outline-none min-w-0 py-1.5 text-xs"
            placeholder="0"
          />
        </div>
      </div>
      {/* GIT pill */}
      <div className="flex-1 flex items-center border border-border rounded-lg overflow-hidden bg-surface text-xs">
        <span className="px-2 py-2 bg-green-50 text-green-700 font-bold text-[10px] shrink-0 border-r border-border">GIT</span>
        <div className="flex items-center gap-1 px-2 flex-1 border-r border-border">
          <span className="text-text-muted font-semibold shrink-0 text-[10px]">Low</span>
          <input
            type="number"
            value={ratesObj?.git?.low ?? ""}
            onChange={(e) => onChange("git", "low", e.target.value)}
            className="flex-1 outline-none min-w-0 py-1.5 text-xs"
            placeholder="0"
          />
        </div>
        <div className="flex items-center gap-1 px-2 flex-1">
          <span className="text-text-muted font-semibold shrink-0 text-[10px]">High</span>
          <input
            type="number"
            value={ratesObj?.git?.high ?? ""}
            onChange={(e) => onChange("git", "high", e.target.value)}
            className="flex-1 outline-none min-w-0 py-1.5 text-xs"
            placeholder="0"
          />
        </div>
      </div>
    </div>
  );

  const [selectedIds, setSelectedIds] = useState([]);

  // Compute visible hotels for select all
  const visibleHotels = Object.entries(hotels).flatMap(([tier, items]) => {
    if (filterStar !== "all" && tier !== filterStar) return [];
    return Array.isArray(items) ? items : [];
  });
  const visibleHotelIds = visibleHotels.map((h) => h.id).filter(Boolean);
  const isAllSelected =
    visibleHotelIds.length > 0 &&
    visibleHotelIds.every((id) => selectedIds.includes(id));

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds(selectedIds.filter((id) => !visibleHotelIds.includes(id)));
    } else {
      const merged = Array.from(new Set([...selectedIds, ...visibleHotelIds]));
      setSelectedIds(merged);
    }
  };

  const handleToggleSelect = (id) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter((item) => item !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

  const handleBatchDelete = async () => {
    if (selectedIds.length === 0) return;
    const count = selectedIds.length;
    if (
      !window.confirm(
        `Bạn có chắc chắn muốn xóa ${count} khách sạn đã chọn? Hành động này không thể hoàn tác.`,
      )
    ) {
      return;
    }
    try {
      await ApiService.deleteHotelsBatch(selectedIds);
      const data = await ApiService.getHotels();
      setHotels(data);
      if (setStoreHotels) setStoreHotels(data);
      setSelectedIds([]);
    } catch (error) {
      alert("Lỗi khi xóa khách sạn: " + (error.message || error));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-bold">Hotel Manager</h2>
        <button
          onClick={() => openModal()}
          className="bg-primary hover:bg-primary-dark text-white px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 cursor-pointer"
        >
          <Plus size={16} /> Thêm Khách sạn
        </button>
      </div>

      {/* Filter Tabs & Batch actions */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex gap-2 flex-wrap items-center">
          {["all", "3", "4", "5"].map((star) => (
            <button
              key={star}
              onClick={() => setFilterStar(star)}
              className={`px-3.5 py-1 border rounded-full text-[12px] font-medium cursor-pointer ${
                filterStar === star
                  ? "bg-primary text-white border-primary"
                  : "border-border text-text-muted hover:text-primary"
              }`}
            >
              {star === "all" ? "All" : `${star}★`}
            </button>
          ))}
        </div>

        {/* Batch action / Selection count */}
        {selectedIds.length > 0 && (
          <div className="flex items-center gap-2 bg-red-50 border border-red-200 px-3 py-1.5 rounded-lg">
            <span className="text-xs font-semibold text-danger">
              Đã chọn: {selectedIds.length} khách sạn
            </span>
            <button
              onClick={handleBatchDelete}
              className="bg-danger hover:bg-red-700 text-white px-2.5 py-1 rounded text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Trash2 size={12} /> Xóa đã chọn ({selectedIds.length})
            </button>
            <button
              onClick={() => setSelectedIds([])}
              className="text-xs text-gray-500 hover:text-gray-800 underline cursor-pointer"
            >
              Bỏ chọn
            </button>
          </div>
        )}
      </div>

      {/* Select All Bar */}
      {visibleHotels.length > 0 && (
        <div className="flex items-center justify-between px-3 py-2 bg-gray-50 border border-border rounded-lg text-xs text-text-muted">
          <label className="flex items-center gap-2 cursor-pointer font-medium select-none">
            <input
              type="checkbox"
              checked={isAllSelected}
              onChange={handleToggleSelectAll}
              className="w-4 h-4 text-primary rounded border-border focus:ring-primary cursor-pointer"
            />
            <span>
              Chọn tất cả (
              {filterStar === "all" ? "Toàn bộ" : `${filterStar}★`}:{" "}
              {visibleHotels.length} khách sạn)
            </span>
          </label>
          <span className="text-[11px]">Tổng số: {visibleHotels.length}</span>
        </div>
      )}

      {/* Hotel List */}
      <div className="flex flex-col gap-2">
        {Object.entries(hotels).map(([tier, items]) => {
          if (filterStar !== "all" && tier !== filterStar) return null;
          if (!Array.isArray(items)) return null;
          return items.map((hotel) => {
            const isSelected = selectedIds.includes(hotel.id);
            return (
              <div
                key={hotel.id}
                className={`bg-surface border rounded-lg p-3.5 flex items-start gap-3 transition-colors ${
                  isSelected
                    ? "border-primary/50 bg-primary-light/10 ring-1 ring-primary/30"
                    : "border-border"
                }`}
              >
                {/* Checkbox */}
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => handleToggleSelect(hotel.id)}
                  className="mt-1 w-4 h-4 text-primary rounded border-border focus:ring-primary cursor-pointer shrink-0"
                />

                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm mb-1 flex items-center gap-2 flex-wrap">
                    <span className="inline-block px-2.5 py-0.5 bg-yellow-50 text-yellow-700 rounded-full text-xs font-bold">
                      {tier}★
                    </span>
                    <span className="inline-block px-2.5 py-0.5 bg-primary-light text-primary rounded-full text-xs font-bold">
                      {hotel.city}
                    </span>
                    <span>{hotel.name}</span>
                    {hotel.url && (
                      <a
                        href={hotel.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-primary hover:underline flex items-center gap-1 font-normal bg-primary-light/50 px-2 py-0.5 rounded-full"
                        title={hotel.url}
                      >
                        <ExternalLink size={12} /> Link page
                      </a>
                    )}
                    {hotel.promotions?.length > 0 && (
                      <span className="px-2 py-0.5 bg-purple-100 text-purple-700 rounded text-[10px] font-bold flex items-center gap-1">
                        <Tag size={10} /> {hotel.promotions.length} Promo
                      </span>
                    )}
                  </div>
                  <div className="mt-2 space-y-1">
                    {hotel.roomTypes?.map((rt, i) => (
                      <div
                        key={i}
                        className="text-[11.5px] bg-bg border border-border rounded-md px-2 py-1 flex flex-wrap gap-2 items-center"
                      >
                        <strong className="text-primary">
                          {rt.name} ({rt.capacity || 2} pax)
                        </strong>
                        {rt.basePrice > 0 && (
                          <span className="text-text-muted font-semibold">
                            ${rt.basePrice}
                          </span>
                        )}
                        <span className="text-text-muted">
                          FIT {rt.rates?.fit?.low}-{rt.rates?.fit?.high} | GIT{" "}
                          {rt.rates?.git?.low}-{rt.rates?.git?.high}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex gap-1.5 shrink-0">
                  <button
                    onClick={() => openModal(hotel)}
                    className="border border-border text-primary hover:bg-primary-light p-1.5 rounded transition-colors cursor-pointer"
                  >
                    <Edit size={16} />
                  </button>
                  <button
                    onClick={() => handleDeleteHotel(hotel.id)}
                    className="border border-border text-danger hover:bg-red-50 p-1.5 rounded transition-colors cursor-pointer"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            );
          });
        })}
      </div>

      {/* MODAL */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Thêm/Sửa Khách sạn"
      >
        {/* Hotel Info - fixed, không scroll */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 px-5 pt-5 pb-3 shrink-0">
          <div className="flex flex-col gap-1.5 md:col-span-6">
            <label className="text-xs font-bold text-text-muted uppercase">
              Tên Khách sạn
            </label>
            <input
              placeholder="VD: Apricot Hotel"
              value={hotelData.name}
              onChange={(e) =>
                setHotelData({ ...hotelData, name: e.target.value })
              }
              className="border border-border rounded-lg px-3 py-2 text-sm focus:border-primary outline-none"
            />
          </div>
          <div className="flex flex-col gap-1.5 md:col-span-3">
            <label className="text-xs font-bold text-text-muted uppercase">
              Thành phố
            </label>
            <select
              value={hotelData.city}
              onChange={(e) =>
                setHotelData({ ...hotelData, city: e.target.value })
              }
              className="border border-border rounded-lg px-3 py-2 text-sm focus:border-primary outline-none"
            >
              <option value="" disabled>-- Chọn TP --</option>
              {locations.map((loc) => (
                <option key={loc.code} value={loc.code}>
                  {loc.name} ({loc.code})
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5 md:col-span-3">
            <label className="text-xs font-bold text-text-muted uppercase">
              Hạng sao
            </label>
            <div className="inline-flex border border-border rounded-lg overflow-hidden bg-surface h-[38px] p-0.5">
              {[3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setHotelData({ ...hotelData, starRating: star })}
                  className={`flex-1 text-xs font-bold transition-colors rounded ${
                    Number(hotelData.starRating) === star
                      ? "bg-primary text-white shadow-sm"
                      : "text-text-muted hover:bg-gray-100"
                  }`}
                >
                  {star}★
                </button>
              ))}
            </div>
          </div>
          <div className="col-span-full md:col-span-12 flex flex-col gap-1.5">
            <label className="text-xs font-bold text-text-muted uppercase">
              Link page khách sạn
            </label>
            <input
              type="text"
              placeholder="https://..."
              value={hotelData.url || ""}
              onChange={(e) =>
                setHotelData({ ...hotelData, url: e.target.value })
              }
              className="border border-border rounded-lg px-3 py-2 text-sm focus:border-primary outline-none"
            />
          </div>
        </div>

        {/* TABS HEADER - fixed, không scroll */}
        <div className="flex border-b border-border gap-1 overflow-x-auto shrink-0 px-5">
          <button
            onClick={() => setActiveTab("default")}
            className={`px-4 py-2 text-sm font-bold whitespace-nowrap rounded-t-lg transition-colors border-b-2 -mb-px ${
              activeTab === "default"
                ? "border-primary text-primary bg-primary-light"
                : "border-transparent text-text-muted hover:bg-bg"
            }`}
          >
            Default Rates
          </button>
          {(hotelData.promotions || []).map((p, idx) => (
            <button
              key={p.id || idx}
              onClick={() => setActiveTab(idx)}
              className={`px-4 py-2 text-sm font-bold whitespace-nowrap rounded-t-lg transition-colors border-b-2 -mb-px flex items-center gap-1.5 ${
                activeTab === idx
                  ? "border-purple-500 text-purple-700 bg-purple-50"
                  : "border-transparent text-text-muted hover:bg-bg"
              }`}
            >
              🎁 {p.name || `Promo ${idx + 1}`}
            </button>
          ))}
          <button
            onClick={handleAddPromotion}
            className="px-3 py-2 text-xs font-bold text-primary hover:bg-primary-light rounded-t-lg flex items-center gap-1 border-b-2 border-transparent -mb-px"
          >
            <Plus size={13} /> Promo
          </button>
        </div>

        {/* TAB CONTENT - chỉ vùng này scroll */}
        <div className="overflow-y-auto flex-1 min-h-0 px-5 py-4">
          <div className="bg-bg border border-border rounded-lg p-4">

          {/* === DEFAULT RATES TAB === */}
          {activeTab === "default" && (
            <div>
              <div className="flex justify-between items-center mb-3">
                <p className="text-xs text-text-muted">
                  Hạng phòng và giá gốc mặc định.
                </p>
                <button
                  onClick={handleAddRoomType}
                  className="text-primary text-xs font-bold border border-primary px-2 py-1 rounded hover:bg-primary-light"
                >
                  + Thêm hạng phòng
                </button>
              </div>

              {hotelData.roomTypes.map((rt, index) => (
                <div
                  key={rt.id || index}
                  className="bg-surface border border-border p-3 rounded mb-2 flex flex-col gap-2"
                >
                  {/* Room name row */}
                  <div className="flex items-center gap-2">
                    <input
                      placeholder="Tên phòng (VD: Deluxe)"
                      value={rt.name}
                      onChange={(e) => {
                        const r = [...hotelData.roomTypes];
                        r[index].name = e.target.value;
                        setHotelData({ ...hotelData, roomTypes: r });
                      }}
                      className="flex-1 border border-border rounded px-2 py-1.5 text-sm font-bold text-primary outline-none focus:border-primary"
                    />
                    {/* Pax */}
                    <div className="flex items-center gap-1 border border-border rounded px-2 py-1.5 bg-white focus-within:border-primary shrink-0">
                      <input
                        type="number"
                        min="1"
                        placeholder="Pax"
                        value={rt.capacity || 2}
                        onChange={(e) => {
                          const r = [...hotelData.roomTypes];
                          r[index].capacity = parseInt(e.target.value) || 1;
                          setHotelData({ ...hotelData, roomTypes: r });
                        }}
                        className="w-10 outline-none text-sm text-center font-bold text-primary"
                      />
                      <span className="text-xs text-text-muted font-medium select-none">
                        pax
                      </span>
                    </div>
                    {/* Base Price */}
                    <div className="flex items-center gap-1 border border-border rounded px-2 py-1.5 bg-white focus-within:border-primary shrink-0">
                      <span className="text-xs text-text-muted font-medium select-none">
                        $
                      </span>
                      <input
                        type="number"
                        min="0"
                        placeholder="Giá"
                        value={rt.basePrice ?? 50}
                        onChange={(e) => {
                          const r = [...hotelData.roomTypes];
                          r[index].basePrice = parseFloat(e.target.value) || 0;
                          setHotelData({ ...hotelData, roomTypes: r });
                        }}
                        className="w-12 outline-none text-sm font-bold text-primary"
                      />
                    </div>
                    <button
                      onClick={() => handleRemoveRoomType(index)}
                      className="border border-border text-danger hover:bg-red-50 p-1.5 rounded shrink-0"
                      title="Xóa hạng phòng"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  {/* FIT / GIT rates */}
                  {renderRateInputs(rt.rates, (type, season, val) => {
                    const r = [...hotelData.roomTypes];
                    if (!r[index].rates)
                      r[index].rates = { fit: {}, git: {} };
                    r[index].rates[type][season] = parseFloat(val) || 0;
                    setHotelData({ ...hotelData, roomTypes: r });
                  })}
                </div>
              ))}

              {hotelData.roomTypes.length === 0 && (
                <p className="text-xs italic text-text-muted text-center py-4">
                  Chưa có hạng phòng nào. Bấm "+ Thêm hạng phòng" để bắt đầu.
                </p>
              )}
            </div>
          )}

          {/* === PROMOTION TAB === */}
          {typeof activeTab === "number" &&
            hotelData.promotions?.[activeTab] &&
            (() => {
              const promo = hotelData.promotions[activeTab];
              const updatePromo = (field, value) => {
                const newP = [...hotelData.promotions];
                newP[activeTab][field] = value;
                setHotelData({ ...hotelData, promotions: newP });
              };

              return (
                <div className="flex flex-col gap-4">
                  {/* Promo info row */}
                  <div className="flex gap-3 items-end flex-wrap">
                    <div className="flex-1 flex flex-col gap-1 min-w-[120px]">
                      <label className="text-[10px] font-bold text-purple-700 uppercase">
                        Tên CTKM
                      </label>
                      <input
                        value={promo.name}
                        onChange={(e) => updatePromo("name", e.target.value)}
                        className="border border-purple-200 rounded px-3 py-1.5 text-sm font-bold focus:border-purple-500 outline-none"
                      />
                    </div>
                    <div className="flex-1 flex flex-col gap-1 min-w-[120px]">
                      <label className="text-[10px] font-bold text-purple-700 uppercase">
                        Từ ngày (DD/MM/YYYY)
                      </label>
                      <CustomDateInput
                        value={promo.startDate}
                        onChange={(newDate) => updatePromo("startDate", newDate)}
                        className="border-purple-200 focus-within:border-purple-500 focus-within:ring-purple-200"
                      />
                    </div>
                    <div className="flex-1 flex flex-col gap-1 min-w-[120px]">
                      <label className="text-[10px] font-bold text-purple-700 uppercase">
                        Đến ngày (DD/MM/YYYY)
                      </label>
                      <CustomDateInput
                        value={promo.endDate}
                        onChange={(newDate) => updatePromo("endDate", newDate)}
                        className="border-purple-200 focus-within:border-purple-500 focus-within:ring-purple-200"
                      />
                    </div>
                    <button
                      onClick={() => handleRemovePromotion(activeTab)}
                      className="border border-danger text-danger bg-white hover:bg-red-50 p-2 rounded shrink-0"
                      title="Xóa Promo"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>

                  <hr className="border-purple-100" />
                  <p className="text-xs font-bold text-purple-800">
                    Giá KM cho từng hạng phòng{" "}
                    <span className="font-normal text-purple-600">
                      (bỏ trống = dùng giá gốc)
                    </span>
                  </p>

                  {hotelData.roomTypes.length === 0 && (
                    <p className="text-xs italic text-gray-400">
                      Vui lòng tạo hạng phòng ở tab "Default Rates" trước.
                    </p>
                  )}

                  {hotelData.roomTypes.map((rt) => {
                    const pRates = promo.rates[rt.id] || {
                      fit: { low: "", high: "" },
                      git: { low: "", high: "" },
                    };
                    return (
                      <div
                        key={rt.id}
                        className="bg-purple-50 border border-purple-100 p-3 rounded flex flex-col gap-2"
                      >
                        <div className="font-bold text-purple-900 text-sm">
                          {rt.name || "Unnamed Room"}
                        </div>
                        {renderRateInputs(pRates, (type, season, val) => {
                          const newVal =
                            val === "" ? "" : parseFloat(val);
                          const newRates = { ...promo.rates };
                          if (!newRates[rt.id])
                            newRates[rt.id] = { fit: {}, git: {} };
                          newRates[rt.id][type][season] = newVal;
                          updatePromo("rates", newRates);
                        })}
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        </div>

        {/* Footer - fixed, không scroll */}
        <div className="flex justify-end gap-2 px-5 py-4 border-t border-border shrink-0">
          <button
            onClick={() => setIsModalOpen(false)}
            className="px-4 py-2 text-sm font-semibold border rounded-lg hover:bg-bg"
          >
            Hủy
          </button>
          <button
            onClick={handleSaveHotel}
            className="px-4 py-2 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary-dark"
          >
            Lưu Khách sạn
          </button>
        </div>
      </Modal>
    </div>
  );
}
