import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type PackageItemDraft = {
  id: string;
  listingId?: number;
  rating_average?: number | null;
  rating_count?: number;
  categoryId: number;
  categoryName: string;
  title: string;
  supplierName: string;
  city: string;
  price: number;
  priceUnit: string;
  quantity: number;
  imageUrl?: string | null;
  notes?: string;
};

export type PackageEventDetails = {
  eventTypeId: number | "";
  eventTypeName: string;
  eventDate: string;
  stateId: number | "";
  cityId: number | "";
  cityName: string;
  venueTypeId: number | "";
  venueTypeName: string;
  venue: string;
  venueAddress: string;
  landmark: string;
  venuePincode: string;
  guestCount: string;
  budget: string;
  notes: string;
};

export type ToastMessage = {
  id: number;
  text: string;
  tone?: "info" | "success" | "error";
  actionLabel?: string;
  actionTo?: string;
};

const DRAFT_STORAGE_KEY = "event-karya.package-draft.v1";

const DEFAULT_EVENT_DETAILS: PackageEventDetails = {
  eventTypeId: "",
  eventTypeName: "Wedding",
  eventDate: "",
  stateId: "",
  cityId: "",
  cityName: "",
  venueTypeId: "",
  venueTypeName: "",
  venue: "",
  venueAddress: "",
  landmark: "",
  venuePincode: "",
  guestCount: "150",
  budget: "150000",
  notes: "",
};

type StoredDraft = {
  details: PackageEventDetails;
  items: PackageItemDraft[];
  shortlistIds?: number[];
};

function readStoredDraft(): StoredDraft & { shortlistIds: number[] } {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) {
      return { details: DEFAULT_EVENT_DETAILS, items: [], shortlistIds: [] };
    }
    const parsed = JSON.parse(raw) as Partial<StoredDraft>;
    return {
      details: { ...DEFAULT_EVENT_DETAILS, ...(parsed.details ?? {}) },
      items: Array.isArray(parsed.items) ? parsed.items : [],
      shortlistIds: Array.isArray(parsed.shortlistIds) ? parsed.shortlistIds : [],
    };
  } catch {
    return { details: DEFAULT_EVENT_DETAILS, items: [], shortlistIds: [] };
  }
}

type PackageContextValue = {
  comparison: number | null;
  compareCategory: (id: number | null) => void;
  items: PackageItemDraft[];
  details: PackageEventDetails;
  shortlistIds: number[];
  estimatedTotal: number;
  toasts: ToastMessage[];
  addItem: (item: Omit<PackageItemDraft, "id" | "quantity"> & { quantity?: number }) => void;
  updateItemQuantity: (id: string, delta: number) => void;
  removeItem: (id: string) => void;
  toggleShortlist: (listingId: number, title?: string) => void;
  updateDetails: (patch: Partial<PackageEventDetails>) => void;
  clearPackage: () => void;
  showToast: (
    text: string,
    options?: {
      tone?: "info" | "success" | "error";
      actionLabel?: string;
      actionTo?: string;
    },
  ) => void;
  dismissToast: (id: number) => void;
};

const PackageContext = createContext<PackageContextValue | undefined>(undefined);

export function PackageProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<StoredDraft & { shortlistIds: number[] }>(
    readStoredDraft,
  );
  const [comparison, compareCategory] = useState<number | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage quota errors
    }
  }, [draft]);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (
      text: string,
      options?: {
        tone?: "info" | "success" | "error";
        actionLabel?: string;
        actionTo?: string;
      },
    ) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [
        ...prev.slice(-3),
        {
          id,
          text,
          tone: options?.tone ?? "info",
          actionLabel: options?.actionLabel,
          actionTo: options?.actionTo,
        },
      ]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    [],
  );

  const addItem = useCallback(
    (item: Omit<PackageItemDraft, "id" | "quantity"> & { quantity?: number }) => {
      setDraft((prev) => {
        const key = item.listingId
          ? `listing-${item.listingId}`
          : `cat-${item.categoryId}-${item.title}`;
        const existing = prev.items.find((x) => x.id === key);
        if (existing) {
          return {
            ...prev,
            items: prev.items.map((x) =>
              x.id === key
                ? { ...x, quantity: x.quantity + (item.quantity ?? 1) }
                : x,
            ),
          };
        }
        return {
          ...prev,
          items: [
            ...prev.items,
            {
              ...item,
              id: key,
              quantity: item.quantity ?? 1,
            },
          ],
        };
      });
      const peers = draft.items.filter(x => x.listingId && x.categoryId === item.categoryId);
      if (item.listingId && peers.length >= 2 && !peers.some(x => x.listingId === item.listingId)) {
        compareCategory(item.categoryId);
      }
      showToast(`Added "${item.title}" to your Event Package`, {
        tone: "success",
        actionLabel: "View Package",
        actionTo: "/package-builder",
      });
    },
    [showToast, draft.items],
  );

  const updateItemQuantity = useCallback((id: string, delta: number) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items
        .map((x) =>
          x.id === id ? { ...x, quantity: Math.max(0, x.quantity + delta) } : x,
        )
        .filter((x) => x.quantity > 0),
    }));
  }, []);

  const removeItem = useCallback((id: string) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.filter((x) => x.id !== id),
    }));
  }, []);

  const updateDetails = useCallback((patch: Partial<PackageEventDetails>) => {
    setDraft((prev) => ({
      ...prev,
      details: { ...prev.details, ...patch },
    }));
  }, []);

  const clearPackage = useCallback(() => {
    setDraft((prev) => ({
      details: DEFAULT_EVENT_DETAILS,
      items: [],
      shortlistIds: prev.shortlistIds,
    }));
  }, []);

  const toggleShortlist = useCallback(
    (listingId: number, title?: string) => {
      setDraft((prev) => {
        const exists = prev.shortlistIds.includes(listingId);
        const nextIds = exists
          ? prev.shortlistIds.filter((id) => id !== listingId)
          : [...prev.shortlistIds, listingId];
        showToast(
          exists
            ? `Removed ${title ? `"${title}" ` : ""}from Shortlist`
            : `Saved ${title ? `"${title}" ` : ""}to your Shortlist ♥`,
          { tone: exists ? "info" : "success" },
        );
        return { ...prev, shortlistIds: nextIds };
      });
    },
    [showToast],
  );

  const estimatedTotal = draft.items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );

  return (
    <PackageContext.Provider
      value={{
        comparison,
        compareCategory,
        items: draft.items,
        details: draft.details,
        shortlistIds: draft.shortlistIds,
        estimatedTotal,
        toasts,
        addItem,
        updateItemQuantity,
        removeItem,
        toggleShortlist,
        updateDetails,
        clearPackage,
        showToast,
        dismissToast,
      }}
    >
      {children}
    </PackageContext.Provider>
  );
}

export function usePackage() {
  const ctx = useContext(PackageContext);
  if (!ctx) {
    throw new Error("usePackage must be used inside PackageProvider.");
  }
  return ctx;
}