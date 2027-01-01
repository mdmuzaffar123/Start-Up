/** What the backend sends: fixora-backend/app/schemas/crm.py and admin.py. Money is in rupees. */

export type Totals = {
  sales: number; workers: number; gst: number; income: number; discounts: number; tips: number; unpaid: number; plus: number; rewards: number;
  jobs: number; bookings: number; cancelled: number; newCustomers: number; visitors: number;
};
export type Bucket = { key: string; sales: number; workers: number; gst: number; income: number; jobs: number; newCustomers: number; visitors: number };
export type RankRow = { name: string; jobs: number; amount: number };
export type By = 'hour' | 'day' | 'month';
export type DashboardData = { by: By; totals: Totals; before: Totals; buckets: Bucket[]; services: RankRow[]; areas: RankRow[] };

export type BookingStatus = 'confirmed' | 'assigned' | 'on_the_way' | 'in_progress' | 'completed' | 'cancelled';
export type PaymentStatus = 'due' | 'paid' | 'collected' | 'refunded';
export type TodayVisit = { code: string; time: string; status: BookingStatus; customer: string; worker: string | null; service: string; more: number };
export type Attention = {
  noWorker: number; workersWaiting: number; helpersWaiting: number; messages: number; refunds: number;
  toPay: number; toPayAmount: number; unpaid: number; unpaidAmount: number;
};
export type BusyCell = { weekday: number; time: string; visits: number };
export type Now = { today: string; visits: TodayVisit[]; attention: Attention; workersOnline: number; workers: number; customers: number; busy: BusyCell[] };

export type Page<T> = { total: number; rows: T[] };
export type BookingRow = {
  code: string; status: BookingStatus; date: string; time: string; contactName: string; area: string; service: string; more: number;
  worker: string | null; total: number; paymentStatus: PaymentStatus; rating: number | null;
};
export type Ticket = { id: number; topic: string; message: string; reply: string; status: string; createdAt: string };
export type BookingDetail = {
  code: string; status: BookingStatus; history: Record<string, string>; createdAt: string; date: string; time: string;
  items: { name: string; package: string | null; price: number; qty: number }[];
  customerId: number; contactName: string; phone: string; address: string; lat: number | null; lng: number | null;
  workerId: number | null; worker: string | null; workerPhone: string | null;
  paymentMethod: string; paymentStatus: PaymentStatus; coupon: string | null;
  itemTotal: number; visitFee: number; discount: number; tax: number; total: number; tip: number; payout: number; income: number;
  rating: number | null; reviewTags: string[]; review: string; customerRating: number | null;
  payments: { purpose: string; amount: number; status: string; provider: string; createdAt: string }[];
  tickets: Ticket[]; slots: Record<string, string[]>;
};
export type WorkerChoice = { userId: number; name: string; online: boolean; rating: number | null; jobs: number; km: number | null; busy: boolean };

export type CustomerRow = {
  id: number; name: string; phone: string; email: string; joined: string; bookings: number; spent: number; lastVisit: string | null; isPlus: boolean; blocked: boolean;
};
export type CustomerDetail = CustomerRow & {
  wallet: number; plusUntil: string | null; invited: number; rating: number | null; lastOpened: string | null; addresses: string[]; jobs: BookingRow[];
  walletHistory: { amount: number; label: string; createdAt: string }[]; tickets: Ticket[]; alsoWorker: boolean;
};

export type WorkerStatus = 'pending' | 'approved' | 'rejected';
export type WorkerRow = {
  userId: number; name: string; phone: string; trades: string[]; status: WorkerStatus; online: boolean; pincode: string; joined: string;
  jobs: number; earned: number; rating: number | null; owed: number; // to Fixora; negative: we owe them
};
export type WorkerDetail = WorkerRow & {
  experienceYears: number; aadhaarLast4: string; travelKm: number; training: number; payTo: string; hasBank: boolean;
  helpers: { id: number; name: string; phone: string; status: WorkerStatus }[]; jobsList: BookingRow[];
  settlements: { amount: number; note: string; createdAt: string }[]; reviews: { code: string; rating: number; review: string; tags: string[]; date: string }[];
};

export type LogRow = { id: number; admin: string; action: string; link: string; createdAt: string };
export type Support = {
  helpers: { id: number; name: string; phone: string; worksWith: string; partnerId: number }[];
  tickets: (Ticket & { bookingCode: string | null; phone: string; name: string; userId: number; fromWorker: boolean })[];
  refunds: { ref: string; amount: number; status: string; providerPayment: string | null }[];
};

export type AdminService = {
  id: string; categorySlug: string; name: string; meta: string; durationLabel: string; price: number; strike: number | null; rating: number; reviews: string;
  popular: boolean; included: string[]; packages: { name: string; desc: string; price: number }[]; image: string | null; hidden: boolean;
  builtIn: boolean; // came with the app, which has a photo for it
  jobs: number;
};
export type AdminCategory = { slug: string; label: string; icon: string; tint: string; image: string | null; hidden: boolean; builtIn: boolean; workers: number };
export type Rules = { visitFee: number; gstPercent: number; platformFeePercent: number };
export type CatalogData = { categories: AdminCategory[]; services: AdminService[]; rules: Rules };

export type AdminOffer = {
  code: string; title: string; detail: string; percent: number | null; maxOff: number | null; amount: number | null; minSpend: number; categorySlug: string | null;
  firstBooking: boolean; perCustomer: number | null; totalUses: number | null; startsOn: string | null; endsOn: string | null; listed: boolean;
  state: 'running' | 'planned' | 'paused' | 'ended' | 'used_up';
  uses: number; jobs: number; given: number; sales: number; income: number; // all but `uses` count finished jobs
};

/** The app's home page: fixora-backend/app/schemas/home.py. `photo` is a name, a path, or null for the photo of what the card opens. */
export type Greeting = { line1: string; line2: string; note: string; scene: 'fireworks' | 'lamps' | 'sun' | 'rain'; startsOn: string | null; endsOn: string | null };
export type HomeCard = { label: string; photo: string | null; link: string };
export type Slide = {
  eyebrow: string; title: string; note: string; cta: string; photo: string | null; color: string; link: string; coupon: string | null; startsOn: string | null; endsOn: string | null;
};
export type BigCard = { title: string; note: string; detail: string; photo: string | null; service: string };
/** Which of these a section has depends on its kind. */
export type HomeContent = { own?: Greeting | null; cards?: (HomeCard | BigCard)[]; slides?: Slide[]; look?: 'shelf' | 'tiles'; category?: string | null; ids?: string[] };
export type AdminSection = { id: string; kind: string; title: string; note: string; content: HomeContent; hidden: boolean };
