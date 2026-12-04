import React, { useEffect, useState, useMemo } from 'react';
import {
  Button,
  Col,
  Row,
  Spin,
  Empty,
  Flex,
  Grid,
  Modal,
  message,
  Drawer,
  Popover,
  Select,
} from 'antd';
import {
  SearchOutlined,
  EnvironmentOutlined,
  AimOutlined,
  CompassOutlined,
  ArrowLeftOutlined,
  AppstoreOutlined,
  BarsOutlined,
  CheckOutlined,
  DownOutlined,
  AudioOutlined,
  CameraOutlined,
  CloseOutlined,
  ControlOutlined,
  ShopOutlined,
  ShoppingOutlined,
} from '@ant-design/icons';
import {
  LeafletComponent,
  ShopCard,
  ShopTableView,
  AddressModal,
  DEFAULT_FILTERS,
  applySearchFilters,
  countActiveFilters,
  matchesCategoryFilter,
  FILTER_CATEGORIES,
  VoiceSearchModal,
  ImageSearchModal,
  AiSearchModal,
  OfferingCard,
  FilterSidebar,
  ItemSkeletonList,
} from '../../app/components';
import {
  getLocationName,
  getPreciseUserLocation,
  netWorkCall,
} from '../../app/utils/helper';
import { apiConfig, getAvailableFilters } from '../../app/utils';
import { useGlobalStore, useCartStore } from '../../app/services';
import { useLocation, Link } from 'react-router-dom';
import { radii } from '../../app/styles';
import './search-immersive.css';
import Routes from '../../app/routes/routes';
import MobileSearchBar, { RADIUS_PRESETS } from './MobileSearchBar';

// Sort options map onto the existing `sortBy` filter that applySearchFilters already reads
const SORT_OPTIONS = [
  { value: 'distance_asc', label: 'Nearest' },
  { value: 'rating_desc', label: 'Top rated' },
  { value: 'name_asc', label: 'A–Z' },
  { value: 'price_asc', label: 'Price ↑', itemsOnly: true },
  { value: 'price_desc', label: 'Price ↓', itemsOnly: true },
];

const SearchScreen = () => {
  const location = useLocation();
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;

  const { user_data } = useGlobalStore((state) => state);
  const { addItem, openCart } = useCartStore((state) => state);

  // Parse Initial URL Query Params
  const queryParams = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const initialQ = queryParams.get('q') || '';
  const initialCat = queryParams.get('category');
  const initialMode = queryParams.get('mode') === 'shops' ? 'shops' : 'items';
  const initialRadius = queryParams.get('radius') ? Number(queryParams.get('radius')) : 2;

  const [searchText, setSearchText] = useState(initialQ);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [searchMode, setSearchMode] = useState(initialMode);
  const [filters, setFilters] = useState(() => ({
    ...DEFAULT_FILTERS,
    maxDistance: initialRadius,
    categories: initialCat ? [initialCat] : [],
  }));

  const [searchError, setSearchError] = useState('');
  const [visibleCount, setVisibleCount] = useState(18);
  const [isMobileFilterDrawerOpen, setIsMobileFilterDrawerOpen] = useState(false);
  const [isRadiusPopoverOpen, setIsRadiusPopoverOpen] = useState(false);

  // View Mode: 'grid' or 'list'
  const [viewMode, setViewMode] = useState(() => {
    try {
      return localStorage.getItem('rquest_view_mode') || 'grid';
    } catch {
      return 'grid';
    }
  });

  const handleViewModeChange = (mode) => {
    setViewMode(mode);
    try {
      localStorage.setItem('rquest_view_mode', mode);
    } catch {
      // ignore storage err
    }
  };

  // Smart Search Modals
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);

  const handleAiApply = (aiData) => {
    if (aiData.keyword) {
      setSearchText(aiData.keyword);
    }
    setFilters((prev) => ({
      ...prev,
      ...(aiData.category ? { categories: [aiData.category] } : {}),
      ...(aiData.maxDistance ? { maxDistance: aiData.maxDistance } : {}),
      ...(aiData.maxPrice ? { maxPrice: aiData.maxPrice } : {}),
      ...(aiData.onlyAvailable ? { onlyAvailable: true } : {}),
    }));
    message.success(`Smart search configured for "${aiData.keyword || 'listings'}"`);
  };

  // Listen to URL changes (e.g. Back button or new category redirects)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const qParam = params.get('q');
    const catParam = params.get('category');
    const modeParam = params.get('mode');
    const radParam = params.get('radius');

    if (qParam !== null) setSearchText(qParam);
    if (modeParam === 'shops' || modeParam === 'items') setSearchMode(modeParam);

    setFilters((prev) => ({
      ...prev,
      categories: catParam ? [catParam] : prev.categories,
      maxDistance: radParam ? Number(radParam) : prev.maxDistance,
    }));
  }, [location.search]);

  // Location handling
  const getSavedLocation = () => {
    try {
      const saved = localStorage.getItem('rquest_user_location');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.coords) && parsed.coords.length === 2) {
          const isMockDefault =
            Math.abs(parsed.coords[0] - 12.9631025) < 0.0001 &&
            Math.abs(parsed.coords[1] - 80.25476) < 0.0001;
          if (!isMockDefault) return parsed;
        }
      }
    } catch {
      // ignore storage err
    }
    return null;
  };

  const initialLoc = getSavedLocation();
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [markerLocation, setMarkerLocation] = useState(
    initialLoc?.coords || [12.9352, 77.6245]
  );
  const [position, setPosition] = useState(
    initialLoc?.coords || [12.9352, 77.6245]
  );
  const [locationName, setLocationName] = useState(
    initialLoc?.name || 'Koramangala 4th Block, Bengaluru'
  );
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [searchMarkers, setSearchMarkers] = useState([]);
  const [itemListings, setItemListings] = useState([]);
  const [filterFields, setFilterFields] = useState([]);
  // Sub-categories a store can be in, for the store filter: "Name · Category"
  const [subCategoryOptions, setSubCategoryOptions] = useState([]);
  const [loading, setLoading] = useState(false);

  // User Saved Addresses
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [isAddAddressModalOpen, setIsAddAddressModalOpen] = useState(false);

  const fetchUserAddresses = async () => {
    if (!user_data?.user_id) return;
    try {
      const res = await netWorkCall(apiConfig.user_addresses, 'GET', null, true);
      if (res?.data && res.data.length > 0) {
        setSavedAddresses(res.data);
        const defaultAddr = res.data.find((a) => a.is_default) || res.data[0];
        if (defaultAddr && !selectedAddressId) {
          handleSelectAddressForSearch(defaultAddr, false);
        }
      } else {
        setSavedAddresses([]);
      }
    } catch (err) {
      console.warn('Error fetching addresses on search:', err);
    }
  };

  useEffect(() => {
    fetchUserAddresses();
  }, [user_data?.user_id]);

  const handleSelectAddressForSearch = (addr, notify = true) => {
    if (!addr) return;
    setSelectedAddressId(addr.id);
    const newCoords = [Number(addr.latitude), Number(addr.longitude)];
    setMarkerLocation(newCoords);
    setPosition(newCoords);
    const displayName = `${addr.label}: ${addr.street_area || addr.city || 'Saved Area'}`;
    setLocationName(displayName);
    saveLocation(newCoords, displayName);
    if (notify) {
      message.success(`Searching near ${addr.label}`);
    }
  };

  const handleNewAddressCreated = (newAddr) => {
    fetchUserAddresses();
    if (newAddr) {
      handleSelectAddressForSearch(newAddr, true);
    }
  };

  const saveLocation = (coords, name) => {
    try {
      localStorage.setItem('rquest_user_location', JSON.stringify({ coords, name }));
    } catch {
      // ignore
    }
  };

  const updateMarker = (marker) => {
    setMarkerLocation(marker);
    setPosition(marker);
  };

  const fetchUserLocation = async (isUserTriggered = false) => {
    setIsDetectingLocation(true);
    try {
      const coords = await getPreciseUserLocation(true);
      setMarkerLocation(coords);
      setPosition(coords);
      const name = await getLocationName(coords[0], coords[1]);
      if (name) {
        setLocationName(name);
        saveLocation(coords, name);
      }
      if (isUserTriggered) {
        message.success(`Location set to ${name || 'detected area'}`);
      }
    } catch (error) {
      console.warn('Geolocation error:', error);
      if (error?.isPermissionDenied) {
        message.error(
          'Location access is blocked in your browser. Please allow location access in your address bar or search on the map.',
          6
        );
      } else if (isUserTriggered) {
        message.warning('Could not detect exact location. You can choose on the map.');
      }
    } finally {
      setIsDetectingLocation(false);
    }
  };

  useEffect(() => {
    const saved = getSavedLocation();
    if (!saved) {
      fetchUserLocation(false);
    } else if (!saved.name) {
      getLocationName(saved.coords[0], saved.coords[1]).then((name) => {
        if (name) {
          setLocationName(name);
          saveLocation(saved.coords, name);
        }
      });
    }
  }, []);

  useEffect(() => {
    const [lat, lng] = markerLocation;
    if (!lat || !lng) return;

    let cancelled = false;
    const fetchLocation = async () => {
      try {
        const name = await getLocationName(lat, lng);
        if (!cancelled && name) {
          setLocationName(name);
          saveLocation([lat, lng], name);
        }
      } catch {
        if (!cancelled) setLocationName('Koramangala 4th Block, Bengaluru');
      }
    };

    fetchLocation();
    return () => {
      cancelled = true;
    };
  }, [markerLocation]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      netWorkCall(apiConfig.master_categories, 'POST', JSON.stringify({ limit: 500, offset: 0 }), false),
      netWorkCall(apiConfig.master_sub_categories, 'POST', JSON.stringify({ limit: 500, offset: 0 }), false),
    ])
      .then(([catRes, subRes]) => {
        if (cancelled || !Array.isArray(subRes?.data)) return;
        const categoryNames = new Map((catRes?.data || []).map((c) => [c.id, c.name]));
        setSubCategoryOptions(
          subRes.data
            .filter((sub) => sub.is_active !== false)
            .map((sub) => ({
              value: String(sub.id),
              label: [sub.name, categoryNames.get(sub.category_id)].filter(Boolean).join(' · '),
            }))
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const subCategoryKey = (filters.subCategoryIds || []).map(String).sort().join(',');

  // Fetch shops or items based on searchMode & query
  useEffect(() => {
    let isCancelled = false;

    const performSearch = async () => {
      setLoading(true);
      const coords =
        markerLocation && markerLocation.length === 2
          ? markerLocation
          : [12.9352, 77.6245];

      try {
        if (searchMode === 'shops') {
          const selectedSubCategories = (filters.subCategoryIds || []).map(String);
          const body = JSON.stringify({
            lat: coords[0],
            lon: coords[1],
            search: searchText || '',
            // A store matches when it is in any of these sub-categories
            ...(selectedSubCategories.length > 0 ? { sub_category_ids: selectedSubCategories } : {}),
          });

          const response = await netWorkCall(apiConfig.shops_search, 'POST', body, false);
          if (!isCancelled && response?.data) {
            setSearchMarkers(response.data);
            setSearchError(response.data.length === 0 ? 'No matching stores found nearby' : '');
          }
        } else {
          const body = JSON.stringify({
            lat: coords[0],
            lon: coords[1],
            search: searchText || '',
            limit: 200,
          });

          const response = await netWorkCall(apiConfig.listings_search, 'POST', body, false);
          if (!isCancelled && response?.data) {
            const offeredFields = Array.isArray(response.filter_fields) ? response.filter_fields : [];
            setFilterFields(offeredFields);
            setItemListings(response.data);
            setSearchError(response.data.length === 0 ? 'No matching items or services found nearby' : '');
          }
        }
      } catch (error) {
        if (!isCancelled) console.error('Error fetching search results:', error);
      } finally {
        if (!isCancelled) setLoading(false);
      }
    };

    performSearch();
    return () => {
      isCancelled = true;
    };
  }, [markerLocation, searchText, searchMode, subCategoryKey]);

  // Reactive filtered and sorted results using applySearchFilters
  const filteredShops = useMemo(() => {
    return applySearchFilters(searchMarkers, filters, 'shops');
  }, [searchMarkers, filters]);

  const filteredItems = useMemo(() => {
    return applySearchFilters(itemListings, filters, 'items');
  }, [itemListings, filters]);

  // Category counts computed for the sidebar
  const categoryCounts = useMemo(() => {
    const counts = {};
    const rawList = searchMode === 'shops' ? searchMarkers : itemListings;
    const facetedList = applySearchFilters(rawList, { ...filters, categories: [] }, searchMode);
    facetedList.forEach((item) => {
      FILTER_CATEGORIES.forEach((cat) => {
        if (matchesCategoryFilter(item, cat.id, searchMode)) {
          counts[cat.id] = (counts[cat.id] || 0) + 1;
        }
      });
    });
    return counts;
  }, [searchMode, searchMarkers, itemListings, filters]);

  const availableFieldFilters = useMemo(() => {
    if (searchMode !== 'items' || filterFields.length === 0) return [];
    const itemsBeforeFieldFilters = applySearchFilters(itemListings, { ...filters, fields: {} }, 'items');
    return getAvailableFilters(filterFields, itemsBeforeFieldFilters);
  }, [searchMode, filterFields, itemListings, filters]);

  // Active filter tags for the dismissible tag strip
  const activeFilterTags = useMemo(() => {
    const tags = [];
    if (filters.maxDistance !== null && filters.maxDistance !== undefined) {
      tags.push({
        key: 'distance',
        label: `Within ${filters.maxDistance} km`,
        onRemove: () => setFilters((prev) => ({ ...prev, maxDistance: null })),
      });
    }
    if (filters.categories && filters.categories.length > 0) {
      filters.categories.forEach((catId) => {
        const cat = FILTER_CATEGORIES.find((c) => c.id === catId);
        tags.push({
          key: `cat-${catId}`,
          label: cat?.label || catId,
          onRemove: () =>
            setFilters((prev) => ({
              ...prev,
              categories: prev.categories.filter((id) => id !== catId),
            })),
        });
      });
    }
    if (searchMode === 'items' && (filters.minPrice !== null || filters.maxPrice !== null)) {
      tags.push({
        key: 'price',
        label: `₹${filters.minPrice || 0} - ₹${filters.maxPrice || '1,000+'}`,
        onRemove: () => setFilters((prev) => ({ ...prev, minPrice: null, maxPrice: null })),
      });
    }
    if (filters.minRating !== null && filters.minRating !== undefined) {
      tags.push({
        key: 'rating',
        label: `${filters.minRating}+ rating`,
        onRemove: () => setFilters((prev) => ({ ...prev, minRating: null })),
      });
    }
    if (filters.onlyAvailable) {
      tags.push({
        key: 'available',
        label: 'Physical Shelf Stock',
        onRemove: () => setFilters((prev) => ({ ...prev, onlyAvailable: false })),
      });
    }
    return tags;
  }, [filters, searchMode]);

  const currentResults = searchMode === 'shops' ? filteredShops : filteredItems;
  const totalCount = currentResults.length;
  const visibleItems = currentResults.slice(0, visibleCount);
  const activeFiltersCount = countActiveFilters(filters, searchMode);

  const cleanAreaName = useMemo(() => {
    const first = (locationName || '').split(',')[0].trim();
    // Reverse geocoding can fall back to raw coordinates; show a readable label instead
    if (!first || /^[-\d.\s]+$/.test(first)) return 'your area';
    return first;
  }, [locationName]);

  // Mobile search mode: full screen while the input is focused or has text
  const isImmersive = isMobile && (isSearchFocused || searchText.trim().length > 0);

  useEffect(() => {
    document.body.classList.toggle('rq-search-immersive', isImmersive);
    if (!isImmersive) setIsScrolled(false);
  }, [isImmersive]);

  useEffect(() => () => document.body.classList.remove('rq-search-immersive'), []);

  const exitImmersive = () => {
    setIsSearchFocused(false);
    if (searchText) setSearchText('');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  };

  // Hysteresis: collapse the chips past 60px, expand again only near the top
  const handleImmersiveScroll = (e) => {
    const top = e.currentTarget.scrollTop;
    setIsScrolled((prev) => (prev ? top > 8 : top > 60));
  };

  // Shared sort state for the desktop controls row and the phone Filters sheet
  const sortValue = SORT_OPTIONS.some((opt) => opt.value === filters.sortBy && (!opt.itemsOnly || searchMode === 'items'))
    ? filters.sortBy
    : 'distance_asc';
  const sortOptions = SORT_OPTIONS.filter((opt) => !opt.itemsOnly || searchMode === 'items');
  const handleSortChange = (value) => setFilters((prev) => ({ ...prev, sortBy: value }));

  const handleSearchSubmit = () => {
    setVisibleCount(18);
  };

  // Radius selector, shared: rendered in the search pill on desktop, in the controls row on mobile
  const radiusPopover = (
              <Popover
                trigger="click"
                open={isRadiusPopoverOpen}
                onOpenChange={setIsRadiusPopoverOpen}
                placement="bottomLeft"
                content={
                  <div style={{ width: 230, padding: 6 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#111827', marginBottom: 8, padding: '0 4px' }}>
                      Walking & Delivery Radius
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {RADIUS_PRESETS.map((item) => {
                        const isSelected = (filters.maxDistance ?? null) === item.val;
                        return (
                          <button
                            key={item.label}
                            type="button"
                            onClick={() => {
                              setFilters((prev) => ({ ...prev, maxDistance: item.val }));
                              setIsRadiusPopoverOpen(false);
                            }}
                            style={{
                              textAlign: 'left',
                              padding: '7px 10px',
                              borderRadius: radii.md,
                              border: 'none',
                              background: isSelected ? '#EFF6FF' : 'transparent',
                              color: isSelected ? '#0B2D6B' : '#374151',
                              fontWeight: isSelected ? 700 : 500,
                              fontSize: 13,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                            }}
                          >
                            <span>{item.label}</span>
                            {isSelected && <CheckOutlined style={{ color: '#0B2D6B', fontSize: 12 }} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                }
              >
                <button
                  type="button"
                  className="rq-radius-chip"
                  style={{
                    background: 'transparent',
                    border: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: isMobile ? 12 : 13.5,
                    fontWeight: 600,
                    color: '#111827',
                    cursor: 'pointer',
                    padding: '4px 0',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  <CompassOutlined style={{ color: '#0B2D6B', fontSize: 15 }} />
                  <span>{filters.maxDistance ? `${filters.maxDistance} km` : 'All distances'}</span>
                  <DownOutlined style={{ fontSize: 10, color: '#6B7280' }} />
                </button>
              </Popover>
  );

  return (
    <div
      className={`rq-search-page${isImmersive ? ' is-immersive' : ''}${isImmersive && isScrolled ? ' is-scrolled' : ''}`}
      onScroll={isImmersive ? handleImmersiveScroll : undefined}
      style={{ minHeight: '100%', background: '#FDF9F4', color: '#1C1C19', padding: isMobile ? '0 0 calc(40px + env(safe-area-inset-bottom, 0px))' : '24px 28px 60px' }}
    >
      <div style={{ maxWidth: 1680, width: '100%', margin: '0 auto' }}>
        {/* Navigation Breadcrumb & Page Header (desktop only; phones use the bottom nav) */}
        {!isMobile && (
        <Flex justify="space-between" align="center" className="rq-immersive-hide rq-page-top" style={{ marginBottom: 16 }}>
          <Link
            to={Routes.home}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              color: '#0B2D6B',
              fontWeight: 700,
              fontSize: 13.5,
              textDecoration: 'none',
            }}
          >
            <ArrowLeftOutlined style={{ fontSize: 13 }} />
            <span>Back to Home</span>
          </Link>
          <div style={{ fontSize: 12.5, color: '#64748B', fontWeight: 600 }}>
            {totalCount} {searchMode === 'shops' ? (totalCount === 1 ? 'store' : 'stores') : (totalCount === 1 ? 'item' : 'items')} found near {cleanAreaName}
          </div>
        </Flex>
        )}

        {/* Phone: flat full-width search header. Desktop: the search card below */}
        {isMobile ? (
          <MobileSearchBar
            searchText={searchText}
            onSearchTextChange={setSearchText}
            onSearchSubmit={handleSearchSubmit}
            isFocused={isSearchFocused}
            onFocus={() => setIsSearchFocused(true)}
            onBlur={() => setTimeout(() => setIsSearchFocused(false), 180)}
            onCancel={exitImmersive}
            searchMode={searchMode}
            onModeChange={setSearchMode}
            shopCount={filteredShops.length}
            itemCount={filteredItems.length}
            resultsLabel={`${totalCount} ${searchMode === 'shops' ? (totalCount === 1 ? 'store' : 'stores') : (totalCount === 1 ? 'item' : 'items')} near ${cleanAreaName}`}
            areaName={cleanAreaName}
            onChangeLocation={() => setIsModalVisible(true)}
            onNearby={() => fetchUserLocation(true)}
            isDetecting={isDetectingLocation}
            maxDistance={filters.maxDistance ?? undefined}
            onRadiusChange={(value) => setFilters((prev) => ({ ...prev, maxDistance: value }))}
            activeFiltersCount={activeFiltersCount}
            onOpenFilters={() => setIsMobileFilterDrawerOpen(true)}
            viewMode={viewMode}
            onViewModeChange={handleViewModeChange}
            activeFilterTags={activeFilterTags}
            onClearAll={() => {
              setSearchText('');
              setFilters(DEFAULT_FILTERS);
            }}
            onVoice={() => setIsVoiceModalOpen(true)}
            onImage={() => setIsImageModalOpen(true)}
            onAi={() => setIsAiModalOpen(true)}
          />
        ) : (
        <div
          className="rq-search-card"
          style={{
            background: '#FFFFFF',
            border: '1px solid #ECE7DF',
            borderRadius: 20,
            padding: isMobile ? '14px 14px' : '16px 20px',
            boxShadow: '0 4px 16px rgba(0,0,0,0.04)',
            marginBottom: 20,
          }}
        >
          <div className="rq-immersive-count">
            {totalCount} {searchMode === 'shops' ? (totalCount === 1 ? 'store' : 'stores') : (totalCount === 1 ? 'item' : 'items')} near {cleanAreaName}
          </div>

          {/* Top Row: Search Input + Radius + Modals */}
          <div
            className="rquest-search-pill"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: isMobile ? 8 : 12,
              background: '#F8F4EF',
              border: '1px solid #E5E7EB',
              borderRadius: radii.full,
              padding: isMobile ? '4px 6px 4px 12px' : '5px 8px 5px 16px',
              marginBottom: 14,
            }}
          >
            <button
              type="button"
              className="rq-immersive-back"
              onClick={exitImmersive}
              aria-label="Exit search"
            >
              <ArrowLeftOutlined />
            </button>

            {!isMobile && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: isMobile ? 8 : 12,
                maxWidth: isSearchFocused ? 0 : 200,
                opacity: isSearchFocused ? 0 : 1,
                overflow: 'hidden',
                transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                pointerEvents: isSearchFocused ? 'none' : 'auto',
                flexShrink: 0,
              }}
            >
              {radiusPopover}

              <div style={{ width: 1, height: 24, background: '#E5E7EB', flexShrink: 0 }} />
            </div>
            )}

            {/* Keyword Input (Takes full space when selected) */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
              <SearchOutlined
                style={{
                  color: isSearchFocused ? '#0B2D6B' : '#9CA3AF',
                  fontSize: 16,
                  flexShrink: 0,
                  transition: 'color 0.2s ease',
                }}
              />
              <input
                type="text"
                className="rquest-search-input"
                value={searchText}
                onFocus={() => setIsSearchFocused(true)}
                onBlur={() => setTimeout(() => setIsSearchFocused(false), 180)}
                onChange={(e) => setSearchText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSearchSubmit();
                  if (e.key === 'Escape') {
                    setIsSearchFocused(false);
                    e.target.blur();
                  }
                }}
                placeholder={
                  isMobile
                    ? 'Search'
                  : isSearchFocused
                    ? (searchMode === 'shops'
                        ? "Search stores by name, category, or address..."
                        : "Search items, groceries, hardware, services...")
                    : (searchMode === 'shops'
                        ? "Search stores — 'bakery', 'hardware', 'kirana'..."
                        : "Search items & services — 'sourdough', 'pipe repair'...")
                }
                style={{
                  border: 'none',
                  outline: 'none',
                  background: 'transparent',
                  fontSize: isMobile ? 13 : 14.5,
                  color: '#111827',
                  width: '100%',
                  fontFamily: 'Inter, sans-serif',
                }}
              />
              {searchText && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setSearchText('');
                    setIsSearchFocused(true);
                  }}
                  title="Clear search"
                  style={{
                    background: '#E5E7EB',
                    border: 'none',
                    borderRadius: '50%',
                    width: 20,
                    height: 20,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#4B5563',
                    cursor: 'pointer',
                    fontSize: 11,
                    fontWeight: 700,
                    flexShrink: 0,
                    padding: 0,
                    transition: 'background 0.15s ease',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = '#D1D5DB')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = '#E5E7EB')}
                >
                  <CloseOutlined />
                </button>
              )}
            </div>

            {/* Smart Search Buttons: Voice, Image, AI (Collapsible). Desktop pill; phones use the tools row below */}
            {!isMobile && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                maxWidth: (isSearchFocused || searchText) ? 0 : 140,
                opacity: (isSearchFocused || searchText) ? 0 : 1,
                overflow: 'hidden',
                transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                pointerEvents: (isSearchFocused || searchText) ? 'none' : 'auto',
                flexShrink: 0,
              }}
            >
              <button
                type="button"
                onClick={() => setIsVoiceModalOpen(true)}
                title="Voice Search"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#6B7280',
                  cursor: 'pointer',
                  padding: 6,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <AudioOutlined style={{ fontSize: 15 }} />
              </button>
              <button
                type="button"
                onClick={() => setIsImageModalOpen(true)}
                title="Image Search"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#6B7280',
                  cursor: 'pointer',
                  padding: 6,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <CameraOutlined style={{ fontSize: 15 }} />
              </button>
              <button
                type="button"
                onClick={() => setIsAiModalOpen(true)}
                title="AI Smart Search"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#0159C5',
                  cursor: 'pointer',
                  padding: 6,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <ControlOutlined style={{ fontSize: 15 }} />
              </button>
            </div>
            )}

            {/* Submit Arrow */}
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleSearchSubmit}
              style={{
                width: isMobile ? 34 : 38,
                height: isMobile ? 34 : 38,
                borderRadius: '50%',
                background: '#0F172A',
                color: '#FFFFFF',
                border: 'none',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 13,
                flexShrink: 0,
                transition: 'all 0.18s ease',
              }}
            >
              <SearchOutlined />
            </button>
          </div>

          <div className="rq-search-extras">
          {/* Result tabs: what the list below shows */}
          <div className="rq-mode-tabs" role="tablist" aria-label="Search results">
            <button
              type="button"
              role="tab"
              aria-selected={searchMode === 'items'}
              className={`rq-mode-tab${searchMode === 'items' ? ' is-active' : ''}`}
              onClick={() => setSearchMode('items')}
            >
              <ShoppingOutlined />
              <span>Items &amp; Services</span>
              <span className="rq-mode-tab-count">{filteredItems.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={searchMode === 'shops'}
              className={`rq-mode-tab${searchMode === 'shops' ? ' is-active' : ''}`}
              onClick={() => setSearchMode('shops')}
            >
              <ShopOutlined />
              <span>Stores &amp; Outlets</span>
              <span className="rq-mode-tab-count">{filteredShops.length}</span>
            </button>
          </div>

          {/* Controls Row: Location pin, View mode, Mobile filter */}
          <Flex justify="space-between" align="center" wrap="wrap" gap={10} className="rq-controls">
            <Flex align="center" gap={8} wrap="wrap" className="rq-controls-start">
              {/* Geolocation Pin Pill */}
              <button
                type="button"
                onClick={() => setIsModalVisible(true)}
                className="rq-location-chip"
                style={{
                  background: '#F8F4EF',
                  border: '1px solid #ECE7DF',
                  borderRadius: 9999,
                  padding: '6px 12px',
                  fontSize: 12,
                  fontWeight: 600,
                  color: '#111827',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <EnvironmentOutlined style={{ color: '#0B2D6B' }} />
                <span className="rq-location-name">{cleanAreaName}</span>
                {isDetectingLocation ? (
                  <Spin size="small" />
                ) : (
                  <span style={{ color: '#0159C5', fontWeight: 700 }}>· Change</span>
                )}
                {savedAddresses.length > 0 && (
                  <span style={{ fontSize: 10.5, color: '#64748B', fontWeight: 500 }}>
                    ({savedAddresses.length} saved)
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => fetchUserLocation(true)}
                title="Detect precise location"
                aria-label="Detect precise location"
                className="rq-nearby-btn"
                style={{
                  background: '#F8F4EF',
                  border: '1px solid #ECE7DF',
                  borderRadius: 9999,
                  padding: '6px 10px',
                  fontSize: 12,
                  color: '#0B2D6B',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <AimOutlined />
                <span className="rq-nearby-label">Nearby</span>
              </button>

            </Flex>

            {/* Right Controls: Sort, View Mode & Reset */}
            <Flex align="center" gap={8} wrap="wrap" className="rq-controls-end">
              {!isMobile && (
                <Select
                  size="small"
                  aria-label="Sort results"
                  value={sortValue}
                  onChange={handleSortChange}
                  options={sortOptions}
                  className="rq-sort-select"
                  popupMatchSelectWidth={false}
                />
              )}
              <div
                className="rq-view-toggle"
                style={{
                  display: 'inline-flex',
                  background: '#F1EDE8',
                  borderRadius: radii.md,
                  padding: 2,
                }}
              >
                <button
                  type="button"
                  onClick={() => handleViewModeChange('grid')}
                  title="Grid View"
                  style={{
                    background: viewMode === 'grid' ? '#FFFFFF' : 'transparent',
                    color: viewMode === 'grid' ? '#0B2D6B' : '#64748B',
                    border: 'none',
                    borderRadius: radii.xs,
                    padding: '5px 8px',
                    cursor: 'pointer',
                  }}
                >
                  <AppstoreOutlined style={{ fontSize: 14 }} />
                </button>
                <button
                  type="button"
                  onClick={() => handleViewModeChange('list')}
                  title="List View"
                  style={{
                    background: viewMode === 'list' ? '#FFFFFF' : 'transparent',
                    color: viewMode === 'list' ? '#0B2D6B' : '#64748B',
                    border: 'none',
                    borderRadius: radii.xs,
                    padding: '5px 8px',
                    cursor: 'pointer',
                  }}
                >
                  <BarsOutlined style={{ fontSize: 14 }} />
                </button>
              </div>

              {(activeFiltersCount > 0 || searchText) && (
                <button
                  type="button"
                  className="rq-reset-all"
                  onClick={() => {
                    setSearchText('');
                    setFilters(DEFAULT_FILTERS);
                  }}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#64748B',
                    fontSize: 12.5,
                    cursor: 'pointer',
                    padding: '4px 6px',
                  }}
                >
                  Reset all
                </button>
              )}
            </Flex>
          </Flex>

          {/* Active Filter Tags */}
          {activeFilterTags.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 12 }}>
              <span style={{ fontSize: 11.5, fontWeight: 700, color: '#64748B' }}>Active filters:</span>
              {activeFilterTags.map((tag) => (
                <span
                  key={tag.key}
                  style={{
                    background: '#EFF6FF',
                    border: '1px solid #BFDBFE',
                    borderRadius: 9999,
                    padding: '2px 8px 2px 10px',
                    fontSize: 11.5,
                    fontWeight: 600,
                    color: '#1E40AF',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <span>{tag.label}</span>
                  <button
                    type="button"
                    onClick={tag.onRemove}
                    style={{ background: 'none', border: 'none', color: '#1E40AF', cursor: 'pointer', padding: 0 }}
                  >
                    <CloseOutlined style={{ fontSize: 10 }} />
                  </button>
                </span>
              ))}
              <button
                type="button"
                onClick={() => setFilters(DEFAULT_FILTERS)}
                style={{ background: 'none', border: 'none', color: '#0159C5', fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}
              >
                Clear all
              </button>
            </div>
          )}
          </div>
        </div>
        )}

        {/* Results Grid with Sidebar */}
        <Row gutter={isMobile ? [0, 16] : [24, 24]} className="rq-search-results">
          {!isMobile && (
            <Col md={8} lg={7} xl={6} xxl={5}>
              <FilterSidebar
                filters={filters}
                onFilterChange={setFilters}
                onResetFilters={() => setFilters(DEFAULT_FILTERS)}
                searchMode={searchMode}
                categoryCounts={categoryCounts}
                fieldFilters={availableFieldFilters}
                subCategoryOptions={subCategoryOptions}
              />
            </Col>
          )}

          <Col xs={24} md={16} lg={17} xl={18} xxl={19}>
            {loading ? (
              viewMode === 'list' ? (
                <ItemSkeletonList
                  variant="search-list-row"
                  count={8}
                  label="Scanning neighborhood radius"
                />
              ) : (
                <ItemSkeletonList
                  variant={searchMode === 'shops' ? 'shop-card' : 'offering-card'}
                  count={6}
                  label="Scanning neighborhood radius"
                />
              )
            ) : visibleItems.length === 0 ? (
              <div style={{ background: '#FFFFFF', borderRadius: 16, border: '1px solid #ECE7DF', padding: '48px 20px', textAlign: 'center' }}>
                <Empty
                  description={
                    <div>
                      <div style={{ fontWeight: 700, color: '#111827', fontSize: 16, marginBottom: 6 }}>
                        {searchError || 'No matching stores or items in this radius'}
                      </div>
                      <div style={{ color: '#64748B', fontSize: 13 }}>
                        Try expanding your search radius to 10 km or clearing filters.
                      </div>
                    </div>
                  }
                />
                <Flex justify="center" gap={10} style={{ marginTop: 16 }}>
                  <Button
                    type="primary"
                    onClick={() => setFilters((prev) => ({ ...prev, maxDistance: 10, categories: [] }))}
                    style={{ borderRadius: radii.md }}
                  >
                    Expand Radius to 10 km
                  </Button>
                  <Button
                    onClick={() => {
                      setSearchText('');
                      setFilters(DEFAULT_FILTERS);
                    }}
                    style={{ borderRadius: radii.md }}
                  >
                    Clear All Filters
                  </Button>
                </Flex>
              </div>
            ) : viewMode === 'list' ? (
              <ShopTableView
                items={visibleItems}
                searchMode={searchMode}
                onOpenMap={(entry) => {
                  const shop = searchMode === 'shops' ? entry : entry.shop || {};
                  const query = shop.directions
                    ? null
                    : encodeURIComponent(`${shop.shop_name || ''} ${shop.address || ''}`.trim());
                  if (shop.directions || query) {
                    window.open(shop.directions || `https://www.google.com/maps/search/?api=1&query=${query}`, '_blank', 'noopener');
                  }
                }}
              />
            ) : (
              <Row gutter={[20, 20]}>
                {searchMode === 'shops'
                  ? visibleItems.map((shop) => (
                      <Col xs={24} sm={12} md={24} lg={12} xl={8} xxl={8} key={shop.id}>
                        <ShopCard shopDetails={shop} shop={shop} isChat={Boolean(user_data?.user_id)} />
                      </Col>
                    ))
                  : visibleItems.map((item) => (
                      <Col xs={24} sm={12} md={24} lg={12} xl={8} xxl={8} key={item.id}>
                        <OfferingCard
                          item={item}
                          onOrder={(it, variant) => {
                            // Cart is keyed by shop: pass the listing's shop alongside the item
                            const added = addItem(it.shop, it, variant);
                            if (added && added.ok === false) {
                              message.warning(
                                added.reason === 'max'
                                  ? `Only ${added.max} in stock`
                                  : added.reason === 'variant'
                                  ? 'Choose an option first'
                                  : 'This item is out of stock'
                              );
                              return;
                            }
                            openCart();
                          }}
                        />
                      </Col>
                    ))}
              </Row>
            )}

            {/* Pagination Load More */}
            {visibleItems.length < totalCount && (
              <div style={{ textAlign: 'center', marginTop: 28 }}>
                <Button
                  size="large"
                  onClick={() => setVisibleCount((prev) => prev + 18)}
                  style={{
                    borderRadius: radii.full,
                    padding: '0 28px',
                    // fontWeight: 700,
                    fontSize: 12,
                    borderColor: '#E5E7EB',
                  }}
                >
                  Load More Results ({totalCount - visibleItems.length} remaining)
                </Button>
              </div>
            )}
          </Col>
        </Row>
      </div>

      {/* Modals */}
      {/* 1. Leaflet Interactive Map Modal */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <EnvironmentOutlined style={{ color: '#0B2D6B' }} />
            <span>Select Your Neighborhood Location</span>
          </div>
        }
        open={isModalVisible}
        onCancel={() => setIsModalVisible(false)}
        footer={null}
        width={720}
        destroyOnHidden
      >
        <div style={{ height: 420, width: '100%', marginTop: 12 }}>
          <LeafletComponent
            markerLocation={markerLocation}
            updateMarker={updateMarker}
            position={position}
            searchMarkers={searchMarkers}
            radius={filters.maxDistance}
          />
        </div>
        <div style={{ marginTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: 12.5, color: '#64748B' }}>
            Current: <strong>{locationName || 'Selected coordinates'}</strong>
          </div>
          <Button
            type="primary"
            onClick={() => setIsModalVisible(false)}
            style={{ borderRadius: radii.md }}
          >
            Apply Location
          </Button>
        </div>
      </Modal>

      {/* 2. Voice Search Modal */}
      <VoiceSearchModal
        open={isVoiceModalOpen}
        visible={isVoiceModalOpen}
        onClose={() => setIsVoiceModalOpen(false)}
        onSearch={(transcript) => {
          setSearchText(transcript);
          setIsVoiceModalOpen(false);
        }}
      />

      {/* 3. Image Search Modal */}
      <ImageSearchModal
        open={isImageModalOpen}
        visible={isImageModalOpen}
        onClose={() => setIsImageModalOpen(false)}
        onSearch={(term) => {
          setSearchText(term);
          setIsImageModalOpen(false);
        }}
        onSelect={(term) => {
          setSearchText(term);
          setIsImageModalOpen(false);
        }}
      />

      {/* 4. AI Smart Search Modal */}
      <AiSearchModal
        open={isAiModalOpen}
        visible={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        onAiApply={handleAiApply}
        onApply={handleAiApply}
      />

      {/* 5. Address Manager Modal */}
      <AddressModal
        open={isAddAddressModalOpen}
        visible={isAddAddressModalOpen}
        onClose={() => setIsAddAddressModalOpen(false)}
        onSuccess={handleNewAddressCreated}
        initialCoords={markerLocation}
      />

      {/* 6. Mobile Filter Drawer */}
      <Drawer
        title="Filter results"
        placement="bottom"
        height="88%"
        open={isMobileFilterDrawerOpen}
        onClose={() => setIsMobileFilterDrawerOpen(false)}
        styles={{ body: { padding: '16px 16px 8px' } }}
        footer={
          <Button
            type="primary"
            block
            size="large"
            onClick={() => setIsMobileFilterDrawerOpen(false)}
            style={{ borderRadius: radii.md }}
          >
            Show {totalCount} {searchMode === 'shops' ? (totalCount === 1 ? 'store' : 'stores') : (totalCount === 1 ? 'item' : 'items')}
          </Button>
        }
      >
        <div className="rq-drawer-sort">
          <div className="rq-drawer-sort-label">Sort by</div>
          <Select
            aria-label="Sort results"
            value={sortValue}
            onChange={handleSortChange}
            options={sortOptions}
            style={{ width: '100%' }}
          />
        </div>
        <FilterSidebar
          filters={filters}
          onFilterChange={setFilters}
          onResetFilters={() => setFilters(DEFAULT_FILTERS)}
          searchMode={searchMode}
          categoryCounts={categoryCounts}
          fieldFilters={availableFieldFilters}
          subCategoryOptions={subCategoryOptions}
          style={{ border: 'none', boxShadow: 'none', padding: 0 }}
        />
      </Drawer>
    </div>
  );
};

export default SearchScreen;
